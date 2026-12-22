# ASH prototype

This is a clickable prototype of the **ASH website**: a home page and a page for each of the four products, reached from the Products menu. It is built with HTML and Tailwind CSS v4, the same way as ARAH, SeabedAI, Smart GeoRisk and AIROV, and is set up so the pages can be moved to Angular later.

ASH, the Advanced Surveillance Hub, is the parent brand. This is a website, not a platform of its own, so it lives in `website/` rather than `platform/`: it has no login form and no workspace. You choose a product, and you sign in there.

## Open it

Double-click `index.html`. Everything works offline from the folder. You don't need a server, internet access or a build step.

## The pages

| Page | What is on it |
| --- | --- |
| `index.html` | **Home.** The hero, with one block cut out of the coast, modelled in 3D: each depth is drawn in the style of its product's login page and carries that product's brand symbol, which is the link to its product page. Then *How it works*: from raw survey data to a human-approved decision. |
| `arah.html` | **ARAH**, road navigation and live traffic. |
| `airov.html` | **AIROV**, with the path from the ROV to the vessel, the cloud and HQ. |
| `seabedai.html` | **SeabedAI**, with the steps from raw data to an approved release, its six modules and the data it reads. |
| `sgr.html` | **Smart GeoRisk**, with its six modules. |

**A product page** opens with a band on the ground of the product's own depth: the moving graphic of that product's login page on the left, and its logo, one line and *Sign in to …* on the right. Under it: what the product does, who it is built for, and what is special to it.

**The header** is the same on every page: one pill, as wide as the content of the page and 71px high on desktop, with the ASH logo on the left, the nav in the middle and the light and dark switch on the right. It moves out of the way when you scroll down and comes back when you scroll up; at the top of the page, and while a menu is open, it is always there. The strip around it has no colour, and the pill itself is see-through with a blur, so the page shows behind it. Over dark ground (the SeabedAI and Smart GeoRisk headers, the footer) it takes the dark colours, so it can be read by day too. It has no Sign in button: people sign in from the product pages, or from the footer.

- **Products** opens a panel under the pill with the four products side by side, in order of depth: ARAH on the road, AIROV in the water, SeabedAI on the seabed, Smart GeoRisk below it. It opens on a click, and when the mouse rests on it. Each one goes to its product page.
- **About us** and **Contact** are words without a link, because they have no pages yet. When you make `about.html` and `contact.html`, give each word an `href` in `index.html` (header, small-screen menu and footer), take off its `role` and `aria-disabled`, and run `build/sync-shared.py`.
- Below 768px wide, Home, Products, About us and Contact are in one menu behind the button on the right.

Every page has a light and dark switch. Light is the default; the choice is remembered, and kept in step in every open tab. The SeabedAI and Smart GeoRisk headers and the footer are dark in both modes.

**Things to try**
- Move the mouse from side to side over the hero: the block turns a little.
- Rest the mouse on **Products**, then choose one.
- Point at a symbol on the block. Its part of the block comes forward, the rest steps back, and the product's name appears. Choose it to go to the product's page.
- Watch the block for a while: a route is driven through ARAH's city, AIROV pings the ships one at a time, the sand on SeabedAI's seabed lifts over what lies below, and Smart GeoRisk's light runs along a layer, climbs to the seabed and draws a structure there.
- Switch to dark. The city's windows light up.
- Watch the product headers. ARAH draws a route through its city and drives it, while ships and ferries cross the harbour; AIROV pings one ship at a time on its contours; the sand on SeabedAI's floor lifts over shapes hidden beneath it; Smart GeoRisk runs lights along its terrain and draws an offshore structure where each one stops. A graphic rests while its header is off screen.
- Use only the keyboard: Tab moves through the links, Enter opens one, Escape closes a menu.
- Make the window narrow. Below 1024px the block goes under the words, and a product's graphic goes above its words.

**The buttons**

