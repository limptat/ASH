# ASH prototype

This is a clickable prototype of the **ASH website**: a home page, a page for each of the four products, reached from the Solutions menu, and an About page that is still under construction. It is built with HTML and Tailwind CSS v4, the same way as ARAH, SeabedAI, Smart GeoRisk and AIROV, and is set up so the pages can be moved to Angular later.

ASH, the Agentic Surveillance Hub, is the parent brand. This is a website, not a platform of its own, so it lives in `website/` rather than `platform/`: it has no login form and no workspace. You choose a product, and you sign in there.

## Open it

Double-click `index.html`. Everything works offline from the folder. You don't need a server, internet access or a build step.

**Addresses without `.html`.** Online, the pages are at `/ASH/arah`, `/ASH/about` and so on, and the login pages at `/Arah/login`. The files and the links in the HTML keep `.html`, because a page opened from this folder needs it. `assets/js/app.js` takes it off online, only on the hosts in its `CLEAN` list. Old links with `.html` still open, and their address is tidied. When the website gets its own domain, add it to `CLEAN`, after checking that the new host opens `/arah` as `arah.html`: GitHub Pages does this by itself, other hosts may need it switched on.

## The pages

| Page | What is on it |
| --- | --- |
| `index.html` | **Home.** The hero, with one block cut out of the coast, modelled in 3D: each depth is drawn in the style of its product's login page and carries that product's brand symbol, which is the link to its product page. Then the four solutions, one card each, side by side, under the field each one works in: transportation, offshore ROV operations, seabed survey, geospatial risk. Each card shows a moving part of its product's graphic. |
| `arah.html` | **ARAH**, transportation intelligence. |
| `airov.html` | **AIROV**, remote visibility for offshore ROV operations. |
| `seabedai.html` | **SeabedAI**, seabed survey data interpreted by AI and validated by specialists. |
| `sgr.html` | **Smart GeoRisk**, geospatial risk intelligence for offshore planning. |
| `about.html` | **About**, under construction: a title, one line and a button back to the home page. |

**Every page is ASH, and every product header is the product's.** The header, the menus, the type, the button and the footer are ASH's on every page. The band at the top of a product page is the brand panel of that product's login page, only wider: the same drawing, motion, ground, light and colours, by day and at night. Below it the page is ASH's again.

**A product page** opens with that band, with the product's logo, one line (no full stop) and *Explore* with the product's name (*Explore ARAH*) in the middle of the page. Under it is one section, then the footer, the same on all four pages: what the product does, who it is built for and its three main features. Each feature has an outline icon at the left of its title, on a rounded tile (`.feature-icon`). By day the section is white (`trench`) and the tile has the colour of the footer (`abyss`); at night the section has the colour of the footer and the tile is `trench` (`.sheet-intro`). The icon is Sea Blue by day and at night, the same as the buttons. The icons are Material Symbols, Rounded, outline (Google, Apache 2.0).

**The header** is the same on every page: one pill, as wide as the content of the page and 56px high on desktop (48px below 1024px), with the ASH logo on the left, the nav and the light and dark switch in the middle, and *Talk to an expert* at the right end. The pill is white in light mode; in dark mode it is the navy of the menus (`--color-hull`), with white words. In the switch, the icon of the mode you are in has the accent colour. It moves out of the way when you scroll down and comes back when you scroll up; at the top of the page, and while a menu is open, it is always there. The strip around it has no colour; the pill has no outline and is solid, so nothing shows through it. It has no Sign in button: people sign in from the product pages.

