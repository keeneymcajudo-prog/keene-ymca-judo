# Keene YMCA Judo Club website

See **[MAINTAINING.md](MAINTAINING.md)** for how the site is hosted, how events and news are updated, and what's still to do.

Plain HTML/CSS site served by GitHub Pages. No build step: edit a page's `.html` file and commit; the live site updates in a minute or two.

- `index.html` home and class schedule
- `sensei.html` Sensei's Corner: posts are Google Docs in a Drive folder (`js/sensei.js`, see MAINTAINING.md)
- `instructors.html`, `news.html`, `gallery.html`, `learn.html` (Learning), `visit.html`
- Learning section: `study.html` (rank exam flashcards and practice tests, `data/study.json`, `js/study.js`) and `nage-waza.html` (throws, `data/nage-waza.json`, `js/nage-waza.js`); both use `css/study.css`. `resources.html` and `gokyo.html` are redirects to the renamed pages.
- `css/site.css` styles · `js/site.js` menu, gallery viewer, notice banner
- `img/` photos (`img/thumb/` = smaller gallery copies)

**Schedule notice banner:** near the top of each page is a `<div class="notice" data-until="YYYY-MM-DD">`. Change the text and date; it hides itself after that date.

**After changing `css/site.css` or `js/site.js`:** bump the `?v=` number on their links in every page to the current date and time down to the second (e.g. `site.css?v=20261216193005`) so browsers load the new version instead of a cached copy.

## Events and news come from a Google Sheet

The **Upcoming events** lists and **News** on `news.html`, the home page's club-events banner and "Latest news" cards, and the **Videos** on `learn.html` are loaded from the club's Google Sheet (tabs **Events**, **News**, **Videos**). Gallery albums come from a shared Google Drive folder (see MAINTAINING.md). The sheet's "How to use" tab explains the columns. Edits show on the site within about 5 minutes.

- The published CSV links and the Drive folder/API key are set at the top of `js/content.js`.
- If the sheet can't be reached, the pages fall back to the events and news written into `news.html` and `index.html`. Those are a snapshot and don't update.
- Mark an event "Hosted by us = Yes" to put it in the home page banner.
