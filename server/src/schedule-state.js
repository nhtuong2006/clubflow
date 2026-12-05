import { query } from './db.js';

/**
 * Returns true when the schedule for the given campaign is confirmed.
 * Returns false when no schedule exists or the schedule is still a draft.
 */
export async function isScheduleConfirmed(campaignId) {
  const result = await query(
    "SELECT state FROM schedules WHERE campaign_id = $1",
    [campaignId],
  );
  return result.rows[0]?.state === 'confirmed';
}
