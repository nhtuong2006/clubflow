import express from 'express';
import { query } from '../db.js';
import { authenticate, requireRole } from '../middleware.js';
import { isScheduleConfirmed } from '../schedule-state.js';

const VALID_ROOMS = ['Room A-101', 'Room A-102', 'Room B-201', 'Room B-202', 'Room C-301'];

function apiError(status, code, message, fields) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  return error;
}

function isValidISODateTime(value) {
  if (typeof value !== 'string') return false;
  const date = new Date(value);
  return !isNaN(date.getTime()) && value.includes('T') && (value.includes('+') || value.includes('Z'));
}

async function getSetup(campaignId) {
  // Get slot duration
  const configResult = await query(
    'SELECT slot_duration FROM setup_config WHERE campaign_id = $1',
    [campaignId]
  );
  const slotDuration = configResult.rows[0]?.slot_duration ?? null;

  // Get slots
  const slotsResult = await query(
    'SELECT id, start_time, end_time FROM slots WHERE campaign_id = $1 ORDER BY start_time',
    [campaignId]
  );
  const slots = slotsResult.rows.map(row => ({
    id: row.id,
    start: row.start_time,
    end: row.end_time,
  }));

  // Get rooms
  const roomsResult = await query(
    'SELECT room FROM setup_rooms WHERE campaign_id = $1 ORDER BY room',
    [campaignId]
  );
  const rooms = roomsResult.rows.map(row => row.room);

  // Get interviewers with positions and availability
  const interviewersResult = await query(
    `SELECT DISTINCT u.id, u.name
     FROM users u
     JOIN interviewer_positions ip ON ip.user_id = u.id
     WHERE ip.campaign_id = $1
     ORDER BY u.id`,
    [campaignId]
  );

  const interviewers = [];
  for (const interviewer of interviewersResult.rows) {
    const positionsResult = await query(
      'SELECT position_id FROM interviewer_positions WHERE campaign_id = $1 AND user_id = $2',
      [campaignId, interviewer.id]
    );
    const positions = positionsResult.rows.map(row => row.position_id);

    const availabilityResult = await query(
      'SELECT slot_id FROM interviewer_availability WHERE campaign_id = $1 AND user_id = $2',
      [campaignId, interviewer.id]
    );
    const availableSlots = availabilityResult.rows.map(row => row.slot_id);

    interviewers.push({
      userId: interviewer.id,
      name: interviewer.name,
      positions,
      availableSlots,
    });
  }

  return {
    campaignId,
    slotDuration,
    slots,
    rooms,
    interviewers,
  };
}

export const router = express.Router();

router.get('/api/campaigns/:id/interview-setup', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;

    // Check if campaign exists
    const campaignResult = await query(
      'SELECT id FROM campaigns WHERE id = $1',
      [campaignId]
    );
    if (!campaignResult.rows[0]) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    const setup = await getSetup(campaignId);
    response.status(200).json(setup);
  } catch (error) {
    next(error);
  }
});

