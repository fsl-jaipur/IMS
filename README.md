# Label Chunariya IMS

Admin panel for a kurta and kurti factory, connected to the **EMS backend**
(Node.js + Express + Azure SQL). Products move through
**Cutting → Stitching → Job Work → Finishing**, tracked per item (Top, Bottom, Dupatta).
Cutting records parts per size (Top = Front, Back, Sleeves, + Kali, + lining if the style has it; Bottom = Bottom, + lining)
and only complete sets of one size go to Stitching. Pieces keep that size in every department (M, L, XL, XXL and any the
Admin adds). A Dupatta has no size anywhere: it is one count.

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
| `/`          | Admin                       | Live dashboard: fabric left, parts cut and full sets, pieces per size, pieces in each department, tailors' assigned / done / open pieces, packed & ready, rejections with reasons, pieces sent but not yet received. Pick a product to follow just that one. Updates by itself when any department saves an entry. |
| `/products`  | Admin, Account manager | List and search products. Add a product with its Product ID, a photo (uploaded to Cloudinary by the backend) and whether its Top / Bottom has lining. Open a product to see its lining (changeable until that item is cut), fabric bundles, parts cut and each department's numbers per item and size; replace its photo. |
| `/sizes`     | Admin                       | Sizes used from Cutting on: add a size (added after the others), hide or show one. A size with pieces still in production cannot be hidden. |
| `/fabric-rolls` | Admin, Account manager   | Raw material (the Account manager's only department): fabric received, used in cutting and left, per product and per bundle (Top, Bottom, Dupatta), with "Running low" flags. **Receive fabric** records a delivery for one product: meters per bundle and a bundle number (rejections are recorded later, as pieces, in the departments). A second delivery of the same bundle adds to it. Updates by itself when Cutting uses fabric. |
| `/products/categories` | Admin | Garment categories (Anarkali, Palazzo, …) with the average meters per piece (Top: for large and small width; Bottom: one value); add, change, switch off. Opened from Products. |
| `/stock`     | Admin, Account manager      | Leftover fabric of every product and purchased fabric: put it in stock, give it to a product, take it back, or take it out again. |
| `/production-orders` | everyone (record: Admin and that department's manager) | Departments, one tab each; every manager sees only their own department, with no tabs. The log of entries, with its edit buttons, is Admin only. Pick a product on the left. **Cutting**: fabric left per bundle; parts cut and complete sets (the part with the fewest pieces is marked); **Record cutting** (good pieces per part and size, fabric used, rejected pieces with a reason); **Send to Stitching** (full sets only, per size: the app works out the Tops, Bottoms and Dupattas and counts what is already there). **Stitching / Job Work**: **Receive pieces** (never more than the previous department sent), **Assign** them to a tailor / worker (a new worker can be added on the spot; Job Work may leave the worker empty), **Record work** per worker (finished + rejected with a reason), **Reject pieces** not given out, **Send on**. **Finishing**: receive, reject, **Mark finished & packed**, then **Form sets** (one of each item in the same size) and **Pack bundles** (one set of every size). Each tab shows totals, a table per item and size, and the latest entries. |
| `/managers`  | Admin                       | Create logins (name, email, mobile, role, password), change roles, reset passwords, remove (deactivate) with Undo, give access again. |
| `/reports`   | Admin                       | Ten reports made by the backend (raw material, production, rejections, workers, outsource) for a week, month, year or any dates, with the filters each report takes. Totals and tables on screen (the latest 500 entries); **Excel** and **PDF** download the full report. The report, dates and filters are kept in the link. |

The product list loads every page from the backend (100 products per page), so lists never stop at 100.

Every manager who opens `/` or `/reports` is sent to their own department; pages they cannot use say so. The Account manager
has Raw material and Products (without the other departments' numbers).

## How sets are counted

- Kali is entered and shown in sets: 1 set = the product's Kali per Top (pieces) = one Top.
- A complete Top / Bottom has one of each part in one size; the part with the fewest decides.
- A full set = 1 Top + 1 Bottom of the same size + 1 Dupatta. The backend sends it (`fullSets`); the app never adds the items up.
- Only full sets leave Cutting (`lib/send-sets.ts`). An Admin can cancel a whole handover from the Cutting log until the next department receives any of it.

## Job Work

- One company can take any items and sizes in one go; the lines are sent one by one, never twice (`lib/send-lines.ts`).
- Every job has a type (Embroidery, Handwork, …; managers can add more). Finished pieces can go for **More work** with another type, company or worker. They stop being ready for Finishing until they come back (`lib/job-work.ts`).
- Types and More work appear once the backend has `GET /job-work/types`.

## Fabric estimate

- Cutting shows about how many pieces the Top and Bottom fabric used stands for, and how many more the rest makes. The backend calculates it (`fabricEstimates` in `GET /cutting/{code}`); the app only shows it (`lib/garment.ts`).
- It needs the product's category (product form), the average (Garment categories) and, for a Top, the fabric width (Receive fabric, or the product's details). A Bottom has one fixed average and no width; the backend refuses a width on any fabric but the Top. When one is missing, the card says which and who sets it.
- **Record cutting** shows the same average at the top of Top and Bottom: how many pieces the received meters make, and how many the rest still makes. Typing "Fabric used" shows the pieces for those meters.
- **Fill all** there puts one number in every part and size of the Top or Bottom. It is per size, so the form shows the total (20 × 3 sizes = 60).
- Fabric counted in pieces, Dupatta and lining fabric get no estimate.
- All of it is hidden until the backend has `GET /garment-categories`.

## Stock of fabric

- Fabric goes in from the raw material store (any quantity still there), or when cutting of a fabric is **finished**: all meters Cutting received and did not use, or the pieces somebody counted. That fabric is then closed in Cutting (`lib/stock.ts`).
- Purchased fabric (source `DIRECT`) goes in without a product. It is called `NEW-<entry no.>` and is given from that one entry.
- Giving stock to another product adds a normal delivery there (bundle number `STOCK <product>`). The oldest stock goes first. The other product must take that fabric, in the same unit and, for a Top, the same width; the backend checks it.
- A gift can be taken back while the fabric is still in the other product's store; the backend says so (`canCancel`). An entry can be taken out again only while none of it is given away.
- A delivery from stock has no Edit button in the raw material log. The app knows it by `bundleNumber` (`STOCK …`) on the history row (`isFromStock`).
- Finishing with too little fabric used recorded puts too much in stock, so the form shows both numbers first.
- "Cutting finished" on the Cutting page needs `cuttingFinishedAt` in the fabric rows of `GET /cutting/{code}`; without it the backend's message explains why an entry is refused.
- `STOCK_IN`, `STOCK_OUT` and `STOCK_CANCEL` in the raw material history are not deliveries and are left out of that list.

## Sending pieces and renewing rejected ones

- Pieces can go from any department to any other one, forward or back; Raw material is not part of this. The backend says where (`canSendTo`), and the app offers nothing else (`lib/moves.ts`).
- Finished pieces never leave Finishing. Only pieces that were received there and not finished can go back.
- Pieces can be sent on **finished** or **not worked on** (`workDone`). From Cutting only full sets go out the first time; pieces that came back to Cutting are counted per piece and never change the parts cut.
- Every rejected piece has its own number (`R1042-1`) and is rejected, renewed or used again. A renewed piece starts again in the same department: it waits to be assigned (`lib/renewals.ts`).
- Sending appears once the backend sends `canSendTo`; renewing once it has `GET /{department}/{code}/rejections`.
- Pieces waiting in Cutting after they came back = `returnedReceived − returnedRejected − sentWithoutWork` in its `summary`.

## Reports

- `GET /reports` lists the reports and their filters; `GET /reports/{key}` sends the totals, columns and rows. The page draws what it gets, so a new report or column needs no change here (`lib/reports.ts`).
- A new filter needs a field in `reports/_components/report-filters.tsx`. A new title or column needs Hindi in `lib/i18n/hi.ts`; without it the English shows.
- Dates in report rows are already Indian time (`formatReportDate`), unlike other backend dates.

## Backend calls

Each department screen calls only its own Swagger routes: `/raw-material`, `/cutting`, `/stitching`, `/job-work`, `/finishing`.
The product list on the left is the department's own too (`GET /cutting/products`, …): only products that have reached it.

## Language (English / हिंदी)

- The login page is always English: no Hindi text, and the Hindi font is never loaded there.
- After logging in, every role sees an **English | हिंदी** switch in the top-right corner of the top bar.
- The choice applies to the whole app (menus, headings, tables, buttons, forms, validation, toasts,
  backend error messages, the tab title) and is kept in this browser (`localStorage` key `ems-language-v1`)
  across pages, refreshes, logouts and different logins. Only the switch changes it.
- Data people type in (Product IDs, names, emails, rejection reasons) and sizes (M, L, XL, XXL, …) are shown as entered.

How it works:

- `lib/i18n/hi.ts` – Hindi for every UI string, keyed by the English text.
- `lib/i18n/index.ts` – `useT()` in components (`t('Add product')`, `t('{n} open', { n })`), `tn()` for singular/plural.
- Hindi wording: see [Hindi words](#hindi-words) below.
- `lib/i18n/server-messages.ts` – Hindi for the backend's messages; unknown messages are shown as sent.
- `lib/i18n/i18n.test.ts` – fails if any `t('…')` text in the code has no Hindi entry.

To add a screen: write the English text inside `t('…')`, add the same text with its Hindi to `lib/i18n/hi.ts`,
and run `npm test`.

### Hindi words

Write what people say in the factory, in Hindi letters. Do not use book Hindi. This holds for every new screen and message.

| English | Use | Do not use |
| --- | --- | --- |
| Product | प्रोडक्ट | उत्पाद |
| Production | प्रोडक्शन | उत्पादन |
| Department | डिपार्टमेंट | विभाग |
| Stitching | स्टिचिंग | सिलाई |
| Raw material | रॉ मटेरियल | कच्चा माल |
| Quantity | क्वांटिटी | मात्रा |
| Cancel | कैंसिल करें | रद्द करें |
| Assign | असाइन करें | सौंपें |
| Receive / Received | रिसीव करें / रिसीव हुआ | प्राप्त, मिला |
| Ready | रेडी | तैयार |
| Type | टाइप | प्रकार |
| History | हिस्ट्री | इतिहास |
| User | यूज़र | उपयोगकर्ता |
| Record | एंट्री करें | दर्ज करें |
| Rejected | रिजेक्ट | अस्वीकृत |
| Active | एक्टिव | सक्रिय |
| Category | कैटेगरी | श्रेणी |
| Stock | स्टॉक | भंडार |
| Purchased | खरीदा हुआ | क्रय |
| Average | एवरेज | औसत |
| Estimate | अंदाज़ा | अनुमान |
| Large / Small width (fabric) | बड़ी चौड़ाई / छोटी चौड़ाई | बड़ा पना / छोटा पना |

- Keep as they are: काम, नाम, कपड़ा, कारीगर, दर्ज़ी, कारण, बाकी, कुल, तारीख, कटिंग, फ़िनिशिंग, साइज़, पीस, सेट, बंडल, मैनेजर, रिपोर्ट.
- तैयार is right for finished goods (तैयार और पैक), and मिला for "found" (नहीं मिला).
- A word that is not in the table: use the one people say, then add it here.
- `lib/i18n/i18n.test.ts` fails on the words to avoid, except मिला, तैयार and अस्वीकृत. When you add a word here, add it to `bookWords` there too.

## How it talks to the backend

- `lib.ts` – every API call; adds the login token, turns errors into the backend's plain-language message.
- `lib/auth-store.ts` – the login token and user, saved in `localStorage`. An expired token sends you back to `/login` and returns you to the same page afterwards.
- `hooks/use-api-data.ts` – loads data for a screen, with loading and error states.
- `hooks/use-live-updates.ts` – listens to `/dashboard/stream` and reloads the dashboard after each saved entry.
- `components/ui/segmented.tsx` – two or three choices side by side (Meters / Pieces). Use it for every such choice, never a copy. In any button, the chosen look and the hover look go in separate branches (`chosen ? … : '… hover:…'`), or the hover colour hides the white text.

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
  constants.ts        items, parts, stages, roles, API URL
  cutting.ts          reads and checks Cutting's numbers
  departments.ts      Stitching / Job Work / Finishing numbers
  finishing.ts        sets and bundles
  corrections.ts      which entry is corrected through which PUT
  logic.ts            stage, alert and role rules
  logic.test.ts       tests for the rules
  i18n/               English / Hindi switch and the Hindi text
```

## Stack

Next.js 14 · TypeScript · Tailwind CSS · Zustand · Zod · lucide-react · Vitest
