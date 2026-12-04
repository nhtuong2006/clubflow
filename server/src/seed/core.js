import bcrypt from 'bcryptjs';

const demoAccounts = [
  { id: 'u-exec', name: 'Executive', role: 'executive', email: 'exec@clubflow.test', password: 'exec-demo' },
  { id: 'u-studenta', name: 'Student A', role: 'applicant', email: 'studenta@clubflow.test', password: 'studenta-demo' },
  { id: 'u-studentb', name: 'Student B', role: 'applicant', email: 'studentb@clubflow.test', password: 'studentb-demo' },
  { id: 'u-int-content', name: 'Content Interviewer', role: 'interviewer', email: 'int-content@clubflow.test', password: 'int-content-demo' },
  { id: 'u-int-comms', name: 'Communications Interviewer', role: 'interviewer', email: 'int-comms@clubflow.test', password: 'int-comms-demo' },
];

const campaign = {
  id: 'c-2026',
  name: 'SAB Recruitment 2026',
  club: 'Student Activities Board (SAB)',
  description: 'Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.',
  instructions: 'complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).',
  opensAt: '2026-11-02T00:00:00+07:00',
  closesAt: '2026-11-15T00:00:00+07:00',
};

const positions = [
  ['p-content', 'd-media', 'Media & Communications', 'Content Team Specialist', 3, 'Write engaging social media posts, press copy, and brainstorm thematic campaign narratives.', 'Strong copywriting skills, familiarity with university channels, creative storytelling'],
  ['p-events', 'd-logistics', 'Logistics & Planning', 'Event Operations Coordinator', 5, 'Support on-ground logistics, venue booking coordination, and stage management during events.', 'Teamwork, problem-solving under pressure, on-site event coordination experience'],
  ['p-design', 'd-creative', 'Creative Arts', 'Media & Visual Designer', 2, 'Produce poster designs, stage visuals, digital flyers, and assist with club event photography.', 'Proficiency in Canva / Adobe Creative Suite, basic photography, visual design portfolio'],
  ['p-communications', 'd-media', 'Media & Communications', 'Communications Officer', 2, "Write announcements, run the club's social channels and answer applicants' questions.", 'Clear writing, reliable replies, basic social-media experience.'],
];

export default async function seedCore(client) {
  await client.query('DELETE FROM positions WHERE campaign_id = $1', [campaign.id]);
  await client.query('DELETE FROM departments WHERE campaign_id = $1', [campaign.id]);
  await client.query('DELETE FROM campaigns WHERE id = $1', [campaign.id]);
  await client.query('DELETE FROM users WHERE id = ANY($1::text[])', [demoAccounts.map(({ id }) => id)]);
  for (const account of demoAccounts) {
    const passwordHash = await bcrypt.hash(account.password, 12);
    await client.query(
      'INSERT INTO users (id, name, role, email, password_hash) VALUES ($1, $2, $3, $4, $5)',
      [account.id, account.name, account.role, account.email, passwordHash],
    );
  }
  await client.query(
    'INSERT INTO campaigns (id, name, club, description, instructions, opens_at, closes_at, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
    [campaign.id, campaign.name, campaign.club, campaign.description, campaign.instructions, campaign.opensAt, campaign.closesAt, 'published'],
  );
  for (const [id, departmentId, departmentName] of positions) {
    await client.query(
      'INSERT INTO departments (id, campaign_id, name) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING',
      [departmentId, campaign.id, departmentName],
    );
  }
  for (const [id, departmentId, _departmentName, title, quota, description, requirements] of positions) {
    await client.query(
      'INSERT INTO positions (id, campaign_id, department_id, title, quota, description, requirements) VALUES ($1, $2, $3, $4, $5, $6, $7)',
      [id, campaign.id, departmentId, title, quota, description, requirements],
    );
  }
}
