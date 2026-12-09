# Agri-Land Management

**An offline-first farm operations workspace for land records, crop activities, mapping, stock and farm finances.**

![Agri-Land Management dashboard preview](docs/dashboard-snapshot.png)

> **Dashboard preview:** This is an illustrative, documentation snapshot based on the dashboard layout and components in `index.html`. The names, quantities, balances, field shapes and weather shown are sample values—not live farm data and not a captured user account.

## What the application is

Agri-Land Management is a Progressive Web App (PWA) built with HTML, CSS and vanilla JavaScript. It brings field-level crop records and farm-wide transactions into one responsive workspace. It is designed for use on a phone or desktop, with local records available when the device is offline after the app has been loaded.

## Main capabilities

### 1. Farm dashboard
- Farm overview with land count, crop-area count, total area and tasks requiring attention.
- Crop expenditure, harvest sales received, farm-wide expenses and operating-result indicators.
- Quick actions for land creation, crop-cost entry, farm expenses and person-to-person transactions.
- Land map, crop-area mix, recent land activity and recent farm-wide transactions.
- Financial snapshot, pending tasks and a local seven-day weather panel when location data and internet access are available.
- Farm performance report and Excel export entry points.

### 2. Land and field management
- Create multiple land records and crop areas with flexible sizes and supported area units.
- Save field location information and map boundary points; review mapped land records on the dashboard and Lands screen.
- GPS/location and map features depend on browser location permission, network availability and supported map services.
- Keep crop, sowing date, season and land-specific records together.

### 3. Crop activity and production records
- Record crop inputs and operations such as fertilizer, pesticide, watering/irrigation, labour, diesel, harvest and sales.
- Preserve the quantities and units entered in the record, including maund-based seed quantities; exports should not silently convert the stored unit.
- Review activity history and edit or delete existing records using the app's activity workflows.
- Crop-stage guidance and task reminders help organize seasonal work. Agronomic schedules are guidance only; verify local recommendations before applying inputs.

### 4. Stock and input costing
- Maintain stock items and record purchases/stock additions.
- Link eligible crop activities to stock issues so used quantities are deducted and costs can be associated with the land/activity.
- Edit a stock-linked activity with the prior stock item preselected; the update logic reverses the old issue and applies the edited issue after validation.
- Delete a stock-linked activity through the existing confirmation flow; stock is reversed only when deletion actually completes.
- When the prior stock movement is inconsistent or the original item is missing, the edit is stopped rather than guessing a correction.

### 5. Farm finance and accounting workspace
The Finance module includes farm-wide transactions and accounting registers for the records supported by the current codebase, including:
- Purchases and purchase invoice lines, with line totals and a combined invoice total preview.
- Payments, stock valuation and stock movements.
- Land costs and land allocations.
- Sales, harvest sales and expenses.
- Supplier and customer records, cash/bank book and journal views.
- Assets and loans, labour/machinery records and audit-trail data.
- Person-to-person transactions, machinery/tractor maintenance, fuel, staff and general overhead categories.
- Farm Register entries with edit/delete actions for legacy activity rows.

**Accounting caution:** These tools are an operational farm ledger and reporting aid. They are not represented as independently audited, certified double-entry accounting software. Reconcile opening balances, stock quantities, supplier/customer balances, payment allocations and report totals against source documents before using them for tax, lending or formal financial statements.

### 6. Excel and reporting
- Dashboard/Active and Finance export actions are routed through the same workbook builder.
- The workbook can include farm summary, land-level records and accounting sheets such as Farm Register, Purchases, Payments, Stock Valuation, Stock Moves, Land Costs, Sales, Expenses, Assets & Loans, Suppliers, Customers, Cash/Bank Book, Journal, Land Allocations, Labour/Machinery, Harvest Sales and Audit Trail.
- Purchase exports include line totals and the combined invoice total.
- Values and units are exported as stored; check the resulting workbook before using it as an official ledger.

### 7. Offline use, backup and cloud
- Local farm records use the existing browser storage key `farmrec1`; local browser storage is the offline copy used by the base application.
- The PWA service worker caches the app shell and static assets for repeat/offline launches.
- JSON backup download and restore are available in Settings. Restore replaces the current local dataset, so export a fresh backup first.
- Where supported, a user-selected device folder can receive a current JSON copy and dated backup copies.
- Optional Supabase account/cloud backup features are provided by the configured project integration. Cloud restore is a deliberate user action and first preserves a local pre-restore copy.
- The account/demo upgrade includes account-scoped local data, online synchronization hooks, public read-only demo mode and a switch between the owner's public showcase and a generic sample demo.