| Button | Where | Goes to |
| --- | --- | --- |
| Products | header | the menu with the four product pages |
| Choose your product | hero | opens the Products menu |
| A symbol on the block | hero | that product's page |
| Sign in to ARAH (AIROV, SeabedAI, Smart GeoRisk) | each product page | that product's own login page |

## Where the sign-in links go

Each link to a login page (on the product pages and in the footer) has two addresses. `assets/js/app.js` picks one.

| Product | Opened from this folder (`data-local`) | Online (`href`) |
| --- | --- | --- |
| ARAH | `../../arah/platform/login.html` | https://claude.ai/artifact/7RkAVEU4krvfDZyyYFt32P |
| AIROV | `../../airov/platform/login.html` | https://claude.ai/artifact/3Mn1zh1DAtaY2NHKCy4gbL |
| SeabedAI | `../../seabedAI/platform/login.html` | https://claude.ai/artifact/32PUatrHxzX1rciMPrEEbR |
| Smart GeoRisk | `../../SmartGeoRisk/platform/login.html` | https://claude.ai/artifact/8NJFoPw3Mmx7MckRrV2ZHY |

The local links need the five folders side by side, as they are on the Desktop. If you rename or move one, change its `data-local`. For production, replace each `href` with the product's real address.

**Assumptions to confirm**
- The pages use the words of the portfolio deck and of the four login pages.
- ARAH is not in the deck, so its page is the shortest: its words come from its login page, where they are still placeholders.
- The deck gives AIROV's status as "verified scope being established". Check `airov.html` once the scope is agreed.
- "Eleven geohazard modules at full release" on `sgr.html` is the plan in the deck.
- The product platforms keep their own light and dark switch, and start in dark.

## Folder structure

```
ASH/
├─ website/                 this folder
│  ├─ index.html            home
│  ├─ arah.html, airov.html, seabedai.html, sgr.html    the product pages
│  ├─ src/styles.css        ← the single source of styles (design tokens + shared components)
│  ├─ build/
│  │  ├─ sync-logins.py     copies the drawings from the login pages into the product pages
│  │  ├─ block-data.py      makes assets/js/block-data.js for the block in the hero from the same drawings
│  │  ├─ shoot-menu.py      takes the stills in the Products menu
│  │  ├─ sync-shared.py     copies the header and footer from index.html into the product pages
│  │  ├─ draw-steps.py      draws the three pictures under "From raw survey data…"
│  │  └─ logins.json        which version of each login graphic is in the page
│  ├─ assets/
│  │  ├─ css/ash.css        ← compiled from src/styles.css (don't edit by hand)
│  │  ├─ fonts/             Archivo (UI), JetBrains Mono (IDs, references, measurements)
│  │  ├─ img/               ash-logo.svg (light), ash-logo-reversed.svg (dark), favicon.svg,
│  │  │                     each product's logo and symbol: arah-, airov-, seabedai-, sgr- (light and reversed), and
│  │  │                     block-home.webp and block-home-dark.webp, stills of the block for browsers without WebGL 2, and
│  │  │                     menu-*.webp, the stills in the Products menu
│  │  └─ js/
│  │     ├─ theme.js           light and dark mode; load it in <head>
│  │     ├─ app.js             where the sign-in links go, the header over dark ground, and its menus
│  │     ├─ block.js           the picture in the hero: the 3D block
│  │     ├─ block-data.js      ← ARAH's city and AIROV's contours for the block, made by build/block-data.py (don't edit by hand)
│  │     ├─ bands.js           is a product header on screen? Its graphic starts and rests in time
│  │     ├─ scene-arah.js      ARAH's city: the harbour, the train, traffic and routes
│  │     ├─ scene-airov.js     AIROV's sonar contacts
│  │     ├─ scene-seabedai.js  SeabedAI's floor, light, snow and the shapes that rise
│  │     └─ scene-sgr.js       Smart GeoRisk's lights and structures
│  └─ package.json          Tailwind build scripts
├─ designDocs/              the ASH Design Docs, built from this folder
├─ research/                empty for now
└─ resources/               source files: the ASH logos
```


