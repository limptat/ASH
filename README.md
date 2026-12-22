# ASH prototype

This is a clickable prototype of the **ASH gateway**: one page that leads to the login page of each ASH product. It is built with HTML and Tailwind CSS v4, the same way as ARAH, SeabedAI, Smart GeoRisk and AIROV, and is set up so the page can be moved to Angular later.

ASH, the Advanced Surveillance Hub, is the parent brand. The gateway is a website, not a platform of its own, so it lives in `website/` rather than `platform/`: it has no login and no workspace. You choose a product, and you sign in there.

## Open it

Double-click `index.html`. Everything works offline from the folder. You don't need a server, internet access or a build step.

## Pages

| Page | What it covers |
| --- | --- |
| `index.html` | **The gateway.** Four bands, one per product, in order of depth: **ARAH** on the road, **AIROV** in the water, **SeabedAI** on the seabed and **Smart GeoRisk** below it. The picture is on the left, the product's logo on the right, and the whole band is the link. The ASH logo is top left, the light and dark switch top right. |

**Things to try**
- Choose a band. It opens that product's login page.
- Switch between light and dark with the sun and moon buttons. The choice is remembered on this device and in every open tab.
- Watch the picture. An arrow drives the road to its pin, the ship rides the swell, the ROV drifts on its cable, a survey vehicle passes over the seabed and marks the boulder it finds, and light runs along the sediment layers.
- Use only the keyboard: Tab moves through the four products, Enter opens one.
- Make the window narrow: each logo moves above its line of text, down to a phone.

## Where the links go

Each product link in `index.html` has two addresses. `assets/js/app.js` picks one.

| Product | Opened from this folder (`data-local`) | Online (`href`) |
| --- | --- | --- |
| ARAH | `../../arah/platform/login.html` | https://claude.ai/artifact/7RkAVEU4krvfDZyyYFt32P |
| AIROV | `../../airov/platform/login.html` | https://claude.ai/artifact/3Mn1zh1DAtaY2NHKCy4gbL |
| SeabedAI | `../../seabedAI/platform/login.html` | https://claude.ai/artifact/32PUatrHxzX1rciMPrEEbR |
| Smart GeoRisk | `../../SmartGeoRisk/platform/login.html` | https://claude.ai/artifact/8NJFoPw3Mmx7MckRrV2ZHY |

The local links need the five folders side by side, as they are on the Desktop. If you rename or move one, change its `data-local`. For production, replace each `href` with the product's real address.

**Assumptions to confirm**
- The line for each product is a placeholder for ASH's own words.
- Light mode is the default here, because the chosen mockup was light. The product platforms start in dark.
- Each product keeps its own colour mode and its own session: choosing dark here doesn't change the products.

## Folder structure

```
ASH/
├─ website/                 this folder
│  ├─ index.html            the gateway
│  ├─ src/styles.css        ← the single source of styles (design tokens + shared components)
│  ├─ assets/
│  │  ├─ css/ash.css        ← compiled from src/styles.css (don't edit by hand)
│  │  ├─ fonts/             Archivo (UI), JetBrains Mono (IDs, references, measurements)
│  │  ├─ img/               ash-logo.svg (light), ash-logo-reversed.svg (dark), favicon.svg,
│  │  │                     and each product's logo: arah-, airov-, seabedai-, sgr- (light and reversed)
│  │  └─ js/
│  │     ├─ theme.js        colour mode (light / dark): loaded in <head>, remembers the choice
│  │     ├─ app.js          where the product links go
│  │     └─ scene.js        the moving parts of the picture
│  └─ package.json          Tailwind build scripts
├─ designDocs/              the ASH Design Docs, built from this folder
├─ research/                empty for now
└─ resources/               source files: the ASH logos
```

There is no `login.html`: `index.html` is the page itself, not a redirect.

## Changing styles

The page uses the compiled `assets/css/ash.css`. If you add or change Tailwind classes in the HTML or JS, rebuild it:

```bash
npm install
npm run dev     # rebuilds on every save
npm run build   # one-off, minified
```

## Design tokens (`src/styles.css`)

