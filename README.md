# Keene YMCA Judo Club website

Plain HTML/CSS site served by GitHub Pages. No build step: edit a page's `.html` file and commit; the live site updates in a minute or two.

- `index.html` home and class schedule
- `instructors.html`, `news.html`, `gallery.html`, `resources.html`, `visit.html`
- `css/site.css` styles · `js/site.js` menu, gallery viewer, notice banner
- `img/` photos (`img/thumb/` = smaller gallery copies)

**Schedule notice banner:** near the top of each page is a `<div class="notice" data-until="YYYY-MM-DD">`. Change the text and date; it hides itself after that date.

**After changing `css/site.css` or `js/site.js`:** bump the `?v=` number on their links in every page (e.g. `site.css?v=202612161930`) so browsers load the new version instead of a cached copy.
