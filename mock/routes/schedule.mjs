// Schedule routes — 05-schedule.md

// ------------------------------------------------------------------ helpers

function slotById(setup, slotId) {
  if (!setup) return null;
  return setup.slots.find((s) => s.id === slotId) || null;
}

function timesOverlap(start1, end1, start2, end2) {
  // touches (end == start) is not an overlap per contract
  const s1 = Date.parse(start1);
  const e1 = Date.parse(end1);
  const s2 = Date.parse(start2);
  const e2 = Date.parse(end2);
  return s1 < e2 && s2 < e1;
}

function formatTimeRange(start, end) {
  // e.g. "09:00–09:20"
  const startT = start.slice(11, 16);
  const endT = end.slice(11, 16);
  return `${startT}–${endT}`;
}

/**
 * Recompute statuses for all entries in the schedule.
 * An entry with no slot/room stays unassigned unless it was given a slot.
 * Conflicts are computed after all slots are determined.
 */
function recomputeStatuses(entries, applicationsMap) {
  // First pass: determine which entries have time slots
  // An entry is unassigned if it has no start/end
  // An entry is a conflict if it shares applicant/interviewer/room+time with another

  // Build the list of entries with assigned times for conflict checking
  const timed = entries.filter((e) => e.start && e.end && e.interviewerId && e.room);

  // Check conflicts
  const conflictReasons = new Map(); // entryId -> reason

  for (let i = 0; i < timed.length; i++) {
    for (let j = i + 1; j < timed.length; j++) {
      const a = timed[i];
      const b = timed[j];
      if (!timesOverlap(a.start, a.end, b.start, b.end)) continue;

      // Check if they share applicant, interviewer, or room
      const appA = applicationsMap.get(a.applicationId);
      const appB = applicationsMap.get(b.applicationId);

      if (appA && appB && appA.applicantId === appB.applicantId) {
        const timeRange = formatTimeRange(a.start, a.end);
        const reason = `${a.applicantName} already has an interview at ${timeRange} (${a.id}).`;
        // Mark b as conflict (a gets priority in first-fit order)
        if (!conflictReasons.has(b.id)) conflictReasons.set(b.id, reason);
      } else if (a.interviewerId && a.interviewerId === b.interviewerId) {
        const timeRange = formatTimeRange(a.start, a.end);
        const reason = `Interviewer ${a.interviewerName} is already scheduled at ${timeRange} (${a.id}).`;
        if (!conflictReasons.has(b.id)) conflictReasons.set(b.id, reason);
      } else if (a.room && a.room === b.room) {
        const timeRange = formatTimeRange(a.start, a.end);
        const reason = `Room ${a.room} is already in use at ${timeRange} (${a.id}).`;
        if (!conflictReasons.has(b.id)) conflictReasons.set(b.id, reason);
      }
    }
  }

  // Update statuses
  for (const entry of entries) {
    if (!entry.start || !entry.end || !entry.interviewerId || !entry.room) {
      entry.status = 'unassigned';
      if (!entry.reason) {
        entry.reason = 'No slot assigned yet; assign one manually.';
      }
    } else if (conflictReasons.has(entry.id)) {
      entry.status = 'conflict';
      entry.reason = conflictReasons.get(entry.id);
    } else {
      entry.status = 'proposed';
      entry.reason = null;
    }
  }
}

function computeSummary(entries) {
  const proposed = entries.filter((e) => e.status === 'proposed').length;
  const unassigned = entries.filter((e) => e.status === 'unassigned').length;
  const conflict = entries.filter((e) => e.status === 'conflict').length;
  const confirmed = entries.filter((e) => e.status === 'confirmed').length;
  return { proposed, unassigned, conflict, confirmed, total: entries.length };
}

function scheduleResponse(sched) {
  return {
    campaignId: sched.campaignId,
    state: sched.state,
    date: sched.date,
    windowStart: sched.windowStart,
    windowEnd: sched.windowEnd,
    slotDuration: sched.slotDuration,
    entries: sched.entries,
    summary: computeSummary(sched.entries)
  };
}

