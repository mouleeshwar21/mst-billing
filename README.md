# MST Billing — Sri Manjunathaswamy Traders
> **APMC Mango Mandi Billing, Lot Tracking, and Financial Ledger System**  
> *Sri Manjunathaswamy Traders (Shop #11), Srinivasapur APMC Fruit Market Yard, Kolar District, Karnataka*

---

## 📋 Overview

**MST Billing** is a specialized mission-critical Mandi Operating System tailored specifically for mango commission agencies in the Srinivasapur APMC Yard. It handles daily multi-lot inwarding, commission invoicing, buyer & farmer ledger accounting, vehicle transport logistics, automated PDF invoice generation, and season profit/loss analytics.

### Key Capabilities
- **Inward Lot Entry**: Rapid tallying of crates, net weight deduction, grade classification (Totapuri, Alphonso, Neelam, Mallika, etc.), and physical QR lot labeling.
- **Bilingual Commission Invoicing**: Automated APMC market fee (1.5%), commission (5% / 10%), loading/unloading (coolie), and crate deposit calculation with Kannada & English bill templates.
- **Party Ledgers & Real-time Statements**: Instant PDF statement generation for farmers and buyers with live balance tracking, payment receipts, and settlement history.
- **Season Profit & Loss Analytics**: Real-time breakdown of gross turnover, total commission earned, crate deposit receivables/payables, and transportation profitability.
- **Own-Vehicle Logistics Ledger**: Trip-by-trip diesel expenses, toll charges, driver bata, commission income, and buyer load allocation for owned transport vehicles.
- **PWA & Offline-First Resiliency**: Local caching and SQLite/IndexedDB backup ensures billing never stops during rural power cuts or network drops.
- **Role-Based Multi-Operator Authentication**: Dedicated secure access for Senior Admin (Proprietor M. Shivanna / Mouleeshwar M S) and terminal yard operators (Shivanna, Mouleeshwar, Goutham, Adil).

---

## 🚀 Live Hosting & Deployment

This repository is pre-configured for 1-click deployment on **Render**, **Vercel**, or **Netlify**.

### Option 1: Deploy on Render (Recommended for Full-Stack)
Render natively runs the Node.js Express server (`server.ts` / `dist/server.cjs`) alongside the static SPA frontend:
1. Go to [Render Dashboard](https://dashboard.render.com).
2. Click **New +** → **Blueprint** (or **Web Service**).
3. Connect your GitHub repository: `mouleeshwar21/mst-billing`.
4. Render automatically detects [`render.yaml`](./render.yaml).
5. Click **Apply** / **Deploy Web Service**.
6. Your live instance will be available at: `https://mst-billing.onrender.com`.

### Option 2: Deploy on Vercel
1. Go to [Vercel Dashboard](https://vercel.com/new).
2. Import `mouleeshwar21/mst-billing`.
3. Framework Preset: **Vite**.
4. Root Directory: `./`.
5. Build Command: `npm run build`.
6. Output Directory: `dist`.
7. Click **Deploy**. SPA routing is pre-configured via [`vercel.json`](./vercel.json).

### Option 3: Deploy on Netlify
1. Go to [Netlify Dashboard](https://app.netlify.com).
2. Click **Add new site** → **Import an existing project** → Connect GitHub.
3. Select `mouleeshwar21/mst-billing`.
4. Netlify will auto-detect [`netlify.toml`](./netlify.toml) and [`public/_redirects`](./public/_redirects).
5. Click **Deploy mst-billing**.

---

## 💻 Local Development

### Prerequisites
- Node.js `v22.14.0` or higher
- npm `v10+`

### Installation
```bash
# Clone the repository
git clone https://github.com/mouleeshwar21/mst-billing.git
cd mst-billing

# Install dependencies (respecting peer dependencies)
npm install --legacy-peer-deps
```

### Running Locally
```bash
# Start the full-stack development server
npm run dev

# Open http://localhost:3000 in your browser
```

### Production Build & Preview
```bash
# Build both Vite frontend and Express server bundle
npm run build

# Start production server
npm start
```

---

## 📦 Project Structure

```text
├── public/                 # Static assets, PWA icons, manifest & watermark logos
│   ├── assets/             # Brand logos & AI studio assets
│   ├── favicon.png         # Browser favicon
│   ├── manifest.json       # Web app manifest
│   └── _redirects          # Netlify SPA redirect rules
├── src/
│   ├── assets/             # High-res orchard backgrounds & UI assets
│   ├── components/         # Modals, analytics views, invoice print templates
│   ├── context/            # MandiContext state management & Firestore subscriptions
│   ├── types/              # TypeScript definitions for lots, bills, ledger
│   └── utils/              # PDF export, Mandi calculations, SQLite backup
├── electron-main.js        # Electron desktop wrapper
├── render.yaml             # Render infrastructure blueprint
├── vercel.json             # Vercel SPA routing configuration
├── netlify.toml            # Netlify deployment configuration
├── server.ts               # Production Express server with auth & CSRF protection
├── vite.config.ts          # Vite build config with Tailwind CSS & PWA plugins
└── package.json            # Project dependencies and deployment scripts
```

---

## 📄 License
Private & Proprietary — Sri Manjunathaswamy Traders, Srinivasapur APMC Yard. All rights reserved.
