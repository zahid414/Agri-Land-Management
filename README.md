# Farm Record

Farm Record is a mobile-friendly, installable farm management application for recording land, crops, costs, sales, water use, tasks, and seasonal progress.

It is a standalone web application built with HTML, CSS, and vanilla JavaScript. No build step or server-side database is required.

## Features

- Track lands and crop areas in acres, kanals, or marlas
- Mark land boundaries on an interactive map
- Record sowing dates and view crop-stage schedules
- Record expenses, sales, labour, fertilizer, pesticides, diesel, and irrigation
- Track unpaid vendor dues and payments
- View costs, net income, yield, water use, crop mix, and projected profit
- Create a presentation-style farm performance report
- Add and complete farm tasks
- Export land data to Excel and save JSON backups
- Install as a Progressive Web App (PWA)
- Use the app offline after the initial visit
- Cache downloaded land maps for offline viewing

## Data and privacy

Farm records are stored in the browser's local storage. The app does not upload farm data to a server.

Data can be downloaded as a JSON backup, shared or restored through the app, stored in a user-selected folder in supported desktop browsers, or exported to Excel sheets for individual lands.

Clearing browser data, switching browsers, or changing devices may make locally stored data unavailable. Create regular backup files.

## Run locally

Because the service worker and PWA features require HTTP rather than direct `file://` access, serve the repository with any local static server.

For example, with Python:

```bash
python3 -m http.server 8000
```

Open `http://localhost:8000` in a browser.

The app can also be deployed to a static web host.

## Deploy with GitHub Pages

1. Create a public GitHub repository.
2. Upload `index.html`, `manifest.webmanifest`, `sw.js`, and the three icon PNG files.
3. Open **Settings > Pages**.
4. Select the `main` branch and the `/ (root)` folder.
5. Save and wait for GitHub Pages to publish the app.

The deployed URL will normally be:

```text
https://<username>.github.io/<repository>/
```

After opening the app once, Chrome or Edge can install it from the browser menu.

## Offline maps

Map tiles require an internet connection when they are first downloaded. The app saves relevant tiles through IndexedDB and can cache map areas for later offline use. Weather and live map data are not available without a connection.

- `index.html` - application interface, styles, data model, and behavior
- `manifest.webmanifest` - PWA name, colors, display mode, and icons
- `sw.js` - offline asset caching
- `icon-192.png` - small PWA icon
- `icon-512.png` - large PWA icon
- `icon-maskable-512.png` - maskable PWA icon
- `HOW-TO.txt` - short end-user deployment and installation guide
