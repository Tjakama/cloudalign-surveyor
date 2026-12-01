# Vercel and Supabase database setup

The Next.js API routes access Supabase Postgres through Prisma. Vercel does not read the ignored `frontend/.env` file, so the database connection must also be set in the Vercel project.

## Configure Vercel

1. In the Vercel project, open **Settings → Environment Variables**.
2. Add `DATABASE_URL` for the environments you use (Preview and/or Production).
3. In Supabase, open **Connect → Transaction pooler** and copy its connection string. Use that full string in Vercel, replacing the password placeholder. It should use port `6543` and the pooler hostname supplied by Supabase. Add `pgbouncer=true&connection_limit=1` to its query string (or append `&pgbouncer=true&connection_limit=1` if it already has query parameters).
4. Redeploy after saving the variable.

Use the connection string from the Supabase dashboard rather than constructing the pooler hostname or username. The password must be URL-encoded if it contains reserved characters such as `@`, `#`, `?`, or `&`. Do not expose the database password in client-side variables such as `NEXT_PUBLIC_*`.

The local `frontend/.env` currently points Prisma at the direct database host. Supabase direct connections may require IPv6, while the shared pooler supports IPv4 and transaction pooling is suited to serverless functions. Keep the local value if it works locally; set the Vercel `DATABASE_URL` to the transaction pooler value.

## If the page still reports an error

The team page now displays API errors instead of showing a misleading empty table. Check the message and the Vercel function logs:

- A missing `DATABASE_URL` means the variable was not added to the environment receiving the deployment, or the project was not redeployed.
- A connection or authentication error usually means the connection string, password encoding, pooler username, or Supabase project status needs attention.
- A missing `User` table means the Prisma schema has not been applied to that Supabase database. This repository does not contain Prisma migration files, so inspect the existing Supabase schema before applying any schema changes.

The Vercel project's **Root Directory** should be `frontend`, where the Next.js `package.json` and Prisma schema are located.
