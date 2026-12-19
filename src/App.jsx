import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, BarChart3, BookOpen, Building2, CalendarDays, CheckCircle2,
  ChevronLeft, ChevronRight, ClipboardCheck, Clock, Database, Download,
  FileText, GraduationCap, LayoutDashboard, LogOut, Menu, Pencil, Plus,
  Search, Settings, ShieldCheck, Trash2, UserRound, Users, X, XCircle,
} from 'lucide-react';
import {
  SESSION_KEY, STORAGE_KEY, attendanceStats, createSeedData, downloadCSV,
  formatDate, loadData, todayISO, uid,
} from './data.js';
import { isFirebaseConfigured } from './firebase.js';

const initials = (name = '') => name.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
const pctClass = (pct) => (pct >= 85 ? 'good' : pct >= 75 ? 'ok' : 'bad');

function StatusPill({ status }) {
  const icon = status === 'Present' ? <CheckCircle2 size={14} /> : status === 'Late' ? <Clock size={14} /> : <XCircle size={14} />;
  return <span className={`pill pill-${status.toLowerCase()}`}>{icon}{status}</span>;
}

function StatCard({ icon, label, value, sub, tone = 'navy' }) {
  return (
    <div className="stat-card">
      <div className={`stat-icon tone-${tone}`}>{icon}</div>
      <div>
        <p className="stat-label">{label}</p>
        <p className="stat-value">{value}</p>
        {sub && <p className="stat-sub">{sub}</p>}
      </div>
    </div>
  );
}

