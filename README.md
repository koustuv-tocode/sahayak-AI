# RetailMind AI

**AI-powered full-stack retail sales, profit, inventory, and multi-store analytics platform.**

RetailMind AI enables retailers to upload sales spreadsheets (`.xlsx`, `.xls`, `.csv`) in flexible formats, validate and clean data automatically, persist records securely per retailer in MongoDB, compute deterministic business KPIs, query an AI assistant grounded strictly in real calculated data (powered by Google Gemini), compare authorized stores, and export Excel & PDF reports.

---

## 1. Main Features

- **Multi-Retailer Workspace & Isolation:** Separate accounts, shop profiles, datasets, analytics, and chat history per retailer, with strict backend ownership checks.
- **Flexible Excel / CSV Processing Pipeline:** SheetJS-powered upload preview, auto-detection of headers, custom column mapping, MIME & extension validation, size limits, duplicate file hash guard (`SHA-256`), empty-cell & invalid-row reporting, category/product normalization, and date normalization.
- **Deterministic Retail Analytics Engine:** Real sales, purchase cost, gross profit, profit margin, loss-making SKUs, top/bottom 10 products, zero-sales products, inventory alerts, restock recommendations, daily/weekly/monthly trends, period comparisons, and unit-matched cross-store price comparison.
- **Data-Grounded AI Chatbot (Google Gemini):** Uses the official `@google/genai` SDK fed strictly with verified backend calculations (never invents metrics or leaks PII). Gracefully falls back to a deterministic Grounded Data Engine if credentials are missing or API limits are hit.
- **Persistent Chat History:** Conversations are stored per user and authorized retailer in MongoDB.
- **Excel & PDF Report Exports:** Downloadable `.xlsx` multi-sheet workbooks and formatted `.pdf` executive reports with embedded bar charts, KPIs, product performance tables, inventory alerts, and AI recommendations.
- **Security Hardening:** bcrypt password hashing, JWT authentication with logout revocation, role checks, Helmet headers, CORS allowlist, rate limiting, NoSQL operator injection sanitization, and spreadsheet formula-injection neutralization.
- **Clearly Labeled Demo Mode:** Works seamlessly in demo/in-memory mode when `MONGODB_URI` is unset while clearly distinguishing demo data from real retailer accounts.

---

## 2. Technology Stack

- **Frontend:** React 19, Vite 6, React Router 7, Tailwind CSS 4, Framer Motion, Recharts, Lucide Icons, SheetJS (`xlsx`), jsPDF + AutoTable.
- **Backend:** Node.js (ESM), Express 4, Mongoose 8 (MongoDB), Multer, SheetJS (`xlsx`), PDFKit, `@google/genai` (Google Gemini SDK).
- **Security:** `bcryptjs`, `jsonwebtoken`, `helmet`, `express-rate-limit`, custom NoSQL sanitizer, strict CORS & formula-injection sanitizer.
- **Testing:** Node.js built-in test runner (`node --test`).

---

## 3. System Architecture

```
React + Vite Frontend (src/)
   │  JWT Bearer Auth + Authorized Retailer Selection
   ▼
Express API Server (server/src/index.js)
   ├── Security Middleware (Helmet, CORS, Rate Limiters, NoSQL Sanitizer)
   ├── Auth & Retailer Scope Middleware (JWT + Ownership Verification)
   ├── Routes: /auth, /retailers, /uploads, /analytics, /ai, /reports
   ├── Services:
   │    ├── excelService.js          (Validation, SHA-256 hash, mapping, cleaning)
   │    ├── salesAnalysisService.js  (Deterministic KPIs, profit, stock, trends)
   │    ├── aiService.js             (Google Gemini SDK + grounded fallback)
   │    └── dataStore.js             (Mongoose MongoDB + isolated demo-memory store)
   ▼
MongoDB Atlas / Local MongoDB        Google Gemini API (@google/genai)
```

---

## 4. Project Folder Structure

```text
sahayak-AI/
├── .env.example
├── index.html
├── package.json
├── vite.config.js
├── src/
│   ├── components/
│   │   ├── common/
│   │   ├── layout/              # DashboardLayout, Navbar, Footer
│   │   └── salesAnalyser/       # Upload mapper, charts, insights & chat, dataset manager
│   ├── context/
│   │   └── RetailDataContext.jsx
│   ├── data/
│   │   └── sampleRetailData.js
│   ├── pages/                   # Home, Auth, Dashboard, SalesAnalyser, Upload, Analytics, AI, Products, Settings
│   ├── services/
│   │   └── apiClient.js
│   └── utils/                   # analyticsEngine, excelParser, aiAssistantEngine, reportExporter
└── server/
    ├── .env.example
    ├── package.json
    ├── src/
    │   ├── index.js
    │   ├── config/db.js
    │   ├── middleware/
    │   │   ├── authMiddleware.js
    │   │   └── securityMiddleware.js
    │   ├── models/
    │   │   ├── User.js
    │   │   ├── Retailer.js
    │   │   ├── Dataset.js
    │   │   ├── SalesRecord.js
    │   │   ├── ChatHistory.js
    │   │   └── index.js
    │   ├── routes/
    │   │   ├── authRoutes.js
    │   │   ├── retailerRoutes.js
    │   │   ├── uploadRoutes.js
    │   │   ├── analyticsRoutes.js
    │   │   ├── aiRoutes.js
    │   │   └── reportRoutes.js
    │   └── services/
    │       ├── aiService.js
    │       ├── dataStore.js
    │       ├── excelService.js
    │       └── salesAnalysisService.js
    └── tests/
        ├── apiRoutes.test.js
        └── salesAnalyser.test.js
```