## Changing the header or the footer

They are the same on every page. Change them in `index.html`, then run this. It copies them into the four product pages, points their links at the home page and marks which page you are on:

```bash
python3 website/build/sync-shared.py
```

## Changing styles

The pages use the compiled `assets/css/ash.css`. If you add or change Tailwind classes in the HTML or JS, rebuild it:

```bash
npm install
npm run dev     # rebuilds on every save
npm run build   # one-off, minified
```

## Design tokens (`src/styles.css`)

ASH uses the same token roles and component classes as ARAH, AIROV, SeabedAI and Smart GeoRisk, so the family looks like one. Signature Blue, Sea Blue, Electric Cyan and Aqua Teal are shared by all five. ASH has its own surfaces, and one ground colour per depth, darker from top to bottom. The two deep grounds always use the dark values (`data-color-mode="dark"`).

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
| `road` | `#10253A` | `#F4F8FA` | First depth: ARAH |
| `water` | `#0C3350` | `#CDEAF7` | Second depth: AIROV |
| `seabed` | `#03253F` | `#03253F` | Third depth: SeabedAI's header, in the deep ocean blue of its login page |
| `subsurface` | `#100A07` | `#100A07` | Fourth depth: Smart GeoRisk's header, in the dark chocolate of its login page |

The status colours (`ok`, `warn`, `alert`, `info`, the `-mark` values), `mist` and `shade` are the family's. Each depth also has an `--ink` (text), a `--soft` (secondary text) and the colours of its button in `src/styles.css`. All text on the depths keeps at least 7:1 contrast.

**Logo sizes.** The product logos have different shapes, so each depth sets its own height in `--logo` (ARAH 38px, AIROV 22px, SeabedAI 25px, Smart GeoRisk 44px). A product header shows it at 170%, or 125% below 1024px; the Products menu at 95%. The ASH logo is 27px high in the header (22px below 1024px, 19px on phones) and 40px in the footer. The four product logos look the same size.

The stylesheet also holds the family's shared component classes (buttons, fields, panels, pills, tables and so on), ready for ASH's next pages. The Design Docs show them all.

## The block in the hero

`assets/js/block.js` models and draws it with WebGL 2, without a library or a 3D file. Each depth takes its look from a login page:

| Depth | Product | What it takes from the login page |
| --- | --- | --- |
| The land | ARAH | The login city itself, turned back from the flat drawing into 3D: its river, bridges, stadium and every building, with the traffic, the train and one of its routes |
| The water | AIROV | The contours, on the surface of the sea, and one sonar contact at a time |
| The seabed | SeabedAI | The sand ripples, the light on them, and the shapes that lift under the sand |
| The ground | Smart GeoRisk | The relief lines, on the cut face, and the lights that stop and draw a structure |

- **The city and the contours are the login drawings**, in `assets/js/block-data.js`. After `sync-logins.py` copies a new drawing in, run `python3 website/build/block-data.py` and the block shows it too. `ROUTE` in that script is the route that is driven. The seabed and the ground are drawn by code in `block.js`.
- **The symbols** are the links in `.block-marks` in `index.html`, each to its product's page. `MARKS` in `block.js` says where each one stands and how long its pole is.
- **`VIEW`** sets where the camera stands. `BUILDS` and `SITES` are the structures and the places they are drawn.
- Pointing at a symbol, or reaching it with the keyboard, fades the other depths.
- On a slow computer it draws fewer pixels, then fewer frames. It rests while it is off screen. With reduced motion it is a still picture.
- If the block changes, make the two stills again: they stand in for it where WebGL 2 is missing.

## The login graphics

The header of each product page carries the graphic behind the headline of that product's login page: the same drawing, colours and movement, cropped to the header. ARAH and AIROV follow the light and dark switch; SeabedAI and Smart GeoRisk always use its night colours.

