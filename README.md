# Gryphon 9 · FRC 5549

Created by Jonah Lee · jonahjlee@gmail.com

## Official standings

Setup → Try Chesapeake 2026 → Rankings → Official standings. The practice events use qualification data from https://www.thebluealliance.com/event/2026chcmp and https://www.thebluealliance.com/event/2026new . Refresh older event imports to load the extra columns. Tap a column to sort or a team for details. Scouting rankings remain separate.

## Getting started

Open the portable HTML or serve this directory over HTTPS. Select Setup and choose Try Newton without a key to open the bundled 2026new event. The snapshot includes 61 external photo links from https://www.thebluealliance.com/event/2026new . A network connection is required for remote pictures. The app shows team media from TBA when a supported photo link is available. These photos are not verified robot identifications. A local pit picture always takes priority. Missing images link to the TBA team page.

Run node test.mjs to check the project with Node 22+. Run node standalone.mjs to build the portable HTML in the parent folder. Existing v6 events on the same origin are upgraded. Back up v6 first via Setup, Export event JSON. For a different device or file path, import the backup into v7. The old template's answers are archived in exported JSON and never treated as completed cycles. Start every scout on the same configuration. Finish any open draft before upgrading.

## Strategy laptop

1. Setup → The Blue Alliance. Paste a read key from https://www.thebluealliance.com/account and type an event key. Select Import / refresh. A successful online import starts automatic updates while the tab is visible. See DEPLOY.md. Keys are only held in memory until reload. Scores, qualification order, predicted times and ranks depend on TBA availability. On a browser network or CORS error, the fallback command is `node import-tba.mjs EVENTKEY` with TBA_KEY set in your environment. Import the JSON in Setup. Never put a key in the hosted files.
2. Choose the event’s mirror or 180-degree rotation convention and a landscape field with the red wall at left. Completed cycles in auto and teleop are generic placeholders. Counters default to zero weight. Configure scores and endgame before scouting. Question editor changes take effect when Apply questions is clicked. Preserve IDs and types. Add roster names one per line. Save settings. Export this baseline as JSON for each scout. Do not change symmetry or questions between devices mid-event.
3. The six phones each select a unique station in Matches. Scout next match advances after save. Tap a counter to add one. Enter zero when nothing happened, leave an unobserved counter blank. Draw with your alliance wall at left for either color. Lift to start a separate stroke. Use Undo stroke to fix mistakes. Both alliances appear on one field in This match and Previous autos. Spatial overlap alone does not establish simultaneous occupancy.
4. Each phone chooses Send unsent QR. On the laptop choose Scan QR, allow the camera and leave it open for successive batches. Alternatively select screenshots. Verify the laptop tally before tapping Received on the transmitting phone. Use Resend all for another laptop. Edits become unsent again. Each code holds at most six reports subject to a size budget. Notes and complex paths make codes bigger. Numeric answers and stroke boundaries are retained, with up to 16 samples per stroke on a 64×64 grid. Use JSON for complete geometry, oversized notes, pit reports and photos. Back up regularly. Timestamps depend on accurate device clocks.
5. Rankings show phase averages even when another phase is missing. Only complete weighted totals enter overall averages and the alliance audit. Future matches are excluded from the missing count until their predicted or scheduled start, a recorded result, or an observed report. An alliance discrepancy cannot establish individual scout error.

## Deployment checks

Deploy only the Pages archive contents at the root of a dedicated HTTPS site. Keep exports private. Perform one online load, reload after service-worker installation and test in airplane mode. Increment the cache version in sw.js for future releases. Add to Home Screen on iOS and install on Android before importing. Test touch drawing, camera permissions, closing and reopening the application and six stations × ten matches on physical devices. Check 60 unique reports, rescan one duplicate and one correction, then compare a full JSON export. The automated test uses generated images, not physical devices. Optional team sync requires the setup in DEPLOY.md.


## Optional analytics workflow

Rankings → Export analytics CSV creates numeric rows only. No notes, initials, photos, paths or picklists are included. For a local chart install matplotlib in a Python environment and run `python plot.py 2026new-metrics.csv`. The PNG is placed beside the CSV. Do not share these files publicly.

For a team archive use a separate private data repository with an authenticated Git and GitHub CLI. From its clean checkout run `node ../gryphon-scouting/publish-metrics.mjs /path/to/2026new-metrics.csv` to check the file. Add `--push` only when ready to publish. The utility checks the private remote and creates one content-addressed CSV per distinct export. Use one designated laptop. It never force pushes and does not sync raw reports. If a concurrent push is rejected, review the local commit, reconcile it with upstream and push normally. No automated GitHub writes happen on phones.

## Code map

- season.js contains the question schema and model.js contains defaults, scoring, picklist migration and conflict logic.
- storage.js handles IndexedDB and merging. app.js handles navigation, forms, field drawing and event setup.
- board.js, matches.js, transfer.js and insights.js implement the main specialist views.
- vendor/encode.js bundles node-qrcode and dijkstrajs with license notices. vendor/jsQR.js is jsQR from https://github.com/cozmo/jsQR with Apache 2.0 license in vendor/jsQR-LICENSE.txt.
- No network or telemetry is required for report collection. Only import files and QR codes from your team.