---

## 5. Data Processing Pipeline

1. Receive spreadsheet upload via Multer (15 MB default limit).
2. Validate file extension (`.xlsx`, `.xls`, `.csv`) and MIME type.
3. Compute SHA-256 hash to prevent accidental duplicate dataset uploads (`409 DUPLICATE_DATASET`).
4. Parse spreadsheet sheets with SheetJS and detect the header row.
5. Auto-map retailer-specific headers or apply user-selected custom column mapping.
6. Normalize dates (`ISO`, Excel serials, `DD/MM/YYYY`, `MM/DD/YYYY`), product names, unit/package sizes, and categories.
7. Validate required fields and numeric values — record invalid rows in `invalidRows` instead of silently discarding or coercing them.
8. Deduplicate exact duplicate transaction signatures and track empty cells safely.
9. Calculate verified revenue (`Selling Price × Quantity Sold`), purchase cost (`Purchase Price × Quantity Sold`), and gross profit (`Revenue − Purchase Cost`) strictly when cost data is present.
10. Persist `Dataset` metadata and batched `SalesRecord` documents to MongoDB.
11. Run `analyzeSalesRecords()` to return live KPIs, inventory alerts, trends, and insights.

---

## 6. Database Schema (Mongoose / MongoDB)

| Collection / Model | Key Fields & Relationships | Key Indexes |
| --- | --- | --- |
| `User` | `name`, `email` (unique), `storeName`, `passwordHash`, `role`, `activeRetailerId`, `lastLoginAt` | `email` |
| `Retailer` | `retailerId` (unique), `shopName`, `ownerId`, `authorizedUsers[]`, `shopInfo`, `registrationDate` | `retailerId`, `ownerId`, `authorizedUsers.userId` |
| `Dataset` | `datasetId` (unique), `userId`, `retailerId`, `originalFilename`, `fileHash`, `status`, `dateRange`, `columnMapping`, `invalidRows[]`, `warnings[]`, `rowCount` | `retailerId + createdAt`, `userId + retailerId + fileHash` |
| `SalesRecord` | `retailerId`, `userId`, `datasetId`, `productId`/`sku`, `productName`, `normalizedKey`, `unitSize`, `category`, `purchasePrice`, `sellingPrice`, `quantitySold`, `remainingStock`, `date`, `transactionDate`, `revenue`, `purchaseCost`, `profit` | `retailerId + datasetId + date`, `retailerId + category + date`, `normalizedKey + unitSize` |
| `ChatHistory` | `userId`, `retailerId`, `datasetId`, `conversationId` (unique), `title`, `messages[]` | `userId + retailerId + updatedAt` |

---

## 7. API Documentation

### Health
- `GET /api/health` — Service, MongoDB, AI provider, and demo mode status.

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Create user + default retailer profile; returns JWT.
- `POST /api/auth/login` — Authenticate and return JWT + authorized retailers.
- `POST /api/auth/logout` — Revoke current JWT token.
- `GET /api/auth/me` *(auth)* — Current user profile, authorized retailers, and token expiration.
- `PATCH /api/auth/me` *(auth)* — Update name, store name, or active retailer.

### Retailers (`/api/retailers`, all protected)
- `GET /api/retailers` — List authorized retailers for current user.
- `POST /api/retailers` — Create an additional authorized store profile.
- `GET /api/retailers/:id` — Fetch store details (ownership verified).
- `PATCH /api/retailers/:id` — Update shop profile (owner/manager).
- `DELETE /api/retailers/:id` — Delete store and scoped records (owner only).

### Datasets & Uploads (`/api/uploads`, all protected)
- `GET /api/uploads` — List authorized dataset upload history.
- `POST /api/uploads/preview` — Detect headers, sample rows, and suggested column mapping.
- `POST /api/uploads` — Validate, clean, deduplicate, and persist spreadsheet + records.
- `GET /api/uploads/:id` — Fetch dataset + computed analytics.
- `GET /api/uploads/:id/records` — Paginated sales records for a dataset.
- `PATCH /api/uploads/:id/mapping` — Re-parse stored raw rows with new column mapping.
- `POST /api/uploads/:id/reanalyse` — Recompute analytics with optional filters.
- `DELETE /api/uploads/:id` — Delete dataset and associated sales records.

