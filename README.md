# Lock In — Vercel setup

Daily iPhone Web Push reminders from 16:00 through 23:00 in the time zone captured on subscription. Vercel hosts the app, Upstash Redis stores the subscription, and GitHub Actions triggers the sender. GitHub scheduled runs can be late or skipped, so reminders are not guaranteed on time. If a run is delayed into the next hour, the previous reminder is missed. Re-enable notifications after changing time zones.

1. Push this folder to your own GitHub repository. Import that repository into Vercel as a new project.
2. Create an Upstash Redis database and find its REST URL and REST token. Vercel's marketplace integration can create one; choose a free plan if available. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in Vercel project environment variables.
3. On your computer run `npm ci` and then `npm run keys`. Add the resulting `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` as Vercel environment variables. Set `VAPID_SUBJECT` to your email in the form `mailto:you@example.com`.
4. Generate two different random secrets of at least 24 characters. Add them to Vercel as `APP_TOKEN` and `CRON_SECRET`. Keep them private. Redeploy after setting environment variables.
5. In your GitHub repository settings, under Secrets and variables > Actions, add `APP_URL` as the deployed HTTPS origin (e.g. `https://your-project.vercel.app`) and `CRON_SECRET` with the same secret used in Vercel. Enable GitHub Actions. Scheduled workflows require the workflow file on the default branch. GitHub may disable schedules in inactive public repositories.
6. On iPhone with iOS 16.4 or newer, open the Vercel URL in Safari. Tap Share > Add to Home Screen, then open Lock In from the Home Screen. Enter your `APP_TOKEN`, tap Enable reminders, allow notifications and enable Lock Screen alerts in iPhone Settings.
7. In GitHub Actions, manually run **Send reminders** to check that the trigger reaches the app. A message is only sent when the current local hour is 16–23; an empty send count outside that window is expected. Confirm delivery on your iPhone during the window. Focus can silence alerts.

Never commit secrets. Rotating VAPID keys requires resubscribing your device. Deleting the database loses subscriptions. To stop reminders use the app's Turn reminders off button with your APP_TOKEN.

GitHub Actions has usage limits; public repositories and private plans have different quotas. Vercel and Upstash free tiers have limits and may change. Check provider dashboards for actual eligibility and usage.
