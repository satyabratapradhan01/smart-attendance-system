import {
  BarChart3,
  Briefcase,
  Building2,
  GraduationCap,
  Layers,
  LayoutDashboard,
  QrCode,
  UserCheck,
} from 'lucide-react'

export const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
}

export const NAV_LINKS = [
  { href: '#about', label: 'About' },
  { href: '#features', label: 'Features' },
  { href: '#lifecycle', label: 'How It Works' },
  { href: '#roles', label: 'Roles' },
  { href: '#faq', label: 'FAQ' },
]

export const PLATFORM_FEATURES = [
  {
    num: '01',
    icon: GraduationCap,
    title: 'Student / Learner Management',
    description: 'Manage the complete learner lifecycle from registration to training completion.',
    bullets: ['Registration & enrollment', 'Course & batch allocation', 'Progress & enrollment history'],
  },
  {
    num: '02',
    icon: QrCode,
    title: 'Attendance Management',
    description: 'Maintain accurate attendance records and monitor learner participation.',
    bullets: ['15s QR & trainer marking', 'Attendance % calculation', 'Daily & monthly Excel reports'],
  },
  {
    num: '03',
    icon: UserCheck,
    title: 'Staff Management',
    description: 'Organize and manage staff information and responsibilities across training centres.',
    bullets: ['Trainer & employee records', 'Role & responsibility setup', 'Centre staff allocation'],
  },
  {
    num: '04',
    icon: Layers,
    title: 'Training & Batch Management',
    description: 'Organize training programs, courses and batches through a centralized system.',
    bullets: ['Program & batch creation', 'Trainer & learner allocation', 'Duration & progress tracking'],
  },
  {
    num: '05',
    icon: Briefcase,
    title: 'Placement Management',
    description: 'Track learner employment journeys and support placement-related activities.',
    bullets: ['Employer & job tracking', 'Interview & selection status', 'Employment outcome reports'],
  },
  {
    num: '06',
    icon: BarChart3,
    title: 'Reports & Analytics',
    description: 'Convert operational data into meaningful insights for better decision-making.',
    bullets: ['Batch & centre performance', 'Attendance % analysis', 'Data-driven dashboards'],
  },
  {
    num: '07',
    icon: LayoutDashboard,
    title: 'Admin Dashboard',
    description: 'Provide administrators with a centralized view of organizational activities.',
    bullets: ['Learner & staff statistics', 'Active batches & programs', 'Centralized administration'],
  },
  {
    num: '08',
    icon: Building2,
    title: 'Centre Management',
    description: 'Manage multiple training centres and monitor their operational activities.',
    bullets: ['Multi-centre registration', 'Centre-wise learner tracking', 'Centre performance reports'],
  },
]

export const LIFECYCLE_STEPS = [
  {
    num: '01',
    title: 'Learner Registration',
    desc: 'Register learners and maintain their personal, educational and enrollment information.',
    cta: 'Onboard learners',
  },
  {
    num: '02',
    title: 'Training Allocation',
    desc: 'Assign learners to relevant courses, training programs and batches.',
    cta: 'Assign cohorts',
  },
  {
    num: '03',
    title: 'Training & Attendance',
    desc: 'Trainers manage daily attendance with 15s rotating QR codes and monitor participation.',
    cta: 'Launch live QR',
  },
  {
    num: '04',
    title: 'Performance Monitoring',
    desc: 'Administrators and centre managers monitor attendance, batch performance and operations.',
    cta: 'View analytics',
  },
  {
    num: '05',
    title: 'Placement Tracking',
    desc: 'Maintain employment-related records and track learner placement outcomes.',
    cta: 'Track outcomes',
  },
  {
    num: '06',
    title: 'Reports & Insights',
    desc: 'Generate comprehensive reports across learners, batches, staff and training centres.',
    cta: 'Export reports',
  },
] as const

