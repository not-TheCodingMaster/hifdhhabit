# HifdhHabit

Helps Muslims who are memorizing the Quran stay consistent in reviewing what they have memorized.

## Landing page

`index.html` is the whole waitlist page: one screen, no scrolling, no build step. Open it in a browser to view it.

Waitlist emails are saved in the Supabase table created by `supabase/waitlist.sql`. The project URL and publishable key are set in the script at the bottom of `index.html`.

## App

`app/` holds the app, served at `/app/`. It has no build step.

- `quran.mjs`: juz and surah page numbers
- `setup.mjs`: the user's setup and the sums based on it
- `schedule.mjs`: turns the setup into dated revision sessions
- `progress.mjs`: records what has been revised each day
- `merge.mjs`: combines changes made on two devices
- `account.mjs`: signing in, and keeping the device and the account in step
- `app.mjs`: the screens

Add `?ahead=3` to the address to preview the app 3 days from now without saving anything.

The setup and progress are saved in the browser. People who sign in also have them saved to the Supabase table created by `supabase/progress.sql`, so they can use several devices. Run the tests with `npm test`.

After changing anything in `app/`, run `npm run stamp` so browsers pick up the new files straight away.

## Server

`server.js` serves the page and has no dependencies. It needs Node 22 or later.

```bash
npm start
```

Then open http://localhost:3000. On Render, create a Web Service with build command `npm install` and start command `npm start`.
