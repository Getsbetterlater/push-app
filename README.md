# Gym Management App with Supabase Authentication

A Next.js application for gym management with TypeScript, Tailwind CSS, and Supabase authentication.

## Features

- Next.js 15 with App Router
- TypeScript
- Tailwind CSS
- Supabase Authentication
- Multi-tenant gym management (one gym per admin)
- Admin user management with metadata
- Protected routes with middleware
- Server-side rendering with authentication
- Row Level Security (RLS) for data isolation

## Getting Started

### Prerequisites

- Node.js 18+ installed
- A Supabase account and project

### Setup

1. Install dependencies:

```bash
npm install
```

2. Create a Supabase project at [https://supabase.com](https://supabase.com)

3. Copy the environment variables:

```bash
cp .env.local.example .env.local
```

4. Update `.env.local` with your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=your-project-url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

You can find these values in your Supabase project settings under API:
- **Project URL** and **anon public** key are under "Project API keys"
- **service_role** key is under "Project API keys" (⚠️ Keep this secret! Never expose it to the client)

5. Set up the database schema:

Follow the instructions in [`supabase/SETUP.md`](./supabase/SETUP.md) to create the required database tables.

### Running the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## Project Structure

```
├── app/
│   ├── login/          # Login page and actions
│   ├── signup/         # Signup page with gym/admin fields
│   ├── dashboard/      # Protected dashboard page
│   └── page.tsx        # Home page
├── lib/
│   └── supabase/       # Supabase client utilities
│       ├── client.ts   # Client-side Supabase client
│       ├── server.ts   # Server-side Supabase client
│       └── middleware.ts # Middleware utilities
├── supabase/
│   ├── migrations/     # Database migration files
│   └── SETUP.md        # Database setup guide
└── middleware.ts       # Next.js middleware for auth
```

## Database Schema

### Gyms Table
- Stores gym information
- Links gym to admin user (owner)
- RLS policies ensure data isolation

### User Metadata
- Admin name stored in auth.users metadata
- Accessible via `user.user_metadata.admin_name`

## Authentication Flow

1. New gym admins sign up at `/signup` with:
   - Gym name
   - Admin name
   - Email
   - Password
2. On signup, the system:
   - Creates a user account with admin metadata
   - Creates a gym record linked to the admin
3. Users can sign in at `/login`
4. Authenticated users are redirected to `/dashboard`
5. The middleware protects routes and redirects unauthenticated users to `/login`
6. Dashboard displays gym and admin information
7. Users can sign out from the dashboard

## Learn More

- [Next.js Documentation](https://nextjs.org/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
