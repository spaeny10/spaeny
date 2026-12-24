# Spaeny family record — project notes for Claude Code

A family history website built **one ancestral line per page**, deployed on Railway behind a
tiny Node server. Shawn Spaeny (shawn@jetstreamsys.com) owns and maintains it. Compiled for
Michael Spaeny and the wider family.

Two lines are written: the paternal **Späni–Spaeny** line (11 generations, Illgau SZ → Kansas)
and the maternal **Kroeker** line (5 generations, Kansas since 1880; 6 on its Clune branch). They
join at the 1975 marriage of Michael Craig Spaeny and Twila May Kroeker.

## Layout

- `public/index.html` — **the hub.** Introduces the record, offers a door to each line, states
  the evidence standard, and carries the contribute section. Add each new line here.
- `public/lines/spaeny.html` — the paternal Späni–Spaeny line. One long self-contained page.
- `public/lines/kroeker.html` — the maternal Kroeker line. Deliberately shorter: it is five
  generations deep, the top two on trees, family papers and one headstone transcription, and it says so. **Do not pad it to match
  the paternal page.**
- `public/lines/<surname>.html` — where each further line goes. `/<surname>` routes to it
  automatically; no server change needed.
- `public/assets/site.css` — **the whole design system, shared by every page.** Palette tokens,
  type, section furniture, the generation spine, tables, badges. Extend it rather than adding
  page-level `<style>` blocks, so the lines keep matching.
- `public/assets/site.js` — shared behaviour. Currently just the evidence filter on the
  generation spine; it binds only if `.seg`/`#spine` are present, so it is safe on any page.
- `templates/line-page.html` — skeleton for a new line's page. Outside `public/`, never served.
- `research/` — **the evidence base, one file per line, plus a README that defines the standard.**
  Read the relevant file before changing any name, date, place or relationship.
- `server.js` — zero-dependency static server. Clean URLs, real 404s, `/health` for Railway.
  Paths are confined to `public/`. No changes needed to add a line.
- `notes.js` — the notes relatives leave through the site (`/api/notes`). Append-only
  `notes.jsonl` on the Railway volume; off on Railway when no volume is attached; `data/` locally,
  which is gitignored. Never commit notes: they are relatives' words, and may name living people.
- `railway.json`, `package.json` — deploy config. Node ≥ 18, `node server.js`.

## Editorial rules — these matter more than the code

1. **Never invent genealogy.** Do not add a name, date, unit, medal, ship, crest or relationship
   that is not backed by a record cited in `research/`. If the user asks for something that
   isn't documented, say so and add it to the research plan instead.
2. **Keep the confidence grading honest.** Each generation card carries `data-conf="doc|part|tree"`
   and a visible badge. "Tree only" means no document is attached on FamilySearch. Only upgrade
   a grade when a specific record is cited. Headline statistics must respect the same grading —
   don't call a tree-only date "firm".
3. **"Probably" means probably.** Several graves are labelled "probably his wife" etc. Do not
   remove the hedge without a source.
4. **Donald's WWII service is documented from his own papers** — PFC, Company M, 3rd Bn, 355th
   Infantry, 89th Infantry Division; serial 37732174; Rhineland and Central Europe; Combat Infantryman
   Badge; Bronze Star for Tannroda, 12 April 1945. Read `research/donald-spaeny-service-record.md` first.
   Two things are not established and are labelled so on the page: whether he personally saw
   **Ohrdruf**, and his time with the **42nd Division at Le Havre**, which rests on his own account
   and does not fit that division's published movements. Do not harden either.
   **Two documents stay unpublished** unless Shawn asks: the separation form (signature, thumbprint)
   and the Veteran History form (home address, telephone). In `medals.jpg` the signature and
   thumbprint are blurred; never replace it with the raw photo.
5. **The Späni coat of arms:** should be in Styger's *Wappenbuch des Kantons Schwyz* (1936),
   but nobody has confirmed the entry. Do not draw or describe one until the Staatsarchiv Schwyz copy
   arrives (afk@sz.ch). When it does, replace the dashed placeholder shield in `#crest`.
6. **Living people stay thin.** Names and towns only for Gen 10–11 and living relatives.
7. **Both lines are held to the same standard.** A well-documented paternal line must not lend
   borrowed authority to a thin maternal one. Grade each independently.
8. **Search all spellings.** For Späni: Späni, Spaeni, Spane, Spaney, Spaeny, Spani, Spahni,
   Spöni. For Kroeker: Kroeker, Kroecker, Kröker, Kreker, Kröckert, Krueger, Kröger.
   **His forename is *Bueford*** — confirmed by Shawn, 7 Sep 2026, and it is what every record
   found so far says. Search **Buford** as well, since indexes routinely regularise it, but do
   not "correct" Bueford to Buford anywhere on the site.
