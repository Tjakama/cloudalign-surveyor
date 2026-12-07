# Microsoft Entra sign-in

Complete these steps before deploying the sign-in change. Users sign in with Microsoft and the app looks up their existing CloudAlign role by their immutable Microsoft Entra user object ID, within the one configured tenant.

1. Use the Microsoft Entra app registration for this tenant. Add the Web redirect URI `https://cloudalign-surveyor.vercel.app/api/auth/callback/microsoft-entra-id`. For local sign-in also register `http://localhost:3000/api/auth/callback/microsoft-entra-id`.
2. Set `AUTH_MICROSOFT_ENTRA_ID_TENANT_ID`, `AUTH_MICROSOFT_ENTRA_ID_ID`, `AUTH_MICROSOFT_ENTRA_ID_SECRET`, and a long random `AUTH_SECRET` in Vercel Production. Use the app registration's client ID and client secret **value**. Keep these values in the environment.
3. Run [the additive schema change](../database/add-entra-object-id.sql) in the Supabase SQL Editor. The change preserves the existing CloudAlign user IDs and task assignments.
4. In the Entra directory, look up each existing user's **Object ID**. Set `"entraObjectId"` on their corresponding `"User"` row using the lowercase Object ID. Confirm at least one linked user has the `ADMIN` role before deploying.

For an existing account, update by CloudAlign user ID after verifying the account and object ID together:

```sql
UPDATE "User"
SET "entraObjectId" = lower('<Entra user object ID>')
WHERE "id" = '<existing CloudAlign user ID>';
```

If the project previously used only the built-in master login, create the first Admin as a real work-account row:

```sql
INSERT INTO "User" ("id", "name", "email", "role", "entraObjectId", "createdAt", "updatedAt")
VALUES (gen_random_uuid()::text, '<name>', '<work email>', 'ADMIN',
        lower('<Entra user object ID>'), now(), now());
```

After deploying, existing sessions expire and users must sign in again. Verify that an Admin can open the directory, a Tech Lead can assign a survey, and an Engineer can open their own survey. New accounts can be linked from **Add user** in the Admin panel by entering the person's Entra Object ID.

## Shared Test Admin

To enable password sign-in for Admin testing, set `TEST_ADMIN_PASSWORD` in the deployment environment to a password of at least 20 characters. Testers use the main email and password form with `admin@cloudalign.co.za`. Share the password through the team's password manager. The account has Admin permissions in the connected database.

Test users can be added with their Entra Object ID blank. They appear in the directory for role and deletion testing and can sign in once their own Entra identity is linked. The database schema change is still required. The Test Admin itself is provisioned from the environment and does not require a user row.

The shared password is separate from Microsoft sign-in. Test sessions last eight hours. Rotate or remove `TEST_ADMIN_PASSWORD` and redeploy to invalidate active Test Admin sessions.
