# Solar survey setup

## Supabase photo storage

When configured, the app stores new Solar survey images in a private Supabase Storage bucket. If storage settings are missing, resized photos are saved with the survey in the existing task database. The task API includes inline photos only for the assigned engineer and Tech Leads.

1. In the Supabase project used by this app, open **Storage** and create a **private** bucket named `solar-survey-photos`.
2. Add the following server-side variables to `frontend/.env.local` for local testing and to the Vercel project for preview and production deployments:

   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_SOLAR_PHOTOS_BUCKET=solar-survey-photos`
   - `AUTH_SECRET` (or `NEXTAUTH_SECRET`)

3. Restart the local Next.js server after changing environment variables. Redeploy Vercel after adding them there.

Keep `SUPABASE_SERVICE_ROLE_KEY` server-only. Do not add a `NEXT_PUBLIC_` prefix or commit the actual key. The API checks the signed session and task assignment before uploading or creating a short-lived photo link.

Existing reports with inline `data:` photos remain readable. Submitting or editing a report moves inline photos to Storage when the server is configured.

## Survey review flow

The task's operational status remains separate from the Solar report status. The report moves through `Draft`, `Submitted`, `Needs changes`, and `Approved`. Engineers can save and resume a draft; Tech Leads can edit submitted reports, request changes with a note, or approve them. A version check prevents a stale editor from silently replacing a newer report.

## Test checklist

- Sign in as an Engineer, open an assigned Solar task, enter location and system details, and confirm the draft save indicator updates.
- Leave the form and reopen it; the form values and captured photos should be restored.
- Capture all three required photos, review the generated BOM, and submit the report.
- Sign in as a Tech Lead, edit the submitted report, request changes with a note, then reopen it as the assigned Engineer and resubmit.
- Approve the resubmitted report and confirm the report status, task status, and last editor / timestamp.
- Check the Supabase bucket to confirm uploaded files are stored under the task ID and that no new `data:` image strings are written to the report.
