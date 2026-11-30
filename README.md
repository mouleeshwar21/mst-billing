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
