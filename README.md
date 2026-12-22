# ASH prototype

This is a clickable prototype of the **ASH gateway**: one page that leads to the login page of each ASH product. It is built with HTML and Tailwind CSS v4, the same way as ARAH, SeabedAI, Smart GeoRisk and AIROV, and is set up so the page can be moved to Angular later.

ASH, the Advanced Surveillance Hub, is the parent brand. The gateway is a website, not a platform of its own, so it lives in `website/` rather than `platform/`: it has no login and no workspace. You choose a product, and you sign in there.

## Open it

Double-click `index.html`. Everything works offline from the folder. You don't need a server, internet access or a build step.

## Pages

| Page | What it covers |
| --- | --- |
| `index.html` | **The gateway.** Four bands, one per product, in order of depth: **ARAH** on the road, **AIROV** in the water, **SeabedAI** on the seabed and **Smart GeoRisk** below it. Each band shows the moving graphic of that product's login page on the left and its logo on the right with one line about it, always on two rows, and the whole band is the link. An arrow in ASH's own blue (Sea Blue by day, Electric Cyan on the dark bands) appears beside the line on hover or keyboard focus. The ASH logo is top left. |

The page has one look, with no light and dark switch: daylight at the top, dark at the bottom.

**Things to try**
- Choose a band. It opens that product's login page.
- Watch the bands. ARAH draws a route through its city and drives it, AIROV pings one ship at a time on its contours, the sand on SeabedAI's floor lifts over shapes hidden beneath it, and Smart GeoRisk runs lights along its terrain and draws an offshore structure where each one stops.
- Use only the keyboard: Tab moves through the four products, Enter opens one.
- Make the window narrow: below 1024px the four bands become two rows of two, with the logo and the line under the graphic, and the line of text scales with the window.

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
- The product platforms keep their own light and dark switch, and start in dark.

## Folder structure

```
ASH/
├─ website/                 this folder
│  ├─ index.html            the gateway
│  ├─ src/styles.css        ← the single source of styles (design tokens + shared components)
│  ├─ build/
│  │  ├─ sync-logins.py     copies the drawings from the four login pages into index.html
│  │  └─ logins.json        which version of each login graphic is in the page
│  ├─ assets/
│  │  ├─ css/ash.css        ← compiled from src/styles.css (don't edit by hand)
│  │  ├─ fonts/             Archivo (UI), JetBrains Mono (IDs, references, measurements)
│  │  ├─ img/               ash-logo.svg (light), ash-logo-reversed.svg (dark), favicon.svg,
│  │  │                     and each product's logo: arah-, airov-, seabedai-, sgr- (light and reversed)
│  │  └─ js/
│  │     ├─ app.js             where the product links go
│  │     ├─ scene-arah.js      ARAH's city: the train, traffic and routes
│  │     ├─ scene-airov.js     AIROV's sonar contacts
│  │     ├─ scene-seabedai.js  SeabedAI's floor, light, snow and the shapes that rise
│  │     └─ scene-sgr.js       Smart GeoRisk's lights and structures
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

ASH uses the same token roles and component classes as ARAH, AIROV, SeabedAI and Smart GeoRisk, so the family looks like one. Signature Blue, Sea Blue, Electric Cyan and Aqua Teal are shared by all five. ASH has its own surfaces, and one ground colour per depth, darker from top to bottom. The page uses the light values, and the two deep bands the dark ones (`data-color-mode="dark"`); both sets stay in the file, like the products', for ASH's next pages.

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
| `road` | `#F4F8FA` | `#F4F8FA` | First depth: the ARAH band |
| `water` | `#CDEAF7` | `#CDEAF7` | Second depth: the AIROV band |
| `seabed` | `#03253F` | `#03253F` | Third depth: the SeabedAI band, in the deep ocean blue of its login page |
| `subsurface` | `#100A07` | `#100A07` | Fourth depth: the Smart GeoRisk band, in the dark chocolate of its login page |

The status colours (`ok`, `warn`, `alert`, `info`, the `-mark` values), `mist` and `shade` are the family's. Each band also has a hover colour, an `--ink` (text) and a `--soft` (secondary text) in `src/styles.css`. All text on the bands keeps at least 7:1 contrast.

**Logo sizes.** The product logos have different shapes, so each band sets its own height in `--logo` (ARAH 38px, AIROV 22px, SeabedAI 25px, Smart GeoRisk 44px; 80% of that on phones, below 640px). The ASH logo is 40px, or 32px below 1024px. The four product logos look the same size, and line up on their left edge.

The stylesheet also holds the family's shared component classes (buttons, fields, panels, pills, tables and so on), ready for ASH's next pages. The Design Docs show them all.

## The login graphics

Each band carries the graphic behind the headline of that product's login page: the same drawing, colours and movement, cropped to the band. ARAH and AIROV use its daylight colours, SeabedAI and Smart GeoRisk its night colours.

| Band | Drawing | Movement | Styles |
| --- | --- | --- | --- |
| ARAH | copied into `index.html` | `scene-arah.js` | `src/styles.css`, "ARAH's login graphic" |
| AIROV | copied into `index.html` | `scene-airov.js` | "AIROV's login graphic" |
| SeabedAI | none, code draws it | `scene-seabedai.js` | "SeabedAI's login graphic" |
| Smart GeoRisk | copied into `index.html` | `scene-sgr.js` | "Smart GeoRisk's login graphic" |

**When a login graphic changes**, run this from anywhere. It only reads the product folders:

```bash
python3 website/build/sync-logins.py
```

It copies the new drawings in. If the code or the styles of a graphic changed too, it says which one: bring that over by hand, then run it again with `--accept`. The top of each `scene-*.js` file lists what differs from the login page.

- The box a graphic lives in (`.scene`) runs from the left edge of the page to the logos and fades out before them. Below 1024px it fills the tile and fades out above the words. `--pan-x` and `--pan-y` choose the part of the drawing that shows.
- With reduced motion turned on, every graphic holds still.
- From 1024px wide the page is never shorter than 720px, like the product login pages; in a shorter window it scrolls.

## Moving to Angular

1. Copy `src/styles.css` into the app's `src/styles.css`. Point `@source` at your templates and update the font URL.
2. Copy `assets/fonts` and `assets/img` into `public/`.
3. Comments in the HTML mark the component boundaries: `<!-- ▼ app-product-band -->` and so on. Each JS file starts with its Angular mapping.

| Prototype | Angular |
| --- | --- |
| `index.html` | `GatewayPage` |
| `index.html` → one band | `<app-product-band [product]>`, repeated over a `PRODUCTS` array (key, name, about, url) |
| `scene-*.js` | the directive of each product's own graphic component, shared with its login page |

## Keeping everything in step

Every change to the website reaches four places, the same as the products. The local folder comes first, after every change:

1. **Local folder:** `~/Desktop/ASH/website/`, next to `arah`, `airov`, `seabedAI` and `SmartGeoRisk`.
2. **Design Docs:** rebuilt from this folder with `python3 designDocs/build/build.py`.
3. **Artifacts on claude.ai:** *ASH Gateway* and the ASH `designDocs`, republished.
4. **Git:** `limptat/ASH` (this folder) and `limptat/ASH-DesignDocs` on GitHub, pushed.
