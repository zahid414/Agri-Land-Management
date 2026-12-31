# Agri-Land Management

Offline-first farm records app (PWA) for land, crops, stock, finance, workers and dairy.

## Features
- Sign in, register or view a demo. Each account has its own farm.
- Lands with map boundaries, crop activities, stock and finance registers, Excel export.
- Profit per acre by land, crop and season.
- Buffalo dairy: milk, sales, fodder and expenses with a monthly net.
- Worker Khata: profiles, work, wages, advances, wheat, settlement and history.
- Field assistant: offline wheat irrigation reminders and a farm summary to paste into any AI chat.
- Activity tab: a simple timeline of costs, sales and harvest with Edit and Delete.
- Urdu mode: login screen or More, Language. Edit `launch-v18-ur.js` to improve wording.
- Crop AI and Water Meter: open from the side dock on Overview and More, or from More.
- Welcome guide for new accounts, styled confirm dialogs and messages, phone Back button support.

## Deploy (GitHub Pages)
1. Download a JSON backup from Settings.
2. Upload all files to the repository root.
3. Settings, Pages, deploy from `main` / root.
4. In Supabase, add the site URL to allowed redirect URLs.

## Before launch
- Confirm Row Level Security on `farm_data` limits each user to their own row.
- Keep the public demo off unless you want your records visible.
- Never put a `service_role` key in these files.

## Photo analysis (optional, may be billed)
1. `supabase functions deploy crop-analysis`
2. `supabase secrets set HUGGING_FACE_ACCESS_TOKEN=... HF_CROP_AI_ALLOW_BILLABLE=true`

Without these, photo analysis stays off. Results are not a confirmed diagnosis.

## Limits
- Workers cannot sign in to a shared farm with roles.
- Dairy records are not in the Excel export.
- The finance registers are not audited accounting.