function csvEscape(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * First-fit scheduling algorithm for shortlisted applications.
 * Orders applications by submittedAt ascending, then assigns slots.
 */
function generateSchedule(campaignId, date, windowStart, windowEnd, slotDuration, setup, shortlistedApps) {
  const entries = [];
  let entryCounter = 1;

  // Sort by submittedAt ascending
  const sorted = [...shortlistedApps].sort((a, b) => {
    const ta = Date.parse(a.submittedAt);
    const tb = Date.parse(b.submittedAt);
    return ta - tb;
  });

  // Track usage: slot+interviewer, slot+room.
  // We do NOT block same-applicant reuse during first-fit; the conflict
  // checker in recomputeStatuses will mark the later entry as "conflict"
  // (BR-10/BR-11), which is what the contract example requires.
  const usedInterviewerSlots = new Set(); // `slotId:interviewerId`
  const usedRoomSlots = new Set();        // `slotId:roomId`

  for (const app of sorted) {
    const entryId = `e-${String(entryCounter++).padStart(2, '0')}`;

    // Find interviewer(s) covering this position
    const matchingInterviewers = setup.interviewers.filter(
      (iv) => iv.positions.includes(app.positionId)
    );

    if (matchingInterviewers.length === 0) {
      // No interviewer covers this position
      entries.push({
        id: entryId,
        applicationId: app.id,
        applicantName: app.applicantName,
        positionTitle: app.positionTitle,
        interviewerId: null,
        interviewerName: null,
        room: null,
        start: null,
        end: null,
        status: 'unassigned',
        reason: 'No interviewer covers this position.'
      });
      continue;
    }

    // Try to find a valid slot for each interviewer in order
    let assigned = false;
    let assignedInterviewer = null;

    for (const interviewer of matchingInterviewers) {
      // Intersect: applicant availability ∩ interviewer availableSlots
      const candidateSlots = setup.slots.filter(
        (s) =>
          app.availability.includes(s.id) &&
          interviewer.availableSlots.includes(s.id)
      );

      // Try each candidate slot
      for (const slot of candidateSlots) {
        const ivKey = `${slot.id}:${interviewer.userId}`;

        if (usedInterviewerSlots.has(ivKey)) continue;

        // Find a free room for this slot
        const freeRoom = setup.rooms.find(
          (room) => !usedRoomSlots.has(`${slot.id}:${room}`)
        );
        if (!freeRoom) continue;

        // Assign this slot
        usedInterviewerSlots.add(ivKey);
        usedRoomSlots.add(`${slot.id}:${freeRoom}`);

        entries.push({
          id: entryId,
          applicationId: app.id,
          applicantName: app.applicantName,
          positionTitle: app.positionTitle,
          interviewerId: interviewer.userId,
          interviewerName: interviewer.name,
          room: freeRoom,
          start: slot.start,
          end: slot.end,
          status: 'proposed',
          reason: null
        });
        assigned = true;
        assignedInterviewer = interviewer;
        break;
      }
      if (assigned) break;
      // Record which interviewer was tried (use the first one) for unassigned reason
      if (!assignedInterviewer) assignedInterviewer = interviewer;
    }

    if (!assigned) {
      // Determine reason: does the intersection of availabilities have any slots at all?
      const firstIv = matchingInterviewers[0];
      const intersection = setup.slots.filter(
        (s) => app.availability.includes(s.id) && firstIv.availableSlots.includes(s.id)
      );

      let reason;
      if (intersection.length === 0) {
        reason = 'No free slot matches both the applicant\'s availability and the interviewer\'s available slots.';
      } else {
        // All intersecting slots are occupied
        reason = 'No free slot matches both the applicant\'s availability and the interviewer\'s available slots.';
      }

      entries.push({
        id: entryId,
        applicationId: app.id,
        applicantName: app.applicantName,
        positionTitle: app.positionTitle,
        interviewerId: firstIv.userId,
        interviewerName: firstIv.name,
        room: null,
        start: null,
        end: null,
        status: 'unassigned',
        reason
      });
    }
  }

  // Now check for conflicts among all entries (including those just generated)
  // Build a map of applicationId -> app for conflict checking
  const appMap = new Map(shortlistedApps.map((a) => [a.id, a]));

  // After first-fit, check if any entry got a slot that conflicts with another
  // (This should not normally happen in first-fit, but re-run full conflict check)
  const applicationsMap = new Map(shortlistedApps.map((a) => [a.id, a]));
  recomputeStatuses(entries, applicationsMap);

  return entries;
}

export function registerScheduleRoutes(router) {
  // POST /api/campaigns/:id/schedule/generate
  router.add('POST', '/api/campaigns/:id/schedule/generate', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not generate a schedule.');
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);

    // 409 if already confirmed
    if (ctx.state.schedule.data && ctx.state.schedule.data.state === 'confirmed') {
      ctx.fail(409, 'CONFLICT', 'The schedule has been confirmed and is read-only.');
    }

    // 409 if draft exists and confirm not sent
    if (ctx.state.schedule.data && ctx.state.schedule.data.state === 'draft') {
      if (!body.confirm) {
        ctx.fail(409, 'CONFLICT', 'A draft already exists. Send confirm: true to replace it.');
      }
    }

    // Validate fields
    const fields = {};
    if (!body.date || !/^\d{4}-\d{2}-\d{2}$/.test(body.date)) fields.date = 'Must be a calendar day in YYYY-MM-DD format.';
    if (!body.windowStart || !/^\d{2}:\d{2}$/.test(body.windowStart)) fields.windowStart = 'Must be in HH:MM format.';
    if (!body.windowEnd || !/^\d{2}:\d{2}$/.test(body.windowEnd)) {
      fields.windowEnd = 'Must be in HH:MM format.';
    } else if (body.windowStart && body.windowEnd <= body.windowStart) {
      fields.windowEnd = 'Must be after windowStart.';
    }
    if (!body.slotDuration || ![15, 20, 30].includes(body.slotDuration)) {
      fields.slotDuration = 'Must be 15, 20, or 30.';
    } else {
      const setup = ctx.state.setup.data;
      if (setup && setup.slotDuration !== body.slotDuration) {
        fields.slotDuration = `Must match the campaign's saved interview-setup value (${setup.slotDuration}).`;
      }
    }
    if (Object.keys(fields).length) ctx.validation(fields, 'The schedule request has invalid fields.');

    const setup = ctx.state.setup.data;
    if (!setup || setup.campaignId !== ctx.params.id) {
      ctx.fail(404, 'NOT_FOUND', 'No interview setup has been saved for this campaign.');
    }

    // Get shortlisted applications
    const shortlisted = ctx.state.applications.filter(
      (a) => a.campaignId === ctx.params.id && a.status === 'shortlisted'
    );

    const entries = generateSchedule(
      ctx.params.id,
      body.date,
      body.windowStart,
      body.windowEnd,
      body.slotDuration,
      setup,
      shortlisted
    );

    const sched = {
      campaignId: ctx.params.id,
      state: 'draft',
      date: body.date,
      windowStart: body.windowStart,
      windowEnd: body.windowEnd,
      slotDuration: body.slotDuration,
      entries
    };

    ctx.state.schedule.data = sched;
    return { status: 200, body: scheduleResponse(sched) };
  });

  // GET /api/campaigns/:id/schedule
  router.add('GET', '/api/campaigns/:id/schedule', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not view the schedule.');
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);
    if (!ctx.state.schedule.data || ctx.state.schedule.data.campaignId !== ctx.params.id) {
      ctx.fail(404, 'NOT_FOUND', 'No schedule has been generated yet.');
    }
    return { status: 200, body: scheduleResponse(ctx.state.schedule.data) };
  });

  // PATCH /api/schedule/entries/:id
  router.add('PATCH', '/api/schedule/entries/:id', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not edit schedule entries.');

    const sched = ctx.state.schedule.data;
    if (!sched) ctx.fail(404, 'NOT_FOUND', `Schedule entry ${ctx.params.id} was not found.`);
    if (sched.state === 'confirmed') ctx.fail(409, 'CONFLICT', 'The schedule has been confirmed and is read-only.');

    const entry = sched.entries.find((e) => e.id === ctx.params.id);
    if (!entry) ctx.fail(404, 'NOT_FOUND', `Schedule entry ${ctx.params.id} was not found.`);

    const setup = ctx.state.setup.data;
    const app = ctx.state.applications.find((a) => a.id === entry.applicationId);
    const fields = {};

    // Validate interviewerId if provided
    if ('interviewerId' in body) {
      if (body.interviewerId !== null) {
        const iUser = ctx.state.auth.users.find((u) => u.id === body.interviewerId && u.role === 'interviewer');
        if (!iUser) {
          fields.interviewerId = 'Must identify an interviewer-role user who covers this position.';
        } else {
          const ivSetup = setup && setup.interviewers.find((iv) => iv.userId === body.interviewerId);
          if (!ivSetup || !ivSetup.positions.includes(entry.positionId || (app && app.positionId))) {
            fields.interviewerId = 'Must identify an interviewer-role user who covers this position.';
          }
        }
      }
    }

    // Validate slotId if provided
    if ('slotId' in body) {
      if (body.slotId !== null) {
        const slot = slotById(setup, body.slotId);
        if (!slot) {
          fields.slotId = 'Must be a slot id from the campaign\'s interview setup.';
        } else {
          // Check both parties' availability
          const effectiveInterviewerId = 'interviewerId' in body ? body.interviewerId : entry.interviewerId;
          const ivSetup = setup && effectiveInterviewerId && setup.interviewers.find((iv) => iv.userId === effectiveInterviewerId);

          const appAvailability = app ? app.availability : [];
          const ivSlots = ivSetup ? ivSetup.availableSlots : [];

          if (!appAvailability.includes(body.slotId)) {
            fields.slotId = 'The slot is not in the applicant\'s availability.';
          } else if (effectiveInterviewerId && ivSetup && !ivSlots.includes(body.slotId)) {
            fields.slotId = 'The slot is not in the interviewer\'s available slots.';
          }
        }
      }
    }

    // Validate room if provided
    const VALID_ROOMS = ['Room A-101', 'Room A-102', 'Room B-201', 'Room B-202', 'Room C-301'];
    if ('room' in body && body.room !== null) {
      if (!VALID_ROOMS.includes(body.room)) {
        fields.room = 'Must be one of the fixed room names.';
      }
    }

    if (Object.keys(fields).length) ctx.validation(fields, 'The schedule entry has invalid fields.');

    // Apply changes
    if ('interviewerId' in body) {
      entry.interviewerId = body.interviewerId;
      if (body.interviewerId === null) {
        entry.interviewerName = null;
      } else {
        const iUser = ctx.state.auth.users.find((u) => u.id === body.interviewerId);
        entry.interviewerName = iUser ? iUser.name : null;
      }
    }

    if ('slotId' in body) {
      if (body.slotId === null) {
        entry.start = null;
        entry.end = null;
        entry.reason = 'No slot assigned yet; assign one manually.';
      } else {
        const slot = slotById(setup, body.slotId);
        entry.start = slot.start;
        entry.end = slot.end;
        entry.reason = null;
      }
    }

    if ('room' in body) {
      entry.room = body.room;
    }

    // Recompute statuses for all entries
    const appMap = new Map(ctx.state.applications.map((a) => [a.id, a]));
    recomputeStatuses(sched.entries, appMap);

    return { status: 200, body: scheduleResponse(sched) };
  });

  // POST /api/campaigns/:id/schedule/save
  router.add('POST', '/api/campaigns/:id/schedule/save', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not save the schedule.');
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);
    if (!ctx.state.schedule.data || ctx.state.schedule.data.campaignId !== ctx.params.id) {
      ctx.fail(404, 'NOT_FOUND', 'No draft exists.');
    }
    if (ctx.state.schedule.data.state === 'confirmed') {
      ctx.fail(409, 'CONFLICT', 'The schedule has been confirmed; nothing to save.');
    }
    return { status: 200, body: scheduleResponse(ctx.state.schedule.data) };
  });

  // GET /api/campaigns/:id/schedule/export
  router.add('GET', '/api/campaigns/:id/schedule/export', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not export the schedule.');
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);
    if (!ctx.state.schedule.data || ctx.state.schedule.data.campaignId !== ctx.params.id) {
      ctx.fail(404, 'NOT_FOUND', 'No schedule exists.');
    }
    const sched = ctx.state.schedule.data;
    const header = 'entryId,applicationId,applicantName,positionTitle,interviewerName,room,start,end,status';
    const rows = sched.entries.map((e) =>
      [e.id, e.applicationId, e.applicantName, e.positionTitle, e.interviewerName, e.room, e.start, e.end, e.status]
        .map(csvEscape)
        .join(',')
    );
    const csv = [header, ...rows].join('\r\n');
    return { status: 200, body: csv, csv: true };
  });

  // POST /api/campaigns/:id/schedule/confirm
  router.add('POST', '/api/campaigns/:id/schedule/confirm', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not confirm the schedule.');
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);
    if (!ctx.state.schedule.data || ctx.state.schedule.data.campaignId !== ctx.params.id) {
      ctx.fail(404, 'NOT_FOUND', 'No draft exists.');
    }

    const sched = ctx.state.schedule.data;

    // Check preconditions, collect all failures
    const blockers = [];

    // 1. Campaign must not be accepting applications
    if (campaign.acceptingApplications) {
      blockers.push('the campaign is still accepting applications');
    }

    // 2. No submitted applications
    const submitted = ctx.state.applications.filter(
      (a) => a.campaignId === ctx.params.id && a.status === 'submitted'
    );
    for (const app of submitted) {
      blockers.push(`${app.id} (${app.applicantName}) is still submitted`);
    }

    // 3. Every shortlisted app has exactly one entry
    const shortlisted = ctx.state.applications.filter(
      (a) => a.campaignId === ctx.params.id && a.status === 'shortlisted'
    );
    for (const app of shortlisted) {
      const hasEntry = sched.entries.some((e) => e.applicationId === app.id);
      if (!hasEntry) {
        blockers.push(`${app.id} (${app.applicantName}) has no schedule entry`);
      }
    }

    // 4. No unassigned or conflict entries
    for (const entry of sched.entries) {
      if (entry.status === 'conflict') {
        blockers.push(`${entry.id} (${entry.applicationId}) is in Conflict`);
      } else if (entry.status === 'unassigned') {
        blockers.push(`${entry.id} (${entry.applicationId}) is Unassigned`);
      }
    }

    if (blockers.length > 0) {
      ctx.fail(409, 'CONFLICT', `Cannot confirm: ${blockers.join('; ')}.`);
    }

    // All good — confirm
    sched.state = 'confirmed';
    for (const entry of sched.entries) {
      entry.status = 'confirmed';
      entry.reason = null;
    }

    // Populate interview field on each shortlisted application
    for (const entry of sched.entries) {
      const app = ctx.state.applications.find((a) => a.id === entry.applicationId);
      if (app) {
        app.interview = { start: entry.start, end: entry.end, room: entry.room };
      }
    }

    return { status: 200, body: scheduleResponse(sched) };
  });

  // GET /api/interviews/mine — Interviewer only
  router.add('GET', '/api/interviews/mine', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'interviewer') ctx.fail(403, 'FORBIDDEN', 'You may not view this resource.');

    const sched = ctx.state.schedule.data;
    if (!sched || sched.state !== 'confirmed') {
      return { status: 200, body: { items: [] } };
    }

    const myEntries = sched.entries
      .filter((e) => e.interviewerId === user.id)
      .sort((a, b) => {
        const ta = Date.parse(a.start);
        const tb = Date.parse(b.start);
        return ta - tb;
      });

    return {
      status: 200,
      body: {
        items: myEntries.map((e) => {
          const assessment = (ctx.state.assessments || []).find((a) => a.interviewId === e.id) || null;
          return {
            id: e.id,
            applicationId: e.applicationId,
            applicantName: e.applicantName,
            positionTitle: e.positionTitle,
            room: e.room,
            start: e.start,
            end: e.end,
            assessment
          };
        })
      }
    };
  });
}
