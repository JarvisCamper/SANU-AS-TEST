## 1. SEO copy change: "økologisk bomull" → "100% bomull"

Replace every occurrence of `økologisk bomull` (and the variant `100% økologisk bomull`) with `100 % bomull` in the user-facing SEO/meta copy. Wording lands as **"Håndlagde kosedyr i 100 % bomull"** per your spec.

Files to update:

- `index.html` — `<title>`, `<meta name="description">`, `og:title`, `og:description`, `twitter:title`, `twitter:description`, JSON-LD `description`.
- `src/pages/Index.tsx` (lines 202, 206) — `seoTitle` + `seoDescription` fallbacks.
- `public/llms.txt` — intro line for AI crawlers.
- `src/i18n/locales/no.json` — any titles/descriptions still saying "økologisk bomull" (e.g. the `seoDescription` on line 482 already says "100 % bomull"; only fix ones that don't).
- `src/i18n/locales/en.json` — mirror the English copy ("organic cotton" → "100% cotton") so both languages match.

I won't touch product alt text or longer story prose where "økologisk" isn't part of the SEO claim — only meta/SEO surfaces, to stay narrow.

## 2. Ranking for "sanu", "sanu norway", "sanu toys", "soft toys"

Important framing: **no code change guarantees a #1 ranking** — Google decides based on relevance, authority and backlinks over weeks/months. What I can do is make sure the site is technically optimal for those queries so it can rank as high as possible. Steps:

### 2a. On-page targeting (code)

- Update `<title>` and meta description to include the brand + core keywords without keyword-stuffing. Proposed title: **"Sanu Norway — Håndlagde kosedyr i 100 % bomull"** (57 chars, includes "Sanu" + "Norway" + "kosedyr"/"soft toys" semantic match via Norwegian equivalent).
- Add an English alternative title pattern for the `?lang=en` variant via `SEO.tsx` (it already emits `hreflang`, good).
- Extend the JSON-LD `Organization` block in `index.html` with `alternateName: ["Sanu Norway", "Sanu Toys"]` and `sameAs` (Instagram already there) so Google's Knowledge Graph associates those terms with sanu.no.
- Add a `WebSite` JSON-LD with `SearchAction` so "sanu" branded searches can render a sitelinks search box.

### 2b. Discoverability (already mostly done, verify)

- `public/sitemap.xml` exists and was submitted to Search Console — keep.
- `public/robots.txt` — verify it allows all crawlers and points to the sitemap.
- Confirm Google Search Console verification meta tag is still in `index.html` (it is).

### 2c. What you (not the code) need to do for rankings

- **Publish** after the changes so the new meta hits production.
- In Search Console: request indexing of `https://sanu.no/` after publish.
- Build branded backlinks: list Sanu on Norwegian directories (proff.no, gulesider, 1881), get press mentions, link from Instagram bio.
- For "soft toys" (English, generic, highly competitive) — realistic expectation: ranking #1 globally is not feasible for a new small site. Targeting "soft toys Norway" or "organic soft toys" is more attainable; "sanu" branded queries should reach #1 within days–weeks of the changes + indexing.

## Technical summary

- Pure frontend/meta edits (index.html, Index.tsx, two i18n JSON files, llms.txt).
- Add two JSON-LD blocks to `index.html` head (`alternateName` array on Organization, new `WebSite` with `SearchAction`).
- No backend, DB, or component logic changes.
- After publish, ping Search Console to re-crawl `/`.
