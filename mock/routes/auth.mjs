export function registerAuthRoutes(router) {
  router.add('POST', '/api/auth/login', { auth: true }, async (ctx) => {
    const body = await ctx.readJson();
    const fields = {};
    if (!body || Array.isArray(body) || typeof body !== 'object') {
      fields.email = 'E-mail is required.';
      fields.password = 'Password is required.';
    } else {
      if (typeof body.email !== 'string' || !/^\S+@\S+\.\S+$/.test(body.email)) fields.email = 'Enter a valid e-mail address.';
      if (typeof body.password !== 'string' || !body.password) fields.password = 'Password is required.';
    }
    if (Object.keys(fields).length) ctx.validation(fields, 'Please fix the invalid fields.');
    const user = ctx.state.auth.users.find((candidate) => candidate.email === body.email && candidate.password === body.password);
    if (!user) ctx.fail(401, 'UNAUTHENTICATED', 'Invalid e-mail or password.');
    return { status: 200, body: { token: `token-${user.id}`, user: ctx.publicUser(user) } };
  });

  router.add('GET', '/api/auth/me', { auth: true }, async (ctx) => {
    return { status: 200, body: ctx.publicUser(ctx.requireUser()) };
  });
}
