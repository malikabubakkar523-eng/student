export const SEED_SETTINGS = {
  key: 'global',
  campusName: 'SMIT Edu — Campus Portal',
  academicTerm: '2026–2027 Academic Term',
  timezone: 'Asia/Karachi',
  defaultLatePolicy: 'allow_late',
  defaultMaxFileMb: 25,
  autoNotifyStudents: true,
  defaultAllowResubmission: true,
};

export const SEED_BATCHES = [
  {
    id: 'batch_wma_a',
    name: 'WMA Batch A',
    code: 'SMIT-WMA-A',
    course: 'Web & Mobile App Development',
    instructorName: 'Shaheer Ali',
    term: '2026–2027',
    status: 'active',
  },
  {
    id: 'batch_ai_b',
    name: 'AI & Data Batch B',
    code: 'SMIT-AI-B',
    course: 'AI & Data Science',
    instructorName: 'Faculty Instructor',
    term: '2026–2027',
    status: 'active',
  },
];

export const SEED_STAFF_ADMINS = [
  {
    id: 'staff_owner',
    uid: 'tch_shaheer_owner',
    fullName: 'Shaheer Ali',
    email: 'shaheer.dev.ali@gmail.com',
    staffRole: 'admin',
    title: 'Primary Administrator & Instructor',
    status: 'active',
    isOwner: true,
    addedBy: 'System',
    createdAt: '2026-01-01T00:00:00.000Z',
  },
];

export const SEED_STUDENTS = [
  {
    id: 'stu_1',
    uid: 'stu_bilal_1201',
    studentId: 'SMIT-WMA-1201',
    fullName: 'Muhammad Bilal Ahmed',
    fatherName: 'Muhammad Tariq Ahmed',
    email: 'bilal.ahmed@students.smit.edu',
    whatsapp: '+92 300 4182290',
    course: 'Web & Mobile App Development',
    batchId: 'batch_wma_a',
    batchName: 'WMA Batch A',
    batchNumber: 'A',
    gender: 'Male',
    city: 'Karachi',
    status: 'active',
    profileCompleted: true,
    enrolledAt: '2026-01-15T09:00:00.000Z',
  },
];