- The nav has no Home link: the ASH logo goes to the home page.
- **Solutions** opens a small dropdown under the word, its symbols centred one under the other and the widest in line with the S of the word: the four products, one below the other, each its symbol and its name. The symbols are always in their own colours. The row under the mouse and the page you are on have the same light grey, and the rows stand 1px apart. It opens on a click, and when the mouse rests on it. Each one goes to its product page. On the four product pages *Solutions* is in its active state, an outline round the word, the same line and height as the light and dark switch, with no fill. It comes from `aria-current="true"` on the button, which `build/sync-shared.py` sets; the home page doesn't have it. *About* has the same outline on its own page.
- **About** goes to `about.html`, in the header, the small-screen menu and the footer. The page is under construction: when its words are ready, replace the section between the `app-under-construction` comments.
- **Talk to an expert** has no link yet, because its page isn't made. When you make `contact.html`, give it an `href` in `index.html` (header and small-screen menu, and *Contact* in the footer), take off its `role` and `aria-disabled`, add the page to `PAGES` in `build/sync-shared.py`, and run that script. Until the page is written it can use the same *Under construction* section.
- Below 768px wide, About, Solutions and Talk to an expert are in one menu behind the button on the right.

**The footer** is the same on every page: the ASH logo with the address and email under it, and right beside it the sitemap in two columns, each under its heading: *Company* (Home, About, Contact, and AFED Digital, which opens in a new tab) and *Solutions* (the four product pages). Under the mouse a link turns brand blue and an arrow comes in at the right end of its column. The copyright line is below. It stands on the same ground as the hero, with the same survey grid, and the section above it is always white. Below 1224px wide the sitemap goes under the address. When you add a page, give it a line in the sitemap.

**The way to ASH** is in the footer, with ARAH: a route along the lines of the survey grid, from the MEX expressway to CoPlace 8, and *Get directions*, which opens ARAH. It is the same drawing at every width, in four shapes: from 1224px wide it stands right of the sitemap, all in one row (from 1680px its first stretch is longer); below that the address and the sitemap stand in one column with the route beside them; on phones it is under the sitemap. The names of the roads are small captions, so they stay under the headings and the sitemap; only *CoPlace 8* is strong. When the footer comes into view the route is drawn and an arrow drives it. With Reduce Motion on, it stands still. The stops are a guide, not a live route: check them if the office moves or the roads change. The measures are in `src/styles.css` (*The way to ASH, with ARAH*); the drawing is in `index.html`, so run `build/sync-shared.py` after a change.

**Light and dark.** Every page has the switch. The website opens in light every time. What you choose stays while you look around: on every page, after a reload and with Back, until you change it again. It lasts for that visit: open the website again, or in another tab, and it is light. The Design Docs link here in the mode they are in. The four platforms keep a mode of their own, whatever mode the website is in: ARAH's login page opens in light, the other three in dark. `assets/js/theme.js` is the same script in all five projects (only the name, the default and two colours differ), except that the website's has `VISIT`: with `true` every visit opens in light, with `false` the last choice is kept for good, as in the Design Docs. It keeps the choice in `sessionStorage` (`ash.colorMode`), and every link also takes it along (`sgr.html#dark`), because on claude.ai each project has an address of its own, and browsers don't share storage between addresses.

**Things to try**
- Over the block the mouse becomes a move icon, four arrows. Drag the block to turn and tilt it: the hand closes while you hold it. The compass turns with it. Let go, and it turns back to the view it loads with.
- On a phone or tablet a finger only turns it round, so the page still scrolls.
- Rest the mouse on **Solutions**, then choose one.
- Point anywhere on the land, the water, the seabed or the ground. That depth comes forward, the rest steps back, and the product's name appears in dark blue. Click it to go to the product's page. While the block moves, nothing steps back: all four depths keep their full colour until it is back in place and you point again.
- Watch the block for a while: a route is driven through ARAH's city, AIROV pings the ships one at a time, the light from the surface plays over SeabedAI's ripples and the sand lifts over what lies below, and Smart GeoRisk's light runs along a layer and stops, and its dot blinks.
- Switch to dark. The city's windows light up.
- Watch the product headers. ARAH draws a route through its city and drives it, while ships and ferries cross the harbour; AIROV pings one ship at a time on its contours; the sand on SeabedAI's floor lifts over shapes hidden beneath it; Smart GeoRisk runs lights along its terrain and draws an offshore structure where each one stops. A graphic rests while its header is off screen.
- Use only the keyboard: Tab moves through the links, Enter opens one, Escape closes a menu.
- Make the window narrow. Below 1024px the block goes under the words. On a product page the words stay in the middle.