ASH uses the same token roles and component classes as ARAH, AIROV, SeabedAI and Smart GeoRisk, so the family looks like one. Signature Blue, Sea Blue, Electric Cyan and Aqua Teal are shared by all five. ASH has its own surfaces, and one ground colour per depth, darker from top to bottom in both modes.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `signature` | `#00338F` | `#00338F` | Signature Blue: large brand moments; the descriptor in the ASH logo |
| `sea` | `#026BE3` | `#026BE3` | The ASH letters by day; primary actions |
| `electric` | `#00CCFF` | `#0079A8` | The ASH letters at night; focus, selection, signal |
| `aqua` | `#45D6C5` | `#00857A` | Aqua Teal, an ASH brand colour. Not for status (use `ok`) |
| `ice` | `#EDF3F8` | `#0A1A25` | Text; hairlines and tints at low opacity |
| `abyss` | `#10253A` | `#F4F8FA` | Page background |
| `trench` | `#142C44` | `#FFFFFF` | Panels |
| `hull` | `#1A3650` | `#FFFFFF` | Raised controls, menus |
| `road` | `#10253A` | `#F4F8FA` | First depth: the ARAH band |
| `water` | `#0A2E4C` | `#CDEAF7` | Second depth: the AIROV band |
| `seabed` | `#001F5C` | `#00338F` | Third depth: the SeabedAI band |
| `subsurface` | `#030D14` | `#04111A` | Fourth depth: the Smart GeoRisk band |

The status colours (`ok`, `warn`, `alert`, `info`, the `-mark` values), `mist` and `shade` are the family's. The seabed and the subsurface are dark in both modes, so SeabedAI and Smart GeoRisk always show their reversed logos there. Each band also has a hover, an `-ink` (text) and a `-soft` (secondary text) colour, and the picture has its own; they are plain variables in `src/styles.css`, because only the gateway uses them. All text on the bands keeps at least 7:1 contrast in both modes.

**Logo sizes.** The product logos have different shapes, so each band sets its own height in `--logo` (ARAH 56px, AIROV 32px, SeabedAI 36px, Smart GeoRisk 64px; 78% of that below 1024px). They look the same size, and line up on their left edge.

The stylesheet also holds the family's shared component classes (buttons, fields, panels, pills, tables and so on), ready for ASH's next pages. The Design Docs show them all.

## The picture

- Every scene is an SVG with the same box and the same viewBox (820 × 200), hung from the left edge. The scenes are drawn facing the other way and mirrored in CSS (`.scene`), so in their own units x runs from right to left. All four are drawn at one scale and line up from band to band, at any window size.
- `scene.js` moves what CSS can't: the arrow on the road, the ship, the ROV and its cable, the survey vehicle with its beam, and the detection frame. CSS moves the swell, the light along the layers and the ring at the gas pocket.
- With reduced motion turned on, the picture is still.
- From 1024px wide the page is never shorter than 720px, like the product login pages; in a shorter window it scrolls.

## Moving to Angular

1. Copy `src/styles.css` into the app's `src/styles.css`. Point `@source` at your templates and update the font URL.
2. Copy `assets/fonts` and `assets/img` into `public/`.
3. Comments in the HTML mark the component boundaries: `<!-- ▼ app-product-band -->` and so on. Each JS file starts with its Angular mapping.

| Prototype | Angular |
| --- | --- |
| `index.html` | `GatewayPage` |
| `index.html` → one band | `<app-product-band [product]>`, repeated over a `PRODUCTS` array (key, name, about, url) |
| `scene.js` | a directive on the scenes, started in `afterNextRender()` |
| `theme.js` | `ThemeService` + `<app-mode-switch>`, as in the products |

## Keeping everything in step

Every change to the website reaches four places, the same as the products:

1. **Local folder:** `~/Desktop/ASH/website/`, next to `arah`, `airov`, `seabedAI` and `SmartGeoRisk`.
2. **Design Docs:** rebuilt from this folder with `python3 designDocs/build/build.py`.
3. **Artifacts on claude.ai:** *ASH Gateway* and the ASH `designDocs`, republished.
4. **Git:** `limptat/ASH` (this folder) and `limptat/ASH-DesignDocs` on GitHub, pushed.
