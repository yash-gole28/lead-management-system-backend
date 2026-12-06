# EstateFlow — Backend

EstateFlow is a real estate lead management system (Mini CRM). The backend exposes REST APIs for lead CRUD, lead status updates, customer notes, dashboard analytics and validated bulk Excel import. It uses a modular Express application with a MongoDB database and server-controlled demo-user scoping.

## Technology stack

- Node.js, Express 5 and TypeScript (ES Modules)
- MongoDB and Mongoose 8
- Zod — environment, request and row-level validation
- Helmet, CORS and dotenv — HTTP configuration and environment loading
- Multer — multipart uploads; yauzl — XLSX archive checks
- ExcelJS — Excel template generation; SheetJS (`xlsx`) — workbook parsing
- tsx — TypeScript execution and watch mode during development

## Prerequisites

- Node.js 24 LTS recommended (project minimum: 22.12.0) and npm.
- MongoDB Atlas or a local MongoDB instance. A replica set is required for transactions.
- Postman is optional for API testing.

## Installation and setup

From the backend project folder:

```bash
npm install
```

Create `.env` from `.env.example`. On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Set the MongoDB connection string and other values as needed:

```env
PORT=5000
NODE_ENV=development
CLIENT_ORIGIN=http://localhost:5173
MONGODB_URI=mongodb://127.0.0.1:27017/real_estate_crm
DEMO_USER_EMAIL=demo@realestate.example
MONGODB_TRANSACTIONS=false
```

The example above uses standalone local MongoDB. For Atlas or another replica set, use its connection URI and set `MONGODB_TRANSACTIONS=true` (the project default).

| Variable | Description |
| --- | --- |
| `PORT` | HTTP server port; defaults to `5000`. |
| `NODE_ENV` | `development`, `test` or `production`; defaults to `development`. |
| `CLIENT_ORIGIN` | Allowed HTTP(S) frontend origin(s), comma-separated, without trailing slashes; defaults to `http://localhost:5173`. |
| `MONGODB_URI` | Required MongoDB connection URI, including the desired database name. |
| `DEMO_USER_EMAIL` | Server-selected demo workspace email; defaults to `demo@realestate.example`. |
| `MONGODB_TRANSACTIONS` | `true` for transaction-capable deployments; `false` for standalone MongoDB. Defaults to `true`. |

Do not commit `.env` or expose the MongoDB URI. The example values are intended for local development only.

## MongoDB configuration and seeding

For MongoDB Atlas, create a cluster and database user, allow the appropriate client IP in Network Access and copy the connection string. For example (placeholders only):

```env
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster-host>/real_estate_crm?retryWrites=true&w=majority
MONGODB_TRANSACTIONS=true
```

Replace the placeholders with your own values; URL-encode special characters in credentials when necessary. Use the same database and `DEMO_USER_EMAIL` when seeding and running the server.

```bash
npm run seed
```

`src/scripts/seed.ts` creates or reuses the demo user and ensures 24 fictional lead records and 12 sample notes in a fresh workspace. The script uses deterministic record IDs and upserts to preserve existing records and edits; rerunning it does not duplicate seed IDs, but can recreate deleted sample records. It does not delete other imported data.

## Development, production and testing

```bash
npm run dev         # tsx watch src/server.ts
npm run typecheck   # TypeScript checks without emitting files
npm run test        # Validation and bulk-import unit tests
npm run build       # Compile TypeScript into dist/
npm start           # Run node dist/server.js (build first)
```

Start the backend after seeding. The default API base URL is `http://localhost:5000/api/v1`. Verify the connection with `GET /api/v1/health`.

With the API running against a disposable seeded database, `npm run smoke` runs the included CRUD, validation and dashboard API smoke tests (`tests/smoke.mjs`). It creates and deletes test records. Set the optional `SMOKE_API_URL` process environment variable to target a different API base URL; by default it uses the local URL above. Do not run against live customer data.

## Database design

