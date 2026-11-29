import { seedApplications, seedStudentUsers, seedA25 } from './data/applications.mjs';
import { seedSetup } from './data/setup.mjs';

const seedPositions = [
  {
    id: 'p-content',
    department: 'Media & Communications',
    title: 'Content Team Specialist',
    quota: 3,
    description: 'Write engaging social media posts, press copy, and brainstorm thematic campaign narratives.',
    requirements: 'Strong copywriting skills, familiarity with university channels, creative storytelling'
  },
  {
    id: 'p-events',
    department: 'Logistics & Planning',
    title: 'Event Operations Coordinator',
    quota: 5,
    description: 'Support on-ground logistics, venue booking coordination, and stage management during events.',
    requirements: 'Teamwork, problem-solving under pressure, on-site event coordination experience'
  },
  {
    id: 'p-design',
    department: 'Creative Arts',
    title: 'Media & Visual Designer',
    quota: 2,
    description: 'Produce poster designs, stage visuals, digital flyers, and assist with club event photography.',
    requirements: 'Proficiency in Canva / Adobe Creative Suite, basic photography, visual design portfolio'
  },
  {
    id: 'p-communications',
    department: 'Media & Communications',
    title: 'Communications Officer',
    quota: 2,
    description: "Write announcements, run the club's social channels and answer applicants' questions.",
    requirements: 'Clear writing, reliable replies, basic social-media experience.'
  }
];

const seedCampaign = () => ({
  id: 'c-2026',
  name: 'SAB Recruitment 2026',
  club: 'Student Activities Board (SAB)',
  description: 'Join our student community and help organize creative campus events, lead impactful multimedia storytelling, and foster campus life across university cohorts.',
  instructions: 'complete the form, submit a motivation statement (max 300 words), and attach your CV as a PDF (max 5 MB).',
  opensAt: '2026-11-02T00:00:00+07:00',
  closesAt: '2026-11-15T00:00:00+07:00',
  status: 'published',
  acceptingApplications: true,
  positions: seedPositions.map((position) => ({ ...position }))
});

const emptyCampaign = () => ({
  ...seedCampaign(),
  positions: []
});

const emptyApplication = () => {
  const application = seedApplications()[0];
  return {
    ...application,
    availability: [],
    cvData: Buffer.from('%PDF-1.4\n%%EOF\n')
  };
};

const emptySetup = () => ({
  campaignId: 'c-2026',
  slotDuration: null,
  slots: [],
  rooms: [],
  interviewers: []
});

const emptySchedule = () => ({
  campaignId: 'c-2026',
  state: 'draft',
  date: '2026-11-20',
  windowStart: '09:00',
  windowEnd: '10:00',
  slotDuration: 20,
  entries: []
});

const baseUsers = [
  { id: 'u-exec', name: 'Executive', role: 'executive', email: 'exec@clubflow.test', password: 'exec-demo' },
  { id: 'u-studenta', name: 'Student A', role: 'applicant', email: 'studenta@clubflow.test', password: 'studenta-demo' },
  { id: 'u-int-content', name: 'Content Interviewer', role: 'interviewer', email: 'int-content@clubflow.test', password: 'int-content-demo' },
  { id: 'u-int-comms', name: 'Communications Interviewer', role: 'interviewer', email: 'int-comms@clubflow.test', password: 'int-comms-demo' }
];

export const auth = { users: [...baseUsers, ...seedStudentUsers] };

export const campaigns = { items: [], nextId: 2027 };
export const applications = [];
export const setup = { data: null };
export const schedule = { data: null };
export const assessments = [];
export const notifications = [];
export let resultsPublished = false;
export const state = { auth, campaigns, applications, setup, schedule, assessments, notifications, empty: false, get resultsPublished() { return resultsPublished; }, set resultsPublished(v) { resultsPublished = v; } };

// Apply the "schedule" scenario: the state the examples of 04 and 05 create
// before Generate — A01 and A02 shortlisted, A25 (Student A / p-events,
// availability s-1 and s-3) existing and shortlisted. Nothing else changes;
// counts and statistics are derived from the rows, so they stay consistent
// (total 25, shortlisted 3, rejected 22, submitted 0, applicants 23).
function applyScenario(scenario) {
  if (scenario !== 'schedule') return;
  const a01 = applications.find((a) => a.id === 'A01');
  if (a01) a01.status = 'shortlisted';
  const a02 = applications.find((a) => a.id === 'A02');
  if (a02) a02.status = 'shortlisted';
  applications.push(seedA25());
}

export function resetState({ empty = false, scenario = null } = {}) {
  campaigns.items.splice(0, campaigns.items.length);
  applications.splice(0, applications.length);
  assessments.splice(0, assessments.length);
  notifications.splice(0, notifications.length);
  campaigns.nextId = 2027;
  setup.data = null;
  schedule.data = null;
  state.empty = empty;
  state.resultsPublished = false;
  if (empty) {
    campaigns.items.push(emptyCampaign());
    applications.push(emptyApplication());
    setup.data = emptySetup();
    schedule.data = emptySchedule();
  } else {
    campaigns.items.push(seedCampaign());
    const seeded = seedApplications();
    applications.push(...seeded);
    setup.data = seedSetup();
    applyScenario(scenario);
  }
}