| Product | Drawing | Movement | Styles |
| --- | --- | --- | --- |
| ARAH | copied into `arah.html` | `scene-arah.js` | `src/styles.css`, "ARAH's login graphic" |
| AIROV | copied into `airov.html` | `scene-airov.js` | "AIROV's login graphic" |
| SeabedAI | none, code draws it | `scene-seabedai.js` | "SeabedAI's login graphic" |
| Smart GeoRisk | copied into `sgr.html` | `scene-sgr.js` | "Smart GeoRisk's login graphic" |

**When a login graphic changes**, run these from anywhere. The first copies the graphic and only reads the product folders; the second brings ARAH's city and AIROV's contours to the block on the home page; the third takes the stills in the Products menu again (it needs Playwright with Chromium):

```bash
python3 website/build/sync-logins.py
python3 website/build/block-data.py
python3 website/build/shoot-menu.py
```

If the code or the styles of a graphic changed too, it says which one: bring that over by hand, then run it again with `--accept`. The top of each `scene-*.js` file lists what differs from the login page.

- The box a graphic lives in (`.scene`) runs from the left edge of the page to the logos and fades out before them. Below 1024px it fills the header and fades out above the words. `--pan-x` and `--pan-y` choose the part of the drawing that shows.
- The header of a product page starts at the top of the page, behind the pill. `--over` moves a drawing down, clear of it.
- With reduced motion turned on, every graphic holds still.

## The three pictures in How it works

The three pictures under *From raw survey data to a human-approved decision* are drawings made by `python3 website/build/draw-steps.py`. The first two are also on SeabedAI's page and the last on Smart GeoRisk's. Change the script and run it again; don't edit the drawings in the pages.

## Browsers and devices

Checked in the three browser engines, Chromium (Chrome, Edge, Samsung Internet), WebKit (Safari, and every browser on iPhone) and Gecko (Firefox), from a 320 px phone to a 2560 px screen, upright and on its side. The oldest versions that work are the ones Tailwind CSS v4 supports: Chrome and Edge 111, Safari 16.4 (iPhone and iPad on iOS 16.4) and Firefox 128.

- **Touch screens** (`@media (pointer: coarse)`, at the end of `src/styles.css`): text fields are 16 px, so Safari doesn't zoom the page in when one is tapped, and small text links, switches and anything with the class `tap` take a finger-sized tap without looking any bigger.
- Each page's `format-detection` meta tag stops phones turning numbers into phone links.

## Moving to Angular

1. Copy `src/styles.css` into the app's `src/styles.css`. Point `@source` at your templates and update the font URL.
2. Copy `assets/fonts` and `assets/img` into `public/`.
3. Comments in the HTML mark the component boundaries: `<!-- ▼ app-product-header -->` and so on. Each JS file starts with its Angular mapping.

| Prototype | Angular |
| --- | --- |
| `index.html` | `HomePage` |
| hero and `block.js` | `<app-hero>` with `<app-ground-block>` |
| `arah.html`, `airov.html`, `seabedai.html`, `sgr.html` | `ProductPage`, one route per product, over a `PRODUCTS` array (key, name, about, url) |
| the header of a product page | `<app-product-header [product]>` |
| `bands.js` | `@defer (on viewport)` around the graphic, and an `IntersectionObserver` in its directive |
| header, footer | `<app-site-header>` with `<app-products-menu>` and `<app-site-menu>`; `<app-site-footer>` |
| `theme.js` | `ThemeService` and `<app-mode-switch>` |
| `scene-*.js` | the directive of each product's own graphic component, shared with its login page |

## Keeping everything in step

Every change to the website reaches four places, the same as the products. The local folder comes first, after every change:

1. **Local folder:** `~/Desktop/ASH/website/`, next to `arah`, `airov`, `seabedAI` and `SmartGeoRisk`.
2. **Design Docs:** rebuilt from this folder with `python3 designDocs/build/build.py`.
3. **Artifacts on claude.ai:** the ASH website and the ASH `designDocs`, republished.
4. **Git:** `limptat/ASH` (this folder) and `limptat/ASH-DesignDocs` on GitHub, pushed.