**The buttons**

| Button | Where | Goes to |
| --- | --- | --- |
| Solutions | header | the menu with the four product pages |
| Explore our solutions | hero | the four solutions, further down the page |
| Learn more | each solution on the home page | that product's page. Screen readers hear the product's name too (*Learn more about ARAH*) |
| A symbol, or anywhere on its depth | the block in the hero | that product's page |
| Explore ARAH, Explore AIROV, Explore SeabedAI, Explore Smart GeoRisk | each product page | that product's own login page, in a new tab. It opens in its own mode: ARAH in light, the other three in dark |
| About | header, small-screen menu, footer | the About page |
| Back to home | About page | the home page |
| Get directions | footer | ARAH's login page, in a new tab, until ARAH has a page that can open a route to ASH |

## Where the sign-in links go

Each link to a login page (*Explore ARAH* and the others on the product pages, *Get directions* in the footer) has two addresses. `assets/js/app.js` picks one. The link opens in a new tab (`target="_blank"`), and `data-own-mode` on it keeps the website's light or dark mode from going along: each login page opens in its own mode (`data-own-mode` on its `<html>`), so when a platform changes that, nothing here needs to change. Online, every link goes to the products' git pages (GitHub Pages, from the `limptat` repositories), never to a Claude artifact.

| Product | Opened from this folder (`data-local`) | Online (`href`) |
| --- | --- | --- |
| ARAH | `../../arah/platform/login.html` | https://limptat.github.io/Arah/login.html |
| AIROV | `../../airov/platform/login.html` | https://limptat.github.io/AIROV/login.html |
| SeabedAI | `../../seabedAI/platform/login.html` | https://limptat.github.io/SeabedAI/login.html |
| Smart GeoRisk | `../../SmartGeoRisk/platform/login.html` | https://limptat.github.io/SmartGeoRisk/login.html |

Online, `app.js` takes `.html` off these addresses (`/Arah/login`).

The local links need the five folders side by side, as they are on the Desktop. If you rename or move one, change its `data-local`. For production, replace each `href` with the product's real address.

**The words**
- **ASH is the parent company; the four products are independent.** Each has its own users, industry and direction. Nothing on the website says that they are connected, share data or work as one platform. Keep it that way in new copy.
- *Intelligence beyond the surface* is the tagline of ASH and the headline of the home page. The title on each product page is that product's own tagline (*Every turn, made clear*, *Intelligence in motion*, *Know what lies below*, *Decide on solid ground*). Don't change these with the other copy.
- Each product has its own subject: ARAH journeys, routes and delays; AIROV what the ROV sees, on shore; SeabedAI survey data and specialist validation; Smart GeoRisk ground conditions, sites and routes.

**Assumptions to confirm**
- The facts on the pages come from the portfolio deck and the four login pages; the wording is the website's own. The line under each product's logo is also the first line on its login page: change both together.
- ARAH is not in the deck: its words come from its login page, where they are still placeholders.
- The deck gives AIROV's status as "verified scope being established". Check `airov.html` once the scope is agreed.
- AIROV, SeabedAI and Smart GeoRisk start in dark, and ARAH in light, whatever mode the website is in.

## Folder structure

