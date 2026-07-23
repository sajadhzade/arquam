# ARQUAM — Landing Page

Static, framework-free landing page (Vanilla HTML / CSS / JS) for the ARQUAM
architecture & construction brand. RTL, Persian, 13 sections, matches the
brand guideline (colors, typography direction) from the project brief.

## Structure

```
arquam/
├── index.html
├── css/
│   └── style.css
├── js/
│   └── main.js
├── assets/
│   ├── images/   ← drop real photography here (see checklist below)
│   └── fonts/    ← drop IRANYekanX font files here (see note below)
└── README.md
```

## Fonts

The site uses **Vazirmatn** — a standard, open-source, widely-used Persian
web font — loaded from jsDelivr in `index.html`, with `Tahoma`/`Segoe UI` as
system fallbacks in `--font-base` (`css/style.css`). This replaces the
brief's original `IRANYekanX` reference, which isn't available on a public
CDN and would have required self-hosted, licensed font files.

## Images

The images currently in `assets/images/` are cropped directly from the
asset-overview sheet you provided. That sheet is a compact, ~1536×1024px
**preview collage** of ~15 image groups, so each individual crop is
correspondingly small and a bit soft when scaled up (most noticeably the
hero banner and the featured-project image, which display large). They work
as real placeholders today, but for a crisp final result you should replace
them with the original full-resolution exports (the source files that were
composited into that overview sheet), using the same filenames below so
nothing else needs to change:

| Filename | Used in |
|---|---|
| `hero-before.jpg` / `hero-after.jpg` | Hero before/after slider |
| `about-team.jpg` | About section |
| `featured-project.jpg` | Featured Project section |
| `gallery-01.jpg` … `gallery-06.jpg` | Projects Gallery grid |
| `installment-family.jpg` | Installment section |
| `contact-office.jpg` | Contact section |
| `logo-icon.png` | Header & footer logo mark |

`logo-icon.png` was cropped from your brand-guideline sheet at the same low
source resolution — swap in the vector/high-res export of the icon mark
whenever you have it, for a crisper header logo.

## Notes

- No build step required — open `index.html` directly or serve the folder
  with any static server.
- The contact form currently only shows a confirmation message client-side;
  wire `js/main.js` → `form.addEventListener('submit', …)` to your real
  endpoint/CRM when ready.
- Reduced-motion and keyboard-focus states are respected throughout.
