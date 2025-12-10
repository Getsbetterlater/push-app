# Supabase Setup Guide

This guide will help you set up the database schema for your gym management app.

## Database Setup

### Option 1: Using Supabase Dashboard (Recommended)

Run the migrations in order:

1. Go to your Supabase project dashboard
2. Navigate to the SQL Editor (left sidebar)
3. Click "New Query"
4. Copy and paste the contents of `supabase/migrations/20241204_create_gyms_table.sql`
5. Click "Run" to execute the migration
6. Repeat steps 3-5 for:
   - `supabase/migrations/20241204_create_trainers_table.sql`
   - `supabase/migrations/20241204_create_clients_table.sql`
   - `supabase/migrations/20241204_add_user_id_to_trainers.sql`
   - `supabase/migrations/20241204_create_imports_table.sql`
   - `supabase/migrations/20241204_storage_policies.sql`
   - `supabase/migrations/20241204_fix_trainer_and_imports_rls.sql`

### Option 2: Using Supabase CLI

If you have the Supabase CLI installed:

```bash
# Link your project
supabase link --project-ref your-project-ref

# Push the migration
supabase db push
```

## Database Schema

The migrations create the following:

### Tables

**gyms**
- `id` (UUID, Primary Key) - Unique identifier for the gym
- `name` (TEXT) - Name of the gym
- `owner_id` (UUID, Foreign Key) - References the admin user in auth.users
- `created_at` (TIMESTAMP) - When the gym was created
- `updated_at` (TIMESTAMP) - Last update timestamp

**trainers**
- `id` (UUID, Primary Key) - Unique identifier for the trainer
- `gym_id` (UUID, Foreign Key) - References the gym (CASCADE on delete)
- `name` (TEXT) - Trainer's full name
- `email` (TEXT, Optional) - Trainer's email address
- `phone` (TEXT, Optional) - Trainer's phone number
- `created_at` (TIMESTAMP) - When the trainer was added
- `updated_at` (TIMESTAMP) - Last update timestamp

**clients**
- `id` (UUID, Primary Key) - Unique identifier for the client
- `gym_id` (UUID, Foreign Key) - References the gym (CASCADE on delete)
- `trainer_id` (UUID, Foreign Key, Optional) - References the assigned trainer (SET NULL on delete)
- `name` (TEXT) - Client's full name
- `email` (TEXT, Optional) - Client's email address
- `phone` (TEXT, Optional) - Client's phone number
- `created_at` (TIMESTAMP) - When the client was added
- `updated_at` (TIMESTAMP) - Last update timestamp

### Relationships

```
gyms (1) ──< (many) trainers
gyms (1) ──< (many) clients
trainers (1) ──< (many) clients
```

- Each gym can have multiple trainers and clients
- Each trainer belongs to one gym
- Each client belongs to one gym and can be assigned to one trainer
- When a gym is deleted, all its trainers and clients are deleted (CASCADE)
- When a trainer is deleted, their clients remain but trainer_id is set to NULL

### Security

Row Level Security (RLS) is enabled on all tables with the following policies:

**Gyms:**
- Gym owners can view their own gym
- Gym owners can update their own gym
- Authenticated users can create gyms (linked to themselves)

**Trainers:**
- Gym owners can view, create, update, and delete their gym's trainers
- All operations check that the gym belongs to the authenticated user

**Clients:**
- Gym owners can view, create, update, and delete their gym's clients
- All operations check that the gym belongs to the authenticated user

### User Metadata

When a user signs up, the following metadata is stored:
- `admin_name` - The full name of the gym administrator

## Verification

After running all migrations, verify they were successful:

1. Go to the Table Editor in Supabase
2. You should see three tables: `gyms`, `trainers`, and `clients`
3. Click on each table to view its structure
4. Check the "Policies" tab on each table to verify RLS policies are active
5. Verify foreign key relationships in the table definitions

## Testing

1. Sign up a new account at `/signup`
2. Fill in:
   - Gym name
   - Admin name
   - Email
   - Password
3. After signup, you should be redirected to the dashboard
4. The dashboard should display your gym name and admin name

## Troubleshooting

If you encounter errors:

1. **"relation public.gyms/trainers/clients does not exist"**
   - The migration hasn't been run yet
   - Follow the setup steps above in the correct order

2. **"permission denied for table"**
   - RLS policies may not be set up correctly
   - Re-run the migration or check the policies in the Supabase dashboard

3. **"Gym/Trainer/Client creation failed"**
   - Check the browser console for detailed error messages
   - Verify RLS policies allow INSERT operations

4. **Foreign key constraint errors**
   - Ensure migrations are run in order (gyms → trainers → clients)
   - When creating trainers, ensure the gym_id exists
   - When creating clients with a trainer, ensure the trainer_id exists and belongs to the same gym

5. **"function public.handle_updated_at() does not exist"**
   - The gyms migration must be run first as it creates this function
   - Run migrations in the correct order