```
ASH/
├─ website/                 this folder
│  ├─ index.html            home
│  ├─ arah.html, airov.html, seabedai.html, sgr.html    the product pages
│  ├─ about.html            About, under construction
│  ├─ src/styles.css        ← the single source of styles (design tokens + shared components)
│  ├─ build/
│  │  ├─ sync-logins.py     copies the drawings from the login pages into the product pages
│  │  ├─ extend-graphics.py draws what lies to the right of ARAH's city (mountains, a lake, an airport) and more of AIROV's contours
│  │  ├─ soundings-data.py  makes assets/js/soundings-data.js for the four cards on the home page from the same drawings
│  │  ├─ draw-platforms.py  not in use: drew the four pictures that were on the home page
│  │  ├─ block-data.py      makes assets/js/block-data.js for the block in the hero from the same drawings
│  │  ├─ sync-shared.py     copies the header and footer from index.html into the other pages
│  │  ├─ draw-steps.py      not in use: drew the survey pictures that were on SeabedAI's and Smart GeoRisk's pages
│  │  └─ logins.json        which version of each login graphic is in the page
│  ├─ assets/
│  │  ├─ css/ash.css        ← compiled from src/styles.css (don't edit by hand)
│  │  ├─ fonts/             Archivo (UI), JetBrains Mono (IDs, references, measurements)
│  │  ├─ img/               ash-logo.svg (light), ash-logo-reversed.svg (dark), favicon.svg,
│  │  │                     each product's logo and symbol: arah-, airov-, seabedai-, sgr- (light and reversed), and
│  │  │                     block-home.webp and block-home-dark.webp, stills of the block for browsers without WebGL 2
│  │  └─ js/
│  │     ├─ theme.js           light and dark mode, and taking it along; load it in <head>
│  │     ├─ app.js             where the sign-in links go, addresses without .html, the header that moves away, and its menus
│  │     ├─ block.js           the picture in the hero: the 3D block
│  │     ├─ block-data.js      ← ARAH's city and AIROV's contours for the block, made by build/block-data.py (don't edit by hand)
│  │     ├─ bands.js           is a product header or card on screen? Its graphic starts and rests in time
│  │     ├─ soundings.js       the four cards on the home page: puts the drawings in and starts the graphics when they come near
│  │     ├─ soundings-data.js  ← the drawings for the four cards, made by build/soundings-data.py (don't edit by hand)
│  │     ├─ scene-arah.js      ARAH's city: the harbour, the train, traffic and routes
│  │     ├─ scene-airov.js     AIROV's sonar contacts
│  │     ├─ scene-seabedai.js  SeabedAI's floor, light, snow and the shapes that rise
│  │     └─ scene-sgr.js       Smart GeoRisk's lights and structures
│  └─ package.json          Tailwind build scripts
├─ designDocs/              the ASH Design Docs: the corporate identity of ASH
├─ research/                empty for now
└─ resources/               source files: the ASH logos
```


## Changing the header or the footer

They are the same on every page. Change them in `index.html`, then run this. It copies them into the four product pages and the About page, points their links at the home page and marks which page you are on:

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

ASH uses the same token roles and component classes as ARAH, AIROV, SeabedAI and Smart GeoRisk, so the family looks like one. Signature Blue, Sea Blue, Electric Cyan and Aqua Teal are shared by all five. ASH has its own surfaces by day; at night they are AIROV's (`airov/platform/src/styles.css`), so the two look the same in dark mode. They are the same on every page; only the band at the top of a product page has the product's own (`.band-arah` and so on). If AIROV's dark colours change, change them here, `THEME_COLOR` in `theme.js` and the night colours in `block.js`, and make `block-home-dark.webp` again.

| Token | Dark | Light | Use |
| --- | --- | --- | --- |
| `signature` | `#00338F` | `#00338F` | Signature Blue: large brand moments; the descriptor in the ASH logo |
| `sea` | `#026BE3` | `#026BE3` | The ASH letters by day; primary actions |
| `electric` | `#00CCFF` | `#0079A8` | The ASH letters at night; focus, selection, signal |
| `aqua` | `#45D6C5` | `#00857A` | Aqua Teal, an ASH brand colour. Not for status (use `ok`) |
| `ice` | `#EAF2F5` | `#0A1A25` | Text; hairlines and tints at low opacity |
| `abyss` | `#020A1C` | `#F4F8FA` | Page background |
| `trench` | `#051632` | `#FFFFFF` | Panels |
| `hull` | `#0A2049` | `#FFFFFF` | Raised controls, menus |
| `ground` | `#020A1C` | `#E6F1F8` | Behind the survey drawings by day |

