# OfficeTrack

Assign. Track. Complete.

OfficeTrack is an internal office task platform. One administrator assigns work. Employees see only their own tasks, move them from Pending to In Progress, and submit them for review. A task becomes Completed only after the administrator approves it.

## Stack

- Frontend: React, Vite, TypeScript, Tailwind CSS, shadcn-style components (Radix, CVA), React Router, TanStack Query, React Hook Form, Zod, Recharts, Axios
- Backend: Node.js, Express, TypeScript, Prisma, PostgreSQL, JWT in an HTTP-only cookie
- Passwords: bcrypt (via `bcryptjs`, cost factor 12)
- Reports: jsPDF and jspdf-autotable in the browser

## Requirements

- Node.js 20 or newer
- PostgreSQL, configured with `DATABASE_URL` in `backend/.env`

`docker compose up -d` starts a local database on port **5433** if you are not using the hosted database.

## Setup

Backend:

```bash
cd backend
copy .env.example .env
```

Edit `backend/.env` and set:

- `DATABASE_URL`
- `JWT_SECRET` (at least 32 characters)
- `ADMIN_EMAIL`
- `FRONTEND_URL` (default `http://localhost:5173`)
- `ORGANIZATION_NAME`
- `APP_TIMEZONE` (default `Asia/Kolkata`, used for “today” and overdue dates)

Then:

```bash
npm install
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

The API listens on `http://localhost:4000`.

Frontend, in a second terminal:

```bash
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

On PowerShell, `copy` works as written. On macOS or Linux, use `cp` instead of `copy`.

## Sign in

There is no public registration. The seed script creates the office accounts. The initial password is the lowercase first name plus `123` (Kishor signs in with `kishor123`). People can change that password from their profile.

| Name | Email | Role |
| --- | --- | --- |
| Kishor Lokhande | lokhande.kishor@mahindra.com | Administrator |
| Sunil Akolkar | akolkar.sunil@mahindra.com | Employee |
| Amol Ramkar | ramkar.amol@mahindra.com | Employee |
| Vaibhav Deshmukh | deshmukh.vaibhav@mahindra.com | Employee |
| Ramesh Patil | patil.ramesh4@mahindra.com | Employee |
| Prashant Patil | patil.prashant21@mahindra.com | Employee |

Running the seed again does not change an account that already exists.

## Roles

| | Administrator | Employee |
| --- | --- | --- |
| Tasks | All tasks | Only tasks assigned to them |
| Create, edit, reassign, delete | Yes | No |
| Target date and assignee | Yes | No |
| Start task | No | Pending → In Progress |
| Submit for review | No | In Progress → In Review |
| Approve or request changes | In Review only | No |
| Analytics, reports, employees | Yes | No |

Authorization is enforced in the API. The signed-in user comes from the verified session, not from the request body. An employee task query always includes that user’s id, so changing an id in the URL returns 404.

Deleted tasks are soft-deleted (`deletedAt`) and left out of lists, analytics, and reports. History rows remain in the database.

Completion rate is completed tasks divided by tasks whose task date falls in the selected period, excluding deleted tasks.

## Scripts

Backend:

- `npm run dev` — API with reload
- `npm run build` then `npm start` — production build
- `npm run typecheck`
- `npm run db:seed`

Frontend:

- `npm run dev`
- `npm run build`
- `npm run preview`

## Production notes

- Serve the app over HTTPS.
- Set `NODE_ENV=production` so the session cookie is marked `Secure`.
- Keep the frontend and API on the same site (for example one domain with `/api` proxied to the backend). The cookie uses `SameSite=Lax`, which is correct for that setup.
- Set `FRONTEND_URL` to the exact browser origin. Credentials are not accepted from other origins.
- Do not commit `.env` files.
