import initSqlJs, { Database, SqlJsStatic, SqlValue } from 'sql.js';
import sqlWasmUrl from 'sql.js/dist/sql-wasm-browser.wasm?url';
import {
  PipelineFlowMetrics,
  VarietyAnalyticsRow,
  VillageAnalyticsRow,
  BuyerLocationRow,
  FinancialTrialBalance,
  OperatorAnalyticsRow,
  PartyRankingRow,
  RelationalAnalyticsInput,
  roundCurrency,
} from './mandiAnalytics';
import { LedgerTransaction } from '../types';

let sqlEnginePromise: Promise<SqlJsStatic> | null = null;

export async function getSqlEngine(): Promise<SqlJsStatic> {
  if (!sqlEnginePromise) {
    const loader =
      typeof initSqlJs === 'function'
        ? initSqlJs
        : (initSqlJs as unknown as { default: typeof initSqlJs }).default;
    sqlEnginePromise = loader({
      locateFile: () => sqlWasmUrl,
    });
  }
  return sqlEnginePromise;
}

export interface SqlTableCatalogItem {
  name: string;
  kind: 'table' | 'view';
  description: string;
  keyColumns: string;
}

export const MANDI_SQL_SCHEMA_CATALOG: SqlTableCatalogItem[] = [
  { name: 'farmers', kind: 'table', description: 'Registered farmer master records & opening balances', keyColumns: 'PK: id · FK: season_id' },
  { name: 'buyers', kind: 'table', description: 'Wholesale buyer accounts, vehicles & deposits', keyColumns: 'PK: id · FK: season_id' },
  { name: 'inward_lots', kind: 'table', description: 'Gate arrival mango lots & sub-lots', keyColumns: 'PK: id · FK: farmer_id' },
  { name: 'toll_entries', kind: 'table', description: 'Weighbridge farmer-to-buyer lot allocations', keyColumns: 'PK: id · FK: farmer_id, buyer_id' },
  { name: 'farmer_bills', kind: 'table', description: 'Farmer harvest patti headers & deductions', keyColumns: 'PK: id · FK: farmer_id' },
  { name: 'farmer_bill_items', kind: 'table', description: 'Line items per Farmer Patti (1:N normalized)', keyColumns: 'PK: id · FK: bill_id -> farmer_bills(id)' },
  { name: 'buyer_bills', kind: 'table', description: 'Buyer dispatch invoice headers & commissions', keyColumns: 'PK: id · FK: buyer_id' },
  { name: 'buyer_bill_items', kind: 'table', description: 'Line items per Buyer Invoice (1:N normalized)', keyColumns: 'PK: id · FK: invoice_id -> buyer_bills(id)' },
  { name: 'ledger_transactions', kind: 'table', description: 'Double-entry credit/debit ledger vouchers', keyColumns: 'PK: id · CHECK: party_type' },
  { name: 'operators', kind: 'table', description: 'Staff & proprietor accounts (credentials redacted)', keyColumns: 'PK: id · UNIQUE: name' },
  { name: 'seasons', kind: 'table', description: 'Harvest season master calendar', keyColumns: 'PK: id' },
  { name: 'rates', kind: 'table', description: 'Daily APMC variety rate board', keyColumns: 'PK: id' },
  { name: 'activity_logs', kind: 'table', description: 'Operator attribution & change audit trail', keyColumns: 'PK: id' },
  { name: 'v_farmer_balances', kind: 'view', description: 'SQL View joining farmers, pattis & ledger net balance', keyColumns: 'JOIN farmers + farmer_bills + ledger_transactions' },
  { name: 'v_buyer_balances', kind: 'view', description: 'SQL View joining buyers, invoices & recoverable due', keyColumns: 'JOIN buyers + buyer_bills + ledger_transactions' },
  { name: 'v_variety_margin', kind: 'view', description: 'SQL View comparing inward, toll, farmer patti & buyer spread', keyColumns: 'UNION ALL across 4 flow tables' },
  { name: 'v_operator_scorecard', kind: 'view', description: 'SQL View attributing bills, toll & audit activity per operator', keyColumns: 'JOIN operators + bills + toll + logs' },
];

export interface SqlPresetQuery {
  id: string;
  title: string;
  description: string;
  sql: string;
}

export const MANDI_SQL_PRESETS: SqlPresetQuery[] = [
  {
    id: 'farmer-ledger-view',
    title: 'Farmer Patti & Live Ledger Balances (SQL JOIN)',
    description: 'Combines farmers, farmer_bills, and ledger_transactions via v_farmer_balances',
    sql: `SELECT
  account_number AS Code,
  name AS Farmer,
  village AS Village,
  bills_count AS Pattis,
  ROUND(total_billed_kg, 1) AS Billed_KG,
  ROUND(total_net_payable, 2) AS Net_Patti_INR,
  ROUND(total_credits, 2) AS Ledger_Cr,
  ROUND(total_debits, 2) AS Ledger_Dr,
  ROUND(net_ledger_balance, 2) AS Net_Balance_INR
FROM v_farmer_balances
ORDER BY total_net_payable DESC, total_billed_kg DESC
LIMIT 25;`,
  },
  {
    id: 'variety-margin',
    title: 'Multi-Table Variety Flow & Margin Matrix',
    description: 'Reconciles inward_lots, toll_entries, farmer_bill_items, and buyer_bill_items',
    sql: `SELECT
  variety AS Mango_Variety,
  inward_lots AS Lots,
  ROUND(inward_kg, 1) AS Inward_KG,
  ROUND(toll_kg, 1) AS Toll_KG,
  ROUND(farmer_billed_kg, 1) AS Farmer_KG,
  ROUND(farmer_gross_total, 2) AS Farmer_Gross_INR,
  ROUND(buyer_dispatched_kg, 1) AS Buyer_KG,
  ROUND(buyer_gross_total, 2) AS Buyer_Gross_INR,
  ROUND(estimated_spread, 2) AS Spread_INR
FROM v_variety_margin
ORDER BY (buyer_dispatched_kg + farmer_billed_kg + inward_kg) DESC;`,
  },
  {
    id: 'operator-scorecard',
    title: 'Cross-Operator Productivity & Handover Audit',
    description: 'Aggregates billing, weighbridge, handover, and audit volume by registered operator',
    sql: `SELECT
  operator_name AS Operator,
  role_label AS Role,
  farmer_bills_count AS Farmer_Pattis,
  ROUND(farmer_bills_net_value, 2) AS Patti_Value_INR,
  buyer_bills_count AS Buyer_Invoices,
  ROUND(buyer_bills_net_value, 2) AS Invoice_Value_INR,
  ROUND(toll_weighed_kg, 1) AS Toll_KG,
  handovers_completed AS Handovers_Given,
  ledger_txs_count AS Ledger_Vouchers,
  audit_events_total AS Audit_Events
FROM v_operator_scorecard
ORDER BY (farmer_bills_net_value + buyer_bills_net_value) DESC;`,
  },
  {
    id: 'buyer-receivables',
    title: 'Buyer Dispatch & Outstanding Receivables',
    description: 'Joins buyers, buyer_bills, and ledger credits/debits ordered by net invoiced',
    sql: `SELECT
  buyer_code AS Code,
  name AS Buyer,
  location AS Destination,
  invoices_count AS Invoices,
  ROUND(total_dispatched_kg, 1) AS Dispatched_KG,
  ROUND(total_net_invoiced, 2) AS Invoiced_INR,
  ROUND(net_ledger_due, 2) AS Recoverable_Due_INR
FROM v_buyer_balances
ORDER BY total_net_invoiced DESC, net_ledger_due DESC
LIMIT 25;`,
  },
  {
    id: 'unbilled-toll-join',
    title: 'Pending Billing: Toll Weighments Joined with Farmer & Buyer',
    description: 'Finds toll trips not yet linked to either a Farmer Patti or Buyer Invoice',
    sql: `SELECT
  t.toll_number AS Toll_No,
  t.date AS Date,
  f.name AS Farmer,
  f.village AS Village,
  b.name AS Buyer,
  t.variety AS Variety,
  ROUND(t.quantity_kg, 1) AS Weight_KG,
  t.reference_rate_per_kg AS Ref_Rate,
  CASE WHEN t.farmer_billed = 1 THEN 'Yes' ELSE 'Pending' END AS Farmer_Patti,
  CASE WHEN t.buyer_billed = 1 THEN 'Yes' ELSE 'Pending' END AS Buyer_Invoice
FROM toll_entries t
LEFT JOIN farmers f ON f.id = t.farmer_id
LEFT JOIN buyers b ON b.id = t.buyer_id
WHERE t.farmer_billed = 0 OR t.buyer_billed = 0
ORDER BY t.date DESC, t.toll_number DESC;`,
  },
  {
    id: 'fk-integrity',
    title: 'Foreign Key & Relational Schema Catalog',
    description: 'Inspects all normalized tables and SQL views registered in SQLite',
    sql: `SELECT
  type AS Object_Type,
  name AS Name
FROM sqlite_master
WHERE type IN ('table', 'view')
  AND name NOT LIKE 'sqlite_%'
ORDER BY type, name;`,
  },
];

