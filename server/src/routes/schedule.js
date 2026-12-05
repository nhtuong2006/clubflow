import express from 'express';
import { query } from '../db.js';
import { authenticate, requireRole } from '../middleware.js';
import { isScheduleConfirmed } from '../schedule-state.js';

export const router = express.Router();

function apiError(status, code, message, fields) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  return error;
}

function timeRange(entry) {
  return `${entry.start.slice(11, 16)}–${entry.end.slice(11, 16)}`;
}

function overlaps(a, b) {
  if (!a.start || !a.end || !b.start || !b.end) return false;
  return Date.parse(a.start) < Date.parse(b.end) && Date.parse(b.start) < Date.parse(a.end);
}

// The one shared conflict/overlap detection, used by generate and by PATCH.
// Entries carry applicantUserId (the person, not the application) internally;
// it is not part of the public shape. An entry that has a slot, a room and an
// interviewer is proposed unless it overlaps another entry on the applicant,
// the interviewer or the room; then both entries are conflict, each reason
// naming the other. An entry missing its slot, room or interviewer stays
// unassigned (the recheck never assigns a slot on its own).
export function recomputeEntryStatuses(entries) {
  for (const entry of entries) {
    if (entry.start && entry.room && entry.interviewerId) {
      entry.status = 'proposed';
      entry.reason = null;
    } else {
      entry.status = 'unassigned';
      if (!entry.reason) entry.reason = 'No slot assigned yet; assign one manually.';
    }
  }

  for (let i = 0; i < entries.length; i++) {
    const a = entries[i];
    if (!a.start || !a.end) continue;
    for (let j = i + 1; j < entries.length; j++) {
      const b = entries[j];
      if (!b.start || !b.end) continue;
      if (!overlaps(a, b)) continue;

      const sharedApplicant = a.applicantUserId && a.applicantUserId === b.applicantUserId;
      const sharedInterviewer = a.interviewerId && a.interviewerId === b.interviewerId;
      const sharedRoom = a.room && a.room === b.room;
      if (!sharedApplicant && !sharedInterviewer && !sharedRoom) continue;

      a.status = 'conflict';
      b.status = 'conflict';
      if (sharedApplicant) {
        a.reason = `${b.applicantName} already has an interview at ${timeRange(b)} (${b.id}).`;
        b.reason = `${a.applicantName} already has an interview at ${timeRange(a)} (${a.id}).`;
      } else if (sharedInterviewer) {
        a.reason = `${a.interviewerName} already has an interview at ${timeRange(b)} (${b.id}).`;
        b.reason = `${a.interviewerName} already has an interview at ${timeRange(a)} (${a.id}).`;
      } else {
        a.reason = `Room ${a.room} is already in use at ${timeRange(b)} (${b.id}).`;
        b.reason = `Room ${a.room} is already in use at ${timeRange(a)} (${a.id}).`;
      }
    }
  }
}

function summaryOf(entries) {
  return {
    proposed: entries.filter((entry) => entry.status === 'proposed').length,
    unassigned: entries.filter((entry) => entry.status === 'unassigned').length,
    conflict: entries.filter((entry) => entry.status === 'conflict').length,
    confirmed: entries.filter((entry) => entry.status === 'confirmed').length,
    total: entries.length,
  };
}

function publicEntry(entry) {
  return {
    id: entry.id,
    applicationId: entry.applicationId,
    applicantName: entry.applicantName,
    positionTitle: entry.positionTitle,
    interviewerId: entry.interviewerId,
    interviewerName: entry.interviewerName,
    room: entry.room,
    start: entry.start,
    end: entry.end,
    status: entry.status,
    reason: entry.reason,
  };
}

async function loadCampaignSchedule(campaignId) {
  const scheduleResult = await query(
    'SELECT state, date, window_start, window_end, slot_duration FROM schedules WHERE campaign_id = $1',
    [campaignId],
  );
  const scheduleRow = scheduleResult.rows[0];
  if (!scheduleRow) return undefined;

  const entriesResult = await query(
    `SELECT se.id, se.application_id, se.applicant_name, se.position_title,
            se.interviewer_id, se.interviewer_name, se.room, se.start_time, se.end_time,
            se.status, se.reason, a.applicant_id AS applicant_user_id
     FROM schedule_entries se
     JOIN applications a ON a.id = se.application_id
     WHERE se.campaign_id = $1
     ORDER BY se.id`,
    [campaignId],
  );

  const entries = entriesResult.rows.map((row) => ({
    id: row.id,
    applicationId: row.application_id,
    applicantName: row.applicant_name,
    positionTitle: row.position_title,
    interviewerId: row.interviewer_id,
    interviewerName: row.interviewer_name,
    room: row.room,
    start: row.start_time,
    end: row.end_time,
    status: row.status,
    reason: row.reason,
    applicantUserId: row.applicant_user_id,
  }));

  return {
    campaignId,
    state: scheduleRow.state,
    date: scheduleRow.date,
    windowStart: scheduleRow.window_start,
    windowEnd: scheduleRow.window_end,
    slotDuration: scheduleRow.slot_duration,
    entries: entries.map(publicEntry),
    summary: summaryOf(entries),
  };
}

