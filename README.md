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

The backend's `CORS_ORIGIN` must include this app's URL (`http://localhost:3000` by default).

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
| `/managers`  | Admin                       | Create logins (name, email, mobile, role, password), change roles, reset passwords, remove (deactivate) with Undo, give access again. |

Raw material, Departments and Reports are "Coming next" placeholders. The backend
endpoints for them already exist (see the backend's Swagger page at `/api/docs`).

Department managers who open `/` are sent to `/products`; pages they cannot use say so.

## How it talks to the backend

- `lib/api.ts` – every API call; adds the login token, turns errors into the backend's plain-language message.
- `lib/auth-store.ts` – the login token and user, saved in `localStorage`. An expired token sends you back to `/login` and returns you to the same page afterwards.
- `hooks/use-api-data.ts` – loads data for a screen, with loading and error states.
- `hooks/use-live-updates.ts` – listens to `/api/dashboard/stream` and reloads the dashboard after each saved entry.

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
```

## Stack

Next.js 14 · TypeScript · Tailwind CSS · Zustand · Zod · lucide-react · Vitest
