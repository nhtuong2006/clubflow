// Interview Setup routes — 03-setup.md

const VALID_ROOMS = ['Room A-101', 'Room A-102', 'Room B-201', 'Room B-202', 'Room C-301'];
const VALID_DURATIONS = [15, 20, 30];

function isValidIso(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function validateSetupBody(body, ctx) {
  const fields = {};

  if (!VALID_DURATIONS.includes(body.slotDuration)) {
    fields.slotDuration = 'Must be 15, 20, or 30.';
  }

  if (!Array.isArray(body.slots) || body.slots.length === 0) {
    fields.slots = 'Must be a non-empty array.';
  } else {
    body.slots.forEach((slot, i) => {
      if (!slot || typeof slot !== 'object') {
        fields[`slots[${i}].start`] = 'Required; must be a valid ISO 8601 date-time with offset.';
        return;
      }
      if (!isValidIso(slot.start)) {
        fields[`slots[${i}].start`] = 'Required; must be a valid ISO 8601 date-time with offset.';
      }
      if (!isValidIso(slot.end)) {
        fields[`slots[${i}].end`] = 'Required; must be a valid ISO 8601 date-time with offset.';
      } else if (isValidIso(slot.start) && Date.parse(slot.end) <= Date.parse(slot.start)) {
        fields[`slots[${i}].end`] = 'Must be after the start time.';
      }
    });
  }

  if (!Array.isArray(body.rooms) || body.rooms.length === 0) {
    fields.rooms = 'Must be a non-empty array; every entry must be one of the five fixed room names.';
  } else {
    for (const room of body.rooms) {
      if (!VALID_ROOMS.includes(room)) {
        fields.rooms = 'Must be a non-empty array; every entry must be one of the five fixed room names.';
        break;
      }
    }
  }

  if (!Array.isArray(body.interviewers)) {
    // ok, zero or more
  } else {
    // validate interviewers — userId and positions are checked after slots are assigned
  }

  return fields;
}

export function registerSetupRoutes(router) {
  router.add('GET', '/api/campaigns/:id/interview-setup', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not view interview setup.');
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);

    const saved = ctx.state.setup.data;
    if (!saved || saved.campaignId !== ctx.params.id) {
      return {
        status: 200,
        body: {
          campaignId: ctx.params.id,
          slotDuration: null,
          slots: [],
          rooms: [],
          interviewers: []
        }
      };
    }
    return { status: 200, body: saved };
  });

  router.add('PUT', '/api/campaigns/:id/interview-setup', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();
    if (user.role !== 'executive') ctx.fail(403, 'FORBIDDEN', 'You may not update interview setup.');
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);

    // 409 if schedule already confirmed
    if (ctx.state.schedule.data && ctx.state.schedule.data.state === 'confirmed') {
      ctx.fail(409, 'CONFLICT', 'The schedule has already been confirmed; the setup is locked.');
    }

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      ctx.validation({ slotDuration: 'Must be 15, 20, or 30.' }, 'The interview setup has invalid fields.');
    }

    const fields = validateSetupBody(body, ctx);

    // Validate interviewers
    const assignedSlotIds = [];
    if (!fields.slots && Array.isArray(body.slots)) {
      body.slots.forEach((_, i) => assignedSlotIds.push(`s-${i + 1}`));
    }

    if (Array.isArray(body.interviewers)) {
      body.interviewers.forEach((interviewer, i) => {
        if (!interviewer || typeof interviewer !== 'object') {
          fields[`interviewers[${i}].userId`] = 'Required; must identify an interviewer-role user.';
          return;
        }
        if (!interviewer.userId) {
          fields[`interviewers[${i}].userId`] = 'Required; must identify an interviewer-role user.';
        } else {
          const iUser = ctx.state.auth.users.find((u) => u.id === interviewer.userId);
          if (!iUser || iUser.role !== 'interviewer') {
            ctx.fail(404, 'NOT_FOUND', `User ${interviewer.userId} was not found or is not an interviewer.`);
          }
        }
        if (!Array.isArray(interviewer.positions) || interviewer.positions.length === 0) {
          fields[`interviewers[${i}].positions`] = 'Required; must be a non-empty array of position ids that exist in this campaign.';
        } else {
          for (const posId of interviewer.positions) {
            if (!campaign.positions.some((p) => p.id === posId)) {
              fields[`interviewers[${i}].positions`] = 'Required; must be a non-empty array of position ids that exist in this campaign.';
              break;
            }
          }
        }
        if (Array.isArray(interviewer.availableSlots)) {
          for (const slotId of interviewer.availableSlots) {
            if (!assignedSlotIds.includes(slotId)) {
              fields[`interviewers[${i}].availableSlots`] = 'Each id must be a slot id assigned in this same request.';
              break;
            }
          }
        }
      });
    }

    if (Object.keys(fields).length) ctx.validation(fields, 'The interview setup has invalid fields.');

    // Assign slot ids and build result
    const slots = body.slots.map((slot, i) => ({
      id: `s-${i + 1}`,
      start: slot.start,
      end: slot.end
    }));

    const slotIds = slots.map((s) => s.id);

    const interviewers = (body.interviewers || []).map((interviewer) => {
      const iUser = ctx.state.auth.users.find((u) => u.id === interviewer.userId);
      return {
        userId: interviewer.userId,
        name: iUser.name,
        positions: interviewer.positions,
        availableSlots: interviewer.availableSlots || []
      };
    });

    const saved = {
      campaignId: ctx.params.id,
      slotDuration: body.slotDuration,
      slots,
      rooms: body.rooms,
      interviewers
    };

    ctx.state.setup.data = saved;
    return { status: 200, body: saved };
  });

  router.add('GET', '/api/campaigns/:id/slots', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    if (user.role !== 'applicant' && user.role !== 'executive') {
      ctx.fail(403, 'FORBIDDEN', 'You may not view interview slots.');
    }
    const campaign = ctx.state.campaigns.items.find((c) => c.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);

    const saved = ctx.state.setup.data;
    if (!saved || saved.campaignId !== ctx.params.id) {
      return { status: 200, body: { slotDuration: null, slots: [] } };
    }
    return {
      status: 200,
      body: {
        slotDuration: saved.slotDuration,
        slots: saved.slots
      }
    };
  });
}
