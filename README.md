# Devlog

A lightweight daily development activity tracker. Add an activity with its date, description, and time spent in hours. The dashboard calculates total time, activity count, active days, and average time per active day.

## Run locally

Open `index.html` in a modern browser. Activities, including their Work Type (Bug Fix, Development, or Extras), are synchronized to the signed-in user's private Firestore collection. For install prompts and service-worker behavior, serve the site over HTTPS (or localhost).

## Sign-in

The app uses Firebase Authentication with email/password and Google sign-in, matching the setup used by `sts`.

1. In Firebase Console, enable Email/Password and Google under Authentication → Sign-in method.
2. Add the hosted site domain to Authentication → Settings → Authorized domains.
3. Ensure the Firebase web app configuration in `app.js` belongs to a project with Authentication enabled.
4. Create a Firestore database and publish `firestore.rules` in Firestore Rules.

## Install on Android

Open the HTTPS site in a supported Android browser. When the browser reports that installation is available, the page shows an **Install app** prompt. Choose **Install** to add **My Timeline** to the home screen.
