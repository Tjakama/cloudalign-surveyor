# Phone testing

Cloudalign Surveyor is available as a responsive web app and can be added to a phone's home screen. It uses the same live Next.js API and Supabase data as the desktop app, so a network connection is required.

## Prepare the test

1. Deploy the current project to Vercel and wait for the production deployment to show **Ready**.
2. Open the production HTTPS URL on the phone. Phone installation and camera/location permissions require HTTPS (localhost is the exception for local development).
3. Sign in with an existing account for the Engineer or Tech Lead role.

## Add it to the home screen

- **Android:** Open the app in Chrome, open the browser menu, then choose **Install app** or **Add to Home screen**.
- **iPhone:** Open the app in Safari, tap **Share**, then choose **Add to Home Screen**.

The app icon and launch settings come from `frontend/public/manifest.json` and `frontend/public/icons/`.

## Check the field workflow

1. In an Engineer account, open an assigned solar survey and move between System details, Installation photos, and BOM review.
2. Enter GPS coordinates or allow location access and use **Auto-detect GPS**. Take the three required site photos with the phone camera.
3. Save the draft, leave and reopen the task, then confirm the saved fields and photos remain.
4. Submit the survey and confirm its status appears as **Pending Review** in the Tech Lead dashboard.
5. In a Tech Lead account, open the report, review its photos and BOM, save edits, and approve it or request changes.

Test once in portrait and once in landscape. The app needs an active internet connection for sign-in, saving, report review, and photo uploads. Camera and GPS access are requested by the browser when those features are used.

## Current delivery format

This setup supports phone browsers and home-screen installation. It does not generate an Android APK or provide offline survey submission; those require a separate native/offline implementation.