The status colours (`ok`, `warn`, `alert`, `info`, the `-mark` values), `mist` and `shade` are the family's. The drawing in a product header uses two colours, set once in `.band-view`: `--line` for what is there (Signature Blue by day, the product's `ice` at night) and `--accent` for what moves (Sea Blue by day, Electric Cyan at night). The button of the website is `.btn-brand`: a pill in Sea Blue.

**Logo sizes.** The product logos and symbols have different shapes, so each has its own height, and the four look the same size: `.menu-arah` and so on for the logos at the top of the product pages, `.app-arah` and so on for the symbols in the menus. The ASH logo is 27px high in the header (22px below 1024px, 19px on phones) and 36px in the footer.

**Titles.** Every title on the website but the home headline has one size: 48px on a desktop, 32px on a phone, line height 1.06, SemiBold at a width of 112%. It is set in one rule, `.hero h1, .sheet h2` in `src/styles.css`, so a new section with an `h2` in a `.sheet` gets it by itself. Only the headline of the home page is larger (`.hero h1`): 72px on a desktop, 40px on a phone, line height 1. *Purpose-Built Solutions. Industry-Specific Intelligence.* is a little smaller where the space beside the block is narrow, and each of its two sentences starts on a line of its own (`.platforms-head h2`). The product headers show the product's logo in its place.

The stylesheet also holds the family's shared component classes (buttons, fields, panels, pills, tables and so on), ready for ASH's next pages. The platforms' Design Docs show them.

## The survey grid behind the hero and the footer

`.hero-grid` covers the whole hero, from edge to edge and up behind the header, on the page's own colour in both modes. It is drawn in CSS: thin lines, a small cross where they meet, and ticks along the edges. `--cell` is the size of a square (112px, 80px below 1024px). `opacity` on `.hero-grid` sets how strong all of it is, coordinates included, here and in the footer: 0.6 by day, 0.75 at night, where the page is nearly black. The lines are measured from the bottom right corner, so the coordinates stay on their lines at every window size. The coordinates are only decoration, off the coast of Terengganu, and screen readers skip them.

The footer has the same grid, on every page: `.foot-grid` on top of `.hero-grid`. It is measured from the pin of the route (`--pin`), so the route always lies on its lines. Its coordinates go on south of the hero's, and from 888px wide its squares are 120px.

## The block in the hero

`assets/js/block.js` models and draws it with WebGL 2, without a library or a 3D file. Each depth takes its look from a login page:

| Depth | Product | What it takes from the login page |
| --- | --- | --- |
| The land | ARAH | The login city itself, turned back from the flat drawing into 3D: its river, main roads, bridge, stadium and larger buildings, with a few cars and one of its routes. Small streets, the railway and most trees are left out, so it stays calm |
| The water | AIROV | The contours, on the surface of the sea, and one sonar contact at a time |
| The seabed | SeabedAI | The sand ripples, the light on them, and the shapes that lift under the sand |
| The ground | Smart GeoRisk | The relief lines, on the cut face, and a light that runs along one and stops as a blinking dot |

