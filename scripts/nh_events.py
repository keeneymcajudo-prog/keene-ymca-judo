#!/usr/bin/env python3
"""Fetch the NH Judo event schedule and save the Northeast events as JSON.

Run weekly by .github/workflows/nh-events.yml. Writes data/nh-events.json,
which js/content.js adds to the "New England & Northeast" list on news.html
(events already in the Google Sheet win over these).

Standard library only. If the page can't be fetched or looks wrong (too few
events), the script exits with an error and leaves the old file alone, so the
site keeps the last good list.

Usage: python3 scripts/nh_events.py [output.json] [--html saved_page.html]
"""
import datetime as dt
import html.parser
import json
import re
import sys
import urllib.request

SOURCE = "http://www.jamesemiller.com/schedule.html"   # nhjudo.org's schedule page
MIN_ROWS = 5            # fewer parsed rows than this means the page changed: fail
NORTHEAST = re.compile(
    r"\b(NH|MA|ME|VT|RI|CT|NY|NJ|New Hampshire|Massachusetts|Maine|Vermont|"
    r"Rhode Island|Connecticut|New York|New Jersey)\b")
MONTHS = {m: i for i, m in enumerate(
    ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"], 1)}
DATE = re.compile(
    r"^\s*([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2})"            # Mar 20
    r"(?:\s*(?:-|–|,|or|&)\s*(?:([A-Za-z]{3})[a-z]*\.?\s+)?(\d{1,2}))?")  # -21 / ,30 / or 21 / - Apr 2


class Table(html.parser.HTMLParser):
    """Collect table rows as lists of (text, first href). Comments are skipped."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rows, self.row, self.cell, self.href = [], None, None, None

    def handle_starttag(self, tag, attrs):
        if tag == "tr":
            self.row = []
        elif tag in ("td", "th") and self.row is not None:
            self.cell, self.href = [], None
        elif tag == "a" and self.cell is not None and self.href is None:
            self.href = dict(attrs).get("href")
        elif tag == "br" and self.cell is not None:
            self.cell.append(" ")

    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None:
            self.row.append((" ".join("".join(self.cell).split()), self.href))
            self.cell = None
        elif tag == "tr" and self.row is not None:
            if self.cell is not None:          # unclosed <td> before </tr>
                self.handle_endtag("td")
            self.rows.append(self.row)
            self.row = None

    def handle_data(self, data):
        if self.cell is not None:
            self.cell.append(data)


def nearest_year(month, day, today):
    """For rows above the first visible year heading: the year that puts the
    date closest to today."""
    best = None
    for y in (today.year - 1, today.year, today.year + 1):
        try:
            d = dt.date(y, month, day)
        except ValueError:
            continue
        if best is None or abs((d - today).days) < abs((best - today).days):
            best = d
    return best.year if best else today.year


def parse_dates(text, year, today):
    m = DATE.match(text)
    if not m or m.group(1).lower()[:3] not in MONTHS:
        return None
    m1, d1 = MONTHS[m.group(1).lower()[:3]], int(m.group(2))
    y = year or nearest_year(m1, d1, today)
    try:
        start = dt.date(y, m1, d1)
        end = start
        if m.group(4):
            m2 = MONTHS.get((m.group(3) or m.group(1)).lower()[:3], m1)
            end = dt.date(y + (1 if m2 < m1 else 0), m2, int(m.group(4)))
            if end < start:
                end = start
    except ValueError:
        return None
    return start, end


def parse(page, today):
    t = Table()
    t.feed(page)
    events, year, rows = [], None, 0
    for row in t.rows:
        cells = [c for c in row]
        texts = [c[0] for c in cells]
        nonempty = [x for x in texts if x]
        if len(nonempty) == 1 and re.fullmatch(r"(19|20)\d\d", nonempty[0]):
            year = int(nonempty[0])
            continue
        if len(cells) < 3 or texts[0].upper() == "DATE":
            continue
        dates = parse_dates(texts[0], year, today)
        if not dates:
            continue
        rows += 1
        name, where = texts[1], texts[2]
        if not name or not NORTHEAST.search(where):
            continue
        start, end = dates
        if end < today:
            continue
        # Only link to web pages; contact links are people's email addresses.
        href = next((c[1] for c in cells[3:] if c[1] and re.match(r"https?://", c[1])), None)
        events.append({
            "start": start.isoformat(), "end": end.isoformat(),
            "label": texts[0], "name": name, "where": where,
            "link": href or SOURCE,
        })
    events.sort(key=lambda e: (e["start"], e["name"]))
    return events, rows


def main(argv):
    out, saved = "data/nh-events.json", None
    args = list(argv)
    if "--html" in args:
        i = args.index("--html"); saved = args[i + 1]; del args[i:i + 2]
    if args:
        out = args[0]
    if saved:
        page = open(saved, encoding="utf-8", errors="replace").read()
    else:
        req = urllib.request.Request(SOURCE, headers={"User-Agent": "keene-ymca-judo-site event check"})
        with urllib.request.urlopen(req, timeout=30) as r:
            page = r.read().decode("utf-8", errors="replace")
    today = dt.date.today()
    events, rows = parse(page, today)
    if rows < MIN_ROWS:
        sys.exit(f"Only {rows} event rows found on {SOURCE}; the page may have changed. Keeping the old file.")
    data = {"source": SOURCE, "checked": today.isoformat(), "events": events}
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
        f.write("\n")
    print(f"{rows} rows read, {len(events)} upcoming Northeast events written to {out}")


if __name__ == "__main__":
    main(sys.argv[1:])