| Collection | Main fields | Relationships |
| --- | --- | --- |
| `users` | `_id`, `name`, `email`, optional `password`, timestamps | One user owns many leads and notes. Demo user has no password. |
| `leads` | `_id`, `userId`, `name`, `phone`, `email`, `budget`, `location`, `propertyType`, `source`, `status`, timestamps | `userId` references `users._id`. |
| `notes` | `_id`, `leadId`, `userId`, `content`, timestamps | `leadId` references `leads._id`; `userId` references `users._id`. |

Mongoose manages `createdAt` and `updatedAt`. The user email has a unique index, while lead phone numbers are deliberately non-unique. Deleting a lead removes its associated notes. Lead deletion and note creation use transactions when enabled.

## REST API reference

All endpoints below are relative to `/api/v1`.

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/health` | Check API and database readiness |
| GET | `/leads` | Paginated lead listing with search, filters and sorting |
| POST | `/leads` | Create a lead; defaults to `New` |
| GET | `/leads/:id` | Get lead details |
| PATCH | `/leads/:id` | Update lead fields |
| DELETE | `/leads/:id` | Delete lead and associated notes |
| PATCH | `/leads/:id/status` | Update lead status |
| GET | `/leads/:id/notes` | List notes, newest first |
| POST | `/leads/:id/notes` | Add a note |
| GET | `/dashboard/stats` | Get totals, conversion rate and source/status distributions |
| GET | `/leads/import/template` | Download the Excel import template |
| POST | `/leads/import/preview` | Validate and preview an uploaded workbook |
| POST | `/leads/import` | Revalidate and insert eligible records |

### Listing and lead rules

`GET /leads` accepts `search`, `source`, `status`, `sortBy` (`createdAt` or `budget`), `sortOrder` (`asc` or `desc`), `page` and `limit`. The default is newest first, page 1, 10 records per page; the maximum page size is 100.

A create request accepts `name`, `phone`, `email` (optional), `budget`, `location`, `propertyType` and `source`. Phone numbers must match a 10-digit Indian mobile number beginning with 6–9. Budget is numeric INR (minimum 1, maximum 10^12). Ownership, status and timestamps are assigned by the backend. Updates use the same rules for supplied fields; status changes accept `{ "status": "Contacted" }`, for example. Note creation accepts `{ "content": "Discussed property preferences." }` (maximum 2,000 characters).

- **Statuses:** New, Contacted, Site Visit, Closed.
- **Property types:** 1 BHK, 2 BHK, 3 BHK, 4+ BHK, Plot, Villa, Commercial, Other.
- **Sources:** Facebook, Google, Referral, Website, Instagram, Walk-in, Other.

Dashboard conversion rate is `(closed leads / total leads) × 100`, rounded to two decimals; it is zero when there are no leads.

### Response format

Standard JSON responses use the following structures (the template endpoint returns binary Excel data instead):

```json
{
  "success": true,
  "message": "Operation completed successfully",
  "data": {}
}
```

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": [{ "field": "phone", "message": "Enter a valid 10-digit Indian mobile number" }]
}
```

The `errors` array is included when field-level details are available. Listing responses contain `data.items` and `data.pagination` (`page`, `limit`, `total`, `totalPages`).

## Bulk lead import

Only `.xlsx` uploads are supported, with a maximum file size of 5 MiB (5 × 1024 × 1024 bytes) and 1,000 non-empty records per import. CSV is available for report downloads in the frontend, not for upload.

