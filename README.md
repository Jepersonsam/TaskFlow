# TaskFlow — Personal Task Management & Notes Platform

TaskFlow is a modern, responsive personal productivity application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **shadcn/ui**, **dnd-kit**, **Recharts**, and **Supabase** (PostgreSQL + Auth + Row Level Security).

## Features

- **Dashboard**: Real-time statistics (Total, To Do, In Progress, Completed, Overdue), completion rate, 7-day activity chart, today's focus tasks, upcoming deadlines, recently updated tasks, pinned notes, and quick add actions.
- **My Tasks (Kanban Board)**: Drag-and-drop across **To Do**, **In Progress**, and **Done** with optimistic UI updates, rollback on errors, search, filtering (status, category, priority, deadline), sorting, and task detail modal with delete confirmation.
- **Notes**: Markdown editor with formatting toolbar and live preview, debounced auto-save with status indicator, pin/unpin, archive/restore, search, category association, and permanent delete confirmation.
- **Calendar**: Monthly, Weekly, and Daily views displaying tasks by due date, click-to-create with prefilled due date, and click-to-edit task details.
- **Categories**: Color-coded categories with task/note counts, automatic default categories (`Work`, `Personal`, `Study`, `Project`, `Others`), and safe deletion with optional reassignment.
- **Settings**: Profile name, timezone preference, Light/Dark/System theme persistence, and account sign-out.
- **Authentication & Security**: Supabase Email/Password sign up, sign in, session refresh via Next.js `proxy.ts`, protected routes, and strict Row Level Security (RLS) on all tables.

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Supabase

1. Create a free project at [supabase.com](https://supabase.com).
2. Copy `.env.example` to `.env.local`:
   ```bash
   cp .env.example .env.local
   ```
3. Fill in `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from **Project Settings → API** in your Supabase dashboard.
4. Open the **SQL Editor** in Supabase and run the migration script:
   - `supabase/migrations/20261201000001_initial_schema.sql`

> **Note**: If `.env.local` is not configured yet, TaskFlow automatically displays a `/setup` guide instead of failing.

### 3. Run the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Verification Commands

```bash
npx tsc --noEmit
npm run lint
npm run build
```

## Deploying to Vercel

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Import the project in [vercel.com/new](https://vercel.com/new).
3. Add the environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. In Supabase **Authentication → URL Configuration**, add your production Vercel URL (`https://your-app.vercel.app/**`) to **Redirect URLs**.
5. Deploy!
