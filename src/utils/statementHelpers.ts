import {
  Buyer,
  BuyerBill,
  Farmer,
  FarmerBill,
  InwardLot,
  LedgerTransaction,
  MandiPurchase,
} from '../types';
import { exportRowsToCsv } from './mandiAnalytics';

export interface StatementLedgerRow {
  id: string;
  date: string;
  type: string;
  description: string;
  paymentMode: string;
  credit: number;
  debit: number;
  runningBalance: number;
}

export function inDateRange(
  dateStr: string | undefined,
  fromDate?: string,
  toDate?: string
): boolean {
  if (!dateStr) return true;
  const d = dateStr.slice(0, 10);
  if (fromDate && d < fromDate) return false;
  if (toDate && d > toDate) return false;
  return true;
}

export function isBeforeFromDate(dateStr: string | undefined, fromDate?: string): boolean {
  if (!fromDate || !dateStr) return false;
  return dateStr.slice(0, 10) < fromDate;
}

export function formatPeriodLabel(
  fromDate?: string,
  toDate?: string,
  seasonName?: string
): string {
  if (fromDate && toDate) return `${fromDate} to ${toDate}`;
  if (fromDate) return `From ${fromDate} onwards`;
  if (toDate) return `Up to ${toDate}`;
  return seasonName ? `${seasonName} (Full Period)` : 'Full Statement to Date';
}

export interface FarmerStatementComputation {
  farmer: Farmer;
  billsInRange: FarmerBill[];
  lotsInRange: InwardLot[];
  openingBalance: number;
  hasPriorEntries: boolean;
  ledgerRows: StatementLedgerRow[];
  totalPeriodCredit: number;
  totalPeriodDebit: number;
  closingBalance: number; // > 0 => MST owes farmer, < 0 => farmer owes MST
  totalBoxes: number;
  totalKg: number;
  totalGross: number;
  totalDeductions: number;
  totalNetPatti: number;
  totalBillPaid: number;
  varietiesSummary: string;
}

export function computeFarmerStatementData(
  farmer: Farmer,
  allBills: FarmerBill[],
  allLots: InwardLot[],
  allTransactions: LedgerTransaction[],
  fromDate?: string,
  toDate?: string
): FarmerStatementComputation {
  const farmerBills = allBills
    .filter((b) => b.farmerId === farmer.id && inDateRange(b.date, fromDate, toDate))
    .sort((a, b) => a.date.localeCompare(b.date) || a.billNumber.localeCompare(b.billNumber));

  const lotsInRange = allLots
    .filter((l) => l.farmerId === farmer.id && inDateRange(l.date, fromDate, toDate))
    .sort((a, b) => a.date.localeCompare(b.date));

  const sortedTx = allTransactions
    .filter((t) => t.partyType === 'farmer' && t.partyId === farmer.id)
    .sort((a, b) => {
      const d = (a.date || '').localeCompare(b.date || '');
      if (d !== 0) return d;
      const c = (a.createdAt || '').localeCompare(b.createdAt || '');
      if (c !== 0) return c;
      return a.id.localeCompare(b.id);
    });

  let openingBalance = 0;
  let hasPriorEntries = false;
  for (const tx of sortedTx) {
    if (isBeforeFromDate(tx.date, fromDate)) {
      hasPriorEntries = true;
      openingBalance += (tx.credit || 0) - (tx.debit || 0);
    }
  }

  let running = openingBalance;
  let totalPeriodCredit = 0;
  let totalPeriodDebit = 0;
  const ledgerRows: StatementLedgerRow[] = [];

  for (const tx of sortedTx) {
    if (!inDateRange(tx.date, fromDate, toDate)) continue;
    const credit = tx.credit || 0;
    const debit = tx.debit || 0;
    running += credit - debit;
    totalPeriodCredit += credit;
    totalPeriodDebit += debit;
    ledgerRows.push({
      id: tx.id,
      date: tx.date,
      type: tx.type,
      description: tx.description,
      paymentMode: tx.paymentMode || '—',
      credit,
      debit,
      runningBalance: running,
    });
  }

  const closingBalance = running;

  const totalBoxes = farmerBills.reduce(
    (sum, b) => sum + b.items.reduce((s, i) => s + (i.boxCount || 0), 0),
    0
  );
  const totalKg = farmerBills.reduce((sum, b) => sum + (b.totalWeightKg || 0), 0);
  const totalGross = farmerBills.reduce((sum, b) => sum + (b.grossAmount || 0), 0);
  const totalDeductions = farmerBills.reduce((sum, b) => sum + (b.totalDeductions || 0), 0);
  const totalNetPatti = farmerBills.reduce((sum, b) => sum + (b.netPayable || 0), 0);
  const totalBillPaid = farmerBills.reduce((sum, b) => sum + (b.paidAmount || 0), 0);

  const varietySet = new Set<string>();
  for (const bill of farmerBills) {
    for (const item of bill.items) {
      if (item.variety) varietySet.add(item.variety);
    }
  }
  for (const lot of lotsInRange) {
    if (lot.variety) varietySet.add(lot.variety);
  }

  return {
    farmer,
    billsInRange: farmerBills,
    lotsInRange,
    openingBalance,
    hasPriorEntries,
    ledgerRows,
    totalPeriodCredit,
    totalPeriodDebit,
    closingBalance,
    totalBoxes,
    totalKg,
    totalGross,
    totalDeductions,
    totalNetPatti,
    totalBillPaid,
    varietiesSummary: varietySet.size > 0 ? Array.from(varietySet).join(', ') : '—',
  };
}