1. **Template:** `GET /leads/import/template` generates `lead-import-template.xlsx` using ExcelJS. Its columns are Name, Phone, Email, Budget, Location, Property Type and Source.
2. **Preview:** submit the file as multipart form-data under `file` to `POST /leads/import/preview`. Multer validates the upload, yauzl checks the archive, and SheetJS reads the worksheet. The service normalizes cell values and reuses `createLeadSchema` to validate each row.
3. **Duplicate detection:** schema-valid phone numbers are compared against earlier valid rows in the workbook and the demo user's existing leads. The response includes `fileHash` (SHA-256), total, valid, invalid and duplicate counts plus row-level errors. Valid counts include duplicates. Preview performs no database writes.
4. **Confirmation:** submit the same file, `fileHash` and `includeDuplicates` (`true` or `false`, default `false`) as multipart form-data to `POST /leads/import`. The backend checks the hash, reparses and revalidates rows, and checks current database duplicates. Invalid rows are always skipped.
5. **Insertion:** eligible rows are passed to Mongoose `insertMany()` with `ordered: false`. User ownership and schema defaults are assigned on the server. On partial write errors, preassigned IDs are used to reconcile inserted records where possible.
6. **Result:** returns `total`, `inserted`, `skippedInvalid`, `skippedDuplicate`, `failed`, `unknown` and row-level outcomes. An unknown outcome means the write could not be confirmed; inspect the listing before retrying.

Use one worksheet with the required headers in the first row. Empty rows are ignored; formulas, dates and unsupported cell types are rejected. Workbook archive checks limit expanded content to 20 MiB and 150 entries, and reject encrypted, macro-containing or externally linked workbooks.

## Architecture and folder structure

```text
src/
├── config/        # env.ts, db.ts
├── constants/     # lead.ts, lead-import.ts
├── controllers/   # Lead, note, dashboard and lead-import controllers
├── middlewares/   # demo-user.ts, validate.ts, error.ts, lead-upload.ts
├── models/        # user.model.ts, lead.model.ts, note.model.ts
├── routes/        # lead.routes.ts, dashboard.routes.ts
├── scripts/       # seed.ts
├── services/      # Lead, note, dashboard and lead-import services
├── types/         # express.d.ts, lead-import.ts
├── utils/         # app-error.ts, response.ts, search.ts, metrics.ts,
│                  # lead-spreadsheet.ts, xlsx-guard.ts
├── validators/    # lead.validator.ts, lead-import.validator.ts
├── app.ts         # Express configuration and middleware
└── server.ts      # Database connection, startup and graceful shutdown

tests/             # validation.test.ts, lead-import.test.ts, smoke.mjs
```

## Validation, error handling and optimizations

- Zod validates environment configuration, request bodies, query parameters, ObjectIds and normalized import rows. Mongoose validates model constraints.
- Centralized `AppError` handling provides consistent JSON responses and appropriate HTTP status codes without exposing raw database errors to clients.
- Helmet, configured CORS origins, JSON body limits and bounded spreadsheet archive processing reduce common risks.
- All lead and note operations use a server-controlled user ID. Client-supplied ownership fields are not trusted.
- Compound indexes support user-scoped date/budget sorting, source/status filtering, phone lookups and note retrieval. Read queries use field projection and `.lean()` where appropriate.
- Listing data and counts are fetched concurrently, with escaped search regex and deterministic sort tie-breakers. Dashboard metrics use a single aggregation with `$match` and `$facet`.
- Bulk duplicate detection uses a consolidated `$in` lookup and JavaScript `Set` objects rather than one query per row. Unordered bulk writes permit independent success, with reconciliation of uncertain outcomes.

## Assumptions and known limitations

- `Closed` is treated as a successful conversion; there is no separate won/lost status.
- The demo user middleware provides data scoping, not authentication or multi-user security. Anyone who can access the API operates in the same configured demo workspace. Use fictional data only.
- Duplicate phone numbers are allowed by design. Import duplicate detection is best-effort; concurrent requests can create duplicates between lookup and insertion. The file hash checks content integrity, not authorization or request idempotency.
- Bulk import is not all-or-nothing. Unknown write outcomes must be checked before retrying.
- Standalone MongoDB with transactions disabled cannot guarantee atomic lead/note operations. Unanchored case-insensitive substring search may not benefit fully from standard indexes.

## Future scope

JWT authentication and real user isolation, role-based access control, lead assignment and follow-up reminders, note editing/deletion, CSV upload and lead export, audit history, rate limiting and more comprehensive integration tests.
