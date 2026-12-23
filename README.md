# HifdhHabit

Helps Muslims who are memorizing the Quran stay consistent in reviewing what they have memorized.

## Landing page

`index.html` is the whole waitlist page: one screen, no scrolling, no build step. Open it in a browser to view it.

Waitlist emails are saved in the Supabase table created by `supabase/waitlist.sql`. The project URL and publishable key are set in the script at the bottom of `index.html`.

## Server

`server.js` serves the page and has no dependencies. It needs Node 22 or later.

```bash
npm start
```

Then open http://localhost:3000. On Render, create a Web Service with build command `npm install` and start command `npm start`.
