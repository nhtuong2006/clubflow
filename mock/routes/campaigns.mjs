import { state } from '../state.mjs';

const campaignFields = ['club', 'description', 'instructions', 'opensAt', 'closesAt'];

function positionHasApplications(positionId) {
  return state.applications.some((application) => application.positionId === positionId);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function validateDraft(ctx, body) {
  const fields = {};
  if (!body || Array.isArray(body) || typeof body !== 'object') {
    fields.name = 'Required.';
    return fields;
  }
  if (!isNonEmptyString(body.name) || body.name.length > 120) fields.name = 'Must be 1 to 120 characters.';
  for (const field of campaignFields) {
    if (field in body && body[field] !== null && typeof body[field] !== 'string') fields[field] = 'Must be a string.';
  }
  if ('positions' in body && !Array.isArray(body.positions)) fields.positions = 'Must be an array.';
  if (Array.isArray(body.positions)) {
    body.positions.forEach((position, index) => {
      if (!position || Array.isArray(position) || typeof position !== 'object' || !isNonEmptyString(position.id)) {
        fields[`positions[${index}].id`] = 'Required.';
      }
    });
  }
  return fields;
}

function validatePublish(campaign) {
  const fields = {};
  for (const field of ['club', 'description', 'instructions', 'opensAt', 'closesAt']) {
    if (!isNonEmptyString(campaign[field])) fields[field] = 'Required.';
  }
  if (isNonEmptyString(campaign.opensAt) && isNonEmptyString(campaign.closesAt)) {
    const opens = Date.parse(campaign.opensAt);
    const closes = Date.parse(campaign.closesAt);
    if (Number.isNaN(opens)) fields.opensAt = 'Must be a valid date-time.';
    if (Number.isNaN(closes)) fields.closesAt = 'Must be a valid date-time.';
    if (!Number.isNaN(opens) && !Number.isNaN(closes) && opens >= closes) fields.closesAt = 'Must be after the opening date.';
  }
  if (!Array.isArray(campaign.positions) || campaign.positions.length === 0) {
    fields.positions = 'Add at least one position.';
  } else {
    const ids = new Set();
    campaign.positions.forEach((position, index) => {
      for (const field of ['id', 'department', 'title', 'description', 'requirements']) {
        if (!isNonEmptyString(position?.[field])) fields[`positions[${index}].${field}`] = 'Required.';
      }
      if (!Number.isInteger(position?.quota) || position.quota <= 0) fields[`positions[${index}].quota`] = 'Must be a positive whole number.';
      if (isNonEmptyString(position?.id)) {
        if (ids.has(position.id)) fields[`positions[${index}].id`] = 'Must be unique.';
        ids.add(position.id);
      }
    });
  }
  return fields;
}

function campaignFromBody(id, body, previous = null) {
  return {
    id,
    name: body.name,
    club: body.club ?? null,
    description: body.description ?? null,
    instructions: body.instructions ?? null,
    opensAt: body.opensAt ?? null,
    closesAt: body.closesAt ?? null,
    status: previous?.status ?? 'draft',
    acceptingApplications: previous?.acceptingApplications ?? false,
    positions: (body.positions ?? []).map((position) => ({ ...position }))
  };
}

function assertPublishedChangesAllowed(ctx, previous, replacement) {
  const fields = {};
  if (replacement.name !== previous.name) fields.name = 'Cannot change a published campaign name.';
  for (const field of ['club', 'description', 'instructions', 'opensAt']) {
    if (replacement[field] !== previous[field]) fields[field] = 'Cannot change this field after publication.';
  }
  const previousPositions = new Map(previous.positions.map((position) => [position.id, position]));
  const replacementPositions = new Map(replacement.positions.map((position) => [position.id, position]));
  for (const [id, oldPosition] of previousPositions) {
    const nextPosition = replacementPositions.get(id);
    if (!nextPosition) {
      if (positionHasApplications(id)) ctx.fail(409, 'CONFLICT', `Position ${id} cannot be removed because it has applications.`);
      fields.positions = `Cannot remove position ${id}.`;
      continue;
    }
    for (const field of ['department', 'title', 'description', 'requirements']) {
      if (nextPosition[field] !== oldPosition[field]) fields[`positions.${id}.${field}`] = 'Cannot change this field after publication.';
    }
    if (nextPosition.quota < oldPosition.quota) fields[`positions.${id}.quota`] = 'Quota may only increase.';
  }
  if (Object.keys(fields).length) ctx.validation(fields, 'The campaign has invalid fields.');
}

export function registerCampaignRoutes(router) {
  router.add('GET', '/api/campaigns/current', { data: true }, async (ctx) => {
    const current = ctx.state.campaigns.items.find((campaign) => campaign.id === 'c-2026' && campaign.status === 'published');
    if (!current) ctx.fail(404, 'NOT_FOUND', 'There is no current campaign.');
    return { status: 200, body: current };
  });

  router.add('POST', '/api/campaigns', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();
    ctx.requireRole(user, 'executive');
    const fields = validateDraft(ctx, body);
    if (Object.keys(fields).length) ctx.validation(fields, 'The campaign has invalid fields.');
    const id = `c-${ctx.state.campaigns.nextId++}`;
    const campaign = campaignFromBody(id, body);
    ctx.state.campaigns.items.push(campaign);
    return { status: 201, body: campaign };
  });

  router.add('PUT', '/api/campaigns/:id', { data: true }, async (ctx) => {
    const body = await ctx.readJson();
    const user = ctx.requireUser();
    ctx.requireRole(user, 'executive');
    const previous = ctx.state.campaigns.items.find((campaign) => campaign.id === ctx.params.id);
    if (!previous) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);
    const fields = validateDraft(ctx, body);
    if (Object.keys(fields).length) ctx.validation(fields, 'The campaign has invalid fields.');
    const replacement = campaignFromBody(previous.id, body, previous);
    if (previous.status === 'published') {
      const publishFields = validatePublish(replacement);
      if (Object.keys(publishFields).length) ctx.validation(publishFields, 'The campaign has invalid fields.');
      assertPublishedChangesAllowed(ctx, previous, replacement);
    }
    const index = ctx.state.campaigns.items.indexOf(previous);
    if (previous.status === 'published' || previous.status === 'queued') {
      // Recompute acceptingApplications when closesAt changes
      if (replacement.closesAt) {
        replacement.acceptingApplications = Date.parse(replacement.closesAt) > Date.now();
      }
    }
    ctx.state.campaigns.items[index] = replacement;
    return { status: 200, body: replacement };
  });

  router.add('POST', '/api/campaigns/:id/publish', { data: true }, async (ctx) => {
    const user = ctx.requireUser();
    ctx.requireRole(user, 'executive');
    const campaign = ctx.state.campaigns.items.find((item) => item.id === ctx.params.id);
    if (!campaign) ctx.fail(404, 'NOT_FOUND', `Campaign ${ctx.params.id} was not found.`);
    const fields = validatePublish(campaign);
    if (Object.keys(fields).length) ctx.validation(fields, 'The campaign has invalid fields.');
    if (campaign.status === 'published' || campaign.status === 'queued') ctx.fail(409, 'CONFLICT', `Campaign ${campaign.id} is already ${campaign.status}.`);
    const currentActive = ctx.state.campaigns.items.some((item) => item.id !== campaign.id && item.status === 'published');
    campaign.status = currentActive ? 'queued' : 'published';
    campaign.acceptingApplications = campaign.status === 'published';
    return { status: 200, body: campaign };
  });
}