const SCHEMA_SQL = `
PRAGMA foreign_keys = OFF;

DROP VIEW IF EXISTS v_operator_scorecard;
DROP VIEW IF EXISTS v_variety_margin;
DROP VIEW IF EXISTS v_buyer_balances;
DROP VIEW IF EXISTS v_farmer_balances;

DROP TABLE IF EXISTS activity_logs;
DROP TABLE IF EXISTS ledger_transactions;
DROP TABLE IF EXISTS toll_entries;
DROP TABLE IF EXISTS buyer_bill_items;
DROP TABLE IF EXISTS buyer_bills;
DROP TABLE IF EXISTS farmer_bill_items;
DROP TABLE IF EXISTS farmer_bills;
DROP TABLE IF EXISTS inward_lots;
DROP TABLE IF EXISTS buyers;
DROP TABLE IF EXISTS farmers;
DROP TABLE IF EXISTS rates;
DROP TABLE IF EXISTS operators;
DROP TABLE IF EXISTS seasons;

CREATE TABLE seasons (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  year INTEGER NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  is_active INTEGER NOT NULL DEFAULT 0,
  is_archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE operators (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('owner', 'office')),
  designation TEXT NOT NULL,
  birthday TEXT,
  birthday_label TEXT,
  is_super_admin INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE rates (
  id TEXT PRIMARY KEY,
  variety TEXT NOT NULL,
  kannada_name TEXT NOT NULL,
  rate_per_kg REAL NOT NULL CHECK (rate_per_kg >= 0),
  min_rate REAL NOT NULL DEFAULT 0,
  max_rate REAL NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE farmers (
  id TEXT PRIMARY KEY,
  account_number TEXT NOT NULL,
  name TEXT NOT NULL,
  village TEXT NOT NULL,
  mobile TEXT NOT NULL,
  old_balance REAL NOT NULL DEFAULT 0,
  advance_given REAL NOT NULL DEFAULT 0,
  notes TEXT,
  season_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE buyers (
  id TEXT PRIMARY KEY,
  buyer_code TEXT NOT NULL,
  name TEXT NOT NULL,
  company_name TEXT,
  mandi_name TEXT,
  mandi_mobile TEXT,
  location TEXT NOT NULL,
  mobile TEXT NOT NULL,
  vehicle_number TEXT NOT NULL,
  opening_deposit REAL NOT NULL DEFAULT 0,
  season_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE inward_lots (
  id TEXT PRIMARY KEY,
  lot_number TEXT NOT NULL,
  barcode TEXT NOT NULL,
  date TEXT NOT NULL,
  arrival_time TEXT NOT NULL,
  farmer_id TEXT NOT NULL REFERENCES farmers(id) ON UPDATE CASCADE,
  farmer_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  village TEXT NOT NULL,
  variety TEXT NOT NULL,
  box_count INTEGER NOT NULL DEFAULT 0,
  total_weight_kg REAL NOT NULL DEFAULT 0 CHECK (total_weight_kg >= 0),
  transport_rent REAL NOT NULL DEFAULT 0,
  vehicle_number TEXT,
  status TEXT NOT NULL CHECK (status IN ('Arrived', 'Billed')),
  linked_bill_id TEXT,
  season_id TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE farmer_bills (
  id TEXT PRIMARY KEY,
  bill_number TEXT NOT NULL,
  date TEXT NOT NULL,
  farmer_id TEXT NOT NULL REFERENCES farmers(id) ON UPDATE CASCADE,
  farmer_name TEXT NOT NULL,
  account_number TEXT NOT NULL,
  village TEXT NOT NULL,
  total_weight_kg REAL NOT NULL DEFAULT 0,
  gross_amount REAL NOT NULL DEFAULT 0,
  unloading_rate_per_kg REAL NOT NULL DEFAULT 0,
  unloading_deduction REAL NOT NULL DEFAULT 0,
  vehicle_rent_deduction REAL NOT NULL DEFAULT 0,
  advance_deduction REAL NOT NULL DEFAULT 0,
  other_expenditure REAL NOT NULL DEFAULT 0,
  total_deductions REAL NOT NULL DEFAULT 0,
  net_payable REAL NOT NULL DEFAULT 0,
  paid_amount REAL NOT NULL DEFAULT 0,
  balance_amount REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL CHECK (payment_status IN ('Paid', 'Partial', 'Unpaid')),
  payment_mode TEXT NOT NULL,
  is_given INTEGER NOT NULL DEFAULT 0,
  given_at TEXT,
  given_by TEXT,
  print_count INTEGER NOT NULL DEFAULT 0,
  season_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE farmer_bill_items (
  id TEXT PRIMARY KEY,
  bill_id TEXT NOT NULL REFERENCES farmer_bills(id) ON DELETE CASCADE,
  lot_number TEXT NOT NULL,
  barcode TEXT,
  variety TEXT NOT NULL,
  box_count INTEGER NOT NULL DEFAULT 0,
  quantity_kg REAL NOT NULL DEFAULT 0,
  rate_per_kg REAL NOT NULL DEFAULT 0,
  effective_rate_per_kg REAL NOT NULL DEFAULT 0,
  unloading_charge_item REAL NOT NULL DEFAULT 0,
  gross_amount REAL NOT NULL DEFAULT 0
);

CREATE TABLE buyer_bills (
  id TEXT PRIMARY KEY,
  invoice_number TEXT NOT NULL,
  date TEXT NOT NULL,
  buyer_id TEXT NOT NULL REFERENCES buyers(id) ON UPDATE CASCADE,
  buyer_code TEXT NOT NULL,
  buyer_name TEXT NOT NULL,
  location TEXT NOT NULL,
  vehicle_number TEXT NOT NULL,
  total_boxes INTEGER NOT NULL DEFAULT 0,
  total_weight_kg REAL NOT NULL DEFAULT 0,
  sub_total REAL NOT NULL DEFAULT 0,
  loading_charge REAL NOT NULL DEFAULT 0,
  tatti_charge REAL NOT NULL DEFAULT 0,
  commission_rate REAL NOT NULL DEFAULT 0,
  commission_amount REAL NOT NULL DEFAULT 0,
  rc_applicable INTEGER NOT NULL DEFAULT 0,
  rc_deduction REAL NOT NULL DEFAULT 0,
  other_charges REAL NOT NULL DEFAULT 0,
  net_amount REAL NOT NULL DEFAULT 0,
  cash_paid REAL NOT NULL DEFAULT 0,
  balance_due REAL NOT NULL DEFAULT 0,
  payment_status TEXT NOT NULL CHECK (payment_status IN ('Paid', 'Partial', 'Unpaid')),
  payment_mode TEXT NOT NULL,
  is_given INTEGER NOT NULL DEFAULT 0,
  given_at TEXT,
  given_by TEXT,
  print_count INTEGER NOT NULL DEFAULT 0,
  season_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE buyer_bill_items (
  id TEXT PRIMARY KEY,
  invoice_id TEXT NOT NULL REFERENCES buyer_bills(id) ON DELETE CASCADE,
  variety TEXT NOT NULL,
  lot_ref TEXT,
  billing_mode TEXT NOT NULL,
  box_count INTEGER NOT NULL DEFAULT 0,
  weight_per_box_kg REAL NOT NULL DEFAULT 0,
  total_weight_kg REAL NOT NULL DEFAULT 0,
  rate REAL NOT NULL DEFAULT 0,
  amount REAL NOT NULL DEFAULT 0
);

CREATE TABLE toll_entries (
  id TEXT PRIMARY KEY,
  toll_number TEXT NOT NULL,
  date TEXT NOT NULL,
  time TEXT NOT NULL,
  lot_id TEXT,
  lot_number TEXT NOT NULL,
  farmer_id TEXT NOT NULL REFERENCES farmers(id) ON UPDATE CASCADE,
  farmer_name TEXT NOT NULL,
  buyer_id TEXT NOT NULL REFERENCES buyers(id) ON UPDATE CASCADE,
  buyer_name TEXT NOT NULL,
  vehicle_number TEXT,
  load_sequence INTEGER,
  initial_vehicle_weight_kg REAL,
  final_vehicle_weight_kg REAL,
  weighment_mode TEXT,
  basket_20_count INTEGER,
  odd_quantity_kg REAL,
  weighment_status TEXT,
  variety TEXT NOT NULL,
  box_count INTEGER NOT NULL DEFAULT 0,
  quantity_kg REAL NOT NULL DEFAULT 0,
  reference_rate_per_kg REAL NOT NULL DEFAULT 0,
  farmer_billed INTEGER NOT NULL DEFAULT 0,
  buyer_billed INTEGER NOT NULL DEFAULT 0,
  linked_farmer_bill_id TEXT,
  linked_buyer_bill_id TEXT,
  season_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE ledger_transactions (
  id TEXT PRIMARY KEY,
  date TEXT NOT NULL,
  party_type TEXT NOT NULL CHECK (party_type IN ('farmer', 'buyer')),
  party_id TEXT NOT NULL,
  party_name TEXT NOT NULL,
  party_code TEXT NOT NULL,
  type TEXT NOT NULL,
  description TEXT NOT NULL,
  credit REAL NOT NULL DEFAULT 0,
  debit REAL NOT NULL DEFAULT 0,
  payment_mode TEXT NOT NULL,
  reference_id TEXT,
  season_id TEXT NOT NULL,
  created_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE activity_logs (
  id TEXT PRIMARY KEY,
  timestamp TEXT NOT NULL,
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  summary TEXT NOT NULL,
  user_role TEXT NOT NULL,
  user_name TEXT NOT NULL,
  season_id TEXT
);

CREATE INDEX idx_inward_lots_farmer ON inward_lots(farmer_id);
CREATE INDEX idx_inward_lots_variety ON inward_lots(variety);
CREATE INDEX idx_farmer_bills_farmer ON farmer_bills(farmer_id);
CREATE INDEX idx_farmer_bill_items_bill ON farmer_bill_items(bill_id);
CREATE INDEX idx_farmer_bill_items_variety ON farmer_bill_items(variety);
CREATE INDEX idx_buyer_bills_buyer ON buyer_bills(buyer_id);
CREATE INDEX idx_buyer_bill_items_invoice ON buyer_bill_items(invoice_id);
CREATE INDEX idx_buyer_bill_items_variety ON buyer_bill_items(variety);
CREATE INDEX idx_toll_farmer ON toll_entries(farmer_id);
CREATE INDEX idx_toll_buyer ON toll_entries(buyer_id);
CREATE INDEX idx_ledger_party ON ledger_transactions(party_type, party_id);
CREATE INDEX idx_ledger_type ON ledger_transactions(type);
CREATE INDEX idx_activity_user ON activity_logs(user_name);

CREATE VIEW v_farmer_balances AS
SELECT
  f.id,
  f.account_number,
  f.name,
  f.village,
  COALESCE(fb_agg.bills_count, 0) AS bills_count,
  COALESCE(fb_agg.total_billed_kg, 0) AS total_billed_kg,
  COALESCE(fb_agg.total_net_payable, 0) AS total_net_payable,
  COALESCE(fb_agg.total_paid_on_bills, 0) AS total_paid_on_bills,
  COALESCE(tx_agg.total_credits, 0) AS total_credits,
  COALESCE(tx_agg.total_debits, 0) AS total_debits,
  ROUND(COALESCE(tx_agg.total_credits, 0) - COALESCE(tx_agg.total_debits, 0), 2) AS net_ledger_balance
FROM farmers f
LEFT JOIN (
  SELECT
    farmer_id,
    COUNT(*) AS bills_count,
    SUM(total_weight_kg) AS total_billed_kg,
    SUM(net_payable) AS total_net_payable,
    SUM(paid_amount) AS total_paid_on_bills
  FROM farmer_bills
  GROUP BY farmer_id
) fb_agg ON fb_agg.farmer_id = f.id
LEFT JOIN (
  SELECT
    party_id,
    SUM(credit) AS total_credits,
    SUM(debit) AS total_debits
  FROM ledger_transactions
  WHERE party_type = 'farmer'
  GROUP BY party_id
) tx_agg ON tx_agg.party_id = f.id;

CREATE VIEW v_buyer_balances AS
SELECT
  b.id,
  b.buyer_code,
  b.name,
  b.location,
  COALESCE(bb_agg.invoices_count, 0) AS invoices_count,
  COALESCE(bb_agg.total_dispatched_kg, 0) AS total_dispatched_kg,
  COALESCE(bb_agg.total_net_invoiced, 0) AS total_net_invoiced,
  COALESCE(bb_agg.total_collected_on_bills, 0) AS total_collected_on_bills,
  COALESCE(tx_agg.total_debits, 0) AS total_debits,
  COALESCE(tx_agg.total_credits, 0) AS total_credits,
  ROUND(COALESCE(tx_agg.total_debits, 0) - COALESCE(tx_agg.total_credits, 0), 2) AS net_ledger_due
FROM buyers b
LEFT JOIN (
  SELECT
    buyer_id,
    COUNT(*) AS invoices_count,
    SUM(total_weight_kg) AS total_dispatched_kg,
    SUM(net_amount) AS total_net_invoiced,
    SUM(cash_paid) AS total_collected_on_bills
  FROM buyer_bills
  GROUP BY buyer_id
) bb_agg ON bb_agg.buyer_id = b.id
LEFT JOIN (
  SELECT
    party_id,
    SUM(debit) AS total_debits,
    SUM(credit) AS total_credits
  FROM ledger_transactions
  WHERE party_type = 'buyer'
  GROUP BY party_id
) tx_agg ON tx_agg.party_id = b.id;

CREATE VIEW v_variety_margin AS
WITH combined AS (
  SELECT TRIM(COALESCE(NULLIF(variety, ''), 'Unspecified')) AS variety,
         1 AS inward_lots, total_weight_kg AS inward_kg,
         0 AS toll_trips, 0.0 AS toll_kg,
         0.0 AS farmer_billed_kg, 0.0 AS farmer_gross_total,
         0 AS buyer_boxes, 0.0 AS buyer_dispatched_kg, 0.0 AS buyer_gross_total
  FROM inward_lots
  UNION ALL
  SELECT TRIM(COALESCE(NULLIF(variety, ''), 'Unspecified')) AS variety,
         0, 0.0,
         1, quantity_kg,
         0.0, 0.0,
         0, 0.0, 0.0
  FROM toll_entries
  UNION ALL
  SELECT TRIM(COALESCE(NULLIF(variety, ''), 'Unspecified')) AS variety,
         0, 0.0,
         0, 0.0,
         quantity_kg, gross_amount,
         0, 0.0, 0.0
  FROM farmer_bill_items
  UNION ALL
  SELECT TRIM(COALESCE(NULLIF(variety, ''), 'Unspecified')) AS variety,
         0, 0.0,
         0, 0.0,
         0.0, 0.0,
         box_count, total_weight_kg, amount
  FROM buyer_bill_items
)
SELECT
  variety,
  SUM(inward_lots) AS inward_lots,
  ROUND(SUM(inward_kg), 2) AS inward_kg,
  SUM(toll_trips) AS toll_trips,
  ROUND(SUM(toll_kg), 2) AS toll_kg,
  ROUND(SUM(farmer_billed_kg), 2) AS farmer_billed_kg,
  ROUND(SUM(farmer_gross_total), 2) AS farmer_gross_total,
  CASE WHEN SUM(farmer_billed_kg) > 0 THEN ROUND(SUM(farmer_gross_total) / SUM(farmer_billed_kg), 2) ELSE 0 END AS avg_farmer_effective_rate,
  ROUND(SUM(buyer_dispatched_kg), 2) AS buyer_dispatched_kg,
  SUM(buyer_boxes) AS buyer_boxes,
  ROUND(SUM(buyer_gross_total), 2) AS buyer_gross_total,
  CASE WHEN SUM(buyer_dispatched_kg) > 0 THEN ROUND(SUM(buyer_gross_total) / SUM(buyer_dispatched_kg), 2) ELSE 0 END AS avg_buyer_rate,
  ROUND(SUM(buyer_gross_total) - SUM(farmer_gross_total), 2) AS estimated_spread
FROM combined
GROUP BY variety;

CREATE VIEW v_operator_scorecard AS
WITH raw_names AS (
  SELECT name AS op_name FROM operators
  UNION SELECT DISTINCT TRIM(created_by) FROM farmer_bills WHERE TRIM(COALESCE(created_by, '')) <> ''
  UNION SELECT DISTINCT TRIM(given_by) FROM farmer_bills WHERE is_given = 1 AND TRIM(COALESCE(given_by, '')) <> ''
  UNION SELECT DISTINCT TRIM(created_by) FROM buyer_bills WHERE TRIM(COALESCE(created_by, '')) <> ''
  UNION SELECT DISTINCT TRIM(given_by) FROM buyer_bills WHERE is_given = 1 AND TRIM(COALESCE(given_by, '')) <> ''
  UNION SELECT DISTINCT TRIM(created_by) FROM toll_entries WHERE TRIM(COALESCE(created_by, '')) <> ''
  UNION SELECT DISTINCT TRIM(created_by) FROM ledger_transactions WHERE TRIM(COALESCE(created_by, '')) <> ''
  UNION SELECT DISTINCT TRIM(user_name) FROM activity_logs WHERE TRIM(COALESCE(user_name, '')) <> ''
),
all_names AS (
  SELECT op_name FROM raw_names
  WHERE LOWER(TRIM(op_name)) NOT IN ('mst', 'system')
     OR EXISTS (SELECT 1 FROM operators op WHERE LOWER(op.name) = LOWER(raw_names.op_name))
)
SELECT
  COALESCE(op.name, n.op_name) AS operator_name,
  CASE
    WHEN COALESCE(op.is_super_admin, 0) = 1 THEN 'Super Admin'
    WHEN op.role = 'owner' THEN 'Co Prop'
    ELSE 'Operator'
  END AS role_label,
  COALESCE(op.designation, 'Mandi Operator') AS designation,
  COALESCE(fb.cnt, 0) AS farmer_bills_count,
  ROUND(COALESCE(fb.kg, 0), 2) AS farmer_bills_kg,
  ROUND(COALESCE(fb.net_val, 0), 2) AS farmer_bills_net_value,
  ROUND(COALESCE(fb.paid_val, 0), 2) AS farmer_bills_counter_paid,
  COALESCE(bb.cnt, 0) AS buyer_bills_count,
  ROUND(COALESCE(bb.kg, 0), 2) AS buyer_bills_kg,
  ROUND(COALESCE(bb.net_val, 0), 2) AS buyer_bills_net_value,
  ROUND(COALESCE(bb.paid_val, 0), 2) AS buyer_bills_counter_collected,
  COALESCE(tl.cnt, 0) AS toll_entries_count,
  ROUND(COALESCE(tl.kg, 0), 2) AS toll_weighed_kg,
  COALESCE(fb_g.cnt, 0) + COALESCE(bb_g.cnt, 0) AS handovers_completed,
  COALESCE(tx.cnt, 0) AS ledger_txs_count,
  ROUND(COALESCE(tx.vol, 0), 2) AS ledger_volume_rupees,
  COALESCE(lg.total_cnt, 0) AS audit_events_total,
  COALESCE(lg.create_cnt, 0) AS create_events,
  COALESCE(lg.update_cnt, 0) AS update_events,
  COALESCE(lg.payment_cnt, 0) AS payment_events,
  COALESCE(lg.delete_cnt, 0) AS delete_events,
  COALESCE(lg.print_cnt, 0) AS print_events,
  COALESCE(
    MAX(
      COALESCE(fb.last_at, ''),
      COALESCE(fb_g.last_at, ''),
      COALESCE(bb.last_at, ''),
      COALESCE(bb_g.last_at, ''),
      COALESCE(tl.last_at, ''),
      COALESCE(tx.last_at, ''),
      COALESCE(lg.last_at, '')
    ),
    ''
  ) AS last_active_at
FROM all_names n
LEFT JOIN operators op ON LOWER(op.name) = LOWER(n.op_name)
LEFT JOIN (
  SELECT LOWER(TRIM(created_by)) AS k, COUNT(*) AS cnt, SUM(total_weight_kg) AS kg, SUM(net_payable) AS net_val, SUM(paid_amount) AS paid_val, MAX(created_at) AS last_at
  FROM farmer_bills GROUP BY LOWER(TRIM(created_by))
) fb ON fb.k = LOWER(n.op_name)
LEFT JOIN (
  SELECT LOWER(TRIM(given_by)) AS k, COUNT(*) AS cnt, MAX(given_at) AS last_at
  FROM farmer_bills WHERE is_given = 1 AND TRIM(COALESCE(given_by, '')) <> '' GROUP BY LOWER(TRIM(given_by))
) fb_g ON fb_g.k = LOWER(n.op_name)
LEFT JOIN (
  SELECT LOWER(TRIM(created_by)) AS k, COUNT(*) AS cnt, SUM(total_weight_kg) AS kg, SUM(net_amount) AS net_val, SUM(cash_paid) AS paid_val, MAX(created_at) AS last_at
  FROM buyer_bills GROUP BY LOWER(TRIM(created_by))
) bb ON bb.k = LOWER(n.op_name)
LEFT JOIN (
  SELECT LOWER(TRIM(given_by)) AS k, COUNT(*) AS cnt, MAX(given_at) AS last_at
  FROM buyer_bills WHERE is_given = 1 AND TRIM(COALESCE(given_by, '')) <> '' GROUP BY LOWER(TRIM(given_by))
) bb_g ON bb_g.k = LOWER(n.op_name)
LEFT JOIN (
  SELECT LOWER(TRIM(created_by)) AS k, COUNT(*) AS cnt, SUM(quantity_kg) AS kg, MAX(created_at) AS last_at
  FROM toll_entries GROUP BY LOWER(TRIM(created_by))
) tl ON tl.k = LOWER(n.op_name)
LEFT JOIN (
  SELECT LOWER(TRIM(created_by)) AS k, COUNT(*) AS cnt, SUM(MAX(credit, debit)) AS vol, MAX(created_at) AS last_at
  FROM ledger_transactions GROUP BY LOWER(TRIM(created_by))
) tx ON tx.k = LOWER(n.op_name)
LEFT JOIN (
  SELECT
    LOWER(TRIM(user_name)) AS k,
    COUNT(*) AS total_cnt,
    SUM(CASE WHEN action = 'CREATE' THEN 1 ELSE 0 END) AS create_cnt,
    SUM(CASE WHEN action = 'UPDATE' THEN 1 ELSE 0 END) AS update_cnt,
    SUM(CASE WHEN action = 'PAYMENT' THEN 1 ELSE 0 END) AS payment_cnt,
    SUM(CASE WHEN action = 'DELETE' THEN 1 ELSE 0 END) AS delete_cnt,
    SUM(CASE WHEN action = 'PRINT' THEN 1 ELSE 0 END) AS print_cnt,
    MAX(timestamp) AS last_at
  FROM activity_logs GROUP BY LOWER(TRIM(user_name))
) lg ON lg.k = LOWER(n.op_name)
GROUP BY LOWER(n.op_name);
`;

