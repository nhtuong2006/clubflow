import express from 'express';
import { query } from '../db.js';
import { authenticate, requireRole } from '../middleware.js';

function apiError(status, code, message, fields) {
  const error = new Error(message);
  error.status = status;
  error.code = code;
  error.fields = fields;
  return error;
}

export const router = express.Router();

// POST /api/campaigns/:id/schedule/generate
router.post('/api/campaigns/:id/schedule/generate', authenticate, requireRole('executive'), async (request, response, next) => {
  try {
    const campaignId = request.params.id;
    const { date, windowStart, windowEnd, slotDuration } = request.body ?? {};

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

    if (Object.keys(fields).length > 0) {
      throw apiError(400, 'VALIDATION', 'Please fix the invalid fields.', fields);
    }

    // Check campaign exists
    const campaignResult = await query('SELECT id FROM campaigns WHERE id = $1', [campaignId]);
    if (campaignResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', `Campaign ${campaignId} was not found.`);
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
    const rooms = roomsResult.rows.map(r => r.room);
    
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

    // Generate entries using first-fit scheduling
    const entries = [];
    const usedSlots = {}; // slotId -> { interviewers: Set, rooms: Set, applicants: Set }
    
    for (const app of applicationsResult.rows) {
      const entryId = `e-${String(entries.length + 1).padStart(2, '0')}`;
      const availability = JSON.parse(app.availability || '[]');
      
      // Find an interviewer for this position
      const interviewers = interviewersByPosition[app.position_id] || [];
      if (interviewers.length === 0) {
        entries.push({
          id: entryId,
          applicationId: app.id,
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

        if (commonSlots.length === 0) continue;

        // Try each common slot
        for (const slot of commonSlots) {
          if (!usedSlots[slot.id]) {
            usedSlots[slot.id] = { interviewers: new Set(), rooms: new Set(), applicants: new Set() };
          }

          // Check if interviewer is free
          if (usedSlots[slot.id].interviewers.has(interviewer.user_id)) continue;

          // Check if applicant is free (no overlapping interviews)
          if (usedSlots[slot.id].applicants.has(app.applicant_id)) continue;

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
            usedSlots[slot.id].applicants.add(app.applicant_id);

            entries.push({
              id: entryId,
              applicationId: app.id,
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
        // Could not assign
        const interviewer = interviewers[0];
        entries.push({
          id: entryId,
          applicationId: app.id,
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

    // Check for conflicts
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i];
      if (entry.status !== 'proposed') continue;

      for (let j = i + 1; j < entries.length; j++) {
        const other = entries[j];
        if (other.status !== 'proposed') continue;

        const entryStart = new Date(entry.start);
        const entryEnd = new Date(entry.end);
        const otherStart = new Date(other.start);
        const otherEnd = new Date(other.end);

        // Check for overlap (not just touching)
        const overlaps = entryStart < otherEnd && otherStart < entryEnd;

        if (overlaps) {
          // Check if same applicant
          const sameApplicant = entries.find(e => e.applicationId === entry.applicationId)?.applicantName === 
                                 entries.find(e => e.applicationId === other.applicationId)?.applicantName;
          
          // For same applicant check: get the applicant_id from applications
          const entryApp = applicationsResult.rows.find(a => a.id === entry.applicationId);
          const otherApp = applicationsResult.rows.find(a => a.id === other.applicationId);
          
          if (entryApp && otherApp && entryApp.applicant_id === otherApp.applicant_id) {
            entries[j] = {
              ...other,
              status: 'conflict',
              reason: `${entry.applicantName} already has an interview at ${entry.start.substring(11, 16)}–${entry.end.substring(11, 16)} (${entry.id}).`,
            };
            continue;
          }

          // Check if same interviewer
          if (entry.interviewerId === other.interviewerId) {
            entries[j] = {
              ...other,
              status: 'conflict',
              reason: `${entry.interviewerName} is already assigned to ${entry.id} at ${entry.start.substring(11, 16)}–${entry.end.substring(11, 16)}.`,
            };
            continue;
          }

          // Check if same room
          if (entry.room === other.room) {
            entries[j] = {
              ...other,
              status: 'conflict',
              reason: `${entry.room} is already in use at ${entry.start.substring(11, 16)}–${entry.end.substring(11, 16)} (${entry.id}).`,
            };
          }
        }
      }
    }

    // Calculate summary
    const summary = {
      proposed: entries.filter(e => e.status === 'proposed').length,
      unassigned: entries.filter(e => e.status === 'unassigned').length,
      conflict: entries.filter(e => e.status === 'conflict').length,
      confirmed: entries.filter(e => e.status === 'confirmed').length,
      total: entries.length,
    };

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
      entries,
      summary,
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

    // Get schedule
    const scheduleResult = await query(
      'SELECT state, date, window_start, window_end, slot_duration FROM schedules WHERE campaign_id = $1',
      [campaignId]
    );

    if (scheduleResult.rows.length === 0) {
      throw apiError(404, 'NOT_FOUND', 'No schedule has been generated yet.');
    }

    const scheduleRow = scheduleResult.rows[0];

    // Get entries
    const entriesResult = await query(
      `SELECT id, application_id, applicant_name, position_title, interviewer_id, interviewer_name, 
              room, start_time, end_time, status, reason
       FROM schedule_entries
       WHERE campaign_id = $1
       ORDER BY id`,
      [campaignId]
    );

    const entries = entriesResult.rows.map(row => ({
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
    }));

    const summary = {
      proposed: entries.filter(e => e.status === 'proposed').length,
      unassigned: entries.filter(e => e.status === 'unassigned').length,
      conflict: entries.filter(e => e.status === 'conflict').length,
      confirmed: entries.filter(e => e.status === 'confirmed').length,
      total: entries.length,
    };

    const schedule = {
      campaignId,
      state: scheduleRow.state,
      date: scheduleRow.date,
      windowStart: scheduleRow.window_start,
      windowEnd: scheduleRow.window_end,
      slotDuration: scheduleRow.slot_duration,
      entries,
      summary,
    };

    response.status(200).json(schedule);
  } catch (error) {
    next(error);
  }
});