- **The city and the contours are the login drawings**, in `assets/js/block-data.js`. After `sync-logins.py` copies a new drawing in, run `python3 website/build/block-data.py` and the block shows it too. `ROUTE` in that script is the route that is driven. The seabed and the ground are drawn by code in `block.js`.
- **In dark mode the block has the exact colours of the four login pages in dark mode**, drawing and movement alike: ARAH's `#040C17` ground with its lines in ice white and its water in Sea Blue; AIROV's `#020A1C` sea with contours in Sea Blue and Electric Cyan; SeabedAI's `#0B4F79`, `#073B60` and `#03253F` with pale crests and cyan glints; Smart GeoRisk's `#100A07` with ice-white relief. Everything that moves is Electric Cyan, except ARAH's traffic, which is ice white. The ships and the platform are drawn like the ships in ARAH's harbour. They are the constants at the top of the shaders in `block.js` (`ARAH`, `AIROV`, `SAND1` to `SAND3`, `ROCK`). When a login page changes its dark colours, change them there and make `block-home-dark.webp` again. Light mode has its own colours.
- **The symbols** are the links in `.block-marks` in `index.html`, each to its product's page. With nothing picked they stand a little lower, all one size; the one that is picked rises to its full height and size, and the other three go down (`--lift` and `scale` on `.block-mark`). `MARKS` in `block.js` says where each one stands and how long its pole is.
- **`VIEW`** is the view it loads with and turns back to: 43° round and 20° up, so the compass reads 317° NW. `SHAPE` is the outline of the block in that view. `SITES` are the places where Smart GeoRisk's light stops, and `ROOM` is the space between ARAH's buildings (more room, fewer buildings); the smallest 18% of what is left are taken out as well. On phones and tablets the block fills the width.
- **It stands over the edge of the hero.** The hero ends 5.5rem under the button; `.block-stage` reaches further down, so the foot of the block and its shadow lie over the section below.
- **The compass** (`.compass`) gets its angle from the block. North on it is north on the survey grid. It is in `.block-tools`, which `block.js` keeps with the picture.
- Pointing at a depth, or reaching its symbol with the keyboard, fades the others, with their symbols: `step_` in the shaders for the land, the water and the ground, `stepSea` for the seabed, which goes pale blue. On top of that `fade` takes all of them 20% further into the page in light mode and 40% in dark mode; the symbols fade as much (`.is-picking` in `src/styles.css`). `depthAt` in `block.js` finds the depth under the mouse.
- **It should look like a clean studio model.** By day the buildings are plain white shapes with soft shade: no windows, almost no outlines, few trees. The sea is smooth, with fine contours; the ground is satin, with one thin line for each fault; the light on the seabed runs in long soft strokes (`BLUR`). The shade on the land is drawn once, firm at the foot of a building and soft further away (`pShade`). `grain` puts a trace of noise under the soft gradients, so they show no rings. Keep new things as quiet as this.
- **It turns like something with weight**: close behind the hand, and easing away and in when it goes back.
- **Under the surface it moves faster than on SeabedAI's login page**: the sand that lifts, the light on the ripples and in the water, and the snow. `PACE` in `block.js` sets it: 2.25, where the login page (`SPEED` in its `login.js`) is at 1.3.
- **It is drawn sharp on every screen.** A high-resolution screen gets every pixel it has; an ordinary one gets twice as many, which the browser brings together, so edges and hairlines are smooth there too (`density` in `block.js`). On a slow computer it draws fewer pixels, in two steps, and goes back up when it has time again (`pace`); a very slow one then draws half the frames. It rests while it is off screen. With reduced motion it is a still picture.
- If the block changes, make the two stills again: they stand in for it where WebGL 2 is missing.

## The login graphics

The header of each product page carries the graphic behind the headline of that product's login page: the same drawing, movement and colours, by day and at night, only wider. The ground, the light and the text colour of each are in `.band-arah`, `.band-airov`, `.band-seabedai` and `.band-sgr`.

| Product | Drawing | Movement | Styles |
| --- | --- | --- | --- |
| ARAH | copied into `arah.html` | `scene-arah.js` | `src/styles.css`, "ARAH's login graphic" |
| AIROV | copied into `airov.html` | `scene-airov.js` | "AIROV's login graphic" |
| SeabedAI | none, code draws it | `scene-seabedai.js` | "SeabedAI's login graphic" |
| Smart GeoRisk | copied into `sgr.html` | `scene-sgr.js` | "Smart GeoRisk's login graphic" |