export function buildMandiSqlDatabase(
  SQL: SqlJsStatic,
  input: RelationalAnalyticsInput
): Database {
  const db = new SQL.Database();
  db.run(SCHEMA_SQL);
  db.run('BEGIN IMMEDIATE;');

  try {
    const opStmt = db.prepare(
      `INSERT OR IGNORE INTO operators (id, name, role, designation, birthday, birthday_label, is_super_admin, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.operators.forEach((op) => {
      opStmt.run([
        op.id,
        op.name,
        op.role,
        op.designation,
        op.birthday ?? null,
        op.birthdayLabel ?? null,
        op.isSuperAdmin ? 1 : 0,
        op.createdAt || new Date().toISOString(),
      ]);
    });
    opStmt.free();

    const farmerStmt = db.prepare(
      `INSERT OR REPLACE INTO farmers (id, account_number, name, village, mobile, old_balance, advance_given, notes, season_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.farmers.forEach((f) => {
      farmerStmt.run([
        f.id,
        f.accountNumber || '',
        f.name || '',
        f.village || 'Srinivasapur',
        f.mobile || '',
        Number(f.oldBalance) || 0,
        Number(f.advanceGiven) || 0,
        f.notes ?? null,
        f.seasonId || 'SEASON-2026',
        f.createdAt || '',
        f.updatedAt || '',
      ]);
    });
    farmerStmt.free();

    const buyerStmt = db.prepare(
      `INSERT OR REPLACE INTO buyers (id, buyer_code, name, company_name, mandi_name, mandi_mobile, location, mobile, vehicle_number, opening_deposit, season_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.buyers.forEach((b) => {
      buyerStmt.run([
        b.id,
        b.buyerCode || '',
        b.name || '',
        b.companyName ?? null,
        b.mandiName ?? null,
        b.mandiMobile ?? null,
        b.location || 'APMC Market',
        b.mobile || '',
        b.vehicleNumber || '',
        Number(b.openingDeposit) || 0,
        b.seasonId || 'SEASON-2026',
        b.createdAt || '',
        b.updatedAt || '',
      ]);
    });
    buyerStmt.free();

    const lotStmt = db.prepare(
      `INSERT OR REPLACE INTO inward_lots (id, lot_number, barcode, date, arrival_time, farmer_id, farmer_name, account_number, village, variety, box_count, total_weight_kg, transport_rent, vehicle_number, status, linked_bill_id, season_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.inwardLots.forEach((l) => {
      lotStmt.run([
        l.id,
        l.lotNumber || '',
        l.barcode || '',
        l.date || '',
        l.arrivalTime || '',
        l.farmerId || '',
        l.farmerName || '',
        l.accountNumber || '',
        l.village || '',
        l.variety || '',
        Number(l.boxCount) || 0,
        Number(l.totalWeightKg) || 0,
        Number(l.transportRent) || 0,
        l.vehicleNumber ?? null,
        l.status || 'Arrived',
        l.linkedBillId ?? null,
        l.seasonId || 'SEASON-2026',
        l.createdAt || '',
      ]);
    });
    lotStmt.free();

    const fbStmt = db.prepare(
      `INSERT OR REPLACE INTO farmer_bills (id, bill_number, date, farmer_id, farmer_name, account_number, village, total_weight_kg, gross_amount, unloading_rate_per_kg, unloading_deduction, vehicle_rent_deduction, advance_deduction, other_expenditure, total_deductions, net_payable, paid_amount, balance_amount, payment_status, payment_mode, is_given, given_at, given_by, print_count, season_id, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const fbItemStmt = db.prepare(
      `INSERT OR REPLACE INTO farmer_bill_items (id, bill_id, lot_number, barcode, variety, box_count, quantity_kg, rate_per_kg, effective_rate_per_kg, unloading_charge_item, gross_amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.farmerBills.forEach((fb) => {
      fbStmt.run([
        fb.id,
        fb.billNumber,
        fb.date,
        fb.farmerId,
        fb.farmerName,
        fb.accountNumber || '',
        fb.village || '',
        Number(fb.totalWeightKg) || 0,
        Number(fb.grossAmount) || 0,
        Number(fb.unloadingRatePerKg) || 0,
        Number(fb.unloadingDeduction) || 0,
        Number(fb.vehicleRentDeduction) || 0,
        Number(fb.advanceDeduction) || 0,
        Number(fb.otherExpenditure) || 0,
        Number(fb.totalDeductions) || 0,
        Number(fb.netPayable) || 0,
        Number(fb.paidAmount) || 0,
        Number(fb.balanceAmount) || 0,
        fb.paymentStatus || 'Unpaid',
        fb.paymentMode || 'Credit',
        fb.isGiven ? 1 : 0,
        fb.givenAt ?? null,
        fb.givenBy ?? null,
        Number(fb.printCount) || 0,
        fb.seasonId || 'SEASON-2026',
        fb.createdBy || 'MST',
        fb.createdAt || '',
      ]);
      (fb.items || []).forEach((it, idx) => {
        fbItemStmt.run([
          `${fb.id}__${it.id || idx}`,
          fb.id,
          it.lotNumber || '',
          it.barcode ?? null,
          it.variety || 'Unspecified',
          Number(it.boxCount) || 0,
          Number(it.quantityKg) || 0,
          Number(it.ratePerKg) || 0,
          Number(it.effectiveRatePerKg) || 0,
          Number(it.unloadingChargeItem) || 0,
          Number(it.grossAmount) || 0,
        ]);
      });
    });
    fbStmt.free();
    fbItemStmt.free();

    const bbStmt = db.prepare(
      `INSERT OR REPLACE INTO buyer_bills (id, invoice_number, date, buyer_id, buyer_code, buyer_name, location, vehicle_number, total_boxes, total_weight_kg, sub_total, loading_charge, tatti_charge, commission_rate, commission_amount, rc_applicable, rc_deduction, other_charges, net_amount, cash_paid, balance_due, payment_status, payment_mode, is_given, given_at, given_by, print_count, season_id, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const bbItemStmt = db.prepare(
      `INSERT OR REPLACE INTO buyer_bill_items (id, invoice_id, variety, lot_ref, billing_mode, box_count, weight_per_box_kg, total_weight_kg, rate, amount)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.buyerBills.forEach((bb) => {
      bbStmt.run([
        bb.id,
        bb.invoiceNumber,
        bb.date,
        bb.buyerId,
        bb.buyerCode || '',
        bb.buyerName,
        bb.location || '',
        bb.vehicleNumber || '',
        Number(bb.totalBoxes) || 0,
        Number(bb.totalWeightKg) || 0,
        Number(bb.subTotal) || 0,
        Number(bb.loadingCharge) || 0,
        Number(bb.tattiCharge) || 0,
        Number(bb.commissionRate) || 0,
        Number(bb.commissionAmount) || 0,
        bb.rcApplicable ? 1 : 0,
        Number(bb.rcDeduction) || 0,
        Number(bb.otherCharges) || 0,
        Number(bb.netAmount) || 0,
        Number(bb.cashPaid) || 0,
        Number(bb.balanceDue) || 0,
        bb.paymentStatus || 'Unpaid',
        bb.paymentMode || 'Credit',
        bb.isGiven ? 1 : 0,
        bb.givenAt ?? null,
        bb.givenBy ?? null,
        Number(bb.printCount) || 0,
        bb.seasonId || 'SEASON-2026',
        bb.createdBy || 'MST',
        bb.createdAt || '',
      ]);
      (bb.items || []).forEach((it, idx) => {
        bbItemStmt.run([
          `${bb.id}__${it.id || idx}`,
          bb.id,
          it.variety || 'Unspecified',
          it.lotRef ?? null,
          it.billingMode || 'weight',
          Number(it.boxCount) || 0,
          Number(it.weightPerBoxKg) || 0,
          Number(it.totalWeightKg) || 0,
          Number(it.rate) || 0,
          Number(it.amount) || 0,
        ]);
      });
    });
    bbStmt.free();
    bbItemStmt.free();

    const tollStmt = db.prepare(
      `INSERT OR REPLACE INTO toll_entries (id, toll_number, date, time, lot_id, lot_number, farmer_id, farmer_name, buyer_id, buyer_name, vehicle_number, load_sequence, initial_vehicle_weight_kg, final_vehicle_weight_kg, weighment_mode, basket_20_count, odd_quantity_kg, weighment_status, variety, box_count, quantity_kg, reference_rate_per_kg, farmer_billed, buyer_billed, linked_farmer_bill_id, linked_buyer_bill_id, season_id, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.tollEntries.forEach((t) => {
      tollStmt.run([
        t.id,
        t.tollNumber,
        t.date,
        t.time || '',
        t.lotId ?? null,
        t.lotNumber || '',
        t.farmerId || '',
        t.farmerName || '',
        t.buyerId || '',
        t.buyerName || '',
        t.vehicleNumber ?? null,
        t.loadSequence ?? null,
        t.initialVehicleWeightKg ?? null,
        t.finalVehicleWeightKg ?? null,
        t.weighmentMode ?? null,
        t.basket20Count ?? null,
        t.oddQuantityKg ?? null,
        t.weighmentStatus ?? null,
        t.variety || '',
        Number(t.boxCount) || 0,
        Number(t.quantityKg) || 0,
        Number(t.referenceRatePerKg) || 0,
        t.farmerBilled ? 1 : 0,
        t.buyerBilled ? 1 : 0,
        t.linkedFarmerBillId ?? null,
        t.linkedBuyerBillId ?? null,
        t.seasonId || 'SEASON-2026',
        t.createdBy || 'MST',
        t.createdAt || '',
      ]);
    });
    tollStmt.free();

    const txStmt = db.prepare(
      `INSERT OR REPLACE INTO ledger_transactions (id, date, party_type, party_id, party_name, party_code, type, description, credit, debit, payment_mode, reference_id, season_id, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.transactions.forEach((tx) => {
      txStmt.run([
        tx.id,
        tx.date,
        tx.partyType,
        tx.partyId,
        tx.partyName,
        tx.partyCode || '',
        tx.type,
        tx.description || '',
        Number(tx.credit) || 0,
        Number(tx.debit) || 0,
        tx.paymentMode || 'Other',
        tx.referenceId ?? null,
        tx.seasonId || 'SEASON-2026',
        tx.createdBy || 'MST',
        tx.createdAt || '',
      ]);
    });
    txStmt.free();

    const logStmt = db.prepare(
      `INSERT OR REPLACE INTO activity_logs (id, timestamp, action, module, summary, user_role, user_name, season_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    input.activityLogs.forEach((log) => {
      logStmt.run([
        log.id,
        log.timestamp,
        log.action,
        log.module,
        log.summary,
        log.userRole,
        log.userName,
        log.seasonId ?? null,
      ]);
    });
    logStmt.free();

    db.run('COMMIT;');
  } catch (err) {
    db.run('ROLLBACK;');
    throw err;
  }

  db.run('PRAGMA foreign_keys = ON;');
  return db;
}

function queryToObjects<T extends Record<string, SqlValue>>(
  db: Database,
  sql: string
): T[] {
  const stmt = db.prepare(sql);
  const rows: T[] = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject() as T);
  }
  stmt.free();
  return rows;
}

export function queryPipelineFlowSql(db: Database): PipelineFlowMetrics {
  const [inw] = queryToObjects<{
    cnt: number;
    arrived_cnt: number;
    billed_cnt: number;
    total_kg: number;
    boxes: number;
    unbilled_kg: number;
  }>(
    db,
    `SELECT
      COUNT(*) AS cnt,
      COALESCE(SUM(CASE WHEN status = 'Arrived' THEN 1 ELSE 0 END), 0) AS arrived_cnt,
      COALESCE(SUM(CASE WHEN status = 'Billed' THEN 1 ELSE 0 END), 0) AS billed_cnt,
      COALESCE(SUM(total_weight_kg), 0) AS total_kg,
      COALESCE(SUM(box_count), 0) AS boxes,
      COALESCE(SUM(CASE WHEN status = 'Arrived' THEN total_weight_kg ELSE 0 END), 0) AS unbilled_kg
    FROM inward_lots;`
  );

  const [tl] = queryToObjects<{
    cnt: number;
    completed_cnt: number;
    pending_cnt: number;
    total_kg: number;
    fb_kg: number;
    bb_kg: number;
  }>(
    db,
    `SELECT
      COUNT(*) AS cnt,
      COALESCE(SUM(CASE WHEN COALESCE(weighment_status, 'Completed') <> 'Pending Final Weight' THEN 1 ELSE 0 END), 0) AS completed_cnt,
      COALESCE(SUM(CASE WHEN weighment_status = 'Pending Final Weight' THEN 1 ELSE 0 END), 0) AS pending_cnt,
      COALESCE(SUM(quantity_kg), 0) AS total_kg,
      COALESCE(SUM(CASE WHEN farmer_billed = 1 THEN quantity_kg ELSE 0 END), 0) AS fb_kg,
      COALESCE(SUM(CASE WHEN buyer_billed = 1 THEN quantity_kg ELSE 0 END), 0) AS bb_kg
    FROM toll_entries;`
  );

  const [fb] = queryToObjects<{ cnt: number; kg: number }>(
    db,
    `SELECT COUNT(*) AS cnt, COALESCE(SUM(total_weight_kg), 0) AS kg FROM farmer_bills;`
  );
  const [bb] = queryToObjects<{ cnt: number; kg: number; boxes: number }>(
    db,
    `SELECT COUNT(*) AS cnt, COALESCE(SUM(total_weight_kg), 0) AS kg, COALESCE(SUM(total_boxes), 0) AS boxes FROM buyer_bills;`
  );

  const inwardTotalKg = roundCurrency(Number(inw?.total_kg) || 0);
  const tollTotalKg = roundCurrency(Number(tl?.total_kg) || 0);
  const tollFarmerBilledKg = roundCurrency(Number(tl?.fb_kg) || 0);
  const tollBuyerBilledKg = roundCurrency(Number(tl?.bb_kg) || 0);
  const farmerBilledKg = roundCurrency(Number(fb?.kg) || 0);
  const buyerDispatchedKg = roundCurrency(Number(bb?.kg) || 0);

  return {
    inwardLotCount: Number(inw?.cnt) || 0,
    inwardArrivedCount: Number(inw?.arrived_cnt) || 0,
    inwardBilledCount: Number(inw?.billed_cnt) || 0,
    inwardTotalKg,
    inwardTotalBoxes: Number(inw?.boxes) || 0,
    tollEntryCount: Number(tl?.cnt) || 0,
    tollCompletedCount: Number(tl?.completed_cnt) || 0,
    tollPendingWeightCount: Number(tl?.pending_cnt) || 0,
    tollTotalKg,
    tollFarmerBilledKg,
    tollBuyerBilledKg,
    farmerBillCount: Number(fb?.cnt) || 0,
    farmerBilledKg,
    buyerBillCount: Number(bb?.cnt) || 0,
    buyerDispatchedKg,
    buyerDispatchedBoxes: Number(bb?.boxes) || 0,
    unbilledInwardKg: roundCurrency(Number(inw?.unbilled_kg) || 0),
    unbilledTollFarmerKg: roundCurrency(Math.max(0, tollTotalKg - tollFarmerBilledKg)),
    unbilledTollBuyerKg: roundCurrency(Math.max(0, tollTotalKg - tollBuyerBilledKg)),
    weightVarianceKg: roundCurrency(buyerDispatchedKg - farmerBilledKg),
  };
}

export function queryVarietyAnalyticsSql(db: Database): VarietyAnalyticsRow[] {
  const rows = queryToObjects<{
    variety: string;
    inward_lots: number;
    inward_kg: number;
    toll_trips: number;
    toll_kg: number;
    farmer_billed_kg: number;
    farmer_gross_total: number;
    avg_farmer_effective_rate: number;
    buyer_dispatched_kg: number;
    buyer_boxes: number;
    buyer_gross_total: number;
    avg_buyer_rate: number;
    estimated_spread: number;
  }>(
    db,
    `SELECT * FROM v_variety_margin ORDER BY (buyer_dispatched_kg + farmer_billed_kg + inward_kg) DESC;`
  );

  return rows.map((r) => ({
    variety: String(r.variety),
    inwardLots: Number(r.inward_lots) || 0,
    inwardKg: roundCurrency(Number(r.inward_kg) || 0),
    tollTrips: Number(r.toll_trips) || 0,
    tollKg: roundCurrency(Number(r.toll_kg) || 0),
    farmerBilledKg: roundCurrency(Number(r.farmer_billed_kg) || 0),
    farmerGrossTotal: roundCurrency(Number(r.farmer_gross_total) || 0),
    avgFarmerEffectiveRate: roundCurrency(Number(r.avg_farmer_effective_rate) || 0),
    buyerDispatchedKg: roundCurrency(Number(r.buyer_dispatched_kg) || 0),
    buyerBoxes: Number(r.buyer_boxes) || 0,
    buyerGrossTotal: roundCurrency(Number(r.buyer_gross_total) || 0),
    avgBuyerRate: roundCurrency(Number(r.avg_buyer_rate) || 0),
    estimatedSpread: roundCurrency(Number(r.estimated_spread) || 0),
  }));
}

export function queryVillageAnalyticsSql(db: Database): VillageAnalyticsRow[] {
  const rows = queryToObjects<{
    village: string;
    farmer_count: number;
    lot_count: number;
    inward_kg: number;
    billed_kg: number;
    net_payable: number;
    paid_amount: number;
    outstanding_due: number;
  }>(
    db,
    `WITH villages AS (
      SELECT DISTINCT TRIM(COALESCE(NULLIF(village, ''), 'Srinivasapur')) AS v FROM farmers
      UNION
      SELECT DISTINCT TRIM(COALESCE(NULLIF(village, ''), 'Srinivasapur')) AS v FROM inward_lots
      UNION
      SELECT DISTINCT TRIM(COALESCE(NULLIF(village, ''), 'Srinivasapur')) AS v FROM farmer_bills
    )
    SELECT
      vg.v AS village,
      (SELECT COUNT(*) FROM farmers f WHERE TRIM(COALESCE(NULLIF(f.village, ''), 'Srinivasapur')) = vg.v) AS farmer_count,
      (SELECT COUNT(*) FROM inward_lots l LEFT JOIN farmers f ON f.id = l.farmer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(f.village, l.village), ''), 'Srinivasapur')) = vg.v) AS lot_count,
      (SELECT COALESCE(SUM(l.total_weight_kg), 0) FROM inward_lots l LEFT JOIN farmers f ON f.id = l.farmer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(f.village, l.village), ''), 'Srinivasapur')) = vg.v) AS inward_kg,
      (SELECT COALESCE(SUM(fb.total_weight_kg), 0) FROM farmer_bills fb LEFT JOIN farmers f ON f.id = fb.farmer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(f.village, fb.village), ''), 'Srinivasapur')) = vg.v) AS billed_kg,
      (SELECT COALESCE(SUM(fb.net_payable), 0) FROM farmer_bills fb LEFT JOIN farmers f ON f.id = fb.farmer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(f.village, fb.village), ''), 'Srinivasapur')) = vg.v) AS net_payable,
      (SELECT COALESCE(SUM(fb.paid_amount), 0) FROM farmer_bills fb LEFT JOIN farmers f ON f.id = fb.farmer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(f.village, fb.village), ''), 'Srinivasapur')) = vg.v) AS paid_amount,
      (SELECT COALESCE(SUM(tx.credit - tx.debit), 0) FROM ledger_transactions tx JOIN farmers f ON f.id = tx.party_id
       WHERE tx.party_type = 'farmer' AND TRIM(COALESCE(NULLIF(f.village, ''), 'Srinivasapur')) = vg.v) AS outstanding_due
    FROM villages vg
    ORDER BY net_payable DESC, inward_kg DESC;`
  );

  return rows.map((r) => ({
    village: String(r.village),
    farmerCount: Number(r.farmer_count) || 0,
    lotCount: Number(r.lot_count) || 0,
    inwardKg: roundCurrency(Number(r.inward_kg) || 0),
    billedKg: roundCurrency(Number(r.billed_kg) || 0),
    netPayable: roundCurrency(Number(r.net_payable) || 0),
    paidAmount: roundCurrency(Number(r.paid_amount) || 0),
    outstandingDue: roundCurrency(Number(r.outstanding_due) || 0),
  }));
}

export function queryBuyerLocationAnalyticsSql(db: Database): BuyerLocationRow[] {
  const rows = queryToObjects<{
    location: string;
    buyer_count: number;
    invoice_count: number;
    dispatched_kg: number;
    dispatched_boxes: number;
    net_invoiced: number;
    collected_amount: number;
    outstanding_due: number;
  }>(
    db,
    `WITH locs AS (
      SELECT DISTINCT TRIM(COALESCE(NULLIF(location, ''), 'APMC Market')) AS loc FROM buyers
      UNION
      SELECT DISTINCT TRIM(COALESCE(NULLIF(location, ''), 'APMC Market')) AS loc FROM buyer_bills
    )
    SELECT
      l.loc AS location,
      (SELECT COUNT(*) FROM buyers b WHERE TRIM(COALESCE(NULLIF(b.location, ''), 'APMC Market')) = l.loc) AS buyer_count,
      (SELECT COUNT(*) FROM buyer_bills bb LEFT JOIN buyers b ON b.id = bb.buyer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(b.location, bb.location), ''), 'APMC Market')) = l.loc) AS invoice_count,
      (SELECT COALESCE(SUM(bb.total_weight_kg), 0) FROM buyer_bills bb LEFT JOIN buyers b ON b.id = bb.buyer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(b.location, bb.location), ''), 'APMC Market')) = l.loc) AS dispatched_kg,
      (SELECT COALESCE(SUM(bb.total_boxes), 0) FROM buyer_bills bb LEFT JOIN buyers b ON b.id = bb.buyer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(b.location, bb.location), ''), 'APMC Market')) = l.loc) AS dispatched_boxes,
      (SELECT COALESCE(SUM(bb.net_amount), 0) FROM buyer_bills bb LEFT JOIN buyers b ON b.id = bb.buyer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(b.location, bb.location), ''), 'APMC Market')) = l.loc) AS net_invoiced,
      (SELECT COALESCE(SUM(bb.cash_paid), 0) FROM buyer_bills bb LEFT JOIN buyers b ON b.id = bb.buyer_id
       WHERE TRIM(COALESCE(NULLIF(COALESCE(b.location, bb.location), ''), 'APMC Market')) = l.loc) AS collected_amount,
      (SELECT COALESCE(SUM(tx.debit - tx.credit), 0) FROM ledger_transactions tx JOIN buyers b ON b.id = tx.party_id
       WHERE tx.party_type = 'buyer' AND TRIM(COALESCE(NULLIF(b.location, ''), 'APMC Market')) = l.loc) AS outstanding_due
    FROM locs l
    ORDER BY net_invoiced DESC, dispatched_kg DESC;`
  );

  return rows.map((r) => ({
    location: String(r.location),
    buyerCount: Number(r.buyer_count) || 0,
    invoiceCount: Number(r.invoice_count) || 0,
    dispatchedKg: roundCurrency(Number(r.dispatched_kg) || 0),
    dispatchedBoxes: Number(r.dispatched_boxes) || 0,
    netInvoiced: roundCurrency(Number(r.net_invoiced) || 0),
    collectedAmount: roundCurrency(Number(r.collected_amount) || 0),
    outstandingDue: roundCurrency(Number(r.outstanding_due) || 0),
  }));
}

export function queryFinancialTrialBalanceSql(db: Database): FinancialTrialBalance {
  const [fb] = queryToObjects<{
    gross: number;
    ded: number;
    unloading: number;
    rent: number;
    adv: number;
    other: number;
    net_pay: number;
    paid: number;
  }>(
    db,
    `SELECT
      COALESCE(SUM(gross_amount), 0) AS gross,
      COALESCE(SUM(total_deductions), 0) AS ded,
      COALESCE(SUM(unloading_deduction), 0) AS unloading,
      COALESCE(SUM(vehicle_rent_deduction), 0) AS rent,
      COALESCE(SUM(advance_deduction), 0) AS adv,
      COALESCE(SUM(other_expenditure), 0) AS other,
      COALESCE(SUM(net_payable), 0) AS net_pay,
      COALESCE(SUM(paid_amount), 0) AS paid
    FROM farmer_bills;`
  );

  const [bb] = queryToObjects<{
    sub_tot: number;
    loading: number;
    other: number;
    rc: number;
    net_inv: number;
    collected: number;
  }>(
    db,
    `SELECT
      COALESCE(SUM(sub_total), 0) AS sub_tot,
      COALESCE(SUM(loading_charge), 0) AS loading,
      COALESCE(SUM(other_charges), 0) AS other,
      COALESCE(SUM(rc_deduction), 0) AS rc,
      COALESCE(SUM(net_amount), 0) AS net_inv,
      COALESCE(SUM(cash_paid), 0) AS collected
    FROM buyer_bills;`
  );

  const [txTotals] = queryToObjects<{
    f_cr: number;
    f_dr: number;
    b_cr: number;
    b_dr: number;
  }>(
    db,
    `SELECT
      COALESCE(SUM(CASE WHEN party_type = 'farmer' THEN credit ELSE 0 END), 0) AS f_cr,
      COALESCE(SUM(CASE WHEN party_type = 'farmer' THEN debit ELSE 0 END), 0) AS f_dr,
      COALESCE(SUM(CASE WHEN party_type = 'buyer' THEN credit ELSE 0 END), 0) AS b_cr,
      COALESCE(SUM(CASE WHEN party_type = 'buyer' THEN debit ELSE 0 END), 0) AS b_dr
    FROM ledger_transactions;`
  );

  const modes = queryToObjects<{
    mode: string;
    tx_count: number;
    farmer_payouts: number;
    buyer_collections: number;
  }>(
    db,
    `SELECT
      TRIM(COALESCE(NULLIF(payment_mode, ''), 'Other')) AS mode,
      COUNT(*) AS tx_count,
      COALESCE(SUM(CASE
        WHEN party_type = 'farmer' AND type IN ('Farmer Payout', 'Harvest Advance', 'Adjustment') THEN debit
        ELSE 0
      END), 0) AS farmer_payouts,
      COALESCE(SUM(CASE
        WHEN (party_type = 'buyer' AND type IN ('Buyer Collection', 'Advance Deposit'))
          OR (party_type = 'farmer' AND type = 'Adjustment') THEN credit
        ELSE 0
      END), 0) AS buyer_collections
    FROM ledger_transactions
    WHERE TRIM(COALESCE(NULLIF(payment_mode, ''), 'Other')) NOT IN ('Bill', 'Invoice', 'Opening')
    GROUP BY TRIM(COALESCE(NULLIF(payment_mode, ''), 'Other'))
    ORDER BY (buyer_collections + farmer_payouts) DESC;`
  );

  const types = queryToObjects<{
    type: string;
    cnt: number;
    cr: number;
    dr: number;
  }>(
    db,
    `SELECT
      type,
      COUNT(*) AS cnt,
      COALESCE(SUM(credit), 0) AS cr,
      COALESCE(SUM(debit), 0) AS dr
    FROM ledger_transactions
    GROUP BY type
    ORDER BY cnt DESC;`
  );

  const farmerNetPayable = roundCurrency(Number(fb?.net_pay) || 0);
  const buyerNetInvoiced = roundCurrency(Number(bb?.net_inv) || 0);
  const farmerTotalCreditsLedger = roundCurrency(Number(txTotals?.f_cr) || 0);
  const farmerTotalDebitsLedger = roundCurrency(Number(txTotals?.f_dr) || 0);
  const farmerNetLedgerPosition = roundCurrency(farmerTotalCreditsLedger - farmerTotalDebitsLedger);
  const buyerTotalDebitsLedger = roundCurrency(Number(txTotals?.b_dr) || 0);
  const buyerTotalCreditsLedger = roundCurrency(Number(txTotals?.b_cr) || 0);
  const buyerNetLedgerPosition = roundCurrency(buyerTotalDebitsLedger - buyerTotalCreditsLedger);

  return {
    farmerGrossTotal: roundCurrency(Number(fb?.gross) || 0),
    farmerDeductionsTotal: roundCurrency(Number(fb?.ded) || 0),
    farmerUnloadingTotal: roundCurrency(Number(fb?.unloading) || 0),
    farmerRentTotal: roundCurrency(Number(fb?.rent) || 0),
    farmerAdvanceDedTotal: roundCurrency(Number(fb?.adv) || 0),
    farmerOtherDedTotal: roundCurrency(Number(fb?.other) || 0),
    farmerNetPayable,
    farmerPaidOnBills: roundCurrency(Number(fb?.paid) || 0),
    farmerTotalCreditsLedger,
    farmerTotalDebitsLedger,
    farmerNetLedgerPosition,
    buyerSubTotal: roundCurrency(Number(bb?.sub_tot) || 0),
    buyerLoadingTotal: roundCurrency(Number(bb?.loading) || 0),
    buyerOtherChargesTotal: roundCurrency(Number(bb?.other) || 0),
    buyerRcDeductionsTotal: roundCurrency(Number(bb?.rc) || 0),
    buyerNetInvoiced,
    buyerCollectedOnBills: roundCurrency(Number(bb?.collected) || 0),
    buyerTotalDebitsLedger,
    buyerTotalCreditsLedger,
    buyerNetLedgerPosition,
    paymentModeBreakdown: modes.map((m) => {
      const payouts = roundCurrency(Number(m.farmer_payouts) || 0);
      const collections = roundCurrency(Number(m.buyer_collections) || 0);
      return {
        mode: String(m.mode),
        txCount: Number(m.tx_count) || 0,
        farmerPayouts: payouts,
        buyerCollections: collections,
        netCashflow: roundCurrency(collections - payouts),
      };
    }),
    transactionTypeBreakdown: types.map((t) => ({
      type: t.type as LedgerTransaction['type'],
      count: Number(t.cnt) || 0,
      creditTotal: roundCurrency(Number(t.cr) || 0),
      debitTotal: roundCurrency(Number(t.dr) || 0),
    })),
    estimatedMandiCommissionAndCharges: roundCurrency(buyerNetInvoiced - farmerNetPayable),
    netMandiWorkingCapital: roundCurrency(buyerNetLedgerPosition - farmerNetLedgerPosition),
  };
}

export function queryCrossOperatorAnalyticsSql(db: Database): OperatorAnalyticsRow[] {
  const rows = queryToObjects<{
    operator_name: string;
    role_label: string;
    designation: string;
    farmer_bills_count: number;
    farmer_bills_kg: number;
    farmer_bills_net_value: number;
    farmer_bills_counter_paid: number;
    buyer_bills_count: number;
    buyer_bills_kg: number;
    buyer_bills_net_value: number;
    buyer_bills_counter_collected: number;
    toll_entries_count: number;
    toll_weighed_kg: number;
    handovers_completed: number;
    ledger_txs_count: number;
    ledger_volume_rupees: number;
    audit_events_total: number;
    create_events: number;
    update_events: number;
    payment_events: number;
    delete_events: number;
    print_events: number;
    last_active_at: string;
  }>(
    db,
    `SELECT * FROM v_operator_scorecard
     ORDER BY (farmer_bills_net_value + buyer_bills_net_value + audit_events_total * 100) DESC;`
  );

  return rows.map((r) => ({
    operatorName: String(r.operator_name),
    roleLabel: String(r.role_label),
    designation: String(r.designation),
    farmerBillsCount: Number(r.farmer_bills_count) || 0,
    farmerBillsKg: roundCurrency(Number(r.farmer_bills_kg) || 0),
    farmerBillsNetValue: roundCurrency(Number(r.farmer_bills_net_value) || 0),
    farmerBillsCounterPaid: roundCurrency(Number(r.farmer_bills_counter_paid) || 0),
    buyerBillsCount: Number(r.buyer_bills_count) || 0,
    buyerBillsKg: roundCurrency(Number(r.buyer_bills_kg) || 0),
    buyerBillsNetValue: roundCurrency(Number(r.buyer_bills_net_value) || 0),
    buyerBillsCounterCollected: roundCurrency(Number(r.buyer_bills_counter_collected) || 0),
    tollEntriesCount: Number(r.toll_entries_count) || 0,
    tollWeighedKg: roundCurrency(Number(r.toll_weighed_kg) || 0),
    handoversCompleted: Number(r.handovers_completed) || 0,
    ledgerTxsCount: Number(r.ledger_txs_count) || 0,
    ledgerVolumeRupees: roundCurrency(Number(r.ledger_volume_rupees) || 0),
    auditEventsTotal: Number(r.audit_events_total) || 0,
    createEvents: Number(r.create_events) || 0,
    updateEvents: Number(r.update_events) || 0,
    paymentEvents: Number(r.payment_events) || 0,
    deleteEvents: Number(r.delete_events) || 0,
    printEvents: Number(r.print_events) || 0,
    lastActiveAt: String(r.last_active_at || ''),
  }));
}

export function queryPartyRankingsSql(db: Database): {
  topFarmers: PartyRankingRow[];
  topBuyers: PartyRankingRow[];
} {
  const fRows = queryToObjects<{
    id: string;
    account_number: string;
    name: string;
    village: string;
    bills_count: number;
    total_billed_kg: number;
    total_net_payable: number;
    total_paid_on_bills: number;
    net_ledger_balance: number;
  }>(
    db,
    `SELECT * FROM v_farmer_balances ORDER BY total_net_payable DESC, total_billed_kg DESC;`
  );

  const bRows = queryToObjects<{
    id: string;
    buyer_code: string;
    name: string;
    location: string;
    invoices_count: number;
    total_dispatched_kg: number;
    total_net_invoiced: number;
    total_collected_on_bills: number;
    net_ledger_due: number;
  }>(
    db,
    `SELECT * FROM v_buyer_balances ORDER BY total_net_invoiced DESC, total_dispatched_kg DESC;`
  );

  return {
    topFarmers: fRows.map((f) => ({
      id: String(f.id),
      code: String(f.account_number),
      name: String(f.name),
      subLabel: String(f.village),
      partyType: 'farmer',
      billsCount: Number(f.bills_count) || 0,
      totalKg: roundCurrency(Number(f.total_billed_kg) || 0),
      totalValue: roundCurrency(Number(f.total_net_payable) || 0),
      settledValue: roundCurrency(Number(f.total_paid_on_bills) || 0),
      netLedgerBalance: roundCurrency(Number(f.net_ledger_balance) || 0),
    })),
    topBuyers: bRows.map((b) => ({
      id: String(b.id),
      code: String(b.buyer_code),
      name: String(b.name),
      subLabel: String(b.location),
      partyType: 'buyer',
      billsCount: Number(b.invoices_count) || 0,
      totalKg: roundCurrency(Number(b.total_dispatched_kg) || 0),
      totalValue: roundCurrency(Number(b.total_net_invoiced) || 0),
      settledValue: roundCurrency(Number(b.total_collected_on_bills) || 0),
      netLedgerBalance: roundCurrency(Number(b.net_ledger_due) || 0),
    })),
  };
}

export interface SafeSqlExecutionResult {
  columns: string[];
  values: SqlValue[][];
  rowCount: number;
  executionMs: number;
  error?: string;
}

export function executeSafeReadOnlySql(db: Database, rawSql: string): SafeSqlExecutionResult {
  const start = performance.now();
  const trimmed = rawSql
    .replace(/--.*$/gm, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .trim();

  if (!trimmed) {
    return { columns: [], values: [], rowCount: 0, executionMs: 0, error: 'Please enter a SQL query.' };
  }

  const normalizedUpper = trimmed.toUpperCase();
  const startsAllowed =
    normalizedUpper.startsWith('SELECT') ||
    normalizedUpper.startsWith('WITH') ||
    normalizedUpper.startsWith('PRAGMA') ||
    normalizedUpper.startsWith('EXPLAIN');

  const mutatingKeywordRegex = /\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|REPLACE|TRUNCATE|ATTACH|DETACH|VACUUM|REINDEX)\b/i;

  if (!startsAllowed || mutatingKeywordRegex.test(trimmed)) {
    return {
      columns: [],
      values: [],
      rowCount: 0,
      executionMs: 0,
      error: 'Workbench executes read-only SELECT, WITH, PRAGMA, or EXPLAIN queries.',
    };
  }

  try {
    const res = db.exec(trimmed);
    const executionMs = Math.round((performance.now() - start) * 100) / 100;
    if (!res || res.length === 0) {
      return { columns: ['Result'], values: [['0 rows returned']], rowCount: 0, executionMs };
    }
    const last = res[res.length - 1];
    return {
      columns: last.columns,
      values: last.values,
      rowCount: last.values.length,
      executionMs,
    };
  } catch (err) {
    return {
      columns: [],
      values: [],
      rowCount: 0,
      executionMs: Math.round((performance.now() - start) * 100) / 100,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function downloadSqliteDatabaseFile(db: Database, filename: string): void {
  const binary = db.export();
  const blob = new Blob([binary.buffer.slice(binary.byteOffset, binary.byteOffset + binary.byteLength) as ArrayBuffer], {
    type: 'application/x-sqlite3',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function sqlEscape(val: string | number | boolean | null | undefined): string {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'boolean') return val ? '1' : '0';
  if (typeof val === 'number') return Number.isFinite(val) ? String(val) : '0';
  return `'${String(val).replace(/\\/g, '\\\\').replace(/'/g, "''")}'`;
}

