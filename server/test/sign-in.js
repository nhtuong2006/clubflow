export async function signIn(api, email, password) {
  return api.post('/api/auth/login', { body: { email, password } });
}
