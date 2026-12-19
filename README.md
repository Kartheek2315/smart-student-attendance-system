# Smart Student Attendance Management System

[![CI](https://github.com/Kartheek2315/smart-student-attendance-system/actions/workflows/ci.yml/badge.svg)](https://github.com/Kartheek2315/smart-student-attendance-system/actions/workflows/ci.yml)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646CFF?logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Firebase](https://img.shields.io/badge/Firebase-Auth_%2B_Firestore-FFCA28?logo=firebase&logoColor=black)
![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)

A modern, responsive attendance portal for colleges with separate
**Admin / Faculty** and **Student** experiences. Faculty can mark daily
attendance, manage students, classes and subjects, spot students below 75%,
and export monthly reports. Students can track their overall and
subject-wise attendance, history and low-attendance warnings.

Built as a college project and placement-interview demonstration, with a
working demo mode that runs immediately — no backend setup required.

## Highlights

- Role-based faculty and student dashboards
- Present / Absent / Late marking with duplicate protection
- Automatic attendance percentage calculation
- Low-attendance alerts below 75%
- Charts, monthly calendar, search, filters and CSV report export
- Responsive SaaS-style interface for desktop, tablet and mobile
- Optional Firebase Authentication and Cloud Firestore configuration

## Tech stack

- **Frontend:** React.js (Vite)
- **Styling:** Tailwind CSS + custom CSS design system
- **Icons:** Lucide React
- **Backend / Database:** Firebase Authentication + Cloud Firestore (optional, see below)
- **Demo mode:** localStorage persistence, so the project runs on any PC with no setup

## Run it on your PC

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
# 1. Clone the repository
git clone https://github.com/Kartheek2315/smart-student-attendance-system.git
cd smart-student-attendance-system

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

Then open **http://localhost:5173** in your browser.

To create a production build:

```bash
npm run build
npm run preview
```

## Demo logins

| Role | Login | Password |
| --- | --- | --- |
| Admin / Faculty | `admin@college.edu` | `admin123` |
| Student | `CSE001` to `CSE024` (roll number) | `student123` |

Tip: log in as **CSE016** to see the low-attendance warning.

## Features

### Admin / Faculty
- Dashboard: total students, present today, absent today, overall attendance %
- 7-day attendance bar chart, overall donut chart, recent records
- Low-attendance alerts for students below 75%
- Mark attendance as Present / Absent / Late by class, subject and date
- Duplicate protection: one record per student + subject + date (re-marking updates it)
- Add, edit, delete and search students (by name or roll number)
- Create classes and subjects
- Monthly reports with class/subject filters
- Export summary and detailed attendance reports to CSV
- Monthly attendance calendar

### Student
- Personal dashboard with attendance percentage
- Present days, absent days and total classes
- Subject-wise attendance with progress bars
- Filterable attendance history with CSV export
- Monthly calendar
- Low-attendance warning below 75%
- Profile management (email and phone)

### Attendance formula

```
Attendance Percentage = (Present + Late) / Total Conducted Classes × 100
```

Late is counted as attended. Change this in `attendanceStats()` in
`src/data.js` if your college counts only Present.

## Project structure

```
smart-student-attendance-system/
├── index.html
├── package.json
├── vite.config.js
├── .env.example          # Firebase environment variables example
├── README.md
└── src/
    ├── main.jsx          # React entry point
    ├── App.jsx           # Portal UI: login, dashboards, marking, reports…
    ├── data.js           # Seed data, local persistence, stats, CSV export
    ├── firebase.js       # Optional Firebase Auth + Firestore initialisation
    └── styles.css        # Navy / white / green SaaS design system
```

## Connect Firebase (optional)

The portal works immediately in **Demo Mode** with local persistence.
To connect Firebase:

1. Create a project in the [Firebase Console](https://console.firebase.google.com)
   and add a **Web app**.
2. Enable **Authentication → Sign-in method → Email/Password**.
3. Create a **Cloud Firestore** database.
4. Copy `.env.example` to `.env` and paste your Firebase config:

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

5. Restart the dev server (`npm run dev`). `src/firebase.js` will then
   initialise Firebase Authentication and Firestore.

### Suggested Firestore collections

| Collection | Fields |
| --- | --- |
| `users` | `name`, `email`, `role` (`admin` / `student`), `studentId` |
| `students` | `name`, `roll`, `email`, `phone`, `classId` |
| `classes` | `name`, `department`, `year` |
| `subjects` | `name`, `code`, `faculty`, `classId` |
| `attendance` | `studentId`, `classId`, `subjectId`, `date`, `status` |

Use `studentId + subjectId + date` as the attendance document ID — this
prevents duplicate attendance entries at the database level.

## Resetting the demo

Log in as faculty, open **Setup Guide**, and click **Reset demo data**.
This restores the original 2 classes, 10 subjects, 24 students and
4 weeks of attendance.

## How it works

```text
Faculty / Student login
        │
        ▼
React portal (role-based views)
        │
        ├── Demo mode ──► localStorage persistence + seeded sample data
        │
        └── Firebase mode ──► Firebase Authentication + Cloud Firestore
```

Attendance records are uniquely identified by
`studentId + subjectId + date`, so re-marking the same session updates the
existing record instead of creating a duplicate.

## Roadmap

- [ ] Connect the portal to a REST API backend
- [ ] Add screenshots and a hosted live demo
- [ ] Add automated tests for attendance calculations
- [ ] Add email or in-app notifications for low attendance

## Author

**Duba Sri Siva Mani Kartheek** — [@Kartheek2315](https://github.com/Kartheek2315)

## Licence

This project is available under the [MIT Licence](LICENSE).