export function downloadPortableSqlDump(input: RelationalAnalyticsInput, filename: string): void {
  const lines: string[] = [
    '-- MST Billing Relational SQL Dump (MySQL 8 / SQLite Compatible)',
    `-- Generated: ${new Date().toISOString()}`,
    '-- Sri Manjunathaswamy Traders (MST) - Srinivasapur APMC Yard',
    '',
  ];

  // DDL (compatible with MySQL & SQLite)
  lines.push(
    `CREATE TABLE IF NOT EXISTS operators (id VARCHAR(64) PRIMARY KEY, name VARCHAR(120) NOT NULL, role VARCHAR(16) NOT NULL, designation VARCHAR(120) NOT NULL, birthday VARCHAR(16), birthday_label VARCHAR(32), is_super_admin TINYINT NOT NULL DEFAULT 0, created_at VARCHAR(64));`,
    `CREATE TABLE IF NOT EXISTS farmers (id VARCHAR(64) PRIMARY KEY, account_number VARCHAR(32) NOT NULL, name VARCHAR(120) NOT NULL, village VARCHAR(120) NOT NULL, mobile VARCHAR(20) NOT NULL, old_balance DECIMAL(14,2) NOT NULL DEFAULT 0, advance_given DECIMAL(14,2) NOT NULL DEFAULT 0, notes VARCHAR(500), season_id VARCHAR(64) NOT NULL, created_at VARCHAR(64), updated_at VARCHAR(64));`,
    `CREATE TABLE IF NOT EXISTS buyers (id VARCHAR(64) PRIMARY KEY, buyer_code VARCHAR(32) NOT NULL, name VARCHAR(120) NOT NULL, company_name VARCHAR(150), location VARCHAR(120) NOT NULL, mobile VARCHAR(20) NOT NULL, vehicle_number VARCHAR(40) NOT NULL, opening_deposit DECIMAL(14,2) NOT NULL DEFAULT 0, season_id VARCHAR(64) NOT NULL, created_at VARCHAR(64), updated_at VARCHAR(64));`,
    `CREATE TABLE IF NOT EXISTS inward_lots (id VARCHAR(64) PRIMARY KEY, lot_number VARCHAR(32) NOT NULL, barcode VARCHAR(64) NOT NULL, date VARCHAR(32) NOT NULL, arrival_time VARCHAR(32) NOT NULL, farmer_id VARCHAR(64) NOT NULL, farmer_name VARCHAR(120) NOT NULL, account_number VARCHAR(32) NOT NULL, village VARCHAR(120) NOT NULL, variety VARCHAR(80) NOT NULL, box_count INT NOT NULL DEFAULT 0, total_weight_kg DECIMAL(14,2) NOT NULL DEFAULT 0, transport_rent DECIMAL(14,2) NOT NULL DEFAULT 0, vehicle_number VARCHAR(40), status VARCHAR(16) NOT NULL, linked_bill_id VARCHAR(64), season_id VARCHAR(64) NOT NULL, created_at VARCHAR(64), FOREIGN KEY (farmer_id) REFERENCES farmers(id));`,
    `CREATE TABLE IF NOT EXISTS farmer_bills (id VARCHAR(64) PRIMARY KEY, bill_number VARCHAR(40) NOT NULL, date VARCHAR(32) NOT NULL, farmer_id VARCHAR(64) NOT NULL, farmer_name VARCHAR(120) NOT NULL, account_number VARCHAR(32) NOT NULL, village VARCHAR(120) NOT NULL, total_weight_kg DECIMAL(14,2) NOT NULL, gross_amount DECIMAL(14,2) NOT NULL, total_deductions DECIMAL(14,2) NOT NULL, net_payable DECIMAL(14,2) NOT NULL, paid_amount DECIMAL(14,2) NOT NULL, balance_amount DECIMAL(14,2) NOT NULL, payment_status VARCHAR(16) NOT NULL, payment_mode VARCHAR(32) NOT NULL, is_given TINYINT NOT NULL DEFAULT 0, given_by VARCHAR(80), season_id VARCHAR(64) NOT NULL, created_by VARCHAR(80) NOT NULL, created_at VARCHAR(64), FOREIGN KEY (farmer_id) REFERENCES farmers(id));`,
    `CREATE TABLE IF NOT EXISTS farmer_bill_items (id VARCHAR(96) PRIMARY KEY, bill_id VARCHAR(64) NOT NULL, lot_number VARCHAR(32) NOT NULL, variety VARCHAR(80) NOT NULL, box_count INT NOT NULL, quantity_kg DECIMAL(14,2) NOT NULL, rate_per_kg DECIMAL(14,2) NOT NULL, effective_rate_per_kg DECIMAL(14,2) NOT NULL, gross_amount DECIMAL(14,2) NOT NULL, FOREIGN KEY (bill_id) REFERENCES farmer_bills(id) ON DELETE CASCADE);`,
    `CREATE TABLE IF NOT EXISTS buyer_bills (id VARCHAR(64) PRIMARY KEY, invoice_number VARCHAR(40) NOT NULL, date VARCHAR(32) NOT NULL, buyer_id VARCHAR(64) NOT NULL, buyer_code VARCHAR(32) NOT NULL, buyer_name VARCHAR(120) NOT NULL, location VARCHAR(120) NOT NULL, vehicle_number VARCHAR(40) NOT NULL, total_boxes INT NOT NULL, total_weight_kg DECIMAL(14,2) NOT NULL, sub_total DECIMAL(14,2) NOT NULL, net_amount DECIMAL(14,2) NOT NULL, cash_paid DECIMAL(14,2) NOT NULL, balance_due DECIMAL(14,2) NOT NULL, payment_status VARCHAR(16) NOT NULL, payment_mode VARCHAR(32) NOT NULL, is_given TINYINT NOT NULL DEFAULT 0, given_by VARCHAR(80), season_id VARCHAR(64) NOT NULL, created_by VARCHAR(80) NOT NULL, created_at VARCHAR(64), FOREIGN KEY (buyer_id) REFERENCES buyers(id));`,
    `CREATE TABLE IF NOT EXISTS buyer_bill_items (id VARCHAR(96) PRIMARY KEY, invoice_id VARCHAR(64) NOT NULL, variety VARCHAR(80) NOT NULL, lot_ref VARCHAR(64), billing_mode VARCHAR(16) NOT NULL, box_count INT NOT NULL, weight_per_box_kg DECIMAL(14,2) NOT NULL, total_weight_kg DECIMAL(14,2) NOT NULL, rate DECIMAL(14,2) NOT NULL, amount DECIMAL(14,2) NOT NULL, FOREIGN KEY (invoice_id) REFERENCES buyer_bills(id) ON DELETE CASCADE);`,
    `CREATE TABLE IF NOT EXISTS toll_entries (id VARCHAR(64) PRIMARY KEY, toll_number VARCHAR(32) NOT NULL, date VARCHAR(32) NOT NULL, farmer_id VARCHAR(64) NOT NULL, farmer_name VARCHAR(120) NOT NULL, buyer_id VARCHAR(64) NOT NULL, buyer_name VARCHAR(120) NOT NULL, vehicle_number VARCHAR(40), variety VARCHAR(80) NOT NULL, box_count INT NOT NULL, quantity_kg DECIMAL(14,2) NOT NULL, reference_rate_per_kg DECIMAL(14,2) NOT NULL, farmer_billed TINYINT NOT NULL DEFAULT 0, buyer_billed TINYINT NOT NULL DEFAULT 0, season_id VARCHAR(64) NOT NULL, created_by VARCHAR(80) NOT NULL, created_at VARCHAR(64), FOREIGN KEY (farmer_id) REFERENCES farmers(id), FOREIGN KEY (buyer_id) REFERENCES buyers(id));`,
    `CREATE TABLE IF NOT EXISTS ledger_transactions (id VARCHAR(64) PRIMARY KEY, date VARCHAR(32) NOT NULL, party_type VARCHAR(16) NOT NULL, party_id VARCHAR(64) NOT NULL, party_name VARCHAR(120) NOT NULL, party_code VARCHAR(32) NOT NULL, type VARCHAR(64) NOT NULL, description VARCHAR(300) NOT NULL, credit DECIMAL(14,2) NOT NULL, debit DECIMAL(14,2) NOT NULL, payment_mode VARCHAR(32) NOT NULL, reference_id VARCHAR(64), season_id VARCHAR(64) NOT NULL, created_by VARCHAR(80) NOT NULL, created_at VARCHAR(64));`,
    ''
  );

  input.operators.forEach((op) => {
    lines.push(
      `INSERT INTO operators (id, name, role, designation, birthday, birthday_label, is_super_admin, created_at) VALUES (${[
        op.id,
        op.name,
        op.role,
        op.designation,
        op.birthday ?? null,
        op.birthdayLabel ?? null,
        Boolean(op.isSuperAdmin),
        op.createdAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
  });

  input.farmers.forEach((f) => {
    lines.push(
      `INSERT INTO farmers (id, account_number, name, village, mobile, old_balance, advance_given, notes, season_id, created_at, updated_at) VALUES (${[
        f.id,
        f.accountNumber,
        f.name,
        f.village,
        f.mobile,
        f.oldBalance,
        f.advanceGiven,
        f.notes ?? null,
        f.seasonId,
        f.createdAt,
        f.updatedAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
  });

  input.buyers.forEach((b) => {
    lines.push(
      `INSERT INTO buyers (id, buyer_code, name, company_name, mandi_name, mandi_mobile, location, mobile, vehicle_number, opening_deposit, season_id, created_at, updated_at) VALUES (${[
        b.id,
        b.buyerCode,
        b.name,
        b.companyName ?? null,
        b.mandiName ?? null,
        b.mandiMobile ?? null,
        b.location,
        b.mobile,
        b.vehicleNumber,
        b.openingDeposit,
        b.seasonId,
        b.createdAt,
        b.updatedAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
  });

  input.inwardLots.forEach((l) => {
    lines.push(
      `INSERT INTO inward_lots (id, lot_number, barcode, date, arrival_time, farmer_id, farmer_name, account_number, village, variety, box_count, total_weight_kg, transport_rent, vehicle_number, status, linked_bill_id, season_id, created_at) VALUES (${[
        l.id,
        l.lotNumber,
        l.barcode,
        l.date,
        l.arrivalTime,
        l.farmerId,
        l.farmerName,
        l.accountNumber,
        l.village,
        l.variety,
        l.boxCount,
        l.totalWeightKg,
        l.transportRent,
        l.vehicleNumber ?? null,
        l.status,
        l.linkedBillId ?? null,
        l.seasonId,
        l.createdAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
  });

  input.farmerBills.forEach((fb) => {
    lines.push(
      `INSERT INTO farmer_bills (id, bill_number, date, farmer_id, farmer_name, account_number, village, total_weight_kg, gross_amount, total_deductions, net_payable, paid_amount, balance_amount, payment_status, payment_mode, is_given, given_by, season_id, created_by, created_at) VALUES (${[
        fb.id,
        fb.billNumber,
        fb.date,
        fb.farmerId,
        fb.farmerName,
        fb.accountNumber,
        fb.village,
        fb.totalWeightKg,
        fb.grossAmount,
        fb.totalDeductions,
        fb.netPayable,
        fb.paidAmount,
        fb.balanceAmount,
        fb.paymentStatus,
        fb.paymentMode,
        fb.isGiven,
        fb.givenBy ?? null,
        fb.seasonId,
        fb.createdBy,
        fb.createdAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
    (fb.items || []).forEach((it, idx) => {
      lines.push(
        `INSERT INTO farmer_bill_items (id, bill_id, lot_number, variety, box_count, quantity_kg, rate_per_kg, effective_rate_per_kg, gross_amount) VALUES (${[
          `${fb.id}__${it.id || idx}`,
          fb.id,
          it.lotNumber,
          it.variety,
          it.boxCount,
          it.quantityKg,
          it.ratePerKg,
          it.effectiveRatePerKg,
          it.grossAmount,
        ]
          .map(sqlEscape)
          .join(', ')});`
      );
    });
  });

  input.buyerBills.forEach((bb) => {
    lines.push(
      `INSERT INTO buyer_bills (id, invoice_number, date, buyer_id, buyer_code, buyer_name, location, vehicle_number, total_boxes, total_weight_kg, sub_total, net_amount, cash_paid, balance_due, payment_status, payment_mode, is_given, given_by, season_id, created_by, created_at) VALUES (${[
        bb.id,
        bb.invoiceNumber,
        bb.date,
        bb.buyerId,
        bb.buyerCode,
        bb.buyerName,
        bb.location,
        bb.vehicleNumber,
        bb.totalBoxes,
        bb.totalWeightKg,
        bb.subTotal,
        bb.netAmount,
        bb.cashPaid,
        bb.balanceDue,
        bb.paymentStatus,
        bb.paymentMode,
        bb.isGiven,
        bb.givenBy ?? null,
        bb.seasonId,
        bb.createdBy,
        bb.createdAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
    (bb.items || []).forEach((it, idx) => {
      lines.push(
        `INSERT INTO buyer_bill_items (id, invoice_id, variety, lot_ref, billing_mode, box_count, weight_per_box_kg, total_weight_kg, rate, amount) VALUES (${[
          `${bb.id}__${it.id || idx}`,
          bb.id,
          it.variety,
          it.lotRef ?? null,
          it.billingMode,
          it.boxCount,
          it.weightPerBoxKg,
          it.totalWeightKg,
          it.rate,
          it.amount,
        ]
          .map(sqlEscape)
          .join(', ')});`
      );
    });
  });

  input.tollEntries.forEach((t) => {
    lines.push(
      `INSERT INTO toll_entries (id, toll_number, date, farmer_id, farmer_name, buyer_id, buyer_name, vehicle_number, variety, box_count, quantity_kg, reference_rate_per_kg, farmer_billed, buyer_billed, season_id, created_by, created_at) VALUES (${[
        t.id,
        t.tollNumber,
        t.date,
        t.farmerId,
        t.farmerName,
        t.buyerId,
        t.buyerName,
        t.vehicleNumber ?? null,
        t.variety,
        t.boxCount,
        t.quantityKg,
        t.referenceRatePerKg,
        t.farmerBilled,
        t.buyerBilled,
        t.seasonId,
        t.createdBy,
        t.createdAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
  });

  input.transactions.forEach((tx) => {
    lines.push(
      `INSERT INTO ledger_transactions (id, date, party_type, party_id, party_name, party_code, type, description, credit, debit, payment_mode, reference_id, season_id, created_by, created_at) VALUES (${[
        tx.id,
        tx.date,
        tx.partyType,
        tx.partyId,
        tx.partyName,
        tx.partyCode,
        tx.type,
        tx.description,
        tx.credit,
        tx.debit,
        tx.paymentMode,
        tx.referenceId ?? null,
        tx.seasonId,
        tx.createdBy,
        tx.createdAt,
      ]
        .map(sqlEscape)
        .join(', ')});`
    );
  });

  const blob = new Blob([lines.join('\n')], { type: 'application/sql;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface SqlForeignKeyViolation {
  table: string;
  rowid: number;
  parentTable: string;
  fkid: number;
}

export function querySqlForeignKeyViolations(db: Database): SqlForeignKeyViolation[] {
  const rows = queryToObjects<{
    table: string;
    rowid: number;
    parent: string;
    fkid: number;
  }>(db, 'PRAGMA foreign_key_check;');
  return rows.map((r) => ({
    table: String(r.table),
    rowid: Number(r.rowid) || 0,
    parentTable: String(r.parent),
    fkid: Number(r.fkid) || 0,
  }));
}

export function querySqlTableCounts(db: Database): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const item of MANDI_SQL_SCHEMA_CATALOG) {
    try {
      const [row] = queryToObjects<{ cnt: number }>(
        db,
        `SELECT COUNT(*) AS cnt FROM ${item.name};`
      );
      counts[item.name] = Number(row?.cnt) || 0;
    } catch {
      counts[item.name] = 0;
    }
  }
  return counts;
}

