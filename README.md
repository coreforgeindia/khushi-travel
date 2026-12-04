# Khushi Travel – Corporate Transport Management

Plain HTML, CSS and vanilla JavaScript. Google Sheets is the database; your Apps Script is the API. No build step.

## 1. Patch the backend (required)
The supplied Apps Script needs the small changes in `backend-patch.gs`:
1. Replace `cell_()` (booleans otherwise never match `'TRUE'`, which breaks QR resolution and assignments).
2. Run `fixSheetFormats()` once (keeps dates, times and phone numbers as text).
3. Add the `adminDriverQr` action (needed for "View QR" in admin).
4. Optional: block registrations for deactivated companies.

Then: run `setupKhushiTravel()` once, set `ADMIN_USERNAME` / `ADMIN_PASSWORD` in Script Properties, and deploy as a Web app (Execute as: Me, Access: Anyone). Redeploy a **new version** after patching.

## 2. Connect the frontend
Edit `js/config.js` and paste the Web app URL into `API_URL`. Optional: `SITE_URL` (your public address) and `LOGO_URL`.

## 3. Deploy
Upload the folder to any static host (Netlify, Cloudflare Pages, GitHub Pages, S3…). The site must be served over HTTPS so QR links work on phones. Pages are plain `.html` files, so direct URLs and refresh work everywhere.

## Pages
| Area | Pages |
|---|---|
| Admin | `admin/` (sign in), `dashboard`, `companies` (`?id=` for a profile), `drivers`, `passengers`, `reports`, `settings` |
| Driver | `driver/login.html`, `profile`, `dashboard`, `qr`, `passengers` |
| Customer | `customer/register.html?token=…&assignment=…`, `success.html` |

## Security notes
- Tokens live in `sessionStorage` only; no passwords are stored in the browser or the code.
- QR codes contain a random driver token and an assignment ID, never personal data or passwords.
- Admin and driver sessions last 12 hours (set by the backend).

## Known limits of the supplied backend
- Assignments can be added but not removed (no action exists for it).
- Duplicate-submission protection is client-side (same person, same driver, within 2 minutes). The backend itself does not de-duplicate.
- The customer page shows the full vehicle number and then asks for its last 4 characters, as specified. That makes the check easy to pass by reading the screen. To make it a real check, show a masked number such as `KA01••••`.
- `listDrivers` reads sheets repeatedly per driver, so it slows down with hundreds of drivers.
