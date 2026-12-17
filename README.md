# Kurta IMS

Admin panel for a kurta and kurti factory, connected to the **EMS backend**
(Node.js + Express + Azure SQL). Products move through
**Cutting → Stitching → Hand Job → Finishing**, tracked per item (Top, Bottom, Dupatta) and size (M, ML, XL, XXL).

## Quick start

1. Start the backend first (in `EMS-backend`: `npm run dev`, runs on http://localhost:5000).
2. Then here:

```bash
npm install
cp .env.example .env.local     # only needed if the backend is not on http://localhost:5000
npm run dev
```

Open http://localhost:3000 and log in with a backend login (create the first one with
`npm run create-admin` in the backend). Needs Node 18.17+.

The login lives in the backend's httpOnly cookie (`ems_token`); the app never sees or stores the token.
The browser only ever calls this app's own `/api/*`, which `next.config.mjs` forwards to `NEXT_PUBLIC_API_URL`.
So the cookie belongs to this app, `SameSite=Lax` works even with the backend on another site (e.g. Render),
and no CORS setup is needed. The backend must set the cookie without a `Domain` attribute.
Only the user's name and role are kept in `localStorage` (key `ems-auth-v1`) so screens show straight away
after a refresh.

| Command         | Purpose                  |
| --------------- | ------------------------ |
| `npm run dev`   | Start the dev server     |
| `npm run build` | Production build         |
| `npm start`     | Serve the build          |
| `npm run lint`  | Lint                     |
| `npm test`      | Unit tests (Vitest)      |

## Screens

| Route        | Who                         | What you can do |
| ------------ | --------------------------- | --------------- |
| `/login`     | everyone                    | Log in with email and password. |
| `/`          | Admin, Account manager      | Live dashboard: fabric left, pieces cut by size, pieces in each department, tailors' assigned / done / open pieces, packed & ready, rejections with reasons, pieces sent but not yet received. Pick a product to follow just that one. Updates by itself when any department saves an entry. |
| `/products`  | everyone (add: Admin, Account manager) | List and search products. Add a product with its Product ID and a photo (uploaded to Cloudinary by the backend). Open a product to see its fabric bundles and each department's numbers per item and size; replace its photo. |
| `/fabric-rolls` | Admin, Account manager   | Raw material: fabric received, used in cutting and left, per product and per bundle (Top, Bottom, Dupatta), with "Running low" flags. **Receive fabric** records a delivery for one product: meters per bundle and a bundle number (rejections are recorded later, as pieces, in the departments). A second delivery of the same bundle adds to it. Updates by itself when Cutting uses fabric. |
| `/production-orders` | everyone (record: Admin, Cutting manager) | Departments. **Cutting** (done): pick a product, see fabric left per bundle and pieces cut / rejected / sent / ready per item and size. **Record cutting** saves good pieces per size, fabric used, and rejected pieces with a reason (one save = one cutting session). **Send to Stitching** sends ready pieces, never more than are ready. Recent cutting entries are listed. Stitching, Hand Job and Finishing tabs are "coming next". Department managers land here after logging in, on their own department. |
| `/managers`  | Admin                       | Create logins (name, email, mobile, role, password), change roles, reset passwords, remove (deactivate) with Undo, give access again. |

The Stitching, Hand Job and Finishing tabs and Reports are "Coming next" placeholders. The backend
endpoints for them already exist (see the backend's Swagger page at `/docs`).

Department managers who open `/` are sent to `/production-orders`; pages they cannot use say so.

## Language (English / हिंदी)

- The login page is always English: no Hindi text, and the Hindi font is never loaded there.
- After logging in, every role sees an **English | हिंदी** switch in the top-right corner of the top bar.
- The choice applies to the whole app (menus, headings, tables, buttons, forms, validation, toasts,
  backend error messages, the tab title) and is kept in this browser (`localStorage` key `ems-language-v1`)
  across pages, refreshes, logouts and different logins. Only the switch changes it.
- Data people type in (Product IDs, names, emails, rejection reasons) and sizes (M, ML, XL, XXL) are shown as entered.

How it works:

- `lib/i18n/hi.ts` – Hindi for every UI string, keyed by the English text.
- `lib/i18n/index.ts` – `useT()` in components (`t('Add product')`, `t('{n} open', { n })`), `tn()` for singular/plural.
- `lib/i18n/server-messages.ts` – Hindi for the backend's messages; unknown messages are shown as sent.
- `lib/i18n/i18n.test.ts` – fails if any `t('…')` text in the code has no Hindi entry.

To add a screen: write the English text inside `t('…')`, add the same text with its Hindi to `lib/i18n/hi.ts`,
and run `npm test`.

## How it talks to the backend

- `lib.ts` – every API call; adds the login token, turns errors into the backend's plain-language message.
- `lib/auth-store.ts` – the login token and user, saved in `localStorage`. An expired token sends you back to `/login` and returns you to the same page afterwards.
- `hooks/use-api-data.ts` – loads data for a screen, with loading and error states.
- `hooks/use-live-updates.ts` – listens to `/dashboard/stream` and reloads the dashboard after each saved entry.

## Folder map

```
app/
  login/              login page
  (admin)/            dashboard, products, managers and placeholder routes
  globals.css         design tokens
components/
  ui/                 shared building blocks (button, badge, drawer, table, product image…)
  admin/              app shell (login guard), sidebar, page header, role guard
hooks/                data loading, live updates, row highlight
lib/
  api.ts              backend calls
  auth-store.ts       login state
  types.ts            backend response types
  constants.ts        items, sizes, stages, roles, API URL
  logic.ts            stage, alert and role rules
  logic.test.ts       tests for the rules
  i18n/               English / Hindi switch and the Hindi text
```

## Stack

Next.js 14 · TypeScript · Tailwind CSS · Zustand · Zod · lucide-react · Vitest
