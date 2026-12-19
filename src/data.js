export const STORAGE_KEY = 'smart-attendance-data-v1';
export const SESSION_KEY = 'smart-attendance-session-v1';

export const uid = (prefix = 'id') =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

export const toISODate = (date) => {
  const d = new Date(date);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
};

export const todayISO = () => toISODate(new Date());

export const formatDate = (iso) =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });

const NAMES = [
  'Aarav Sharma', 'Ananya Iyer', 'Arjun Patel', 'Diya Nair', 'Karthik Reddy',
  'Meera Joshi', 'Rohan Verma', 'Sneha Kulkarni', 'Vikram Singh', 'Priya Nair',
  'Aditya Rao', 'Kavya Menon', 'Rahul Gupta', 'Ishita Das', 'Nikhil Kumar',
  'Pooja Sharma', 'Sanjay Yadav', 'Divya Pillai', 'Manish Tiwari', 'Riya Kapoor',
  'Varun Malhotra', 'Shruti Bhatt', 'Akash Mishra', 'Neha Chandra',
];

// Deterministic pseudo-random so the demo looks the same on every PC.
const seeded = (n) => {
  const x = Math.sin(n * 99991) * 10000;
  return x - Math.floor(x);
};

function schoolDaysBack(count) {
  const days = [];
  const cursor = new Date();
  while (days.length < count) {
    const day = cursor.getDay();
    if (day !== 0 && day !== 6) days.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() - 1);
  }
  return days.reverse();
}

export function createSeedData() {
  const classes = [
    { id: 'class-cse-a', name: 'CSE - A', department: 'Computer Science', year: '3rd Year' },
    { id: 'class-cse-b', name: 'CSE - B', department: 'Computer Science', year: '3rd Year' },
  ];

  const subjectNames = [
    ['Data Structures', 'CS301'],
    ['Database Management Systems', 'CS302'],
    ['Operating Systems', 'CS303'],
    ['Computer Networks', 'CS304'],
    ['Web Development', 'CS305'],
  ];

  const subjects = classes.flatMap((cls) =>
    subjectNames.map(([name, code], i) => ({
      id: `subject-${cls.id}-${i + 1}`,
      name,
      code,
      classId: cls.id,
      faculty: ['Dr. Rao', 'Prof. Mehta', 'Dr. Khan', 'Prof. Iyer', 'Dr. Das'][i],
    })),
  );

  const students = NAMES.map((name, i) => ({
    id: `student-${i + 1}`,
    name,
    roll: `CSE${String(i + 1).padStart(3, '0')}`,
    email: `${name.toLowerCase().replace(/[^a-z]+/g, '.')}@college.edu`,
    phone: `98${String(10000000 + i * 137913).slice(0, 8)}`,
    classId: i < 12 ? classes[0].id : classes[1].id,
  }));

  const days = schoolDaysBack(20); // ~4 weeks, ending today
  const attendance = [];

  students.forEach((student, sIndex) => {
    const studentSubjects = subjects.filter((s) => s.classId === student.classId);
    // A few students are deliberately below 75% so alerts are visible.
    const reliability = [3, 10, 15, 20].includes(sIndex) ? 0.58 : 0.82 + seeded(sIndex + 7) * 0.16;

    days.forEach((date, dIndex) => {
      // Two subjects per day, rotating through the timetable.
      const todaysSubjects = [
        studentSubjects[dIndex % studentSubjects.length],
        studentSubjects[(dIndex + 2) % studentSubjects.length],
      ];
      // On the most recent day keep one subject so "Present Today"
      // counts unique students cleanly in the demo.
      const subjectsForDay = dIndex === days.length - 1 ? [todaysSubjects[0]] : todaysSubjects;

      subjectsForDay.forEach((subject, subIndex) => {
        const roll = seeded((sIndex + 1) * 1000 + dIndex * 37 + subIndex * 11);
        const status = roll > reliability ? 'Absent' : roll > reliability - 0.08 ? 'Late' : 'Present';
        attendance.push({
          id: `att-${student.id}-${subject.id}-${date}`,
          studentId: student.id,
          classId: student.classId,
          subjectId: subject.id,
          date,
          status,
        });
      });
    });
  });

  return { classes, subjects, students, attendance };
}

export function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed?.students && parsed?.attendance) return parsed;
    }
  } catch {
    // Fall through to fresh seed data.
  }
  const seed = createSeedData();
  localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
  return seed;
}

/** Attendance % = (Present + Late) / Total conducted classes x 100 */
export function attendanceStats(records) {
  const total = records.length;
  const present = records.filter((r) => r.status === 'Present').length;
  const late = records.filter((r) => r.status === 'Late').length;
  const absent = records.filter((r) => r.status === 'Absent').length;
  const percentage = total ? Math.round(((present + late) / total) * 1000) / 10 : 0;
  return { total, present, late, absent, percentage };
}

export function downloadCSV(filename, rows) {
  const escape = (value) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const csv = rows.map((row) => row.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