export interface BuyerStatementComputation {
  buyer: Buyer;
  billsInRange: BuyerBill[];
  purchasesInRange: MandiPurchase[];
  openingReceivable: number;
  hasPriorEntries: boolean;
  ledgerRows: StatementLedgerRow[];
  totalPeriodDebit: number; // Invoices billed & purchase payouts
  totalPeriodCredit: number; // Collections, advance deposits & mandi purchases
  closingReceivable: number; // > 0 => Buyer owes MST, < 0 => MST owes Partner Mandi / holds advance deposit
  totalBoxes: number;
  totalKg: number;
  totalSubTotal: number;
  totalAncillaryCharges: number; // loading + tatti + commission + other
  totalRcDeduction: number;
  totalNetInvoiced: number;
  totalCashPaidOnBills: number;
  totalPurchasedBoxes: number;
  totalPurchasedKg: number;
  totalPurchaseValue: number;
  totalPurchasePaid: number;
  varietiesSummary: string;
}

export function computeBuyerStatementData(
  buyer: Buyer,
  allBills: BuyerBill[],
  allTransactions: LedgerTransaction[],
  fromDate?: string,
  toDate?: string,
  allMandiPurchases: MandiPurchase[] = []
): BuyerStatementComputation {
  const buyerBills = allBills
    .filter((b) => b.buyerId === buyer.id && inDateRange(b.date, fromDate, toDate))
    .sort((a, b) => a.date.localeCompare(b.date) || a.invoiceNumber.localeCompare(b.invoiceNumber));

  const purchasesInRange = allMandiPurchases
    .filter((p) => p.supplierBuyerId === buyer.id && inDateRange(p.date, fromDate, toDate))
    .sort((a, b) => a.date.localeCompare(b.date) || a.purchaseNumber.localeCompare(b.purchaseNumber));

  const sortedTx = allTransactions
    .filter((t) => t.partyType === 'buyer' && t.partyId === buyer.id)
    .sort((a, b) => {
      const d = (a.date || '').localeCompare(b.date || '');
      if (d !== 0) return d;
      const c = (a.createdAt || '').localeCompare(b.createdAt || '');
      if (c !== 0) return c;
      return a.id.localeCompare(b.id);
    });

  let openingReceivable = 0;
  let hasPriorEntries = false;
  for (const tx of sortedTx) {
    if (isBeforeFromDate(tx.date, fromDate)) {
      hasPriorEntries = true;
      openingReceivable += (tx.debit || 0) - (tx.credit || 0);
    }
  }

  let running = openingReceivable;
  let totalPeriodDebit = 0;
  let totalPeriodCredit = 0;
  const ledgerRows: StatementLedgerRow[] = [];

  for (const tx of sortedTx) {
    if (!inDateRange(tx.date, fromDate, toDate)) continue;
    const debit = tx.debit || 0;
    const credit = tx.credit || 0;
    running += debit - credit;
    totalPeriodDebit += debit;
    totalPeriodCredit += credit;
    ledgerRows.push({
      id: tx.id,
      date: tx.date,
      type: tx.type,
      description: tx.description,
      paymentMode: tx.paymentMode || '—',
      credit,
      debit,
      runningBalance: running,
    });
  }

  const totalBoxes = buyerBills.reduce((sum, b) => sum + (b.totalBoxes || 0), 0);
  const totalKg = buyerBills.reduce((sum, b) => sum + (b.totalWeightKg || 0), 0);
  const totalSubTotal = buyerBills.reduce((sum, b) => sum + (b.subTotal || 0), 0);
  const totalAncillaryCharges = buyerBills.reduce(
    (sum, b) =>
      sum +
      (b.loadingCharge || 0) +
      (b.tattiCharge || 0) +
      (b.commissionAmount || 0) +
      (b.otherCharges || 0) +
      (b.apmcCessAmount || 0),
    0
  );
  const totalRcDeduction = buyerBills.reduce((sum, b) => sum + (b.rcDeduction || 0), 0);
  const totalNetInvoiced = buyerBills.reduce((sum, b) => sum + (b.netAmount || 0), 0);
  const totalCashPaidOnBills = buyerBills.reduce((sum, b) => sum + (b.cashPaid || 0), 0);

  const totalPurchasedBoxes = purchasesInRange.reduce((sum, p) => sum + (p.totalBoxes || 0), 0);
  const totalPurchasedKg = purchasesInRange.reduce((sum, p) => sum + (p.totalWeightKg || 0), 0);
  const totalPurchaseValue = purchasesInRange.reduce((sum, p) => sum + (p.netPurchaseAmount || 0), 0);
  const totalPurchasePaid = purchasesInRange.reduce((sum, p) => sum + (p.paidAmount || 0), 0);

  const varietySet = new Set<string>();
  for (const bill of buyerBills) {
    for (const item of bill.items) {
      if (item.variety) varietySet.add(item.variety);
    }
  }
  for (const p of purchasesInRange) {
    for (const item of p.items) {
      if (item.variety) varietySet.add(item.variety);
    }
  }

  return {
    buyer,
    billsInRange: buyerBills,
    purchasesInRange,
    openingReceivable,
    hasPriorEntries,
    ledgerRows,
    totalPeriodDebit,
    totalPeriodCredit,
    closingReceivable: running,
    totalBoxes,
    totalKg,
    totalSubTotal,
    totalAncillaryCharges,
    totalRcDeduction,
    totalNetInvoiced,
    totalCashPaidOnBills,
    totalPurchasedBoxes,
    totalPurchasedKg,
    totalPurchaseValue,
    totalPurchasePaid,
    varietiesSummary: varietySet.size > 0 ? Array.from(varietySet).join(', ') : '—',
  };
}

