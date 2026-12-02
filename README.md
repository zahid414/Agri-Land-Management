# Agri-Land Management

An offline-first farm operations PWA built with HTML, CSS and vanilla JavaScript.

## Main capabilities

- Land and crop-area records with acre, kanal and marla units
- GPS pins, boundary marking, satellite map view and offline map tiles
- Crop expenses, input quantities, harvest, sales, irrigation and vendor dues
- Crop-stage timelines and custom farm tasks
- Separate farm-wide finance ledger for machinery, repairs, fuel, salaries, overheads and other income
- Person-to-person ledger with running balances
- Farm dashboard, land summaries and presentation report
- One consolidated Excel export containing land summaries, per-land details, farm-wide transactions and person balances
- JSON backup/restore, optional folder backup and optional Supabase cloud backup
- PWA installation and offline use

## Data safety

The app continues to use the existing `farmrec1` browser-storage key so an updated build can read the current local records. Local storage remains the offline source of truth. JSON backup/restore is available in Settings. Supabase cloud backup is optional and uses the configured publishable key; row-level security must remain enabled on the `farm_data` table.

Before clearing browser data, uninstalling the PWA, or changing devices, export a JSON backup. Do not put a Supabase service-role key in this frontend.

## GitHub Pages deployment

Upload these files to the repository root:

- `index.html`
- `sw.js`
- `manifest.webmanifest`

Keep the existing icon files in the repository:

- `icon-192.png`
- `icon-512.png`
- `icon-maskable-512.png`

Then open **Settings → Pages**, select `main` and `/ (root)`, and save. The app should be available at the repository's GitHub Pages URL.

The service worker version is `farm-v4`. On the next online app launch it fetches the new app shell and removes the previous `farm-v*` cache. It does not clear localStorage or IndexedDB farm records.
