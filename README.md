# LeadFlow CRM

![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-433E38?style=for-the-badge)
![TanStack Query](https://img.shields.io/badge/TanStack_Query-FF4154?style=for-the-badge&logo=reactquery&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![JWT](https://img.shields.io/badge/JWT-000000?style=for-the-badge&logo=jsonwebtokens&logoColor=white)

LeadFlow CRM is a multi-tenant customer relationship management and sales pipeline app built with the MERN stack. Teams can capture leads, manage their pipeline, plan follow-ups, and review sales performance from a shared workspace.

### [Live Demo - leadflow-crm-seven-tau.vercel.app](https://leadflow-crm-seven-tau.vercel.app)

> The hosted backend may sleep when idle, so the first request can take up to a minute to respond.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [User Roles](#user-roles)
- [Environment Variables](#environment-variables)
- [API Overview](#api-overview)
- [Deployment](#deployment)
- [Roadmap](#roadmap)
- [Author](#author)
- [License](#license)

---

## Features

- **Workspace accounts and role-based access:** each public registration creates a workspace and makes its registering user the workspace admin.
- **Multi-tenancy:** organization-level isolation for users, leads, teams, activities, audit records, and webhook keys.
- **Lead management:** create, search, filter, edit, assign, and track leads through Prospect, Qualification, Proposal, Negotiation, Closed Won, and Closed Lost.
- **Bulk lead actions:** select multiple leads to update their stage or follow-up date; admins and managers can also reassign selected leads within their allowed scope.
- **CSV import and export:** export the current lead view and import validated CSV files, with duplicate checking and row-level results.
- **Webhook lead capture:** create and manage admin-only API keys to accept leads from websites and external services. Raw keys are shown only once.
- **Audit logs:** inspect field changes across a workspace; managers see team lead activity.
- **Dashboard and reports:** pipeline and revenue charts, lead sources, rep-specific win rate and stale lead metrics, team reports, and a sales leaderboard.
- **Follow-up reminders:** in-app reminders for due and overdue leads, plus an optional daily email digest.
- **User profile settings:** update your name and phone number, and change your password.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, Tailwind CSS, Zustand, TanStack Query, React Router, Axios, Recharts, Lucide React, @hello-pangea/dnd |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcryptjs |
| Other | Multer, node-cron, Nodemailer |
| Hosting | Vercel (frontend), Render (backend), MongoDB Atlas (hosted database) |
| Local containers | Docker, Docker Compose, Nginx |

---

## Project Structure

```text
leadflow-crm/
├── backend/
│   ├── config/              # MongoDB connection
│   ├── controllers/         # Auth, leads, users, teams, reports, audit, webhooks
│   ├── middleware/          # JWT authorization and webhook API key auth
│   ├── models/              # Organization, User, Team, Lead, Activity, AuditLog, WebhookKey
│   ├── routes/              # Express API routes
│   ├── utils/               # Audit, CSV, migration, token and reminder utilities
│   ├── Dockerfile
│   └── server.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── hooks/           # TanStack Query hooks
│   │   ├── pages/           # Dashboard, Leads, Pipeline, Reports, Team, Audit, Webhooks, Profile
│   │   ├── services/        # Authenticated Axios client
│   │   ├── store/           # Zustand auth store
│   │   └── App.jsx
│   ├── Dockerfile
│   └── nginx.conf           # React Router SPA fallback
└── docker-compose.yml       # MongoDB, backend and frontend
```

---

## Getting Started

### Option 1: Run with Docker Compose

Requirements: Docker with the Compose plugin.

From the repository root, run:

```bash
docker compose up --build
```

Open the app at [http://localhost:3000](http://localhost:3000). The API is exposed at `http://localhost:5000`; MongoDB data is stored in the persistent `mongodb_data` volume.

Compose uses a local development JWT secret by default. Set `JWT_SECRET` in your shell or a root `.env` file before using this setup beyond local development. Stop containers with `docker compose down`. To also delete the local database, use `docker compose down -v`.

### Option 2: Run services locally

Requirements: Node.js 20 or later, npm, and MongoDB (local or Atlas).

1. Install and configure the backend:

   ```bash
   cd backend
   npm install
   ```

   Copy `.env.example` to `.env`, then set `MONGO_URI`, `JWT_SECRET`, and `CLIENT_URL=http://localhost:5173`.

2. Start the API from `backend/`:

   ```bash
   npm run dev
   ```

3. In another terminal, install and start the frontend:

   ```bash
   cd frontend
   npm install
   ```

   Create `frontend/.env` with:

   ```env
   VITE_API_URL=http://localhost:5000/api
   ```

   Then run:

   ```bash
   npm run dev
   ```

The Vite app runs at [http://localhost:5173](http://localhost:5173), and the API runs at `http://localhost:5000`.

### First workspace

Register at `/register` to create a workspace. The registering user becomes that workspace's admin. Admins can add managers and sales reps from the Team page; staff accounts are created inside the current workspace.

### Optional: email reminders

Set SMTP values in `backend/.env` to send the daily follow-up digest. In-app reminders work without email settings.

```env
EMAIL_HOST=smtp.gmail.com
EMAIL_PORT=587
EMAIL_USER=your_email@gmail.com
EMAIL_PASS=your_app_password
EMAIL_FROM=LeadFlow CRM <your_email@gmail.com>
# REMINDER_CRON=0 9 * * *
```

---

## User Roles

| Role | Access |
|---|---|
| **Admin** | Manage data and users inside their workspace, create teams and webhook keys, view reports, and access all workspace audit logs. |
| **Manager** | Work with leads in their workspace, assign or delete leads, and review team reports and team lead audit activity. Bulk actions are limited to their team scope. |
| **Sales Rep** | Create leads and view or update leads assigned to them; bulk-update their own stages and follow-up dates; view personal performance metrics. |

All tenant data is scoped to the user's organization. Sales rep lead access is additionally restricted to their assigned leads.

---

## Environment Variables

### Backend (`backend/.env`)

| Variable | Description |
|---|---|
| `PORT` | API port; defaults to `5000` |
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Secret used to sign JWTs; use a long random value |
| `JWT_EXPIRES_IN` | Token lifetime, for example `7d` |
| `CLIENT_URL` | Allowed frontend origin(s), comma separated; local Vite default is `http://localhost:5173` |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USER`, `EMAIL_PASS`, `EMAIL_FROM` | Optional SMTP settings for reminder emails |
| `REMINDER_CRON` | Optional reminder schedule; defaults to `0 9 * * *` |

### Frontend (`frontend/.env`)

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend API base URL, including `/api`; for local development use `http://localhost:5000/api` |

---

## API Overview

All endpoints require `Authorization: Bearer <token>` except registration, login, and webhook lead ingestion. Webhook ingestion uses an `x-api-key` header. Lead and user data is restricted to the authenticated user's workspace.

| Method | Endpoint | Description | Access |
|---|---|---|---|
| `POST` | `/api/auth/register` | Create a workspace and its admin account | Public |
| `POST` | `/api/auth/login` | Sign in and receive a JWT | Public |
| `GET` | `/api/auth/me` | Get the current user and workspace | Authenticated |
| `PATCH` | `/api/auth/profile` | Update your name and phone | Authenticated |
| `PATCH` | `/api/auth/password` | Change your password | Authenticated |
| `GET` | `/api/leads` | List leads; supports search, stage, source, and assignee filters | Authenticated; reps see assigned leads |
| `POST` | `/api/leads` | Create a lead | Authenticated |
| `GET` | `/api/leads/export` | Export visible, filtered leads as CSV | Authenticated |
| `POST` | `/api/leads/import` | Import a CSV file (maximum 2 MB) | Authenticated |
| `PATCH` | `/api/leads/bulk-action` | Bulk update stage, follow-up date, or assignee | Authenticated; role and scope restrictions apply |
| `GET` | `/api/leads/:id` | Get lead details | Authenticated; reps require assignment |
| `PUT` | `/api/leads/:id` | Update a lead | Authenticated; reps require assignment |
| `PATCH` | `/api/leads/:id/stage` | Update a lead stage | Authenticated; reps require assignment |
| `PATCH` | `/api/leads/:id/assign` | Assign a lead | Admin, Manager |
| `DELETE` | `/api/leads/:id` | Delete a lead | Admin, Manager |
| `GET` | `/api/dashboard/stats` | Workspace dashboard or rep metrics | Authenticated |
| `GET` | `/api/reminders` | Get your due and overdue reminders | Authenticated |
| `POST` | `/api/reminders/send-now` | Run the reminder email job immediately | Admin |
| `GET` | `/api/users` | List workspace users | Admin, Manager |
| `POST` | `/api/users` | Create a manager or sales rep in the workspace | Admin |
| `PATCH` | `/api/users/:id` | Update user role, team, or status | Admin |
| `GET` | `/api/teams` | List teams | Admin, Manager |
| `POST` | `/api/teams` | Create a team | Admin |
| `PUT` | `/api/teams/:id` | Update a team | Admin |
| `DELETE` | `/api/teams/:id` | Delete a team | Admin |
| `GET` | `/api/reports/team` | Team and sales rep performance report | Admin, Manager |
| `GET` | `/api/audit-logs` | Paginated audit history; managers see team lead activity | Admin, Manager |
| `GET` | `/api/audit-logs/entity/:entityType/:entityId` | Get entity audit history | Admin, Manager |
| `POST` | `/api/webhooks/leads` | Capture a lead; deduplicates by email per workspace | Webhook API key |
| `GET` | `/api/webhooks/keys` | List webhook keys | Admin |
| `POST` | `/api/webhooks/keys` | Create a webhook key; raw key is returned once | Admin |
| `PATCH` | `/api/webhooks/keys/:id` | Update or activate/deactivate a webhook key | Admin |
| `DELETE` | `/api/webhooks/keys/:id` | Delete a webhook key | Admin |
| `GET` | `/` | API health message | Public |

> The activity route module exists, but it is not currently mounted in `backend/server.js`; activity API endpoints are therefore not listed as available routes.

---

## Deployment

| Part | Platform | Notes |
|---|---|---|
| Frontend | Vercel | Set root directory to `frontend` and configure `VITE_API_URL`; SPA routing is configured for refreshes. |
| Backend | Render | Set root directory to `backend`; build with `npm install`, start with `npm start`, and configure backend environment variables. |
| Database | MongoDB Atlas | Configure network access and credentials for the hosted backend. |
| Local full stack | Docker Compose | `docker compose up --build`; frontend at port `3000`, API at port `5000`. |

---

## Roadmap

- [x] Workspace registration and organization-level data isolation
- [x] Role-based access for admins, managers, and sales reps
- [x] Lead pipeline, follow-up reminders, dashboard, and sales reports
- [x] CSV lead import and export
- [x] Audit logs with manager team scope
- [x] Webhook lead capture and admin key management
- [x] Bulk lead actions
- [x] User profile and password settings
- [x] Docker Compose local development setup

---

## Author

**Sukanya Rana** - [GitHub](https://github.com/Sukanya1103) | [LinkedIn](https://www.linkedin.com/in/sukanya-rana-719832345)

---

## License

This project is built for educational purposes as part of a college project.