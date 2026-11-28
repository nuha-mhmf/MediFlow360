# MediFlow 360 — Reducing Hospital Waiting Times

MediFlow 360 is a real-time, triage-aware hospital queue management web application built for hackathons and outpatient clinic workflows.

## Tech Stack
- **Frontend:** React.js (Vite), Tailwind CSS, Chart.js (`react-chartjs-2`), Socket.IO Client
- **Backend:** Node.js, Express.js, Socket.IO
- **Database:** MongoDB with Mongoose

## Quick Start

### 1. Backend Setup
```bash
cd server
npm install
npm run seed    # Seeds departments, demo accounts, and analytics data
npm run dev     # Starts API + Socket.IO server on http://localhost:5000
```

### 2. Frontend Setup
```bash
cd client
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173
```

## Demo Accounts (Seeded)
- **Patient:** `patient@mediflow360.com` / `patient123`
- **Hospital Staff:** `staff@mediflow360.com` / `staff123`
- **Admin:** `admin@mediflow360.com` / `admin123`
