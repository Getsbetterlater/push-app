# Database Schema Overview

This document provides a comprehensive overview of the database schema for the gym management application.

## Entity Relationship Diagram

```
┌─────────────────┐
│   auth.users    │
│  (Supabase)     │
└────────┬────────┘
         │
         │ owner_id
         │
         ▼
┌─────────────────┐
│      gyms       │
├─────────────────┤
│ id (PK)         │
│ name            │
│ owner_id (FK)   │
│ created_at      │
│ updated_at      │
└────────┬────────┘
         │
         ├──────────────────┐
         │                  │
         │ gym_id           │ gym_id
         │                  │
         ▼                  ▼
┌─────────────────┐  ┌─────────────────┐
│    trainers     │  │     clients     │
├─────────────────┤  ├─────────────────┤
│ id (PK)         │  │ id (PK)         │
│ gym_id (FK)     │  │ gym_id (FK)     │
│ name            │  │ trainer_id (FK) │◄─┐
│ email           │  │ name            │  │
│ phone           │  │ email           │  │
│ created_at      │  │ phone           │  │
│ updated_at      │  │ created_at      │  │
└────────┬────────┘  │ updated_at      │  │
         │           └─────────────────┘  │
         │                                │
         └────────────trainer_id──────────┘
```

## Tables

### 1. gyms

Main table for gym organizations.

**Columns:**
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY, DEFAULT gen_random_uuid() | Unique gym identifier |
| name | TEXT | NOT NULL | Gym name |
| owner_id | UUID | REFERENCES auth.users(id) ON DELETE CASCADE | Admin user ID |
| created_at | TIMESTAMPTZ | DEFAULT now() | Creation timestamp |
| updated_at | TIMESTAMPTZ | DEFAULT now() | Last update timestamp |

**Indexes:**
- `gyms_owner_id_idx` on owner_id

**RLS Policies:**
- SELECT: Gym owners can view their own gym
- UPDATE: Gym owners can update their own gym
- INSERT: Authenticated users can create gyms (linked to themselves)

---

### 2. trainers

Trainers working at gyms.

**Columns:**
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY, DEFAULT gen_random_uuid() | Unique trainer identifier |
| gym_id | UUID | NOT NULL, REFERENCES gyms(id) ON DELETE CASCADE | Associated gym |
| name | TEXT | NOT NULL | Trainer's full name |
| email | TEXT | NULL | Trainer's email (optional) |
| phone | TEXT | NULL | Trainer's phone (optional) |
| created_at | TIMESTAMPTZ | DEFAULT now() | Creation timestamp |
| updated_at | TIMESTAMPTZ | DEFAULT now() | Last update timestamp |

**Indexes:**
- `trainers_gym_id_idx` on gym_id
- `trainers_email_idx` on email

**RLS Policies:**
- SELECT: Gym owners can view their gym's trainers
- INSERT: Gym owners can create trainers for their gym
- UPDATE: Gym owners can update their gym's trainers
- DELETE: Gym owners can delete their gym's trainers

---

### 3. clients

Gym members/clients.

**Columns:**
| Column | Type | Constraints | Description |
|--------|------|-------------|-------------|
| id | UUID | PRIMARY KEY, DEFAULT gen_random_uuid() | Unique client identifier |
| gym_id | UUID | NOT NULL, REFERENCES gyms(id) ON DELETE CASCADE | Associated gym |
| trainer_id | UUID | NULL, REFERENCES trainers(id) ON DELETE SET NULL | Assigned trainer (optional) |
| name | TEXT | NOT NULL | Client's full name |
| email | TEXT | NULL | Client's email (optional) |
| phone | TEXT | NULL | Client's phone (optional) |
| created_at | TIMESTAMPTZ | DEFAULT now() | Creation timestamp |
| updated_at | TIMESTAMPTZ | DEFAULT now() | Last update timestamp |

**Indexes:**
- `clients_gym_id_idx` on gym_id
- `clients_trainer_id_idx` on trainer_id
- `clients_email_idx` on email

**RLS Policies:**
- SELECT: Gym owners can view their gym's clients
- INSERT: Gym owners can create clients for their gym
- UPDATE: Gym owners can update their gym's clients
- DELETE: Gym owners can delete their gym's clients

---

## Relationships

### One-to-Many

1. **auth.users → gyms** (1:1)
   - One user can own one gym
   - `gyms.owner_id` references `auth.users.id`
   - On user delete: CASCADE (delete gym)

2. **gyms → trainers** (1:N)
   - One gym can have many trainers
   - `trainers.gym_id` references `gyms.id`
   - On gym delete: CASCADE (delete all trainers)

3. **gyms → clients** (1:N)
   - One gym can have many clients
   - `clients.gym_id` references `gyms.id`
   - On gym delete: CASCADE (delete all clients)

4. **trainers → clients** (1:N)
   - One trainer can have many clients
   - `clients.trainer_id` references `trainers.id`
   - On trainer delete: SET NULL (unassign trainer)

## Security Model

All tables use Row Level Security (RLS) to ensure data isolation:

- **Gym owners** have full CRUD access to their own gym data
- **Trainers and clients** are accessible only to the gym owner
- All policies verify ownership through the `gyms.owner_id = auth.uid()` check
- No cross-gym data access is possible

## Cascade Behaviors

- **Delete gym** → Deletes all trainers and clients
- **Delete trainer** → Clients remain, but `trainer_id` is set to NULL
- **Delete user** → Deletes their gym (and cascades to trainers/clients)

## Automatic Updates

All tables have an `updated_at` trigger that automatically updates the timestamp on any UPDATE operation using the `handle_updated_at()` function.

## Migration Order

Migrations must be run in this order:

1. `20241204_create_gyms_table.sql` (creates base table and `handle_updated_at()` function)
2. `20241204_create_trainers_table.sql` (depends on gyms)
3. `20241204_create_clients_table.sql` (depends on gyms and trainers)