// POST /api/campaigns/:id/schedule/generate
router.post('/api/campaigns/:id/schedule/generate', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;
    const { date, windowStart, windowEnd, slotDuration, confirm } = request.body ?? {};

    // Validate fields
    const fields = {};
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      fields.date = 'Date must be in YYYY-MM-DD format.';
    }
    if (typeof windowStart !== 'string' || !/^\d{2}:\d{2}$/.test(windowStart)) {
      fields.windowStart = 'Window start must be in HH:MM format.';
    }
    if (typeof windowEnd !== 'string' || !/^\d{2}:\d{2}$/.test(windowEnd)) {
      fields.windowEnd = 'Window end must be in HH:MM format.';
    } else if (windowStart && windowEnd && windowStart >= windowEnd) {
      fields.windowEnd = 'Window end must be after window start.';
    }
    if (![15, 20, 30].includes(slotDuration)) {
      fields.slotDuration = 'Slot duration must be 15, 20, or 30 minutes.';
    }
    if (confirm !== undefined && typeof confirm !== 'boolean') {
      fields.confirm = 'Confirm must be true or false.';
    }

    if (Object.keys(fields).length > 0) {
      throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    }

    // Check campaign exists
    const campaignResult = await query('SELECT id FROM campaigns WHERE id = $1', [campaignId]);
    if (campaignResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    // A confirmed schedule is read-only; a draft is only replaced with confirm: true.
    const existingResult = await query('SELECT state FROM schedules WHERE campaign_id = $1', [campaignId]);
    if (existingResult.rows.length > 0) {
      if (existingResult.rows[0].state === 'confirmed') {
        throw apiError(409, 'CONFLICT', 'The schedule has been confirmed and cannot be regenerated.');
      }
      if (confirm !== true) {
        throw apiError(409, 'CONFLICT', 'A draft schedule already exists; send confirm: true to replace it.');
      }
    }

    // Check campaign setup slot duration matches
    const setupResult = await query('SELECT slot_duration FROM setup_config WHERE campaign_id = $1', [campaignId]);
    if (setupResult.rows.length > 0 && setupResult.rows[0].slot_duration !== slotDuration) {
      throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', {
        slotDuration: 'Slot duration must match the campaign setup.',
      });
    }

    // Get shortlisted applications with their applicant user_id
    const applicationsResult = await query(
      `SELECT a.id, a.position_id, a.applicant_id, a.submitted_at, a.availability,
              u.name AS applicant_name, p.title AS position_title
       FROM applications a
       JOIN users u ON u.id = a.applicant_id
       JOIN positions p ON p.id = a.position_id AND p.campaign_id = a.campaign_id
       WHERE a.campaign_id = $1 AND a.status = 'shortlisted'
       ORDER BY a.submitted_at`,
      [campaignId]
    );

    // Get interview setup: slots, rooms, interviewers
    const slotsResult = await query(
      'SELECT id, start_time, end_time FROM slots WHERE campaign_id = $1 ORDER BY start_time',
      [campaignId]
    );
    const roomsResult = await query(
      'SELECT room FROM setup_rooms WHERE campaign_id = $1',
      [campaignId]
    );
    const interviewersResult = await query(
      `SELECT DISTINCT ip.user_id, u.name, ip.position_id
       FROM interviewer_positions ip
       JOIN users u ON u.id = ip.user_id
       WHERE ip.campaign_id = $1`,
      [campaignId]
    );
    const availabilityResult = await query(
      'SELECT user_id, slot_id FROM interviewer_availability WHERE campaign_id = $1',
      [campaignId]
    );

    const slots = slotsResult.rows;
    const rooms = roomsResult.rows.map((row) => row.room);

    // Build interviewer map: position -> interviewers
    const interviewersByPosition = {};
    for (const row of interviewersResult.rows) {
      if (!interviewersByPosition[row.position_id]) {
        interviewersByPosition[row.position_id] = [];
      }
      if (!interviewersByPosition[row.position_id].find(i => i.user_id === row.user_id)) {
        interviewersByPosition[row.position_id].push({ user_id: row.user_id, name: row.name });
      }
    }

    // Build interviewer availability map
    const interviewerAvailability = {};
    for (const row of availabilityResult.rows) {
      if (!interviewerAvailability[row.user_id]) {
        interviewerAvailability[row.user_id] = [];
      }
      interviewerAvailability[row.user_id].push(row.slot_id);
    }

    // Generate entries using first-fit scheduling over submittedAt order.
    // The generator keeps an interviewer and a room free per slot; an
    // applicant may land on an occupied slot, and the shared recheck marks
    // the overlapping entries as conflict (naming each other).
    const entries = [];
    const usedSlots = {}; // slotId -> { interviewers: Set, rooms: Set }

    for (const app of applicationsResult.rows) {
      const entryId = `e-${String(entries.length + 1).padStart(2, '0')}`;
      const availability = JSON.parse(app.availability || '[]');

      // Find an interviewer for this position
      const interviewers = interviewersByPosition[app.position_id] || [];
      if (interviewers.length === 0) {
        entries.push({
          id: entryId,
          applicationId: app.id,
          applicantUserId: app.applicant_id,
          applicantName: app.applicant_name,
          positionTitle: app.position_title,
          interviewerId: null,
          interviewerName: null,
          room: null,
          start: null,
          end: null,
          status: 'unassigned',
          reason: 'No interviewer covers this position.',
        });
        continue;
      }

      let assigned = false;

      // Try each interviewer for this position
      for (const interviewer of interviewers) {
        const interviewerSlots = interviewerAvailability[interviewer.user_id] || [];

        // Find common slots between applicant and interviewer
        const commonSlots = slots.filter(slot =>
          availability.includes(slot.id) && interviewerSlots.includes(slot.id)
        );

        // Try each common slot
        for (const slot of commonSlots) {
          if (!usedSlots[slot.id]) {
            usedSlots[slot.id] = { interviewers: new Set(), rooms: new Set() };
          }

          // Check if interviewer is free
          if (usedSlots[slot.id].interviewers.has(interviewer.user_id)) continue;

          // Find a free room
          let freeRoom = null;
          for (const room of rooms) {
            if (!usedSlots[slot.id].rooms.has(room)) {
              freeRoom = room;
              break;
            }
          }

          if (freeRoom) {
            // Assign this slot
            usedSlots[slot.id].interviewers.add(interviewer.user_id);
            usedSlots[slot.id].rooms.add(freeRoom);

            entries.push({
              id: entryId,
              applicationId: app.id,
              applicantUserId: app.applicant_id,
              applicantName: app.applicant_name,
              positionTitle: app.position_title,
              interviewerId: interviewer.user_id,
              interviewerName: interviewer.name,
              room: freeRoom,
              start: slot.start_time,
              end: slot.end_time,
              status: 'proposed',
              reason: null,
            });

            assigned = true;
            break;
          }
        }

        if (assigned) break;
      }

      if (!assigned) {
        // Could not assign: the interviewer is identified on the entry even
        // though no slot can be assigned.
        const interviewer = interviewers[0];
        entries.push({
          id: entryId,
          applicationId: app.id,
          applicantUserId: app.applicant_id,
          applicantName: app.applicant_name,
          positionTitle: app.position_title,
          interviewerId: interviewer.user_id,
          interviewerName: interviewer.name,
          room: null,
          start: null,
          end: null,
          status: 'unassigned',
          reason: 'No free slot matches both the applicant\'s availability and the interviewer\'s available slots.',
        });
      }
    }

    // Shared recheck: mark the overlapping entries.
    recomputeEntryStatuses(entries);

    // Save to database
    await query('DELETE FROM schedule_entries WHERE campaign_id = $1', [campaignId]);
    await query('DELETE FROM schedules WHERE campaign_id = $1', [campaignId]);

    await query(
      'INSERT INTO schedules (campaign_id, state, date, window_start, window_end, slot_duration) VALUES ($1, $2, $3, $4, $5, $6)',
      [campaignId, 'draft', date, windowStart, windowEnd, slotDuration]
    );

    for (const entry of entries) {
      await query(
        `INSERT INTO schedule_entries
         (id, campaign_id, application_id, applicant_name, position_title, interviewer_id, interviewer_name, room, start_time, end_time, status, reason)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          entry.id, campaignId, entry.applicationId, entry.applicantName, entry.positionTitle,
          entry.interviewerId, entry.interviewerName, entry.room, entry.start, entry.end,
          entry.status, entry.reason
        ]
      );
    }

    const schedule = {
      campaignId,
      state: 'draft',
      date,
      windowStart,
      windowEnd,
      slotDuration,
      entries: entries.map(publicEntry),
      summary: summaryOf(entries),
    };

    response.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
});

// GET /api/campaigns/:id/schedule
router.get('/api/campaigns/:id/schedule', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;

    // Check campaign exists
    const campaignResult = await query('SELECT id FROM campaigns WHERE id = $1', [campaignId]);
    if (campaignResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    const schedule = await loadCampaignSchedule(campaignId);
    if (!schedule) {
      throw apiError(404, 'NOT_FOUND', 'No schedule has been generated yet.');
    }

    response.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
});

// POST /api/campaigns/:id/schedule/save
router.post('/api/campaigns/:id/schedule/save', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;

    // Check campaign exists
    const campaignResult = await query('SELECT id FROM campaigns WHERE id = $1', [campaignId]);
    if (campaignResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    // No draft: 404
    const scheduleResult = await query('SELECT state FROM schedules WHERE campaign_id = $1', [campaignId]);
    if (scheduleResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', 'No draft schedule exists for this campaign.');
    }

    // Confirmed: 409
    if (scheduleResult.rows[0].state === 'confirmed') {
      throw apiError(409, 'CONFLICT', 'The schedule has been confirmed and is read-only.');
    }

    const schedule = await loadCampaignSchedule(campaignId);
    response.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
});

// POST /api/campaigns/:id/schedule/confirm
router.post('/api/campaigns/:id/schedule/confirm', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;

    // Check campaign exists
    const campaignResult = await query(
      `SELECT c.id, c.closes_at, c.status
       FROM campaigns c WHERE c.id = $1`,
      [campaignId],
    );
    if (campaignResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    // No draft: 404
    const scheduleResult = await query('SELECT state FROM schedules WHERE campaign_id = $1', [campaignId]);
    if (scheduleResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', 'No draft schedule exists for this campaign.');
    }
    if (scheduleResult.rows[0].state === 'confirmed') {
      throw apiError(409, 'CONFLICT', 'The schedule has already been confirmed.');
    }

    // Gather all failing conditions and name them in one 409.
    const problems = [];

    // Precondition 1: campaign not accepting applications
    const { isAcceptingApplications } = await import('../campaign-state.js');
    const campaign = campaignResult.rows[0];
    const { rows: campRows } = await query(
      'SELECT opens_at, closes_at, status FROM campaigns WHERE id = $1',
      [campaignId],
    );
    const campRow = campRows[0];
    const accepting = isAcceptingApplications({
      status: campRow.status,
      opensAt: campRow.opens_at,
      closesAt: campRow.closes_at,
    });
    if (accepting) {
      problems.push('the campaign is still accepting applications');
    }

    // Precondition 2: every application has a decision (none submitted)
    const submittedResult = await query(
      "SELECT id FROM applications WHERE campaign_id = $1 AND status = 'submitted'",
      [campaignId],
    );
    for (const row of submittedResult.rows) {
      problems.push(`${row.id} is still submitted`);
    }

    // Precondition 3 + 4: no Unassigned or Conflict entries
    const badEntriesResult = await query(
      `SELECT se.id, se.application_id, se.status
       FROM schedule_entries se
       WHERE se.campaign_id = $1 AND se.status IN ('unassigned', 'conflict')
       ORDER BY se.id`,
      [campaignId],
    );
    for (const row of badEntriesResult.rows) {
      const statusLabel = row.status === 'conflict' ? 'Conflict' : 'Unassigned';
      problems.push(`${row.id} (${row.application_id}) is in ${statusLabel}`);
    }

    if (problems.length > 0) {
      const message = 'Cannot confirm: ' + problems.join('; ') + '.';
      throw apiError(409, 'CONFLICT', message);
    }

    // All conditions pass: set every entry to confirmed with reason null, and
    // set the schedule state to confirmed.
    await query(
      "UPDATE schedule_entries SET status = 'confirmed', reason = NULL WHERE campaign_id = $1",
      [campaignId],
    );
    await query(
      "UPDATE schedules SET state = 'confirmed' WHERE campaign_id = $1",
      [campaignId],
    );

    const schedule = await loadCampaignSchedule(campaignId);
    response.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
});

// GET /api/campaigns/:id/schedule/export
router.get('/api/campaigns/:id/schedule/export', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;

    // Check campaign exists
    const campaignResult = await query('SELECT id FROM campaigns WHERE id = $1', [campaignId]);
    if (campaignResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
    }

    // No schedule: 404
    const scheduleResult = await query('SELECT state FROM schedules WHERE campaign_id = $1', [campaignId]);
    if (scheduleResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', 'No schedule exists for this campaign.');
    }

    const entriesResult = await query(
      `SELECT id, application_id, applicant_name, position_title,
              interviewer_name, room, start_time, end_time, status
       FROM schedule_entries
       WHERE campaign_id = $1
       ORDER BY id`,
      [campaignId],
    );

    const header = 'entryId,applicationId,applicantName,positionTitle,interviewerName,room,start,end,status';
    const rows = entriesResult.rows.map((row) => {
      const fields = [
        row.id,
        row.application_id,
        row.applicant_name,
        row.position_title,
        row.interviewer_name ?? '',
        row.room ?? '',
        row.start_time ?? '',
        row.end_time ?? '',
        row.status,
      ];
      return fields.join(',');
    });

    const csv = [header, ...rows].join('\r\n') + '\r\n';

    response.setHeader('Content-Type', 'text/csv');
    response.status(200).send(Buffer.from(csv, 'utf8'));
  } catch (error) {
    next(error);
  }
});

// PATCH /api/schedule/entries/:id
router.patch('/api/schedule/entries/:id', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const entryId = request.params.id;
    const body = request.body ?? {};

    // Unknown entry id
    const entryResult = await query(
      'SELECT * FROM schedule_entries WHERE id = $1',
      [entryId],
    );
    const stored = entryResult.rows[0];
    if (!stored) {
      throw apiError(404, 'NOT_FOUND', `Schedule entry ${entryId} was not found.`);
    }

    const campaignId = stored.campaign_id;

    const scheduleResult = await query(
      'SELECT state FROM schedules WHERE campaign_id = $1',
      [campaignId],
    );
    const scheduleRow = scheduleResult.rows[0];
    if (!scheduleRow) {
      throw apiError(404, 'NOT_FOUND', 'No schedule has been generated yet.');
    }
    if (scheduleRow.state === 'confirmed') {
      throw apiError(409, 'CONFLICT', 'The schedule has been confirmed and is read-only.');
    }

    // The application of the entry decides the position and the availability.
    const applicationResult = await query(
      'SELECT id, position_id, applicant_id, availability FROM applications WHERE id = $1',
      [stored.application_id],
    );
    const application = applicationResult.rows[0];
    if (!application) {
      throw apiError(404, 'NOT_FOUND', `Application ${stored.application_id} was not found.`);
    }

    // The interview setup of the campaign: slots, rooms, interviewer coverage.
    const slotsResult = await query(
      'SELECT id, start_time, end_time FROM slots WHERE campaign_id = $1 ORDER BY start_time',
      [campaignId],
    );
    const slots = slotsResult.rows;
    const roomsResult = await query(
      'SELECT room FROM setup_rooms WHERE campaign_id = $1',
      [campaignId],
    );
    const rooms = roomsResult.rows.map((row) => row.room);

    const fields = {};

    // interviewerId
    let interviewerId = stored.interviewer_id;
    let interviewerName = stored.interviewer_name;
    let interviewerChanged = false;
    if ('interviewerId' in body) {
      const value = body.interviewerId;
      if (value === null) {
        interviewerId = null;
        interviewerName = null;
        interviewerChanged = stored.interviewer_id !== null;
      } else if (typeof value !== 'string') {
        fields.interviewerId = 'Interviewer id must be a string or null.';
      } else {
        const interviewerResult = await query(
          `SELECT u.id, u.name
           FROM users u
           JOIN interviewer_positions ip ON ip.user_id = u.id AND ip.campaign_id = $1
           WHERE u.id = $2 AND u.role = 'interviewer' AND ip.position_id = $3`,
          [campaignId, value, application.position_id],
        );
        const interviewer = interviewerResult.rows[0];
        if (!interviewer) {
          fields.interviewerId = 'The interviewer is not assigned to the entry\'s position.';
        } else {
          interviewerId = interviewer.id;
          interviewerName = interviewer.name;
          interviewerChanged = interviewer.id !== stored.interviewer_id;
        }
      }
    }

    const currentSlot = stored.start_time
      ? slots.find((slot) => slot.start_time === stored.start_time)
      : undefined;

    // slotId
    let start = stored.start_time;
    let end = stored.end_time;
    if ('slotId' in body) {
      const value = body.slotId;
      if (value === null) {
        start = null;
        end = null;
      } else if (typeof value !== 'string') {
        fields.slotId = 'Slot id must be a string or null.';
      } else {
        const slot = slots.find((slot) => slot.id === value);
        if (!slot) {
          fields.slotId = 'The slot is not part of this campaign\'s interview setup.';
        } else {
          const applicantAvailability = JSON.parse(application.availability || '[]');
          if (!applicantAvailability.includes(value)) {
            fields.slotId = 'The slot is not in the applicant\'s availability.';
          } else if (!interviewerId) {
            fields.slotId = 'The entry has no interviewer whose availability can be checked.';
          } else {
            const availableResult = await query(
              'SELECT slot_id FROM interviewer_availability WHERE campaign_id = $1 AND user_id = $2',
              [campaignId, interviewerId],
            );
            const availableSlots = availableResult.rows.map((row) => row.slot_id);
            if (!availableSlots.includes(value)) {
              fields.slotId = 'The slot is not in the interviewer\'s available slots.';
            } else {
              start = slot.start_time;
              end = slot.end_time;
            }
          }
        }
      }
    } else if (interviewerChanged && interviewerId && currentSlot && start) {
      // The interviewer changed and the entry keeps its slot: the kept slot
      // must be one the new interviewer declared.
      const availableResult = await query(
        'SELECT slot_id FROM interviewer_availability WHERE campaign_id = $1 AND user_id = $2',
        [campaignId, interviewerId],
      );
      const availableSlots = availableResult.rows.map((row) => row.slot_id);
      if (!availableSlots.includes(currentSlot.id)) {
        fields.interviewerId = 'The interviewer is not available for the entry\'s current slot.';
      }
    }

    // room
    let room = stored.room;
    if ('room' in body) {
      const value = body.room;
      if (value === null) {
        room = null;
      } else if (typeof value !== 'string') {
        fields.room = 'Room must be a string or null.';
      } else if (!rooms.includes(value)) {
        fields.room = 'The room is not in the fixed room list.';
      } else {
        room = value;
      }
    }

    if (Object.keys(fields).length > 0) {
      throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    }

    // Persist the edit. An entry that lost its slot becomes unassigned with a
    // reason; the recheck never assigns a slot on its own.
    const nextReason = start ? stored.reason : 'No slot assigned yet; assign one manually.';
    await query(
      `UPDATE schedule_entries
       SET interviewer_id = $1, interviewer_name = $2, room = $3, start_time = $4, end_time = $5, reason = $6
       WHERE id = $7`,
      [interviewerId, interviewerName, room, start, end, nextReason, entryId],
    );

    // Recompute the statuses of every entry of this schedule.
    const allResult = await query(
      `SELECT se.id, se.application_id, se.applicant_name, se.position_title,
              se.interviewer_id, se.interviewer_name, se.room, se.start_time, se.end_time,
              se.status, se.reason, a.applicant_id AS applicant_user_id
       FROM schedule_entries se
       JOIN applications a ON a.id = se.application_id
       WHERE se.campaign_id = $1
       ORDER BY se.id`,
      [campaignId],
    );
    const entries = allResult.rows.map((row) => ({
      id: row.id,
      applicationId: row.application_id,
      applicantUserId: row.applicant_user_id,
      applicantName: row.applicant_name,
      positionTitle: row.position_title,
      interviewerId: row.interviewer_id,
      interviewerName: row.interviewer_name,
      room: row.room,
      start: row.start_time,
      end: row.end_time,
      status: row.status,
      reason: row.reason,
    }));

    recomputeEntryStatuses(entries);

    for (const entry of entries) {
      await query(
        'UPDATE schedule_entries SET status = $1, reason = $2 WHERE id = $3',
        [entry.status, entry.reason, entry.id],
      );
    }

    const schedule = await loadCampaignSchedule(campaignId);
    response.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
});

