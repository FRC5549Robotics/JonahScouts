Default URL https://adventurous-antelope-89.convex.cloud
Check that the chosen deployment matches this URL in the dashboard. Change the URL in Setup if using a different deployment.

# Gryphon 9 • Team 5549

## Choose how to run

- One laptop can run the portable HTML without a GitHub account. In Setup use a real event key and TBA Read API key. After a successful import the open, visible tab polls scores every 30 seconds, standings every minute and schedule and team changes every two minutes. The buttons for stored practice events do not start polling. Reloading clears credentials. Only the strategy laptop needs the TBA key.
- Use the website folder for a consistent HTTPS address on phones. Hosting is independent of the live database. The public files contain the supplied creator credit and contact email. Publish only if the team wants these public.
- Shared scouting requires one Convex deployment. Use a new dedicated project. No credentials, server deployment or team membership are included.

## Publish the website

A team owner can create FRC5549Robotics/gryphon-scouting. Give the publishing account write access to that repo and grant the GitHub connector access only if using it to publish. Upload the *contents* of the Pages ZIP, with index.html at the root. Choose Settings → Pages → Deploy from a branch → main, root. Alternatively use another HTTPS static host. Never upload team exports, .env files or keys to the public site. To rebuild from source use node pages.mjs in a fresh checkout. The output is site/. Update the cache version in sw.js whenever replacing assets.

## Set up the database once

From the extracted source directory use Node 22 or later and run:

    npm install
    npx convex dev

Sign in and create or select a dedicated deployment. Leave the development command running during setup. In the Convex dashboard set GRYPHON_HOST and GRYPHON_SCOUT to two different nonempty codes without leading or trailing spaces. Long random codes are strongly recommended because anyone with a code can access team reports. Generate them privately using a password manager. Share only the scout code with scouts. Use the host code on one trusted device. These are shared team codes, not individual accounts. Either code can read all uploaded observations, names and notes and submit edits. The host code also controls event setup. Rotate codes after events. Do not use a Convex deploy key in the app.

Use npm run deploy for production. Configure the same two variable names separately in production. Copy the production deployment URL ending in .convex.cloud. Check all devices use that exact same URL. No GitHub tokens are required on scouting devices.

## Practice before competition

1. Host opens Setup, imports the event and configures scoring, questions, symmetry and a roster before anyone scouts. Under Live event → Team sync, paste the deployment URL, event key and host code. Select Publish as host. Check the status timestamp. One host per event. The event configuration locks question IDs after the first upload. Keep baseline size below 900 KB, including the field image.
2. Scouts open the same app, select Setup → Live event → Team sync, enter that URL, the event key and scout code, and choose Join as scout. No TBA key needed. Start with a fresh local workspace for a new event. Connecting uploads existing local reports for that event. To test, use a separate deployment or test event. Avoid syncing practice reports into a real event.
3. Choose stations under Matches. Save a report and check it arrives on the laptop. With working internet and foreground tabs expect several seconds of delay. Phone browsers suspend background tabs. Keep the host open, awake and connected. Check the timestamp, last successful TBA import and pending counts. Refresh now requests an immediate poll. For a real TBA refresh after a reload, import again with the read key.
4. Save offline, reconnect and verify the report arrives once. The device keeps observations in IndexedDB, retries while open and reconciles on rejoining. Reloading requires re-entering the team code. Use a single tab per device. Different hostnames and local HTML file paths can use separate storage. Export JSON before upgrading or moving. Use QR or JSON when venue connectivity fails or when a device cannot connect. Do not rely on the browser retaining unsynced data indefinitely.
5. Sync covers match observations, auto strokes, pit notes, official standings, schedule and host configuration. Photos taken by scouts and picklists stay local. Remote TBA photo links may require internet. Report timestamps decide newer edits. Set device clocks to automatic. For conflicts preserve exports and resolve by editing the correct report again. Do not use sensitive personal information. The backend uses one shared event per key. There is no automatic expiration or deletion.
6. Run npm test for local regression checks. These simulate the browser, TBA and Convex database handlers. They cannot establish live credentials, network behavior or actual phone reliability. Before competition, repeat the six-station test on real devices and confirm offline reopening, camera access, permissions and corrections.

To disconnect use Setup → Disconnect. Stop TBA updates separately. The app keeps the deployment URL locally but does not put codes in JSON exports, HTML or URLs.
