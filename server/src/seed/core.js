import bcrypt from 'bcryptjs';

const demoAccounts = [
  { id: 'u-exec', name: 'Executive', role: 'executive', email: 'exec@clubflow.test', password: 'exec-demo' },
  { id: 'u-studenta', name: 'Student A', role: 'applicant', email: 'studenta@clubflow.test', password: 'studenta-demo' },
  { id: 'u-studentb', name: 'Student B', role: 'applicant', email: 'studentb@clubflow.test', password: 'studentb-demo' },
  { id: 'u-int-content', name: 'Content Interviewer', role: 'interviewer', email: 'int-content@clubflow.test', password: 'int-content-demo' },
  { id: 'u-int-comms', name: 'Communications Interviewer', role: 'interviewer', email: 'int-comms@clubflow.test', password: 'int-comms-demo' },
];

export default async function seedCore(client) {
  await client.query('DELETE FROM users WHERE id = ANY($1::text[])', [demoAccounts.map(({ id }) => id)]);
  for (const account of demoAccounts) {
    const passwordHash = await bcrypt.hash(account.password, 12);
    await client.query(
      'INSERT INTO users (id, name, role, email, password_hash) VALUES ($1, $2, $3, $4, $5)',
      [account.id, account.name, account.role, account.email, passwordHash],
    );
  }
}
