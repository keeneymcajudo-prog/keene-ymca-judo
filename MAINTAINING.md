# Maintaining the Keene YMCA Judo website

The club website, rebuilt in December 2026 to replace the old Google Site. It is a plain HTML/CSS site hosted free on GitHub Pages. Events, news and videos come from a Google Sheet, and gallery albums from a shared Google Drive folder, so instructors (Ken especially) can update them without touching code.

```mermaid
flowchart LR
  sheet["Google Sheet<br/>Events · News · Videos tabs"] -->|Publish to web, CSV| js["js/content.js<br/>in the visitor's browser"]
  drive["Drive folder<br/>Keene Judo Website Photos"] -->|Drive API, read-only key| js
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
| Events, news, videos | Google Sheet "Keene Judo Website Content" (tabs: *How to use*, *Events*, *News*, *Videos*). |
| Sheet → site link | Published CSV URLs set at the top of `js/content.js` (`SHEET.events`, `SHEET.news`, `SHEET.videos`) |
| Gallery photos | Google Drive folder "Keene Judo Website Photos", shared *Anyone with the link: Viewer*. Folder ID and API key set at the top of `js/content.js` (`DRIVE.folderId`, `DRIVE.apiKey`). |
| Sensei's Corner posts | Google Drive folder "Sensei's Corner", shared *Anyone with the link: Viewer*, Ken as Editor. Each Google Doc in it is a post. Folder ID in `js/content.js` (`DRIVE.senseiFolderId`); code in `js/sensei.js`. |
| Sign-up / "Try a class" | All buttons go to <https://keeneymca.org/programs-classes/judo/> |
| Membership and cost | The Keene YMCA handles membership, cost and registration questions. At this time judo is free for YMCA members (said on the Visit FAQ and every page's "Come try a class" box). |
| Contact | Ken's email `kdurand603@gmail.com` is the contact address on every page (footer, Visit, tournaments, news fallback). The club's `keenejudo@gmail.com` is no longer shown. |

## Pages

`index.html` (home, schedule, club-events banner, latest news) · `instructors.html` · `news.html` (upcoming events in three columns, news timeline, Google Calendar embed) · `gallery.html` · `learn.html` (Learning hub: rank-study tools, videos, Zoom workouts, crosswords, links; it used to be `resources.html`, which now redirects) · `tournaments.html` (events we host, from the sheet's hosted rows with their flyers; usual shiai arrangements; the waiver, `docs/tournament-waiver.pdf`) · `study.html` (rank exam flashcards, practice tests and study list; questions in `data/study.json`) · `nage-waza.html` (Gokyo and Shinmeisho throws with rank requirements; `data/nage-waza.json`) · `visit.html` (contact, map, first class, FAQ, directions) · `sensei.html` (Sensei's Corner: posts from Google Docs; a single post is `sensei.html?post=<doc id>`; the newest post also shows under "Latest news" on the home page).

## How content gets updated

| Change | Who | How |
| --- | --- | --- |
| Add an event or news item | Ken / any editor | Add a row in the Google Sheet. Shows on the site within ~5 minutes. |
| Which events are listed | — | Since 2026-12-18 `news.html` lists only **Group = New England** rows (the New England & Northeast card). National and international events are not kept in the sheet any more: a links card points to the USA Judo, USJA and IJF calendars and JudoTV. Old National/International rows are simply ignored. |
| NH Judo events (automatic) | GitHub Actions | Every Monday the workflow `.github/workflows/nh-events.yml` runs `scripts/nh_events.py`, which reads the NH Judo schedule (jamesemiller.com/schedule.html), keeps upcoming events in New England, NY and NJ, and commits `data/nh-events.json`. `js/content.js` adds those to the New England list; a sheet event on overlapping dates with a shared name word wins, so nothing shows twice. Contact (email) links from that page are not copied; events link to the NH Judo schedule instead. If the page can't be read the run fails (GitHub emails the account owner) and the last good file stays. Run it by hand: Actions tab → *NH Judo events* → *Run workflow*. |
| Club-hosted event in the home banner | Ken | Set **Hosted by us = Yes** on the event row. It also appears on `tournaments.html`. |
| Tournament flyer | Ken | Upload the flyer PDF to the **Flyer_Folder** Drive folder (shared *Anyone with the link: Viewer*, so its files are too), copy the PDF's link, and paste it into the event row's **Flyer** column (column J of the Events tab). The flyer shows on `tournaments.html` under that event. |
| Add a video | Ken / any editor | Add a row on the sheet's **Videos** tab (category, title, link). A new category makes a new box on the Learning page. |
| Write a Sensei's Corner post | Ken | Create a Google Doc in the "Sensei's Corner" folder. The doc's name is the title; the date is the day it was created, or start the name with a date (`2026-11-14 Fall tournament`) to set it. Headings, bold, italics, lists, links (e.g. to a Keene Sentinel article) and pictures carry over. Start the name with `Draft` to keep it hidden until it's ready. Shows on the site as soon as it's saved. |
| Add photos | Ken / any editor | Drop them into a folder inside "Keene Judo Website Photos". Each folder is a Gallery album; the file name is the caption. Albums are newest at the top, oldest at the bottom, placed by the year in the folder name ("2026 Pedro's Challenge", "Clinic in 2000", "2003-06 Camp" for a month too); a folder with no year counts as the date it was created in Drive. A folder whose name starts with `*` ("*On the mat") is pinned at the top; the `*` isn't shown. |
| Closure / schedule note bar at top of every page | Ken / any editor | Sheet, **Notices** tab: Message, Show until, Show from (optional), Link (optional), Heading (optional, default "Schedule note"). Each row showing today gets its own bar; it disappears after *Show until*. URL in `SHEET.notices` in `js/content.js` (since 2026-12-29). |
| Text, photos, layout | Site admin | Edit on github.com or push from a clone; Pages redeploys in ~1 minute. |

Behaviour worth knowing:

- Past events hide themselves the day after their end date. Nothing needs deleting.
- If the sheet can't be reached (or the URLs in `js/content.js` are blank), the pages show the snapshot of events, news and videos written into `news.html`, `index.html` and `learn.html` as of 2026-12-16.
- If photos stop appearing, check that `DRIVE.folderId` is the ID of the current "Keene Judo Website Photos" folder (not a deleted or replaced one) and that every album folder says *Anyone with the link* under Share → General access.
- All Gallery photos come from Drive (the 25 built-in photos were moved into Drive albums on 2026-12-18). If Drive can't be reached, the page says the albums couldn't be loaded.
- Photo captions: the file's Drive *description* if set, otherwise the file name. Camera names (IMG_1234, PXL_…, DSC…) get no caption. Photos in an album are ordered by when they were taken; loose photos in the top folder go in a "More photos" album at the very bottom, newest first.
- After editing `css/site.css` or any `js/*.js`, bump the `?v=` number on their `<link>`/`<script>` tags in every page, or browsers keep serving the cached copy for up to 10 minutes.
- Upcoming-events data was gathered on 2026-12-16 from the NH Judo events page, USJA, USA Judo and the IJF calendar. It does not refresh itself; new events go in the sheet.

## Google API key for the gallery

Created in Google Cloud Console under the club's Google account:

1. Create (or pick) a project, then **APIs & Services → Library → Google Drive API → Enable**.
2. **APIs & Services → Credentials → Create credentials → API key**.
3. Edit the key. **Application restrictions:** *Websites*, adding `https://keeneymcajudo-prog.github.io/*`, `https://www.keeneymcajudo.net/*` and `https://keeneymcajudo.net/*`. **API restrictions:** *Restrict key* → *Google Drive API* only.
4. Put the key in `DRIVE.apiKey` in `js/content.js`.

The key is visible in the page source; that's expected for a browser key. The restrictions mean it only works from the club's site and only reads files that are already public. If it's ever abused, delete it in Credentials and make a new one.

## Still to do

- [x] Spreadsheet uploaded and published; Events, News and Videos CSV links set in `js/content.js` (2026-12-16).
- [x] Drive API key created (restricted to the site and the Drive API) and set in `js/content.js`.
- [x] "Keene Judo Website Photos" folder created, shared as a link viewer, ID set in `js/content.js` (2026-12-16).
- [ ] Share the sheet with Ken (Editor).
- [x] Sheet, Events tab: Referee Clinic and Keene YMCA Shiai rows now link to `mailto:kdurand603@gmail.com` (2026-12-18).
- [x] "Sensei's Corner" Drive folder (`sensei_corner`) created and set in `js/content.js` (2026-12-18).
- [ ] Confirm whether the Thursday/Tuesday Zoom classes still run (box on `learn.html`).
- [ ] DNS switch at GoDaddy: `www` CNAME → `keeneymcajudo-prog.github.io`; replace the two `@` A records with `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; turn off domain forwarding. Then set the custom domain `www.keeneymcajudo.net` in the repo's Pages settings and enable HTTPS.
- [ ] Verify the domain in GitHub (account Settings → Pages) to stop anyone else claiming it.
- [ ] Unpublish the old Google Site once the new one is live on the domain.
- [ ] After the domain switch, add `https://www.keeneymcajudo.net/*` (and the bare domain) to the Drive API key's allowed HTTP referrers in Google Cloud, or the Gallery and Sensei's Corner stop loading.
- [ ] Share the "Keene Judo Website Photos" folder with Ken (Editor).
- [x] Events tab: **Flyer** column added (column J), and `Flyer_Folder` Drive folder created for flyer PDFs (2026-12-18).
- [ ] Mention the Flyer column and Flyer_Folder on the sheet's *How to use* tab.
- [ ] Flyer date: the uploaded flyer is for the Nov 14, 2026 shiai (past); get the Feb 6, 2027 flyer PDF from Ken.
- [x] Ken's editor guide (PDF, kept outside this repo) updated with Flyer_Folder and a Sensei's Corner page (2026-12-18).
- [ ] Give the guide to Ken. (Sensei's Corner tested live with text, links and a picture, 2026-12-18.)
- [ ] Turn on two-factor sign-in for the `keeneymcajudo-prog` GitHub account.
- [ ] Decide the commit author identity for future commits (e.g. the club account's GitHub noreply address).
- [ ] Sheet: add a **Notices** tab (row 1: Message, Show until, Show from, Link, Heading), then put its published CSV URL in `SHEET.notices` in `js/content.js`. Until then no notice bar shows.
- [ ] Sheet *How to use* tab: add a line for the Notices tab.

## To check with Ken (list from Dan, 2026-12-18)

- [ ] Ranks: are the instructors' ranks and dates on `instructors.html` and the home page correct? (The old Google Site says Ken is 7th degree and Dave Segal 2nd; the new site says 8th and 3rd.)
- [ ] The tests / study pages (`study.html`, `gokyo.html`, `nage-waza.html`): are the requirements right?
- [ ] Videos on the Learning page (from the sheet's Videos tab): right ones, still working?
- [ ] The editors' guide PDF: does it make sense to him?
- [ ] Links to other clubs (Element MMA or others)? If yes, they could go on `resources.html`.
- [ ] History wording: the home page says Ken "started the Keene YMCA Judo club with his brother in 1975", but judo has been at the Y since 1955, started by John Stevenson. Reword once the club history is written.

## Dan is writing

- A Sensei's Corner blog post.
- Judo history pages, the About text and the club history (judo at the Keene Y since 1955, started by John Stevenson).

## Ideas for later

- Written-exam mode for the study page (a printable/on-screen test in the USJA paper-exam format). Not needed now (Dan, 2026-12-18); may revisit.
- Technical checklist per rank for the study page, built from the technical demonstration lists in the USJA rank exam forms (throws, counters, pins and escapes, chokes, arm locks, etc.). Parked 2026-12-18.
- A reading list (could be a Sensei's Corner post instead of a page).