function Donut({ percentage, label }) {
  const r = 52;
  const circumference = 2 * Math.PI * r;
  const filled = (Math.min(percentage, 100) / 100) * circumference;
  return (
    <div className="donut-wrap">
      <svg viewBox="0 0 140 140" className="donut" role="img" aria-label={`${label}: ${percentage}%`}>
        <circle cx="70" cy="70" r={r} className="donut-track" />
        <circle
          cx="70" cy="70" r={r} className="donut-value"
          strokeDasharray={`${filled} ${circumference}`}
          transform="rotate(-90 70 70)"
        />
      </svg>
      <div className="donut-centre">
        <strong>{percentage}%</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}

function Modal({ title, onClose, children }) {
  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export default function App() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState(loadData);
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY)); } catch { return null; }
  });
  const [view, setView] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [toast, setToast] = useState('');

  // Login
  const [loginRole, setLoginRole] = useState('admin');
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState('');

  // Mark attendance
  const [markClass, setMarkClass] = useState('');
  const [markSubject, setMarkSubject] = useState('');
  const [markDate, setMarkDate] = useState(todayISO());
  const [draft, setDraft] = useState({});

  // Students
  const [studentSearch, setStudentSearch] = useState('');
  const [studentClassFilter, setStudentClassFilter] = useState('all');
  const [studentForm, setStudentForm] = useState(null);
  const [formError, setFormError] = useState('');

  // Classes & subjects
  const [classForm, setClassForm] = useState(null);
  const [subjectForm, setSubjectForm] = useState(null);

  // Reports & calendar & history
  const [reportMonth, setReportMonth] = useState(todayISO().slice(0, 7));
  const [reportClass, setReportClass] = useState('all');
  const [reportSubject, setReportSubject] = useState('all');
  const [calendarMonth, setCalendarMonth] = useState(todayISO().slice(0, 7));
  const [calendarClass, setCalendarClass] = useState('all');
  const [selectedDate, setSelectedDate] = useState(todayISO());
  const [historySubject, setHistorySubject] = useState('all');
  const [historyStatus, setHistoryStatus] = useState('all');
  const [profileForm, setProfileForm] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setLoading(false), 650);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }, [data]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 3600);
    return () => clearTimeout(timer);
  }, [toast]);

  const classById = useMemo(() => Object.fromEntries(data.classes.map((c) => [c.id, c])), [data.classes]);
  const subjectById = useMemo(() => Object.fromEntries(data.subjects.map((s) => [s.id, s])), [data.subjects]);
  const studentById = useMemo(() => Object.fromEntries(data.students.map((s) => [s.id, s])), [data.students]);

  const currentStudent = session?.role === 'student' ? studentById[session.studentId] : null;
  const overall = attendanceStats(data.attendance);
  const todayRecords = data.attendance.filter((r) => r.date === todayISO());
  const presentToday = new Set(todayRecords.filter((r) => r.status !== 'Absent').map((r) => r.studentId)).size;
  const absentToday = new Set(todayRecords.filter((r) => r.status === 'Absent').map((r) => r.studentId)).size;

  const studentStats = useMemo(() => {
    const map = {};
    data.students.forEach((student) => {
      map[student.id] = attendanceStats(data.attendance.filter((r) => r.studentId === student.id));
    });
    return map;
  }, [data]);

  const lowStudents = data.students.filter(
    (s) => studentStats[s.id].total > 0 && studentStats[s.id].percentage < 75,
  );

  const last7Days = useMemo(() => {
    const days = [];
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const iso = d.toLocaleDateString('en-CA');
      const records = data.attendance.filter((r) => r.date === iso);
      days.push({
        iso,
        label: d.toLocaleDateString('en-IN', { weekday: 'short' }),
        percentage: attendanceStats(records).percentage,
        count: records.length,
      });
    }
    return days;
  }, [data.attendance]);

  // Keep Mark Attendance selectors valid.
  useEffect(() => {
    if (!markClass && data.classes[0]) setMarkClass(data.classes[0].id);
  }, [data.classes, markClass]);

  useEffect(() => {
    const subjects = data.subjects.filter((s) => s.classId === markClass);
    if (subjects.length && !subjects.some((s) => s.id === markSubject)) {
      setMarkSubject(subjects[0].id);
    }
  }, [data.subjects, markClass, markSubject]);

  useEffect(() => {
    if (!markClass || !markSubject) return;
    const next = {};
    data.students.filter((s) => s.classId === markClass).forEach((student) => {
      const existing = data.attendance.find(
        (r) => r.studentId === student.id && r.subjectId === markSubject && r.date === markDate,
      );
      next[student.id] = existing?.status || 'Present';
    });
    setDraft(next);
    // Draft is intentionally reloaded only when the selection changes,
    // not on every data write, so unsaved edits are never overwritten.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [markClass, markSubject, markDate]);

  const notify = (message) => setToast(message);

  const login = (event) => {
    event.preventDefault();
    setLoginError('');
    const id = loginId.trim().toLowerCase();

    if (loginRole === 'admin') {
      if (id === 'admin@college.edu' && loginPassword === 'admin123') {
        const next = { role: 'admin', name: 'Faculty Admin', email: id };
        setSession(next);
        localStorage.setItem(SESSION_KEY, JSON.stringify(next));
        setView('dashboard');
        notify('Welcome back, Faculty Admin.');
      } else {
        setLoginError('Invalid faculty credentials. Use the demo login shown below.');
      }
      return;
    }

    const student = data.students.find(
      (s) => s.roll.toLowerCase() === id || s.email.toLowerCase() === id,
    );
    if (student && loginPassword === 'student123') {
      const next = { role: 'student', studentId: student.id, name: student.name };
      setSession(next);
      localStorage.setItem(SESSION_KEY, JSON.stringify(next));
      setView('dashboard');
      notify(`Welcome, ${student.name}.`);
    } else {
      setLoginError('Invalid student credentials. Try a roll number such as CSE001.');
    }
  };

  const logout = () => {
    setSession(null);
    localStorage.removeItem(SESSION_KEY);
    setView('dashboard');
    setLoginPassword('');
  };

  const saveAttendance = () => {
    const studentsInClass = data.students.filter((s) => s.classId === markClass);
    if (!markSubject || !studentsInClass.length) {
      notify('Choose a class and subject with students first.');
      return;
    }
    setData((prev) => {
      // Duplicate protection: one record per student + subject + date.
      // Re-marking the same session updates the existing record.
      const withoutSession = prev.attendance.filter(
        (r) => !(r.subjectId === markSubject && r.date === markDate),
      );
      const records = studentsInClass.map((student) => ({
        id: `att-${student.id}-${markSubject}-${markDate}`,
        studentId: student.id,
        classId: markClass,
        subjectId: markSubject,
        date: markDate,
        status: draft[student.id] || 'Present',
      }));
      return { ...prev, attendance: [...withoutSession, ...records] };
    });
    notify(`Attendance saved for ${studentsInClass.length} students on ${formatDate(markDate)}.`);
  };

  const saveStudent = (event) => {
    event.preventDefault();
    const form = studentForm;
    const duplicate = data.students.some(
      (s) => s.id !== form.id
        && (s.roll.toLowerCase() === form.roll.trim().toLowerCase()
          || s.email.toLowerCase() === form.email.trim().toLowerCase()),
    );
    if (duplicate) {
      setFormError('A student with this roll number or email already exists.');
      return;
    }
    const clean = { ...form, name: form.name.trim(), roll: form.roll.trim().toUpperCase(), email: form.email.trim() };
    setData((prev) => ({
      ...prev,
      students: form.id
        ? prev.students.map((s) => (s.id === form.id ? clean : s))
        : [...prev.students, { ...clean, id: uid('student') }],
    }));
    setStudentForm(null);
    setFormError('');
    notify(form.id ? 'Student updated successfully.' : 'Student added successfully.');
  };

  const deleteStudent = (student) => {
    if (!window.confirm(`Delete ${student.name} (${student.roll}) and their attendance records?`)) return;
    setData((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== student.id),
      attendance: prev.attendance.filter((r) => r.studentId !== student.id),
    }));
    notify('Student deleted.');
  };

  const saveClass = (event) => {
    event.preventDefault();
    setData((prev) => ({ ...prev, classes: [...prev.classes, { ...classForm, id: uid('class') }] }));
    setClassForm(null);
    notify('Class created successfully.');
  };

  const saveSubject = (event) => {
    event.preventDefault();
    setData((prev) => ({ ...prev, subjects: [...prev.subjects, { ...subjectForm, id: uid('subject') }] }));
    setSubjectForm(null);
    notify('Subject created successfully.');
  };

  const deleteSubject = (subject) => {
    if (!window.confirm(`Delete ${subject.name}? Its attendance records will also be removed.`)) return;
    setData((prev) => ({
      ...prev,
      subjects: prev.subjects.filter((s) => s.id !== subject.id),
      attendance: prev.attendance.filter((r) => r.subjectId !== subject.id),
    }));
    notify('Subject deleted.');
  };

  const reportRecords = data.attendance.filter((r) => (
    r.date.startsWith(reportMonth)
    && (reportClass === 'all' || r.classId === reportClass)
    && (reportSubject === 'all' || r.subjectId === reportSubject)
  ));

  const exportSummary = () => {
    const rows = [['Roll Number', 'Student', 'Class', 'Present', 'Late', 'Absent', 'Total Classes', 'Attendance %']];
    data.students
      .filter((s) => reportClass === 'all' || s.classId === reportClass)
      .forEach((student) => {
        const stats = attendanceStats(reportRecords.filter((r) => r.studentId === student.id));
        rows.push([
          student.roll, student.name, classById[student.classId]?.name || '',
          stats.present, stats.late, stats.absent, stats.total, stats.percentage,
        ]);
      });
    downloadCSV(`attendance-summary-${reportMonth}.csv`, rows);
    notify('Summary CSV downloaded.');
  };

  const exportDetailed = (records, filename) => {
    const rows = [['Date', 'Roll Number', 'Student', 'Class', 'Subject', 'Status']];
    [...records].sort((a, b) => b.date.localeCompare(a.date)).forEach((r) => {
      rows.push([
        r.date, studentById[r.studentId]?.roll || '', studentById[r.studentId]?.name || '',
        classById[r.classId]?.name || '', subjectById[r.subjectId]?.name || '', r.status,
      ]);
    });
    downloadCSV(filename, rows);
    notify('Detailed CSV downloaded.');
  };

  const resetDemo = () => {
    if (!window.confirm('Reset all demo data back to the original sample data?')) return;
    const seed = createSeedData();
    setData(seed);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    notify('Demo data has been reset.');
  };

  if (loading) {
    return (
      <div className="splash">
        <div className="brand-mark large"><GraduationCap size={34} /></div>
        <h1>Smart Attendance</h1>
        <div className="loader" aria-label="Loading" />
      </div>
    );
  }

  if (!session || (session.role === 'student' && !currentStudent)) {
    return (
      <main className="login-page">
        <section className="login-hero">
          <div className="brand-row">
            <div className="brand-mark"><GraduationCap size={26} /></div>
            <div>
              <strong>Smart Attendance</strong>
              <span>Student Attendance Management System</span>
            </div>
          </div>
          <h1>Attendance, without the register.</h1>
          <p>
            Mark daily attendance in seconds, spot students below 75% early,
            and generate monthly reports for faculty and students.
          </p>
          <div className="hero-stats">
            <div><strong>{data.students.length}</strong><span>Students</span></div>
            <div><strong>{data.subjects.length}</strong><span>Subjects</span></div>
            <div><strong>{overall.percentage}%</strong><span>Overall attendance</span></div>
          </div>
          <p className="demo-badge">
            <Database size={15} />
            {isFirebaseConfigured ? 'Firebase configured via .env' : 'Demo Mode · data saved locally on this PC'}
          </p>
        </section>

        <section className="login-card">
          <h2>Welcome back</h2>
          <p className="muted">Sign in to continue to your dashboard.</p>

          <div className="role-tabs" role="tablist" aria-label="Login role">
            <button className={loginRole === 'admin' ? 'active' : ''} onClick={() => { setLoginRole('admin'); setLoginError(''); }}>
              <ShieldCheck size={17} /> Admin / Faculty
            </button>
            <button className={loginRole === 'student' ? 'active' : ''} onClick={() => { setLoginRole('student'); setLoginError(''); }}>
              <UserRound size={17} /> Student
            </button>
          </div>

          <form onSubmit={login} className="form-stack">
            <Field label={loginRole === 'admin' ? 'Faculty email' : 'Roll number or student email'}>
              <input
                required value={loginId} onChange={(e) => setLoginId(e.target.value)}
                placeholder={loginRole === 'admin' ? 'admin@college.edu' : 'CSE001'}
                autoComplete="username"
              />
            </Field>
            <Field label="Password">
              <input
                required type="password" value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter password" autoComplete="current-password"
              />
            </Field>
            {loginError && <p className="error-box"><AlertTriangle size={16} />{loginError}</p>}
            <button className="btn btn-primary btn-block" type="submit">Sign in</button>
          </form>

          <div className="demo-login">
            <strong>Demo login</strong>
            {loginRole === 'admin' ? (
              <>
                <span>admin@college.edu / admin123</span>
                <button className="btn btn-ghost" onClick={() => { setLoginId('admin@college.edu'); setLoginPassword('admin123'); }}>
                  Fill faculty login
                </button>
              </>
            ) : (
              <>
                <span>CSE001 – CSE024 / student123</span>
                <button className="btn btn-ghost" onClick={() => { setLoginId('CSE016'); setLoginPassword('student123'); }}>
                  Fill low-attendance student
                </button>
              </>
            )}
          </div>
        </section>
        {toast && <div className="toast">{toast}</div>}
      </main>
    );
  }

  const isAdmin = session.role === 'admin';
  const navItems = isAdmin
    ? [
      ['dashboard', 'Dashboard', LayoutDashboard],
      ['mark', 'Mark Attendance', ClipboardCheck],
      ['students', 'Students', Users],
      ['classes', 'Classes & Subjects', BookOpen],
      ['reports', 'Reports', FileText],
      ['calendar', 'Calendar', CalendarDays],
      ['setup', 'Setup Guide', Settings],
    ]
    : [
      ['dashboard', 'My Dashboard', LayoutDashboard],
      ['subjects', 'Subject-wise', BookOpen],
      ['history', 'History', FileText],
      ['calendar', 'Calendar', CalendarDays],
      ['profile', 'My Profile', UserRound],
    ];

  const myRecords = currentStudent
    ? data.attendance.filter((r) => r.studentId === currentStudent.id)
    : [];
  const myStats = attendanceStats(myRecords);
  const mySubjects = currentStudent
    ? data.subjects.filter((s) => s.classId === currentStudent.classId)
    : [];

  const filteredStudents = data.students.filter((student) => {
    const query = studentSearch.trim().toLowerCase();
    return (studentClassFilter === 'all' || student.classId === studentClassFilter)
      && (!query || student.name.toLowerCase().includes(query) || student.roll.toLowerCase().includes(query));
  });

  const recentRecords = [...data.attendance]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 8);

  const renderCalendar = () => {
    const [year, month] = calendarMonth.split('-').map(Number);
    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells = [
      ...Array.from({ length: firstDay.getDay() }, () => null),
      ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
    ];
    const shiftMonth = (amount) => {
      const next = new Date(year, month - 1 + amount, 1);
      setCalendarMonth(`${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`);
    };
    const dayRecords = (iso) => (isAdmin
      ? data.attendance.filter((r) => r.date === iso && (calendarClass === 'all' || r.classId === calendarClass))
      : myRecords.filter((r) => r.date === iso));
    const selectedRecords = dayRecords(selectedDate);

    return (
      <section className="card">
        <div className="card-head wrap">
          <div>
            <h2>Monthly Attendance Calendar</h2>
            <p className="muted">Select a day to see its records.</p>
          </div>
          <div className="toolbar">
            {isAdmin && (
              <select value={calendarClass} onChange={(e) => setCalendarClass(e.target.value)} aria-label="Filter by class">
                <option value="all">All classes</option>
                {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            )}
            <button className="icon-btn bordered" onClick={() => shiftMonth(-1)} aria-label="Previous month"><ChevronLeft size={18} /></button>
            <strong>{firstDay.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</strong>
            <button className="icon-btn bordered" onClick={() => shiftMonth(1)} aria-label="Next month"><ChevronRight size={18} /></button>
          </div>
        </div>

        <div className="calendar-grid calendar-labels">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => <span key={d}>{d}</span>)}
        </div>
        <div className="calendar-grid">
          {cells.map((day, index) => {
            if (!day) return <span key={`blank-${index}`} />;
            const iso = `${calendarMonth}-${String(day).padStart(2, '0')}`;
            const records = dayRecords(iso);
            const stats = attendanceStats(records);
            return (
              <button
                key={iso}
                className={`calendar-day ${selectedDate === iso ? 'selected' : ''} ${iso === todayISO() ? 'today' : ''}`}
                onClick={() => setSelectedDate(iso)}
              >
                <strong>{day}</strong>
                {records.length > 0 && (
                  isAdmin
                    ? <span>{stats.present + stats.late} present · {stats.absent} absent</span>
                    : <span>{records.map((r) => r.status[0]).join(' · ')}</span>
                )}
              </button>
            );
          })}
        </div>

        <h3 className="section-title">{formatDate(selectedDate)}</h3>
        {selectedRecords.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Student</th><th>Subject</th><th>Status</th></tr></thead>
              <tbody>
                {selectedRecords.map((r) => (
                  <tr key={r.id}>
                    <td>{studentById[r.studentId]?.name} <span className="muted">({studentById[r.studentId]?.roll})</span></td>
                    <td>{subjectById[r.subjectId]?.name}</td>
                    <td><StatusPill status={r.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="empty">No attendance records for this day.</p>}
      </section>
    );
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand-row light">
          <div className="brand-mark"><GraduationCap size={25} /></div>
          <div>
            <strong>Smart Attendance</strong>
            <span>{isAdmin ? 'Faculty Portal' : 'Student Portal'}</span>
          </div>
          <button className="icon-btn sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close menu"><X size={19} /></button>
        </div>

        <nav>
          {navItems.map(([key, label, Icon]) => (
            <button
              key={key}
              className={view === key ? 'active' : ''}
              onClick={() => { setView(key); setSidebarOpen(false); }}
            >
              <Icon size={19} />{label}
            </button>
          ))}
        </nav>

        <div className="sidebar-user">
          <div className="avatar">{initials(session.name)}</div>
          <div>
            <strong>{session.name}</strong>
            <span>{isAdmin ? session.email : currentStudent?.roll}</span>
          </div>
          <button className="icon-btn" onClick={logout} aria-label="Logout" title="Logout"><LogOut size={18} /></button>
        </div>
      </aside>
      {sidebarOpen && <button className="scrim" onClick={() => setSidebarOpen(false)} aria-label="Close menu" />}

      <main className="main">
        <header className="topbar">
          <button className="icon-btn bordered menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Open menu"><Menu size={20} /></button>
          <div>
            <h1>{navItems.find(([key]) => key === view)?.[1] || 'Dashboard'}</h1>
            <p>{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          <span className="mode-badge">
            <Database size={15} />
            {isFirebaseConfigured ? 'Firebase configured' : 'Demo Mode'}
          </span>
        </header>

        {isAdmin && view === 'dashboard' && (
          <>
            <div className="stats-grid">
              <StatCard icon={<Users size={23} />} label="Total Students" value={data.students.length} sub={`${data.classes.length} classes`} />
              <StatCard icon={<CheckCircle2 size={23} />} label="Present Today" value={presentToday} sub={`${todayRecords.length} records marked`} tone="green" />
              <StatCard icon={<XCircle size={23} />} label="Absent Today" value={absentToday} sub="Needs follow-up" tone="red" />
              <StatCard icon={<BarChart3 size={23} />} label="Overall Attendance" value={`${overall.percentage}%`} sub={`${overall.total} classes conducted`} tone="green" />
            </div>

            {lowStudents.length > 0 && (
              <section className="alert-card">
                <AlertTriangle size={22} />
                <div>
                  <strong>{lowStudents.length} student{lowStudents.length > 1 ? 's are' : ' is'} below 75% attendance</strong>
                  <p>{lowStudents.map((s) => `${s.name} (${studentStats[s.id].percentage}%)`).join(' · ')}</p>
                </div>
                <button className="btn btn-light" onClick={() => setView('students')}>View students</button>
              </section>
            )}

            <div className="grid-2">
              <section className="card">
                <div className="card-head">
                  <div><h2>Last 7 Days</h2><p className="muted">Daily attendance percentage</p></div>
                </div>
                <div className="bar-chart">
                  {last7Days.map((day) => (
                    <div className="bar-col" key={day.iso}>
                      <span className="bar-value">{day.count ? `${Math.round(day.percentage)}%` : '—'}</span>
                      <div className="bar-track">
                        <div className="bar-fill" style={{ height: `${day.count ? Math.max(day.percentage, 4) : 0}%` }} />
                      </div>
                      <span>{day.label}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card centre-card">
                <div className="card-head"><div><h2>Overall Attendance</h2><p className="muted">Present + Late ÷ total classes</p></div></div>
                <Donut percentage={overall.percentage} label="overall" />
                <div className="legend">
                  <span><i className="dot green" />Present {overall.present}</span>
                  <span><i className="dot amber" />Late {overall.late}</span>
                  <span><i className="dot red" />Absent {overall.absent}</span>
                </div>
              </section>
            </div>

            <section className="card">
              <div className="card-head">
                <div><h2>Recent Attendance Records</h2><p className="muted">Latest entries across all classes</p></div>
                <button className="btn btn-ghost" onClick={() => setView('mark')}>Mark attendance</button>
              </div>
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Date</th><th>Student</th><th>Class</th><th>Subject</th><th>Status</th></tr></thead>
                  <tbody>
                    {recentRecords.map((r) => (
                      <tr key={r.id}>
                        <td>{formatDate(r.date)}</td>
                        <td><strong>{studentById[r.studentId]?.name}</strong><span className="cell-sub">{studentById[r.studentId]?.roll}</span></td>
                        <td>{classById[r.classId]?.name}</td>
                        <td>{subjectById[r.subjectId]?.name}</td>
                        <td><StatusPill status={r.status} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )}

        {isAdmin && view === 'mark' && (
          <section className="card">
            <div className="card-head wrap">
              <div>
                <h2>Mark Daily Attendance</h2>
                <p className="muted">Re-marking the same class, subject and date updates the existing record — duplicates are prevented.</p>
              </div>
              <button className="btn btn-ghost" onClick={() => {
                const next = {};
                data.students.filter((s) => s.classId === markClass).forEach((s) => { next[s.id] = 'Present'; });
                setDraft(next);
              }}>
                Mark all present
              </button>
            </div>

            <div className="filters">
              <Field label="Class">
                <select value={markClass} onChange={(e) => setMarkClass(e.target.value)}>
                  {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Subject">
                <select value={markSubject} onChange={(e) => setMarkSubject(e.target.value)}>
                  {data.subjects.filter((s) => s.classId === markClass).map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                  ))}
                </select>
              </Field>
              <Field label="Date">
                <input type="date" value={markDate} max={todayISO()} onChange={(e) => setMarkDate(e.target.value)} />
              </Field>
            </div>

            <div className="mark-list">
              {data.students.filter((s) => s.classId === markClass).map((student) => (
                <div className="mark-row" key={student.id}>
                  <div className="student-cell">
                    <div className="avatar small">{initials(student.name)}</div>
                    <div><strong>{student.name}</strong><span>{student.roll} · {studentStats[student.id].percentage}% overall</span></div>
                  </div>
                  <div className="segmented" role="group" aria-label={`Attendance for ${student.name}`}>
                    {['Present', 'Absent', 'Late'].map((status) => (
                      <button
                        key={status}
                        className={`${draft[student.id] === status ? 'active' : ''} seg-${status.toLowerCase()}`}
                        onClick={() => setDraft((prev) => ({ ...prev, [student.id]: status }))}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
              {!data.students.some((s) => s.classId === markClass) && (
                <p className="empty">No students in this class yet. Add students first.</p>
              )}
            </div>

            <div className="actions-row">
              <span className="muted">
                {Object.values(draft).filter((s) => s === 'Present').length} present ·{' '}
                {Object.values(draft).filter((s) => s === 'Late').length} late ·{' '}
                {Object.values(draft).filter((s) => s === 'Absent').length} absent
              </span>
              <button className="btn btn-primary" onClick={saveAttendance}>Save attendance</button>
            </div>
          </section>
        )}

        {isAdmin && view === 'students' && (
          <section className="card">
            <div className="card-head wrap">
              <div><h2>Students</h2><p className="muted">{filteredStudents.length} of {data.students.length} students</p></div>
              <button
                className="btn btn-primary"
                onClick={() => {
                  setFormError('');
                  setStudentForm({ id: '', name: '', roll: '', email: '', phone: '', classId: data.classes[0]?.id || '' });
                }}
              >
                <Plus size={17} /> Add student
              </button>
            </div>

            <div className="filters">
              <label className="search-box">
                <Search size={18} />
                <input value={studentSearch} onChange={(e) => setStudentSearch(e.target.value)} placeholder="Search by name or roll number…" />
              </label>
              <select value={studentClassFilter} onChange={(e) => setStudentClassFilter(e.target.value)} aria-label="Filter by class">
                <option value="all">All classes</option>
                {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>

            <div className="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Class</th><th>Contact</th><th>Attendance</th><th>Actions</th></tr></thead>
                <tbody>
                  {filteredStudents.map((student) => {
                    const stats = studentStats[student.id];
                    return (
                      <tr key={student.id}>
                        <td>
                          <div className="student-cell">
                            <div className="avatar small">{initials(student.name)}</div>
                            <div><strong>{student.name}</strong><span>{student.roll}</span></div>
                          </div>
                        </td>
                        <td>{classById[student.classId]?.name}</td>
                        <td>{student.email}<span className="cell-sub">{student.phone}</span></td>
                        <td>
                          <strong className={`pct pct-${pctClass(stats.percentage)}`}>{stats.percentage}%</strong>
                          <span className="cell-sub">{stats.present + stats.late}/{stats.total} classes</span>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button className="icon-btn bordered" aria-label={`Edit ${student.name}`} onClick={() => { setFormError(''); setStudentForm({ ...student }); }}><Pencil size={16} /></button>
                            <button className="icon-btn bordered danger" aria-label={`Delete ${student.name}`} onClick={() => deleteStudent(student)}><Trash2 size={16} /></button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              {!filteredStudents.length && <p className="empty">No students match your search.</p>}
            </div>
          </section>
        )}

        {isAdmin && view === 'classes' && (
          <>
            <div className="grid-2">
              <section className="card">
                <div className="card-head">
                  <div><h2>Classes</h2><p className="muted">{data.classes.length} classes</p></div>
                  <button className="btn btn-primary" onClick={() => setClassForm({ name: '', department: '', year: '' })}>
                    <Plus size={16} /> Add class
                  </button>
                </div>
                <div className="mini-list">
                  {data.classes.map((cls) => (
                    <div className="mini-row" key={cls.id}>
                      <div className="stat-icon tone-navy"><Building2 size={20} /></div>
                      <div>
                        <strong>{cls.name}</strong>
                        <span>{cls.department} · {cls.year}</span>
                      </div>
                      <span className="count-badge">
                        {data.students.filter((s) => s.classId === cls.id).length} students
                      </span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="card">
                <div className="card-head">
                  <div><h2>Subjects</h2><p className="muted">{data.subjects.length} subjects</p></div>
                  <button
                    className="btn btn-primary"
                    onClick={() => setSubjectForm({ name: '', code: '', faculty: '', classId: data.classes[0]?.id || '' })}
                  >
                    <Plus size={16} /> Add subject
                  </button>
                </div>
                <div className="mini-list">
                  {data.subjects.map((subject) => (
                    <div className="mini-row" key={subject.id}>
                      <div className="stat-icon tone-green"><BookOpen size={20} /></div>
                      <div>
                        <strong>{subject.name}</strong>
                        <span>{subject.code} · {classById[subject.classId]?.name} · {subject.faculty}</span>
                      </div>
                      <button className="icon-btn bordered danger" aria-label={`Delete ${subject.name}`} onClick={() => deleteSubject(subject)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          </>
        )}

        {isAdmin && view === 'reports' && (
          <section className="card">
            <div className="card-head wrap">
              <div><h2>Attendance Reports</h2><p className="muted">Monthly summary and detailed exports.</p></div>
              <div className="toolbar">
                <button className="btn btn-ghost" onClick={exportSummary}><Download size={16} /> Summary CSV</button>
                <button className="btn btn-primary" onClick={() => exportDetailed(reportRecords, `attendance-detailed-${reportMonth}.csv`)}>
                  <Download size={16} /> Detailed CSV
                </button>
              </div>
            </div>

            <div className="filters">
              <Field label="Month">
                <input type="month" value={reportMonth} onChange={(e) => setReportMonth(e.target.value)} />
              </Field>
              <Field label="Class">
                <select value={reportClass} onChange={(e) => { setReportClass(e.target.value); setReportSubject('all'); }}>
                  <option value="all">All classes</option>
                  {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <Field label="Subject">
                <select value={reportSubject} onChange={(e) => setReportSubject(e.target.value)}>
                  <option value="all">All subjects</option>
                  {data.subjects
                    .filter((s) => reportClass === 'all' || s.classId === reportClass)
                    .map((s) => <option key={s.id} value={s.id}>{s.name} · {classById[s.classId]?.name}</option>)}
                </select>
              </Field>
            </div>

            <div className="stats-grid compact">
              <StatCard icon={<ClipboardCheck size={21} />} label="Classes Conducted" value={reportRecords.length} />
              <StatCard icon={<CheckCircle2 size={21} />} label="Present + Late" value={reportRecords.filter((r) => r.status !== 'Absent').length} tone="green" />
              <StatCard icon={<XCircle size={21} />} label="Absent" value={reportRecords.filter((r) => r.status === 'Absent').length} tone="red" />
              <StatCard icon={<BarChart3 size={21} />} label="Attendance" value={`${attendanceStats(reportRecords).percentage}%`} tone="green" />
            </div>

            <div className="table-wrap">
              <table>
                <thead><tr><th>Student</th><th>Class</th><th>Present</th><th>Late</th><th>Absent</th><th>Total</th><th>Percentage</th></tr></thead>
                <tbody>
                  {data.students
                    .filter((s) => reportClass === 'all' || s.classId === reportClass)
                    .map((student) => {
                      const stats = attendanceStats(reportRecords.filter((r) => r.studentId === student.id));
                      return (
                        <tr key={student.id}>
                          <td><strong>{student.name}</strong><span className="cell-sub">{student.roll}</span></td>
                          <td>{classById[student.classId]?.name}</td>
                          <td>{stats.present}</td><td>{stats.late}</td><td>{stats.absent}</td><td>{stats.total}</td>
                          <td><strong className={`pct pct-${pctClass(stats.percentage)}`}>{stats.percentage}%</strong></td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {view === 'calendar' && renderCalendar()}

        {isAdmin && view === 'setup' && (
          <section className="card prose">
            <h2>Setup Guide</h2>
            <p>
              This PC version runs immediately in <strong>Demo Mode</strong>: data is saved in your
              browser's localStorage, so students, classes and attendance survive page refreshes.
            </p>
            <h3>Run on your PC</h3>
            <pre>{`npm install
npm run dev

# Then open http://localhost:5173`}</pre>
            <h3>Demo logins</h3>
            <p>Faculty: <code>admin@college.edu / admin123</code><br />Student: <code>CSE001–CSE024 / student123</code></p>
            <h3>Connect Firebase</h3>
            <ol>
              <li>Create a project in the Firebase Console and add a Web app.</li>
              <li>Enable <strong>Authentication → Email/Password</strong> and create a <strong>Cloud Firestore</strong> database.</li>
              <li>Copy <code>.env.example</code> to <code>.env</code> and paste your Firebase config values.</li>
              <li>Restart with <code>npm run dev</code>. <code>src/firebase.js</code> then initialises Auth and Firestore.</li>
            </ol>
            <pre>{`VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id`}</pre>
            <h3>Suggested Firestore collections</h3>
            <p><code>users</code>, <code>students</code>, <code>classes</code>, <code>subjects</code> and <code>attendance</code> — using the same fields as the objects in <code>src/data.js</code>. Use <code>studentId + subjectId + date</code> as the attendance document ID to prevent duplicates.</p>
            <div className="actions-row">
              <span className="muted">Made a mess while demonstrating?</span>
              <button className="btn btn-ghost" onClick={resetDemo}>Reset demo data</button>
            </div>
          </section>
        )}

        {!isAdmin && view === 'dashboard' && currentStudent && (
          <>
            {myStats.percentage < 75 && (
              <section className="alert-card">
                <AlertTriangle size={24} />
                <div>
                  <strong>Low attendance warning: {myStats.percentage}%</strong>
                  <p>Your attendance is below the required 75%. Please attend upcoming classes regularly and speak to your faculty mentor.</p>
                </div>
              </section>
            )}
            <div className="stats-grid">
              <StatCard icon={<BarChart3 size={23} />} label="My Attendance" value={`${myStats.percentage}%`} sub={myStats.percentage >= 75 ? 'Above the 75% requirement' : 'Below the 75% requirement'} tone={myStats.percentage >= 75 ? 'green' : 'red'} />
              <StatCard icon={<CheckCircle2 size={23} />} label="Present Days" value={myStats.present + myStats.late} sub={`${myStats.late} late`} tone="green" />
              <StatCard icon={<XCircle size={23} />} label="Absent Days" value={myStats.absent} sub="Classes missed" tone="red" />
              <StatCard icon={<ClipboardCheck size={23} />} label="Total Classes" value={myStats.total} sub={classById[currentStudent.classId]?.name} />
            </div>

            <div className="grid-2">
              <section className="card centre-card">
                <div className="card-head"><div><h2>Attendance Percentage</h2><p className="muted">(Present + Late) ÷ total classes × 100</p></div></div>
                <Donut percentage={myStats.percentage} label="attended" />
              </section>
              <section className="card">
                <div className="card-head">
                  <div><h2>Subject-wise Attendance</h2><p className="muted">Your progress in each subject</p></div>
                  <button className="btn btn-ghost" onClick={() => setView('subjects')}>View all</button>
                </div>
                {mySubjects.map((subject) => {
                  const stats = attendanceStats(myRecords.filter((r) => r.subjectId === subject.id));
                  return (
                    <div className="progress-row" key={subject.id}>
                      <div><strong>{subject.name}</strong><span>{stats.present + stats.late}/{stats.total} classes</span></div>
                      <div className="progress-track"><div className={`progress-fill fill-${pctClass(stats.percentage)}`} style={{ width: `${stats.percentage}%` }} /></div>
                      <strong className={`pct pct-${pctClass(stats.percentage)}`}>{stats.percentage}%</strong>
                    </div>
                  );
                })}
              </section>
            </div>
          </>
        )}

        {!isAdmin && view === 'subjects' && currentStudent && (
          <section className="card">
            <div className="card-head"><div><h2>Subject-wise Attendance</h2><p className="muted">{classById[currentStudent.classId]?.name}</p></div></div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Subject</th><th>Faculty</th><th>Present</th><th>Late</th><th>Absent</th><th>Total</th><th>Percentage</th></tr></thead>
                <tbody>
                  {mySubjects.map((subject) => {
                    const stats = attendanceStats(myRecords.filter((r) => r.subjectId === subject.id));
                    return (
                      <tr key={subject.id}>
                        <td><strong>{subject.name}</strong><span className="cell-sub">{subject.code}</span></td>
                        <td>{subject.faculty}</td>
                        <td>{stats.present}</td><td>{stats.late}</td><td>{stats.absent}</td><td>{stats.total}</td>
                        <td><strong className={`pct pct-${pctClass(stats.percentage)}`}>{stats.percentage}%</strong></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!isAdmin && view === 'history' && currentStudent && (
          <section className="card">
            <div className="card-head wrap">
              <div><h2>Attendance History</h2><p className="muted">Every class marked for {currentStudent.roll}</p></div>
              <button className="btn btn-primary" onClick={() => exportDetailed(myRecords, `my-attendance-${currentStudent.roll}.csv`)}>
                <Download size={16} /> Export CSV
              </button>
            </div>
            <div className="filters">
              <Field label="Subject">
                <select value={historySubject} onChange={(e) => setHistorySubject(e.target.value)}>
                  <option value="all">All subjects</option>
                  {mySubjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </Field>
              <Field label="Status">
                <select value={historyStatus} onChange={(e) => setHistoryStatus(e.target.value)}>
                  <option value="all">All statuses</option>
                  <option>Present</option><option>Absent</option><option>Late</option>
                </select>
              </Field>
            </div>
            <div className="table-wrap">
              <table>
                <thead><tr><th>Date</th><th>Subject</th><th>Status</th></tr></thead>
                <tbody>
                  {[...myRecords]
                    .filter((r) => (historySubject === 'all' || r.subjectId === historySubject)
                      && (historyStatus === 'all' || r.status === historyStatus))
                    .sort((a, b) => b.date.localeCompare(a.date))
                    .map((r) => (
                      <tr key={r.id}>
                        <td>{formatDate(r.date)}</td>
                        <td>{subjectById[r.subjectId]?.name}</td>
                        <td><StatusPill status={r.status} /></td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!isAdmin && view === 'profile' && currentStudent && (
          <section className="card profile-card">
            <div className="profile-head">
              <div className="avatar large-avatar">{initials(currentStudent.name)}</div>
              <div>
                <h2>{currentStudent.name}</h2>
                <p className="muted">{currentStudent.roll} · {classById[currentStudent.classId]?.name}</p>
                <strong className={`pct pct-${pctClass(myStats.percentage)}`}>{myStats.percentage}% attendance</strong>
              </div>
            </div>
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault();
                const form = profileForm || currentStudent;
                setData((prev) => ({
                  ...prev,
                  students: prev.students.map((s) => (s.id === currentStudent.id ? { ...s, email: form.email, phone: form.phone } : s)),
                }));
                notify('Profile updated successfully.');
              }}
            >
              <Field label="Full name"><input value={currentStudent.name} disabled /></Field>
              <Field label="Roll number"><input value={currentStudent.roll} disabled /></Field>
              <Field label="Email">
                <input
                  type="email" required
                  value={(profileForm || currentStudent).email}
                  onChange={(e) => setProfileForm({ ...(profileForm || currentStudent), email: e.target.value })}
                />
              </Field>
              <Field label="Phone">
                <input
                  required
                  value={(profileForm || currentStudent).phone}
                  onChange={(e) => setProfileForm({ ...(profileForm || currentStudent), phone: e.target.value })}
                />
              </Field>
              <button className="btn btn-primary" type="submit">Save profile</button>
            </form>
          </section>
        )}
      </main>

      {studentForm && (
        <Modal title={studentForm.id ? 'Edit Student' : 'Add Student'} onClose={() => setStudentForm(null)}>
          <form className="form-grid" onSubmit={saveStudent}>
            <Field label="Full name">
              <input required value={studentForm.name} onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })} placeholder="e.g. Aarav Sharma" />
            </Field>
            <Field label="Roll number">
              <input required value={studentForm.roll} onChange={(e) => setStudentForm({ ...studentForm, roll: e.target.value })} placeholder="CSE025" />
            </Field>
            <Field label="Email">
              <input required type="email" value={studentForm.email} onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })} placeholder="student@college.edu" />
            </Field>
            <Field label="Phone">
              <input required value={studentForm.phone} onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })} placeholder="98XXXXXXXX" />
            </Field>
            <Field label="Class">
              <select value={studentForm.classId} onChange={(e) => setStudentForm({ ...studentForm, classId: e.target.value })}>
                {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            {formError && <p className="error-box span-2"><AlertTriangle size={16} />{formError}</p>}
            <div className="modal-actions span-2">
              <button type="button" className="btn btn-ghost" onClick={() => setStudentForm(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">{studentForm.id ? 'Save changes' : 'Add student'}</button>
            </div>
          </form>
        </Modal>
      )}

      {classForm && (
        <Modal title="Add Class" onClose={() => setClassForm(null)}>
          <form className="form-stack" onSubmit={saveClass}>
            <Field label="Class name"><input required value={classForm.name} onChange={(e) => setClassForm({ ...classForm, name: e.target.value })} placeholder="CSE - C" /></Field>
            <Field label="Department"><input required value={classForm.department} onChange={(e) => setClassForm({ ...classForm, department: e.target.value })} placeholder="Computer Science" /></Field>
            <Field label="Year"><input required value={classForm.year} onChange={(e) => setClassForm({ ...classForm, year: e.target.value })} placeholder="3rd Year" /></Field>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setClassForm(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Create class</button>
            </div>
          </form>
        </Modal>
      )}

      {subjectForm && (
        <Modal title="Add Subject" onClose={() => setSubjectForm(null)}>
          <form className="form-stack" onSubmit={saveSubject}>
            <Field label="Subject name"><input required value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} placeholder="Machine Learning" /></Field>
            <Field label="Subject code"><input required value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} placeholder="CS306" /></Field>
            <Field label="Faculty"><input required value={subjectForm.faculty} onChange={(e) => setSubjectForm({ ...subjectForm, faculty: e.target.value })} placeholder="Dr. Sharma" /></Field>
            <Field label="Class">
              <select value={subjectForm.classId} onChange={(e) => setSubjectForm({ ...subjectForm, classId: e.target.value })}>
                {data.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setSubjectForm(null)}>Cancel</button>
              <button type="submit" className="btn btn-primary">Create subject</button>
            </div>
          </form>
        </Modal>
      )}

      {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
    </div>
  );
}