### Analytics (`/api/analytics`)
- `GET /api/analytics/summary` *(auth)* — Summary KPIs across authorized datasets.
- `GET /api/analytics/dashboard` *(auth)* — Complete dashboard analytics payload.
- `GET /api/analytics/products` *(auth)* — Top/bottom 10, zero-sale, and loss-making products.
- `GET /api/analytics/trends` *(auth)* — Daily, weekly, monthly, and period comparison trends.
- `GET /api/analytics/profit` *(auth)* — Profit, cost, margin, and category breakdown.
- `GET /api/analytics/inventory` *(auth)* — Available stock, low stock, and restock suggestions.
- `GET /api/analytics/price-comparison` *(auth)* — Unit/package-size matched price comparison.
- `POST /api/analytics/compare-stores` *(auth)* — Compare multiple authorized retailers.
- `POST /api/analytics/analyze` — Compute analytics for a saved `datasetId` *(auth)* or stateless demo records.

### AI Assistant (`/api/ai`)
- `GET /api/ai/status` — Active AI provider & configuration status.
- `POST /api/ai/chat` — Answer questions using verified analytics via Gemini (with fallback). Persists chat history for authenticated users.
- `POST /api/ai/insights` — Generate executive AI recommendations from verified metrics.
- `GET /api/ai/history` *(auth)* — List saved conversations for current user/retailer.
- `GET /api/ai/history/:conversationId` *(auth)* — Retrieve a single conversation.
- `DELETE /api/ai/history/:conversationId` *(auth)* — Delete a saved conversation.

### Reports (`/api/reports`)
- `POST /api/reports/excel` — Download multi-sheet `.xlsx` report (formula-injection protected).
- `POST /api/reports/pdf` — Download formatted `.pdf` executive report with charts & insights.

---

## 8. Environment Setup

Copy the example files and populate real credentials locally (never commit `.env` files):

```bash
cp .env.example .env
cp server/.env.example server/.env
```

---

## 9. Local Installation & Running

```bash
# 1. Install frontend dependencies
npm install

# 2. Install backend dependencies
cd server && npm install && cd ..

# 3. Run backend API (terminal 1)
cd server && npm run dev

# 4. Run frontend dev server (terminal 2)
npm run dev
```

Frontend runs at `http://localhost:5173` and backend API at `http://localhost:5000/api`.

---

## 10. Configuring MongoDB

1. Create a free MongoDB Atlas cluster (or run a local MongoDB instance).
2. Add your database user and allow your IP address.
3. Set `MONGODB_URI` inside `server/.env`:
   ```env
   MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/retailmind?retryWrites=true&w=majority
   DEMO_MODE=false
   ```
4. Restart the backend server and verify `mongoConnected: true` at `GET http://localhost:5000/api/health`.

---

## 11. Configuring Google Gemini API

1. Generate an API key from Google AI Studio.
2. Add it to `server/.env` (**never** put it in the frontend `.env`):
   ```env
   AI_PROVIDER=gemini
   GEMINI_API_KEY=your_gemini_api_key_here
   GEMINI_MODEL=gemini-2.5-flash
   ```
3. Restart the backend server and confirm `ai.geminiConfigured: true` at `GET /api/health`.

---

## 12. Testing

```bash
# Backend unit, schema, security, Excel, AI fallback, and full API integration tests
cd server
npm test

# Frontend production build
cd ..
npm run build
```

---

## 13. Deployment Notes

- **Backend:** Deploy `server/` to Render, Railway, Fly.io, or AWS/GCP Node runtime. Set `NODE_ENV=production`, `DEMO_MODE=false`, a strong `JWT_SECRET`, `MONGODB_URI`, `GEMINI_API_KEY`, and your exact frontend `CLIENT_ORIGIN`.
- **Frontend:** Deploy the Vite build (`dist/`) to Vercel, Netlify, or Cloudflare Pages. Set `VITE_API_BASE_URL` to your deployed backend `/api` URL.

---

## 14. Key Calculation Rules

- `Revenue = Selling Price × Quantity Sold`
- `Purchase Cost = Purchase Price × Quantity Sold`
- `Gross Profit = Cost-Covered Revenue − Purchase Cost` *(rows missing Purchase Price are never treated as zero cost)*
- `Profit Margin % = (Gross Profit / Cost-Covered Revenue) × 100`
- `Suggested Restock = max(0, ceil(Daily Sales Velocity × 14 days) − Current Stock)` *(only when stock and sales data exist)*