9. **The Kroeker surname is NOT established as Mennonite — and the evidence now leans against.**
   GAMEO documents the *name's* Prussian Mennonite origin (Tiegenhagen, 1627), and Charles's
   father was named **Abraham**, which is a Mennonite-pattern name. But the family was in
   **Butler County in 1880** (no Mennonite settlement), in Hutchinson *city* in 1900/1910, the
   mother was **Johanna Rosina Werrbach** (south-west German naming; Werbach is a Baden town),
   the six children have ordinary German-American names, and the line was Baptist. The page
   states both sides. The family papers (Dec 2026) say he was born in Berlin and
   arrived in 1864, which also leans against. **The 1880 Butler County census settles it** — do not resolve the question
   on the page without that record or an equivalent. See rule 1.
10. **The family papers are the family's account, not records.** Dates in `#branches` (paternal page)
   and `#papers` (Kroeker page) come from them. Where a stone or obituary disagrees, show both. “Stamer”
   is the spelling in the papers; do not “correct” it.
11. **Numbers on the page must match the page.** If you add or remove a grave, a generation or a
   cemetery, update the counts in the masthead stats, the section intros and the hub door.

## Common tasks

- **Add a further line.** Fill its research file first — the page is written *from* the research
  file, never the reverse. Then copy `templates/line-page.html` to `public/lines/<surname>.html`,
  write it up, and register the line in two places: a `.door` on `public/index.html`, and the
  `.linebar` switcher at the top of **every** line page.
- **Work the Kroeker line.** Its next steps are documentary, not editorial: **the 1880 federal
  census for Butler County** (Abraham and Johanna's birthplaces — decides the Mennonite question)
  and **Bueford Kroeker's May 1993 obituary** (should name his parents, generation 2). Both need a
  FamilySearch or newspaper-archive login, which is why they were not reached from here. Note
  that Ancestry, Geni, FamilySearch, Find a Grave and the Bethel College wiki all block direct
  page retrieval; funeral-home sites and interment.net do not.
- **Fold in a note from the site.** A note is a claim with a name on it, not a source by itself. Treat
  it as family testimony, follow the next item, then have Shawn mark the note as added.
  Notes are attached by section id or by the person's name (`#p-their-name`, made from the heading by
  `site.js`). Renaming someone moves their notes to "Other notes on this page", and the family tree
  on the hub links to those same ids, so update its links too.
- **Fold in a family contribution** (a story, photo, correction): verify against the relevant
  `research/` file, update the line page, add the source to its `#sources`, and append a dated
  note to the research file.
- **Add a photograph:** put the file in `public/img/`, reference it as `/img/<name>`, add a
  caption with who/when/where and who supplied it. Keep files under ~500 KB (resize first).
- **Update the memorial register:** rows live in `#graves`, grouped by cemetery. Each row has a
  Find a Grave memorial id link. Plot fields show `—` when unknown. Then fix the counts (rule 11).
- **Change the contact address:** it appears in `#contribute` on the hub and on each line page.

## Design system (don't fight it)

- Palette tokens in `:root` in `assets/site.css`, light and dark variants. Schwyz red
  (`--schwyz`) is the accent for the American side and key moments; glacier teal (`--glacier`)
  marks the Swiss side and documented evidence; gold marks "needs proof". A second line should
  reuse these roles rather than introduce a new palette.
- Type: Spectral for names/headings, Archivo for body, Archivo Narrow for uppercase labels
  and data.
- Structure encodes meaning: the vertical spine changes colour at the Atlantic crossing; the
  two-column timeline pairs homeland events with family events by year. Reuse both devices on
  the maternal line if its story has an equivalent break.

## Running locally

```
node server.js          # http://localhost:3000
```

`/` is the hub, `/spaeny` the paternal line. `/spaeny/` and `/lines/spaeny.html` also work.

## Deploying

`git push` to **https://github.com/spaeny10/spaeny** (branch `main`, remote `origin` configured).
GitHub records one Railway deployment (7 Sep 2026, project "gentle-magic"), so a push may update a
live site; see step 2 of README.md.

**The deployed site is family-only** (Shawn's choice, 24 Dec 2026). `server.js` asks for the shared
password in the `SITE_PASSWORD` variable, and on Railway it stays locked if that is unset. Never
commit the password. The repository must also be private for this to mean anything.

**The GitHub repository is public.** The site itself sets `robots: noindex` because it names
living relatives, but the repo is indexed regardless. Shawn chose this knowingly on 7 Sep 2026.
Keep it in mind when adding anything about a living person: on this project, "living people stay
thin" (rule 6) is the only privacy control actually in force.

## Verification log

September 2026: the Swiss and archival background was checked against the open web — Illgau's
commune history, the Historical Dictionary of Switzerland, the Staatsarchiv Schwyz, the National
Archives, and the two Kansas record offices. Six statements were corrected. Details are in
`research/spaeny-lineage-research.md` under "Verification pass". The genealogy itself was not
re-derived and still rests on the sources graded on the page.
