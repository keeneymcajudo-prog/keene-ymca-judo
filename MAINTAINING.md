# Maintaining the Keene YMCA Judo website

The club website, rebuilt in December 2026 to replace the old Google Site. It is a plain HTML/CSS site hosted free on GitHub Pages. Events and news come from a Google Sheet so instructors (Ken especially) can update them without touching code.

```mermaid
flowchart LR
  sheet["Google Sheet<br/>Events · News tabs"] -->|Publish to web, CSV| js["js/content.js<br/>in the visitor's browser"]
  repo["GitHub repo<br/>keeneymcajudo-prog/keene-ymca-judo"] -->|push to main| pages["GitHub Pages"]
  pages --> site["Live site"]
  js --> site
```

## Where things are

| What | Where |
| --- | --- |
| Live site (preview address) | <https://keeneymcajudo-prog.github.io/keene-ymca-judo/> |
| Real domain | `keeneymcajudo.net`: registrar **and** DNS at GoDaddy (renews 2028-09-16). Still points at the old Google Site until the DNS switch below. |
| Code | GitHub repo [keeneymcajudo-prog/keene-ymca-judo](https://github.com/keeneymcajudo-prog/keene-ymca-judo) (public, branch `main`, served from `/`) |
| GitHub account | `keeneymcajudo-prog` (club account). Add other editors under the repo's Settings → Collaborators. |
| Events & news | Google Sheet "Keene Judo Website Content" (tabs: *How to use*, *Events*, *News*). Starter file: `Keene Judo Website Content.xlsx`. |
| Sheet → site link | Published CSV URLs set at the top of `js/content.js` (`SHEET.events`, `SHEET.news`) |
| Sign-up / "Try a class" | All buttons go to <https://keeneymca.org/programs-classes/judo/> |
| Contact | `keenejudo@gmail.com` (instructors' email) |

## Pages

`index.html` (home, schedule, club-events banner, latest news) · `instructors.html` · `news.html` (upcoming events in three columns, news timeline, Google Calendar embed) · `gallery.html` · `resources.html` (videos, Zoom workouts, crosswords, links) · `visit.html` (contact, map, first class, FAQ, directions).

## How content gets updated

| Change | Who | How |
| --- | --- | --- |
| Add an event or news item | Ken / any editor | Add a row in the Google Sheet. Shows on the site within ~5 minutes. |
| Club-hosted event in the home banner | Ken | Set **Hosted by us = Yes** on the event row. |
| Closure notice bar at top of pages | Site admin | Edit the `<div class="notice" data-until="YYYY-MM-DD">` near the top of each page; it hides itself after that date. |
| Text, photos, layout | Site admin | Edit on github.com or push from a clone; Pages redeploys in ~1 minute. |

Behaviour worth knowing:

- Past events hide themselves the day after their end date. Nothing needs deleting.
- If the sheet can't be reached (or the URLs in `js/content.js` are blank), the pages show the snapshot of events and news written into `news.html`/`index.html` as of 2026-12-16.
- After editing `css/site.css` or any `js/*.js`, bump the `?v=` number on their `<link>`/`<script>` tags in every page, or browsers keep serving the cached copy for up to 10 minutes.
- Upcoming-events data was gathered on 2026-12-16 from the NH Judo events page, USJA, USA Judo and the IJF calendar. It does not refresh itself; new events go in the sheet.

## Still to do

- [ ] Upload the starter spreadsheet to Google Drive (club Google account), publish the Events and News tabs as CSV, and put the two URLs in `js/content.js`.
- [ ] Share the sheet with Ken (Editor).
- [ ] Confirm whether the Thursday/Tuesday Zoom classes still run (box on `resources.html`).
- [ ] DNS switch at GoDaddy: `www` CNAME → `keeneymcajudo-prog.github.io`; replace the two `@` A records with `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; turn off domain forwarding. Then set the custom domain `www.keeneymcajudo.net` in the repo's Pages settings and enable HTTPS.
- [ ] Verify the domain in GitHub (account Settings → Pages) to stop anyone else claiming it.
- [ ] Unpublish the old Google Site once the new one is live on the domain.
