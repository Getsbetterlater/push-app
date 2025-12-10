# Service Role Key Usage

## What is the Service Role Key?

The service role key is a special Supabase API key with elevated privileges that **bypasses Row Level Security (RLS)** policies. It has full access to your database.

## Why We Use It

In this application, we use the service role key specifically during user signup for gym creation. Here's why:

### The Problem

During signup:
1. User creates an account with `supabase.auth.signUp()`
2. We immediately try to create a gym record for them
3. **BUT** - The user session isn't established yet in the server context
4. `auth.uid()` returns `null` in RLS policies
5. The gym insert is blocked by RLS

### The Solution

We use a service role client to create the gym record, which bypasses RLS. This is safe because:
- We explicitly set the `owner_id` to the newly created user's ID
- This only happens during signup, not for other operations
- The operation is controlled server-side (never exposed to clients)

## Security Considerations

### ⚠️ CRITICAL: Keep This Key Secret

- **NEVER** commit the service role key to version control
- **NEVER** expose it to client-side code
- **NEVER** include it in any public/client-accessible environment variables
- Only use it in server-side code (Server Actions, API Routes)

### When to Use Service Role

Use the service role client **ONLY** for:
- Initial gym creation during signup
- Admin operations that need to bypass RLS
- System-level operations that span multiple users' data

### When NOT to Use Service Role

Do **NOT** use it for:
- Regular CRUD operations (use regular Supabase client)
- Any client-side operations
- Operations where RLS policies should apply

## Implementation

### Service Role Client

Located at: `lib/supabase/service-role.ts`

```typescript
export function createServiceRoleClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  )
}
```

### Usage Example

From `app/login/actions.ts`:

```typescript
// Create user
const { data: authData } = await supabase.auth.signUp({...})

// Use service role to create gym (bypasses RLS)
const serviceRoleClient = createServiceRoleClient()
await serviceRoleClient
  .from('gyms')
  .insert({
    name: gymName,
    owner_id: authData.user.id, // Explicitly set to new user
  })
```

## Alternative Approaches

If you want to avoid using the service role key, you could:

1. **Use a Postgres Function with SECURITY DEFINER**
   - Create a database function that runs with elevated privileges
   - Call it from your application
   - More complex but avoids service role key in app code

2. **Modify RLS Policies**
   - Create a more permissive INSERT policy for gyms
   - Allow inserts where `owner_id` matches the user being created
   - Still has timing issues with `auth.uid()`

3. **Two-Step Signup**
   - Sign up user first
   - Redirect to a "complete profile" page
   - Create gym after session is fully established
   - Less ideal user experience

## Getting Your Service Role Key

1. Go to your Supabase project dashboard
2. Navigate to **Settings** → **API**
3. Find the **service_role** key under "Project API keys"
4. Copy it and add to your `.env.local` file
5. **Never** add it to `.env.local.example` or commit it to git

## Environment Variables

```env
# .env.local (NOT committed to git)
SUPABASE_SERVICE_ROLE_KEY=eyJhbGc...your-actual-key

# .env.local.example (committed to git)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key
```

The `.gitignore` file should already exclude `.env.local` to prevent accidental commits.
