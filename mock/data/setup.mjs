// Seed data for interview setup — from 03-setup.md examples (after save).
// slotDuration=20, 3 slots (s-1 09:00-09:20, s-2 09:20-09:40, s-3 09:40-10:00),
// rooms=["Room A-101","Room B-202"],
// interviewers: u-int-content (p-content, p-design, p-events; s-1, s-2),
//               u-int-comms (p-communications; s-1, s-2, s-3)

export const seedSetup = () => ({
  campaignId: 'c-2026',
  slotDuration: 20,
  slots: [
    {
      id: 's-1',
      start: '2026-11-20T09:00:00+07:00',
      end: '2026-11-20T09:20:00+07:00'
    },
    {
      id: 's-2',
      start: '2026-11-20T09:20:00+07:00',
      end: '2026-11-20T09:40:00+07:00'
    },
    {
      id: 's-3',
      start: '2026-11-20T09:40:00+07:00',
      end: '2026-11-20T10:00:00+07:00'
    }
  ],
  rooms: ['Room A-101', 'Room B-202'],
  interviewers: [
    {
      userId: 'u-int-content',
      name: 'Content Interviewer',
      positions: ['p-content', 'p-design', 'p-events'],
      availableSlots: ['s-1', 's-2']
    },
    {
      userId: 'u-int-comms',
      name: 'Communications Interviewer',
      positions: ['p-communications'],
      availableSlots: ['s-1', 's-2', 's-3']
    }
  ]
});
