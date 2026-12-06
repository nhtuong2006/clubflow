import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { seedApplications } from '../../../mock/data/applications.mjs';
import { BCRYPT_ROUNDS, UPLOAD_DIR } from '../config.js';

const defaultUploadDirectory = join(dirname(fileURLToPath(import.meta.url)), '..', 'uploads');
const uploadDirectory = resolve(UPLOAD_DIR || defaultUploadDirectory);
const seededPdf = Buffer.from('%PDF-1.4\n% ClubFlow seeded CV\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n');

const demoAccounts = [
  { id: 'u-exec', name: 'Executive', role: 'executive', email: 'exec@clubflow.test', password: 'exec-demo' },
  { id: 'u-studenta', name: 'Student A', role: 'applicant', email: 'studenta@clubflow.test', password: 'studenta-demo' },
  { id: 'u-studentb', name: 'Student B', role: 'applicant', email: 'studentb@clubflow.test', password: 'studentb-demo' },
  { id: 'u-int-content', name: 'Content Interviewer', role: 'interviewer', email: 'int-content@clubflow.test', password: 'int-content-demo' },
  { id: 'u-int-comms', name: 'Communications Interviewer', role: 'interviewer', email: 'int-comms@clubflow.test', password: 'int-comms-demo' }
];

const campaign = {
  id: 'c-2026',
  name: 'SAB Recruitment 2026',
  club: 'Student Activities Board (SAB)',
  description: 'Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.',
  instructions: 'complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).',
  opensAt: '2026-11-02T00:00:00+07:00',
  closesAt: '2026-11-15T00:00:00+07:00'
};

const positions = [
  [
    'p-content',
    'd-media',
    'Media & Communications',
    'Content Team Specialist',
    3,
    'Write engaging social media posts, press copy, and brainstorm thematic campaign narratives.',
    'Strong copywriting skills, familiarity with university channels, creative storytelling'
  ],
  [
    'p-events',
    'd-logistics',
    'Logistics & Planning',
    'Event Operations Coordinator',
    5,
    'Support on-ground logistics, venue booking coordination, and stage management during events.',
    'Teamwork, problem-solving under pressure, on-site event coordination experience'
  ],
  [
    'p-design',
    'd-creative',
    'Creative Arts',
    'Media & Visual Designer',
    2,
    'Produce poster designs, stage visuals, digital flyers, and assist with club event photography.',
    'Proficiency in Canva / Adobe Creative Suite, basic photography, visual design portfolio'
  ],
  [
    'p-communications',
    'd-media',
    'Media & Communications',
    'Communications Officer',
    2,
    "Write announcements, run the club's social channels and answer applicants' questions.",
    'Clear writing, reliable replies, basic social-media experience.'
  ]
];

export default async function seedCore(client) {
  const applications = seedApplications();
  await mkdir(uploadDirectory, { recursive: true });
  for (const application of applications) {
    await writeFile(join(uploadDirectory, `seed-${application.id}.pdf`), seededPdf);
  }
  const extraApplicants = applications
    .filter(({ applicantId }) => !demoAccounts.some(({ id }) => id === applicantId))
    .map(({ applicantId, applicantName, studentEmail }) => ({
      id: applicantId,
      name: applicantName,
      role: 'applicant',
      email: studentEmail
    }));
  await client.query('DELETE FROM applications WHERE campaign_id = $1', [campaign.id]);
  await client.query('DELETE FROM users WHERE id = ANY($1::text[])', [extraApplicants.map(({ id }) => id)]);
  await client.query('DELETE FROM positions WHERE campaign_id = $1', [campaign.id]);
  await client.query('DELETE FROM departments WHERE campaign_id = $1', [campaign.id]);
  await client.query('DELETE FROM campaigns WHERE id = $1', [campaign.id]);
  await client.query('DELETE FROM users WHERE id = ANY($1::text[])', [demoAccounts.map(({ id }) => id)]);
  for (const account of demoAccounts) {
    const passwordHash = await bcrypt.hash(account.password, BCRYPT_ROUNDS);
    await client.query('INSERT INTO users (id, name, role, email, password_hash) VALUES ($1, $2, $3, $4, $5)', [
      account.id,
      account.name,
      account.role,
      account.email,
      passwordHash
    ]);
  }
  for (const applicant of extraApplicants) {
    const passwordHash = await bcrypt.hash(randomBytes(32).toString('hex'), 4);
    await client.query('INSERT INTO users (id, name, role, email, password_hash) VALUES ($1, $2, $3, $4, $5)', [
      applicant.id,
      applicant.name,
      applicant.role,
      applicant.email,
      passwordHash
    ]);
  }
  await client.query('INSERT INTO campaigns (id, name, club, description, instructions, opens_at, closes_at, status) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)', [
    campaign.id,
    campaign.name,
    campaign.club,
    campaign.description,
    campaign.instructions,
    campaign.opensAt,
    campaign.closesAt,
    'published'
  ]);
  for (const [id, departmentId, departmentName] of positions) {
    await client.query('INSERT INTO departments (id, campaign_id, name) VALUES ($1, $2, $3) ON CONFLICT (id) DO NOTHING', [departmentId, campaign.id, departmentName]);
  }
  for (const [id, departmentId, _departmentName, title, quota, description, requirements] of positions) {
    await client.query('INSERT INTO positions (id, campaign_id, department_id, title, quota, description, requirements) VALUES ($1, $2, $3, $4, $5, $6, $7)', [
      id,
      campaign.id,
      departmentId,
      title,
      quota,
      description,
      requirements
    ]);
  }
  for (const application of applications) {
    await client.query(
      `INSERT INTO applications
       (id, campaign_id, position_id, applicant_id, student_id, student_email, phone, statement, availability, submitted_at, status, note, cv_filename)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
      [
        application.id,
        application.campaignId,
        application.positionId,
        application.applicantId,
        application.studentId,
        application.studentEmail,
        application.phone,
        application.statement,
        JSON.stringify(application.availability),
        application.submittedAt,
        application.status,
        application.id === 'A01' ? 'Strong copywriting portfolio; references confirmed.' : null,
        `seed-${application.id}.pdf`
      ]
    );
  }
  await client.query("SELECT setval('application_id_sequence', $1, true)", [applications.length]);
}