**When a login graphic changes**, run these from anywhere. The first copies the graphic and only reads the product folders; the second draws what lies to the right of it (look at the seam afterwards: ARAH's roads are placed by hand in that script); the third brings ARAH's city and AIROV's contours to the block on the home page, and the fourth brings the drawings to the four cards there:

```bash
python3 website/build/sync-logins.py
python3 website/build/extend-graphics.py
python3 website/build/block-data.py
python3 website/build/soundings-data.py
```

If the code or the styles of a graphic changed too, it says which one: bring that over by hand, then run it again with `--accept`. The top of each `scene-*.js` file lists what differs from the login page.

- The box a graphic lives in (`.scene`) is the whole header, and nothing covers it behind the words: it is as strong there as everywhere else. Only ARAH's city fades a little there, because its bridge stands right behind the words (`.band-arah .band-body::before`, a soft patch of the ground's own colour). From 1024px wide the login drawing keeps its size, about 70% of the page (`--view`), and goes on to the right edge: ARAH and AIROV with more drawing, in the "more to the right" block of their pages; SeabedAI and Smart GeoRisk in their code. What happens in it stays clear of the words: where a route runs, a contact pings, a shape rises or a structure is drawn. `--pan-x` and `--pan-y` choose the part of the drawing that shows.
- The header of a product page starts at the top of the page, behind the pill. `--over` moves a drawing down, clear of it.
- **ARAH's header shows the whole city**, from the harbour to the stadium, in the same height as the other three (`.band-arah`). `--map`, the width of the login drawing, follows from the height of the header (`--tall`), and `--shown` is how much of the drawing's height shows. To the right of it `extend-graphics.py` draws the country beyond the city, up to 2.4 times that width: the expressway and the railway go into tunnels under a mountain, and in front of it are a lake, woods and an airport. The drawing stands on the bottom edge: where a very wide page makes it bigger, the harbour goes and the stadium stays.
- **AIROV's header is the top of its login page, only wider** (`.band-airov`, `.scene-airov`). From 1024px wide the contours have the size and the place they have there, where they fill a panel as wide as the page less 34rem and as high as the window (`--map`); `extend-graphics.py` draws them on to the right edge. The fade towards the floor, the light and the dots with their ships are the login's too: Sea Blue by day, Electric Cyan at night, in the login's own sizes. Three things differ: the contacts stand clear of the words, by day both blues of the ground are a little lighter (`--depth-floor`, `--depth-ping`), and the ship has no glow at night.
- **SeabedAI's header moves at the pace of its login page**: the light, the shapes that rise and the snow. `PACE` in `scene-seabedai.js` and `SPEED` in the login page's `login.js` are both 1.3, which is 30% faster than the original pace (1). Change one, change the other. (The block on the home page has a `PACE` of its own.)
- With reduced motion turned on, every graphic holds still.

## The four solutions on the home page

The section is `app-solutions` in `index.html`; its styles are *The four solutions* in `src/styles.css`.

- **The graphics follow the mode of the page:** light on the light page, dark on the dark page, the same as in the headers of the product pages. They turn when the mode is switched.
- **With the pointer or the keyboard on it, a card turns to the other mode:** dark on the light page, light on the dark page, all of it: the graphic, the logo, the copy and the ground behind them. `soundings.js` gives the card that mode in `data-color-mode`. For this the product graphics in `src/styles.css` write their dark colours with the `night` variant (`SELECTOR { @variant night { … } }`), not with `[data-color-mode="dark"]`: do the same in new ones. *Learn more* shows only then; its place is kept, so nothing moves. On phones and tablets, and in a window narrower than 1024px, a card doesn't turn, *Learn more* always shows and a tap goes straight to the page.
- **Each card (`.tile`) is a part of the graphic in the header of that product's page**, moved by the same `scene-*.js`: a route is driven, a ship is pinged, a shape rises under the sand, a light builds a structure. A change to a graphic shows in both places. What differs in a card is small: ARAH's part has no harbour, SeabedAI has one large shape at a time, and the fine lines of ARAH and AIROV are a little stronger.
- `--map`, `--left` and `--top` (`.tile .scene-arah` and so on) say how large the drawing is and which part of it shows. If you move one, change `SHOWN` in `build/soundings-data.py` as well and run it: it leaves out what a card doesn't show, so the file stays about a third of the size.
- The drawings are not in the page. `soundings.js` loads them just before the cards come into the window, so the home page opens as fast as before. A card that is off screen rests, and with reduced motion they hold still.
- From 1024px wide the four stand side by side and each hangs deeper: `--step` is how much, 20px to 64px with the width of the window. Below that they stand two by two, and on phones one under the other, all with a short line.
- The product's logo stands in the graphic, bottom left (`.tile-name`), on a fade of the ground. What moves keeps clear of it.
- The whole card is the link to the product's page.