export function exportPartyStatementCsv(params: {
  partyType: 'farmer' | 'buyer';
  partyName: string;
  partyCode: string;
  openingBalance: number;
  hasPriorEntries: boolean;
  ledgerRows: StatementLedgerRow[];
  closingBalance: number;
  fromDate?: string;
  toDate?: string;
}): void {
  const headers = [
    'Date',
    'Party Code',
    'Party Name',
    'Role',
    'Entry Category',
    'Particulars',
    'Mode',
    params.partyType === 'farmer' ? 'Credit Patti (+) INR' : 'Billed Invoice Debit (+) INR',
    params.partyType === 'farmer'
      ? 'Debit Advance/Payout (-) INR'
      : 'Collection/Deposit Credit (-) INR',
    'Running Balance INR',
  ];

  const rows: (string | number)[][] = [];
  if (params.hasPriorEntries) {
    rows.push([
      params.fromDate || 'Opening',
      params.partyCode,
      params.partyName,
      params.partyType.toUpperCase(),
      'Opening Balance B/F',
      `Balance brought forward before ${params.fromDate}`,
      'System',
      '',
      '',
      Number(params.openingBalance.toFixed(2)),
    ]);
  }

  for (const r of params.ledgerRows) {
    rows.push([
      r.date,
      params.partyCode,
      params.partyName,
      params.partyType.toUpperCase(),
      r.type,
      r.description,
      r.paymentMode,
      params.partyType === 'farmer'
        ? r.credit > 0
          ? Number(r.credit.toFixed(2))
          : 0
        : r.debit > 0
        ? Number(r.debit.toFixed(2))
        : 0,
      params.partyType === 'farmer'
        ? r.debit > 0
          ? Number(r.debit.toFixed(2))
          : 0
        : r.credit > 0
        ? Number(r.credit.toFixed(2))
        : 0,
      Number(r.runningBalance.toFixed(2)),
    ]);
  }

  rows.push([
    params.toDate || 'Closing',
    params.partyCode,
    params.partyName,
    params.partyType.toUpperCase(),
    'Closing Position',
    params.partyType === 'farmer'
      ? params.closingBalance > 0.01
        ? 'MST Payable to Grower'
        : params.closingBalance < -0.01
        ? 'Recoverable from Grower'
        : 'Settled'
      : params.closingBalance > 0.01
      ? 'Net Receivable Due from Buyer'
      : params.closingBalance < -0.01
      ? 'Credit Balance on Account'
      : 'Settled',
    '—',
    '',
    '',
    Number(params.closingBalance.toFixed(2)),
  ]);

  const slug = `${params.partyType}-${params.partyCode}-${params.partyName}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  exportRowsToCsv(`mst-statement-${slug}.csv`, headers, rows);
}