export const INSIGHT_QUERIES = [
  {
    id: 'defaulters',
    chip: 'Who is below 75%?',
    prompt: 'Which learners are below 75% attendance across centres?',
    badge: '3 LEARNERS FLAGGED',
    header: 'Attendance & performance alerts',
    rows: [
      { name: 'Kiran Das', batch: 'Main Centre • Batch CS-3A', note: 'Missed 3 sessions', value: '68%', tone: 'bg-amber-50 text-amber-700' },
      { name: 'Neha Roy', batch: 'Main Centre • Batch CS-3B', note: 'Device reset approved', value: '71%', tone: 'bg-amber-50 text-amber-700' },
      { name: 'Arjun Nair', batch: 'Main Centre • Batch IT-4A', note: '2 late check-ins', value: '72%', tone: 'bg-rose-50 text-rose-700' },
    ],
  },
  {
    id: 'live-checkins',
    chip: "Show today's batch check-ins",
    prompt: "Show today's live QR attendance stream",
    badge: '38 VERIFIED',
    header: 'CS301 • Live SSE Check-ins',
    rows: [
      { name: 'Aarav Sharma', batch: 'CS-3A • Roll CS26001', note: 'QR_SCAN • 09:01 AM', value: 'PRESENT', tone: 'bg-emerald-50 text-emerald-700' },
      { name: 'Maya Patel', batch: 'CS-3A • Roll CS26002', note: 'QR_SCAN • 09:02 AM', value: 'PRESENT', tone: 'bg-emerald-50 text-emerald-700' },
      { name: 'Rohan Verma', batch: 'CS-3A • Roll CS26003', note: 'QR_SCAN • 09:14 AM', value: 'LATE', tone: 'bg-amber-50 text-amber-700' },
    ],
  },
  {
    id: 'placements',
    chip: 'Placement-ready cohorts',
    prompt: 'Review training completion & placement readiness',
    badge: 'COHORT TRACKING',
    header: 'Placement & completion pipeline',
    rows: [
      { name: 'Sanya Kapoor', batch: 'Full-Stack Web • 96% Att.', note: 'Interview Scheduled', value: 'READY', tone: 'bg-emerald-50 text-emerald-700' },
      { name: 'Vikram Joshi', batch: 'Cloud & SQL • 91% Att.', note: 'Offer Confirmed', value: 'PLACED', tone: 'bg-indigo-50 text-indigo-700' },
      { name: 'Priya Menon', batch: 'Data Analytics • 94% Att.', note: 'Employer Shortlist', value: 'READY', tone: 'bg-emerald-50 text-emerald-700' },
    ],
  },
] as const

export const ROLE_CARDS = [
  {
    role: 'System Administrator',
    badge: 'SYSTEM',
    description:
      'Manage system-wide operations, users, permissions, training centres and administrative settings.',
    tags: ['#users', '#centres', '#analytics'],
    highlight: 'FULL ACCESS',
  },
  {
    role: 'Centre Manager',
    badge: 'CENTRE',
    description:
      'Monitor centre activities, learners, trainers, batches and centre-level performance.',
    tags: ['#batches', '#centrereports'],
  },
  {
    role: 'Trainer',
    badge: 'FACULTY',
    description:
      'Manage assigned batches, launch 15s live QR attendance sessions and monitor learner progress.',
    tags: ['#liveqr', '#sse'],
  },
  {
    role: 'Learner',
    badge: 'STUDENT',
    description:
      'Access personal information, training details, attendance history and progress information.',
    tags: ['#scanqr', '#progress'],
  },
]

export const WHY_GROW_PILLARS = [
  {
    title: 'Centralized Management',
    desc: 'Manage essential skill development operations through one unified platform.',
  },
  {
    title: 'Improved Transparency',
    desc: 'Maintain organized records and improve visibility into training activities.',
  },
  {
    title: 'Efficient Operations',
    desc: 'Reduce repetitive administrative work and simplify everyday processes.',
  },
  {
    title: 'Data-Driven Decisions',
    desc: 'Use reports and analytics to understand performance and spot opportunities.',
  },
  {
    title: 'Multi-Centre Coordination',
    desc: 'Manage multiple training centres through a centralized management system.',
  },
  {
    title: 'Better Learner Tracking',
    desc: 'Monitor enrollment, attendance, training progress and placement records.',
  },
]

export const FAQS = [
  {
    q: 'What is GROW?',
    a: 'GROW is an integrated Skill Development Management Platform designed to streamline institutional operations, simplify training management, and provide real-time visibility from learner enrollment to placement tracking.',
  },
  {
    q: 'How does the Smart QR Attendance module work?',
    a: 'Trainers start a live session and project an HMAC-SHA256 QR token that refreshes every 15 seconds. Learners scan with their hardware-bound smartphone, updating the trainer screen over live Server-Sent Events.',
  },
  {
    q: 'Can GROW manage multiple training centres?',
    a: 'Yes. The architecture is multi-centre ready with branch-scoped users, departments, batches, subjects, and attendance analytics so new centres can be added seamlessly.',
  },
  {
    q: 'What roles are supported in the platform?',
    a: 'GROW supports System Administrators, Centre Managers, Trainers, and Learners—each with dedicated permissions and dashboards.',
  },
  {
    q: 'How do trainers and learners sign in?',
    a: 'Sign in passwordlessly at /login using Email OTP (1-day session) or Google Sign-In (30-day session).',
  },
  {
    q: 'Are daily and monthly Excel reports supported?',
    a: 'Yes. Trainers and Administrators can download styled .xlsx daily session logs and formula-backed monthly attendance matrices with <75% highlights.',
  },
]

export const HERO_QR_CELLS = [
  1, 1, 1, 0, 1, 0, 1, 1, 1,
  1, 0, 1, 1, 0, 1, 1, 0, 1,
  1, 1, 1, 0, 1, 0, 1, 1, 1,
  0, 1, 0, 1, 1, 1, 0, 1, 0,
  1, 0, 1, 1, 0, 1, 1, 0, 1,
  0, 1, 1, 0, 1, 0, 0, 1, 0,
  1, 1, 1, 0, 1, 1, 1, 0, 1,
  1, 0, 1, 1, 0, 0, 1, 1, 0,
  1, 1, 1, 0, 1, 0, 1, 0, 1,
]