## Browsers and devices

Checked in the three browser engines, Chromium (Chrome, Edge, Samsung Internet), WebKit (Safari, and every browser on iPhone) and Gecko (Firefox), from a 320 px phone to a 2560 px screen, upright and on its side. The oldest versions that work are the ones Tailwind CSS v4 supports: Chrome and Edge 111, Safari 16.4 (iPhone and iPad on iOS 16.4) and Firefox 128. With larger text set in the browser, up to 150%, nothing runs off a small phone. In high contrast (Windows) each logo takes the version for the ground it stands on, and buttons get an outline.

- **Touch screens** (`@media (pointer: coarse)`, at the end of `src/styles.css`): text fields are 16 px, so Safari doesn't zoom the page in when one is tapped, and small text links, switches and anything with the class `tap` take a finger-sized tap without looking any bigger.
- Each page's `format-detection` meta tag stops phones turning numbers into phone links.
- **No container query on the footer.** Its spaces are measured on the window (`100vw`). With `container-type` on it, Safari kept a product page in the layout of the old width when the window got wider or an iPad was turned on its side.

## Moving to Angular

1. Copy `src/styles.css` into the app's `src/styles.css`. Point `@source` at your templates and update the font URL.
2. Copy `assets/fonts` and `assets/img` into `public/`.
3. Comments in the HTML mark the component boundaries: `<!-- ▼ app-product-header -->` and so on. Each JS file starts with its Angular mapping.

| Prototype | Angular |
| --- | --- |
| `index.html` | `HomePage` |
| hero and `block.js` | `<app-hero>` with `<app-ground-block>` |
| `arah.html`, `airov.html`, `seabedai.html`, `sgr.html` | `ProductPage`, one route per product, over a `PRODUCTS` array (key, name, about, url) |
| `about.html` | `AboutPage`, with `<app-under-construction>` until it is written |
| the header of a product page | `<app-product-header [product]>` |
| the four solutions and `soundings.js` | `<app-solutions>`, with the four graphic components in `@defer (on viewport)` |
| `bands.js` | `@defer (on viewport)` around the graphic, and an `IntersectionObserver` in its directive |
| header, footer | `<app-site-header>` with `<app-products-menu>` and `<app-site-menu>`; `<app-site-footer>` |
| `theme.js` | `ThemeService` and `<app-mode-switch>` |
| `scene-*.js` | the directive of each product's own graphic component, shared with its login page |

## Keeping everything in step

Every change to the website reaches four places, the same as the products. The local folder comes first, after every change:

1. **Local folder:** `~/Desktop/ASH/website/`, next to `arah`, `airov`, `seabedAI` and `SmartGeoRisk`.
2. **Design Docs** (ASH's corporate identity): when the logo, the block or the look of a page changes, run `python3 designDocs/build/build_pictures.py`, then `python3 designDocs/build/build.py`.
3. **Artifacts on claude.ai:** the ASH website and the ASH `designDocs`, republished.
4. **Git:** `limptat/ASH` (this folder) and `limptat/ASH-DesignDocs` on GitHub, pushed.
