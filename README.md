# Kin & Sky

**Your family, written in the stars.**

A private genealogy and tropical-astrology app. This copy is a mobile-friendly draft of the existing app, prepared for home-screen installation. It keeps the night-sky style, the family tree, natal, synastry, and transit charts, clickable aspect readings, and the four pillar tiles.

Charts are computed in the browser with [astronomy-engine](https://github.com/cosinekitty/astronomy). The open app still keeps the book in this browser.

## Abyss natal wheel

The Natal view draws one chart on a black field. When the person has a birth time and a birthplace the app has coordinates for, the wheel is turned so the Ascendant sits at the left and the twelve Placidus houses are drawn, with AC, IC, DC, and MC marked; each planet's caption names its house. Without those, 0° Aries stays at the left and no houses are drawn. A light travels counterclockwise through the signs from the Sun, and each planet lights in its own colour as the light reaches it. Tap a planet to jump to it, or use **Previous**, **Pause**, and **Next**. The **Classic** switch brings back the gold wheel. Uranus, Neptune, and Pluto are placed for the same birth moment on this wheel only; the aspect list still covers Sun to Saturn and the Ascendant. A named Moon is drawn at its calculated degree when the birth time puts it in the same sign. With reduced motion switched on, nothing moves by itself.

## Private book table

`src/family-book.js` is the Appwrite TablesDB shape for a later copy of the book. It is not loaded by the page. A row can be read, updated, or deleted only by the signed-in user. A lookup asks for one `personId` instead of the whole book. Photos are not stored in the row. The hosted Appwrite project tools need a signed-in account before any remote table can be created.

## Run locally

```bash
npm install
npm test
npm run build
npm start
```

`npm start` serves the built files on `http://127.0.0.1:8765` and listens on this machine only. During development, `npm run dev` uses port `41773`.

Open `http://127.0.0.1:8765/?sample=1` for a fictional family used by layout checks. That screen reads and writes `kin-and-sky:sample` only. It does not read or replace the saved tree in `kin-and-sky:v2`.

## Home screen

The manifest, icons, and service worker are in place so a browser can offer installation later. **A phone cannot install this copy yet.** Installation from a phone needs the built app to be served over HTTPS. That hosting step is not part of this draft.

The service worker caches the app shell only. An update waits until you choose **Update**. It reloads the shell and does not clear `localStorage`. **Reset to imported tree** still asks before it replaces the saved family. The original on-load known-family merge is unchanged.

## Checks

```bash
npm test
npm run build
REQUIRE_DIST=1 npm run test-pwa
```

`npm test` runs the sun-sign, moon, aspect, known-family, duplicate, and birth-chart scripts, plus the shell, gesture, sample-storage, private family-book, abyss-wheel, and house checks.

## Privacy

The bundled family file is part of this private draft. Do not publish the draft, put it on a public URL, or share screenshots of the real tree. Use `?sample=1` for demonstrations.