router.put('/api/campaigns/:id/interview-setup', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;
    const body = request.body ?? {};
    const fields = {};

    // Check if campaign exists
    const campaignResult = await query(
      'SELECT id FROM campaigns WHERE id = $1',
      [campaignId]
    );
    if (!campaignResult.rows[0]) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    // R7: schedule confirmed → read-only
    if (await isScheduleConfirmed(campaignId)) {
      throw apiError(409, 'CONFLICT', 'The schedule has been confirmed and is read-only.');
    }

    // Validate slotDuration
    if (body.slotDuration === undefined || body.slotDuration === null) {
      fields.slotDuration = 'Slot duration is required.';
    } else if (![15, 20, 30].includes(body.slotDuration)) {
      fields.slotDuration = 'Must be 15, 20, or 30.';
    }

    // Validate slots
    if (!Array.isArray(body.slots)) {
      fields.slots = 'Slots must be an array.';
    } else if (body.slots.length === 0) {
      fields.slots = 'At least one slot is required.';
    } else {
      body.slots.forEach((slot, index) => {
        if (!isValidISODateTime(slot.start)) {
          fields[`slots[${index}].start`] = 'Start time must be a valid ISO 8601 date-time with offset.';
        }
        if (!isValidISODateTime(slot.end)) {
          fields[`slots[${index}].end`] = 'End time must be a valid ISO 8601 date-time with offset.';
        }
        if (isValidISODateTime(slot.start) && isValidISODateTime(slot.end)) {
          if (new Date(slot.start) >= new Date(slot.end)) {
            fields[`slots[${index}].end`] = 'End time must be after start time.';
          }
        }
      });
    }

    // Validate rooms
    if (!Array.isArray(body.rooms)) {
      fields.rooms = 'Rooms must be an array.';
    } else if (body.rooms.length === 0) {
      fields.rooms = 'At least one room is required.';
    } else {
      const invalidRooms = body.rooms.filter(room => !VALID_ROOMS.includes(room));
      if (invalidRooms.length > 0) {
        fields.rooms = 'All rooms must be from the fixed list.';
      }
    }

    // Validate interviewers
    if (!Array.isArray(body.interviewers)) {
      fields.interviewers = 'Interviewers must be an array.';
    } else {
      for (let i = 0; i < body.interviewers.length; i++) {
        const interviewer = body.interviewers[i];

        // Validate userId
        if (typeof interviewer.userId !== 'string' || interviewer.userId.length === 0) {
          fields[`interviewers[${i}].userId`] = 'User ID is required.';
        } else {
          const userResult = await query(
            "SELECT id FROM users WHERE id = $1 AND role = 'interviewer'",
            [interviewer.userId]
          );
          if (!userResult.rows[0]) {
            throw apiError(404, 'NOT_FOUND', `User ${interviewer.userId} was not found or is not an interviewer.`);
          }
        }

        // Validate positions
        if (!Array.isArray(interviewer.positions)) {
          fields[`interviewers[${i}].positions`] = 'Positions must be an array.';
        } else if (interviewer.positions.length === 0) {
          fields[`interviewers[${i}].positions`] = 'At least one position is required.';
        } else {
          for (const positionId of interviewer.positions) {
            const positionResult = await query(
              'SELECT id FROM positions WHERE campaign_id = $1 AND id = $2',
              [campaignId, positionId]
            );
            if (!positionResult.rows[0]) {
              fields[`interviewers[${i}].positions`] = `Position ${positionId} does not exist in this campaign.`;
              break;
            }
          }
        }

        // Validate availableSlots
        if (!Array.isArray(interviewer.availableSlots)) {
          fields[`interviewers[${i}].availableSlots`] = 'Available slots must be an array.';
        } else if (interviewer.availableSlots.length > 0) {
          // Validate that slot IDs reference slots from this request
          const validSlotIds = body.slots.map((_, index) => `s-${index + 1}`);
          const invalidSlots = interviewer.availableSlots.filter(slotId => !validSlotIds.includes(slotId));
          if (invalidSlots.length > 0) {
            fields[`interviewers[${i}].availableSlots`] = 'All slot IDs must be from this setup.';
          }
        }
      }
    }

    if (Object.keys(fields).length > 0) {
      throw apiError(400, 'VALIDATION', 'The interview setup has invalid fields.', fields);
    }

    // Clear existing setup
    await query('DELETE FROM interviewer_availability WHERE campaign_id = $1', [campaignId]);
    await query('DELETE FROM interviewer_positions WHERE campaign_id = $1', [campaignId]);
    await query('DELETE FROM setup_rooms WHERE campaign_id = $1', [campaignId]);
    await query('DELETE FROM slots WHERE campaign_id = $1', [campaignId]);
    await query('DELETE FROM setup_config WHERE campaign_id = $1', [campaignId]);

    // Insert setup config
    await query(
      'INSERT INTO setup_config (campaign_id, slot_duration) VALUES ($1, $2)',
      [campaignId, body.slotDuration]
    );

    // Insert slots with assigned IDs
    for (let i = 0; i < body.slots.length; i++) {
      const slot = body.slots[i];
      const slotId = `s-${i + 1}`;
      await query(
        'INSERT INTO slots (id, campaign_id, start_time, end_time) VALUES ($1, $2, $3, $4)',
        [slotId, campaignId, slot.start, slot.end]
      );
    }

    // Insert rooms
    for (const room of body.rooms) {
      await query(
        'INSERT INTO setup_rooms (campaign_id, room) VALUES ($1, $2)',
        [campaignId, room]
      );
    }

    // Insert interviewer positions and availability
    for (const interviewer of body.interviewers) {
      for (const positionId of interviewer.positions) {
        await query(
          'INSERT INTO interviewer_positions (campaign_id, user_id, position_id) VALUES ($1, $2, $3)',
          [campaignId, interviewer.userId, positionId]
        );
      }

      for (const slotId of interviewer.availableSlots) {
        await query(
          'INSERT INTO interviewer_availability (campaign_id, user_id, slot_id) VALUES ($1, $2, $3)',
          [campaignId, interviewer.userId, slotId]
        );
      }
    }

    const setup = await getSetup(campaignId);
    response.status(200).json(setup);
  } catch (error) {
    next(error);
  }
});

router.get('/api/campaigns/:id/slots', authenticate, requireRole('applicant', 'executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;

    // Check if campaign exists
    const campaignResult = await query(
      'SELECT id FROM campaigns WHERE id = $1',
      [campaignId]
    );
    if (!campaignResult.rows[0]) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    // Get slot duration
    const configResult = await query(
      'SELECT slot_duration FROM setup_config WHERE campaign_id = $1',
      [campaignId]
    );
    const slotDuration = configResult.rows[0]?.slot_duration ?? null;

    // Get slots
    const slotsResult = await query(
      'SELECT id, start_time, end_time FROM slots WHERE campaign_id = $1 ORDER BY start_time',
      [campaignId]
    );
    const slots = slotsResult.rows.map(row => ({
      id: row.id,
      start: row.start_time,
      end: row.end_time,
    }));

    response.status(200).json({ slotDuration, slots });
  } catch (error) {
    next(error);
  }
});