**Important:** Cloud sign-in, account permissions, internet access, Supabase project configuration and database row-level security affect cloud features. Offline access is not the same as an unauthenticated cloud session. Do not publish service-role keys in frontend code. Do not run database migrations unless you have reviewed the SQL and separately confirmed that the target schema requires them.

## Repository contents

| File / folder | Purpose |
|---|---|
| `index.html` | Main single-page application, UI, land/crop records, dashboard, maps, local storage, reports, backup and Supabase integration. |
| `upgrade.js` | Account/demo integration, account-scoped data handling, sync/demo controls and stock-linked activity edit/delete safeguards. |
| `finance-v2.js` | Finance registers, purchase and stock workflows, accounting views, Farm Register actions and unified accounting export data. |
| `offline-bootstrap.js` | Offline session/bootstrap support for the existing Supabase client integration. |
| `sw.js` | PWA service worker and cache versioning. |
| `manifest.webmanifest` | Installable PWA metadata and icons. |
| `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` | PWA icons. |
| `Agri-Land-Management-v2.html` | Alternate/older app build retained in the repository. |
| `SUPABASE-MIGRATION.sql` | SQL reference file. Do not run automatically; review separately before any database change. |
| `HOW-TO.txt`, `INDEX-INTEGRATION.txt` | Older setup/integration notes retained for reference. |
| `ABOUT.md` | Short project overview and feature summary. |
| `docs/dashboard-snapshot.png` | Illustrative dashboard preview embedded above. |

## Installation and GitHub Pages deployment

1. Keep a local copy of the current repository and export a fresh JSON backup from the app before deploying an update.
2. Upload the **complete repository contents** to the root of the GitHub repository, preserving the relative paths and folders.
3. In GitHub, open **Settings → Pages**.
4. Select **Deploy from a branch**, choose `main` and `/ (root)`, then save.
5. Wait for GitHub Pages to publish the site, then open the repository's Pages URL over HTTPS.
6. On Android Chrome, use the browser menu and choose **Install app** or **Add to Home screen**. On desktop Chrome/Edge, use the install control in the address bar when offered.
7. Open the app online once so the app shell and service worker can initialize. Grant location permission only if you want GPS/map features.

Keep these files at the repository root for the current script references to work: `index.html`, `upgrade.js`, `finance-v2.js`, `offline-bootstrap.js`, `sw.js`, `manifest.webmanifest` and the icon files.

## Updating safely

1. Download a fresh JSON backup from the running app.
2. Download or clone the current GitHub repository as a separate rollback copy.
3. Replace only the files included in the update you have reviewed. Do not overwrite the entire repository with a partial upgrade ZIP.
4. Do not run `SUPABASE-MIGRATION.sql` as part of a normal frontend update.
5. Deploy to a preview branch/site first where possible.
6. After deployment, reopen the app and verify: account access, local records, cloud status, land list/map, a stock-linked activity edit, a stock-linked activity delete, stock balance, both Excel export buttons and JSON backup/restore.
7. If data is missing or totals differ, stop testing writes. Preserve the current browser data and backups, and investigate before restoring or uploading anything.

## Security and data-safety notes

- Treat JSON backups as private farm records; store and share them carefully.
- Keep Supabase Row Level Security enabled and verify policies restrict private farm data to the correct account.
- Never place a Supabase `service_role` secret in `index.html`, `upgrade.js` or any public repository file.
- Public demo mode is intentionally read-only for visitors. Enabling the owner's public farm showcase exposes the selected demo dataset to visitors; use the generic sample mode when you do not want to publish farm records.
- A browser's local storage can be removed by clearing site data, browser cleanup, uninstalling or device failure. Maintain independent JSON backups.
- Cloud synchronization and folder backup should be verified in the target browser/account; do not assume a successful local save proves a successful cloud write.

## Verification status for this package

- The `upgrade.js`, `finance-v2.js` and `sw.js` files included here are the reviewed v9 upgrade files.
- JavaScript syntax checks were performed for those three files.
- The dashboard image is an illustrative documentation preview composed from the dashboard sections/styles in the repository; it is not a live browser capture.
- This package has not been validated against the user's live Supabase records or a production Android session. Test with a backup and a preview deployment before replacing a live build.

## License and contributions

No license grant is stated in this repository snapshot. Add a `LICENSE` file before treating the project as open-source for reuse or redistribution. Contributions should include a concise change description, files changed, data-safety impact, and a repeatable test checklist.
