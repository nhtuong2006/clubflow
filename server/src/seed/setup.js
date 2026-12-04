export default async function seedSetup(client) {
  const campaignId = 'c-2026';

  // Clear existing setup data for c-2026
  await client.query('DELETE FROM interviewer_availability WHERE campaign_id = $1', [campaignId]);
  await client.query('DELETE FROM interviewer_positions WHERE campaign_id = $1', [campaignId]);
  await client.query('DELETE FROM setup_rooms WHERE campaign_id = $1', [campaignId]);
  await client.query('DELETE FROM slots WHERE campaign_id = $1', [campaignId]);
  await client.query('DELETE FROM setup_config WHERE campaign_id = $1', [campaignId]);

  // Insert setup config
  await client.query(
    'INSERT INTO setup_config (campaign_id, slot_duration) VALUES ($1, $2)',
    [campaignId, 20]
  );

  // Insert slots
  const slots = [
    { id: 's-1', start: '2026-11-20T09:00:00+07:00', end: '2026-11-20T09:20:00+07:00' },
    { id: 's-2', start: '2026-11-20T09:20:00+07:00', end: '2026-11-20T09:40:00+07:00' },
    { id: 's-3', start: '2026-11-20T09:40:00+07:00', end: '2026-11-20T10:00:00+07:00' },
  ];

  for (const slot of slots) {
    await client.query(
      'INSERT INTO slots (id, campaign_id, start_time, end_time) VALUES ($1, $2, $3, $4)',
      [slot.id, campaignId, slot.start, slot.end]
    );
  }

  // Insert rooms
  const rooms = ['Room A-101', 'Room B-202'];
  for (const room of rooms) {
    await client.query(
      'INSERT INTO setup_rooms (campaign_id, room) VALUES ($1, $2)',
      [campaignId, room]
    );
  }

  // Insert interviewer positions
  const interviewers = [
    { userId: 'u-int-content', positions: ['p-content', 'p-design', 'p-events'] },
    { userId: 'u-int-comms', positions: ['p-communications'] },
  ];

  for (const interviewer of interviewers) {
    for (const positionId of interviewer.positions) {
      await client.query(
        'INSERT INTO interviewer_positions (campaign_id, user_id, position_id) VALUES ($1, $2, $3)',
        [campaignId, interviewer.userId, positionId]
      );
    }
  }

  // Insert interviewer availability
  const availability = [
    { userId: 'u-int-content', slots: ['s-1', 's-2'] },
    { userId: 'u-int-comms', slots: ['s-1', 's-2', 's-3'] },
  ];

  for (const avail of availability) {
    for (const slotId of avail.slots) {
      await client.query(
        'INSERT INTO interviewer_availability (campaign_id, user_id, slot_id) VALUES ($1, $2, $3)',
        [campaignId, avail.userId, slotId]
      );
    }
  }
}
