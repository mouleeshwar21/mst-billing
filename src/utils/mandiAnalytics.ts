import {
  Season,
  Farmer,
  Buyer,
  InwardLot,
  TollEntry,
  FarmerBill,
  BuyerBill,
  MandiPurchase,
  OwnVehicleExport,
  LedgerTransaction,
  ActivityLog,
  OperatorAccount,
} from '../types';

export function roundCurrency(value: number): number {
  const safe = Number.isFinite(value) ? value : 0;
  return Math.round(safe * 100) / 100;
}

export interface PipelineFlowMetrics {
  inwardLotCount: number;
  inwardArrivedCount: number;
  inwardBilledCount: number;
  inwardTotalKg: number;
  inwardTotalBoxes: number;
  tollEntryCount: number;
  tollCompletedCount: number;
  tollPendingWeightCount: number;
  tollTotalKg: number;
  tollFarmerBilledKg: number;
  tollBuyerBilledKg: number;
  farmerBillCount: number;
  farmerBilledKg: number;
  buyerBillCount: number;
  buyerDispatchedKg: number;
  buyerDispatchedBoxes: number;
  unbilledInwardKg: number;
  unbilledTollFarmerKg: number;
  unbilledTollBuyerKg: number;
  weightVarianceKg: number;
}

export interface VarietyAnalyticsRow {
  variety: string;
  inwardKg: number;
  inwardLots: number;
  tollKg: number;
  tollTrips: number;
  farmerBilledKg: number;
  farmerGrossTotal: number;
  avgFarmerEffectiveRate: number;
  buyerDispatchedKg: number;
  buyerBoxes: number;
  buyerGrossTotal: number;
  avgBuyerRate: number;
  estimatedSpread: number;
}

export interface VillageAnalyticsRow {
  village: string;
  farmerCount: number;
  lotCount: number;
  inwardKg: number;
  billedKg: number;
  netPayable: number;
  paidAmount: number;
  outstandingDue: number;
}

export interface BuyerLocationRow {
  location: string;
  buyerCount: number;
  invoiceCount: number;
  dispatchedKg: number;
  dispatchedBoxes: number;
  netInvoiced: number;
  collectedAmount: number;
  outstandingDue: number;
}

export interface FinancialTrialBalance {
  farmerGrossTotal: number;
  farmerDeductionsTotal: number;
  farmerUnloadingTotal: number;
  farmerRentTotal: number;
  farmerAdvanceDedTotal: number;
  farmerOtherDedTotal: number;
  farmerNetPayable: number;
  farmerPaidOnBills: number;
  farmerTotalCreditsLedger: number;
  farmerTotalDebitsLedger: number;
  farmerNetLedgerPosition: number; // +ve => MST owes farmers; -ve => farmers owe MST

  buyerSubTotal: number;
  buyerLoadingTotal: number;
  buyerOtherChargesTotal: number;
  buyerRcDeductionsTotal: number;
  buyerNetInvoiced: number;
  buyerCollectedOnBills: number;
  buyerTotalDebitsLedger: number;
  buyerTotalCreditsLedger: number;
  buyerNetLedgerPosition: number; // +ve => buyers owe MST; -ve => MST owes buyers

  paymentModeBreakdown: {
    mode: string;
    farmerPayouts: number;
    buyerCollections: number;
    netCashflow: number;
    txCount: number;
  }[];

  transactionTypeBreakdown: {
    type: LedgerTransaction['type'];
    count: number;
    creditTotal: number;
    debitTotal: number;
  }[];

  estimatedMandiCommissionAndCharges: number;
  netMandiWorkingCapital: number; // Buyer Receivable - Farmer Payable
}

export interface LedgerAuditIssue {
  id: string;
  severity: 'error' | 'warning';
  entityType: 'FarmerBill' | 'BuyerBill' | 'FarmerOpening' | 'BuyerOpening' | 'InwardLot' | 'TollEntry' | 'LedgerTransaction';
  entityId: string;
  label: string;
  description: string;
  expectedValue?: string;
  actualValue?: string;
}

export interface RelationalAuditResult {
  isHealthy: boolean;
  totalChecksPerformed: number;
  issueCount: number;
  errorCount: number;
  warningCount: number;
  issues: LedgerAuditIssue[];
}

export interface OperatorAnalyticsRow {
  operatorName: string;
  roleLabel: string;
  designation: string;
  farmerBillsCount: number;
  farmerBillsKg: number;
  farmerBillsNetValue: number;
  farmerBillsCounterPaid: number;
  buyerBillsCount: number;
  buyerBillsKg: number;
  buyerBillsNetValue: number;
  buyerBillsCounterCollected: number;
  tollEntriesCount: number;
  tollWeighedKg: number;
  handoversCompleted: number;
  ledgerTxsCount: number;
  ledgerVolumeRupees: number;
  auditEventsTotal: number;
  createEvents: number;
  updateEvents: number;
  paymentEvents: number;
  deleteEvents: number;
  printEvents: number;
  lastActiveAt: string;
}

export interface PartyRankingRow {
  id: string;
  code: string;
  name: string;
  subLabel: string;
  partyType: 'farmer' | 'buyer';
  billsCount: number;
  totalKg: number;
  totalValue: number;
  settledValue: number;
  netLedgerBalance: number;
}

export interface RelationalAnalyticsInput {
  farmers: Farmer[];
  buyers: Buyer[];
  inwardLots: InwardLot[];
  tollEntries: TollEntry[];
  farmerBills: FarmerBill[];
  buyerBills: BuyerBill[];
  transactions: LedgerTransaction[];
  activityLogs: ActivityLog[];
  operators: OperatorAccount[];
}

export function computePipelineFlow(input: RelationalAnalyticsInput): PipelineFlowMetrics {
  const { inwardLots, tollEntries, farmerBills, buyerBills } = input;

  const inwardArrived = inwardLots.filter((l) => l.status === 'Arrived');
  const inwardBilled = inwardLots.filter((l) => l.status === 'Billed');
  const inwardTotalKg = roundCurrency(inwardLots.reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0));
  const inwardTotalBoxes = inwardLots.reduce((s, l) => s + (Number(l.boxCount) || 0), 0);

  const tollCompleted = tollEntries.filter((t) => t.weighmentStatus !== 'Pending Final Weight');
  const tollPending = tollEntries.filter((t) => t.weighmentStatus === 'Pending Final Weight');
  const tollTotalKg = roundCurrency(tollEntries.reduce((s, t) => s + (Number(t.quantityKg) || 0), 0));
  const tollFarmerBilledKg = roundCurrency(
    tollEntries.filter((t) => t.farmerBilled).reduce((s, t) => s + (Number(t.quantityKg) || 0), 0)
  );
  const tollBuyerBilledKg = roundCurrency(
    tollEntries.filter((t) => t.buyerBilled).reduce((s, t) => s + (Number(t.quantityKg) || 0), 0)
  );

  const farmerBilledKg = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.totalWeightKg) || 0), 0));
  const buyerDispatchedKg = roundCurrency(buyerBills.reduce((s, b) => s + (Number(b.totalWeightKg) || 0), 0));
  const buyerDispatchedBoxes = buyerBills.reduce((s, b) => s + (Number(b.totalBoxes) || 0), 0);

  const unbilledInwardKg = roundCurrency(inwardArrived.reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0));
  const unbilledTollFarmerKg = roundCurrency(Math.max(0, tollTotalKg - tollFarmerBilledKg));
  const unbilledTollBuyerKg = roundCurrency(Math.max(0, tollTotalKg - tollBuyerBilledKg));

  return {
    inwardLotCount: inwardLots.length,
    inwardArrivedCount: inwardArrived.length,
    inwardBilledCount: inwardBilled.length,
    inwardTotalKg,
    inwardTotalBoxes,
    tollEntryCount: tollEntries.length,
    tollCompletedCount: tollCompleted.length,
    tollPendingWeightCount: tollPending.length,
    tollTotalKg,
    tollFarmerBilledKg,
    tollBuyerBilledKg,
    farmerBillCount: farmerBills.length,
    farmerBilledKg,
    buyerBillCount: buyerBills.length,
    buyerDispatchedKg,
    buyerDispatchedBoxes,
    unbilledInwardKg,
    unbilledTollFarmerKg,
    unbilledTollBuyerKg,
    weightVarianceKg: roundCurrency(buyerDispatchedKg - farmerBilledKg),
  };
}

export function computeVarietyAnalytics(input: RelationalAnalyticsInput): VarietyAnalyticsRow[] {
  const map = new Map<string, VarietyAnalyticsRow>();

  const ensure = (rawName: string): VarietyAnalyticsRow => {
    const variety = (rawName || 'Unspecified').trim();
    const existing = map.get(variety);
    if (existing) return existing;
    const row: VarietyAnalyticsRow = {
      variety,
      inwardKg: 0,
      inwardLots: 0,
      tollKg: 0,
      tollTrips: 0,
      farmerBilledKg: 0,
      farmerGrossTotal: 0,
      avgFarmerEffectiveRate: 0,
      buyerDispatchedKg: 0,
      buyerBoxes: 0,
      buyerGrossTotal: 0,
      avgBuyerRate: 0,
      estimatedSpread: 0,
    };
    map.set(variety, row);
    return row;
  };

  input.inwardLots.forEach((lot) => {
    const r = ensure(lot.variety);
    r.inwardLots += 1;
    r.inwardKg = roundCurrency(r.inwardKg + (Number(lot.totalWeightKg) || 0));
  });

  input.tollEntries.forEach((t) => {
    const r = ensure(t.variety);
    r.tollTrips += 1;
    r.tollKg = roundCurrency(r.tollKg + (Number(t.quantityKg) || 0));
  });

  input.farmerBills.forEach((fb) => {
    fb.items.forEach((item) => {
      const r = ensure(item.variety);
      r.farmerBilledKg = roundCurrency(r.farmerBilledKg + (Number(item.quantityKg) || 0));
      r.farmerGrossTotal = roundCurrency(r.farmerGrossTotal + (Number(item.grossAmount) || 0));
    });
  });

  input.buyerBills.forEach((bb) => {
    bb.items.forEach((item) => {
      const r = ensure(item.variety);
      r.buyerDispatchedKg = roundCurrency(r.buyerDispatchedKg + (Number(item.totalWeightKg) || 0));
      r.buyerBoxes += Number(item.boxCount) || 0;
      r.buyerGrossTotal = roundCurrency(r.buyerGrossTotal + (Number(item.amount) || 0));
    });
  });

  const rows = Array.from(map.values()).map((r) => ({
    ...r,
    avgFarmerEffectiveRate:
      r.farmerBilledKg > 0 ? roundCurrency(r.farmerGrossTotal / r.farmerBilledKg) : 0,
    avgBuyerRate:
      r.buyerDispatchedKg > 0 ? roundCurrency(r.buyerGrossTotal / r.buyerDispatchedKg) : 0,
    estimatedSpread: roundCurrency(r.buyerGrossTotal - r.farmerGrossTotal),
  }));

  return rows.sort(
    (a, b) =>
      b.buyerDispatchedKg +
      b.farmerBilledKg +
      b.inwardKg -
      (a.buyerDispatchedKg + a.farmerBilledKg + a.inwardKg)
  );
}

export function computeVillageAnalytics(input: RelationalAnalyticsInput): VillageAnalyticsRow[] {
  const farmerVillageMap = new Map<string, string>();
  input.farmers.forEach((f) => {
    farmerVillageMap.set(f.id, (f.village || 'Srinivasapur').trim());
  });

  const map = new Map<string, VillageAnalyticsRow & { farmerIds: Set<string> }>();
  const ensure = (villageName: string) => {
    const v = (villageName || 'Srinivasapur').trim();
    const existing = map.get(v);
    if (existing) return existing;
    const row = {
      village: v,
      farmerCount: 0,
      lotCount: 0,
      inwardKg: 0,
      billedKg: 0,
      netPayable: 0,
      paidAmount: 0,
      outstandingDue: 0,
      farmerIds: new Set<string>(),
    };
    map.set(v, row);
    return row;
  };

  input.farmers.forEach((f) => {
    const r = ensure(f.village);
    r.farmerIds.add(f.id);
  });

  input.inwardLots.forEach((l) => {
    const v = farmerVillageMap.get(l.farmerId) || l.village || 'Srinivasapur';
    const r = ensure(v);
    r.lotCount += 1;
    r.inwardKg = roundCurrency(r.inwardKg + (Number(l.totalWeightKg) || 0));
  });

  input.farmerBills.forEach((fb) => {
    const v = farmerVillageMap.get(fb.farmerId) || fb.village || 'Srinivasapur';
    const r = ensure(v);
    r.billedKg = roundCurrency(r.billedKg + (Number(fb.totalWeightKg) || 0));
    r.netPayable = roundCurrency(r.netPayable + (Number(fb.netPayable) || 0));
    r.paidAmount = roundCurrency(r.paidAmount + (Number(fb.paidAmount) || 0));
  });

  // Compute true outstanding net ledger balance per village
  const farmerNetById = new Map<string, number>();
  input.transactions
    .filter((t) => t.partyType === 'farmer')
    .forEach((t) => {
      const prev = farmerNetById.get(t.partyId) || 0;
      farmerNetById.set(t.partyId, roundCurrency(prev + (Number(t.credit) || 0) - (Number(t.debit) || 0)));
    });

  farmerNetById.forEach((netBal, farmerId) => {
    const v = farmerVillageMap.get(farmerId);
    if (!v) return;
    const r = ensure(v);
    r.outstandingDue = roundCurrency(r.outstandingDue + netBal);
  });

  return Array.from(map.values())
    .map(({ farmerIds, ...rest }) => ({
      ...rest,
      farmerCount: farmerIds.size,
    }))
    .sort((a, b) => b.netPayable - a.netPayable || b.inwardKg - a.inwardKg);
}

export function computeBuyerLocationAnalytics(input: RelationalAnalyticsInput): BuyerLocationRow[] {
  const buyerLocMap = new Map<string, string>();
  input.buyers.forEach((b) => {
    buyerLocMap.set(b.id, (b.location || 'APMC Market').trim());
  });

  const map = new Map<string, BuyerLocationRow & { buyerIds: Set<string> }>();
  const ensure = (locName: string) => {
    const loc = (locName || 'APMC Market').trim();
    const existing = map.get(loc);
    if (existing) return existing;
    const row = {
      location: loc,
      buyerCount: 0,
      invoiceCount: 0,
      dispatchedKg: 0,
      dispatchedBoxes: 0,
      netInvoiced: 0,
      collectedAmount: 0,
      outstandingDue: 0,
      buyerIds: new Set<string>(),
    };
    map.set(loc, row);
    return row;
  };

  input.buyers.forEach((b) => {
    ensure(b.location).buyerIds.add(b.id);
  });

  input.buyerBills.forEach((bb) => {
    const loc = buyerLocMap.get(bb.buyerId) || bb.location || 'APMC Market';
    const r = ensure(loc);
    r.invoiceCount += 1;
    r.dispatchedKg = roundCurrency(r.dispatchedKg + (Number(bb.totalWeightKg) || 0));
    r.dispatchedBoxes += Number(bb.totalBoxes) || 0;
    r.netInvoiced = roundCurrency(r.netInvoiced + (Number(bb.netAmount) || 0));
    r.collectedAmount = roundCurrency(r.collectedAmount + (Number(bb.cashPaid) || 0));
  });

  const buyerNetById = new Map<string, number>();
  input.transactions
    .filter((t) => t.partyType === 'buyer')
    .forEach((t) => {
      const prev = buyerNetById.get(t.partyId) || 0;
      buyerNetById.set(t.partyId, roundCurrency(prev + (Number(t.debit) || 0) - (Number(t.credit) || 0)));
    });

  buyerNetById.forEach((netDue, buyerId) => {
    const loc = buyerLocMap.get(buyerId);
    if (!loc) return;
    const r = ensure(loc);
    r.outstandingDue = roundCurrency(r.outstandingDue + netDue);
  });

  return Array.from(map.values())
    .map(({ buyerIds, ...rest }) => ({
      ...rest,
      buyerCount: buyerIds.size,
    }))
    .sort((a, b) => b.netInvoiced - a.netInvoiced || b.dispatchedKg - a.dispatchedKg);
}

export function computeFinancialTrialBalance(input: RelationalAnalyticsInput): FinancialTrialBalance {
  const { farmerBills, buyerBills, transactions } = input;

  const farmerGrossTotal = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.grossAmount) || 0), 0));
  const farmerDeductionsTotal = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.totalDeductions) || 0), 0));
  const farmerUnloadingTotal = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.unloadingDeduction) || 0), 0));
  const farmerRentTotal = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.vehicleRentDeduction) || 0), 0));
  const farmerAdvanceDedTotal = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.advanceDeduction) || 0), 0));
  const farmerOtherDedTotal = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.otherExpenditure) || 0), 0));
  const farmerNetPayable = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.netPayable) || 0), 0));
  const farmerPaidOnBills = roundCurrency(farmerBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0));

  const farmerTxs = transactions.filter((t) => t.partyType === 'farmer');
  const farmerTotalCreditsLedger = roundCurrency(farmerTxs.reduce((s, t) => s + (Number(t.credit) || 0), 0));
  const farmerTotalDebitsLedger = roundCurrency(farmerTxs.reduce((s, t) => s + (Number(t.debit) || 0), 0));
  const farmerNetLedgerPosition = roundCurrency(farmerTotalCreditsLedger - farmerTotalDebitsLedger);

  const buyerSubTotal = roundCurrency(buyerBills.reduce((s, b) => s + (Number(b.subTotal) || 0), 0));
  const buyerLoadingTotal = roundCurrency(buyerBills.reduce((s, b) => s + (Number(b.loadingCharge) || 0), 0));
  const buyerOtherChargesTotal = roundCurrency(buyerBills.reduce((s, b) => s + (Number(b.otherCharges) || 0), 0));
  const buyerRcDeductionsTotal = roundCurrency(buyerBills.reduce((s, b) => s + (Number(b.rcDeduction) || 0), 0));
  const buyerNetInvoiced = roundCurrency(buyerBills.reduce((s, b) => s + (Number(b.netAmount) || 0), 0));
  const buyerCollectedOnBills = roundCurrency(buyerBills.reduce((s, b) => s + (Number(b.cashPaid) || 0), 0));

  const buyerTxs = transactions.filter((t) => t.partyType === 'buyer');
  const buyerTotalDebitsLedger = roundCurrency(buyerTxs.reduce((s, t) => s + (Number(t.debit) || 0), 0));
  const buyerTotalCreditsLedger = roundCurrency(buyerTxs.reduce((s, t) => s + (Number(t.credit) || 0), 0));
  const buyerNetLedgerPosition = roundCurrency(buyerTotalDebitsLedger - buyerTotalCreditsLedger);

  // Payment mode cashflow breakdown (real money movement: payouts, collections, advances, deposits)
  const modeMap = new Map<
    string,
    { mode: string; farmerPayouts: number; buyerCollections: number; netCashflow: number; txCount: number }
  >();

  transactions.forEach((t) => {
    const mode = (t.paymentMode || 'Other').trim();
    if (mode === 'Bill' || mode === 'Invoice' || mode === 'Opening' || mode === 'Contra') return;

    const existing = modeMap.get(mode) || {
      mode,
      farmerPayouts: 0,
      buyerCollections: 0,
      netCashflow: 0,
      txCount: 0,
    };
    existing.txCount += 1;

    if (t.partyType === 'farmer' && (t.type === 'Farmer Payout' || t.type === 'Harvest Advance')) {
      existing.farmerPayouts = roundCurrency(existing.farmerPayouts + (Number(t.debit) || 0));
    } else if (t.partyType === 'buyer' && (t.type === 'Buyer Collection' || t.type === 'Advance Deposit')) {
      existing.buyerCollections = roundCurrency(existing.buyerCollections + (Number(t.credit) || 0));
    } else if (t.partyType === 'farmer' && t.type === 'Adjustment') {
      existing.buyerCollections = roundCurrency(existing.buyerCollections + (Number(t.credit) || 0));
      existing.farmerPayouts = roundCurrency(existing.farmerPayouts + (Number(t.debit) || 0));
    }

    existing.netCashflow = roundCurrency(existing.buyerCollections - existing.farmerPayouts);
    modeMap.set(mode, existing);
  });

  // Transaction type breakdown
  const typeMap = new Map<
    LedgerTransaction['type'],
    { type: LedgerTransaction['type']; count: number; creditTotal: number; debitTotal: number }
  >();
  transactions.forEach((t) => {
    const existing = typeMap.get(t.type) || {
      type: t.type,
      count: 0,
      creditTotal: 0,
      debitTotal: 0,
    };
    existing.count += 1;
    existing.creditTotal = roundCurrency(existing.creditTotal + (Number(t.credit) || 0));
    existing.debitTotal = roundCurrency(existing.debitTotal + (Number(t.debit) || 0));
    typeMap.set(t.type, existing);
  });

  // Estimated 10% Patti commission + net billing margin
  const estimatedMandiCommissionAndCharges = roundCurrency(
    buyerNetInvoiced - farmerNetPayable
  );
  const netMandiWorkingCapital = roundCurrency(buyerNetLedgerPosition - farmerNetLedgerPosition);

  return {
    farmerGrossTotal,
    farmerDeductionsTotal,
    farmerUnloadingTotal,
    farmerRentTotal,
    farmerAdvanceDedTotal,
    farmerOtherDedTotal,
    farmerNetPayable,
    farmerPaidOnBills,
    farmerTotalCreditsLedger,
    farmerTotalDebitsLedger,
    farmerNetLedgerPosition,
    buyerSubTotal,
    buyerLoadingTotal,
    buyerOtherChargesTotal,
    buyerRcDeductionsTotal,
    buyerNetInvoiced,
    buyerCollectedOnBills,
    buyerTotalDebitsLedger,
    buyerTotalCreditsLedger,
    buyerNetLedgerPosition,
    paymentModeBreakdown: Array.from(modeMap.values()).sort(
      (a, b) => b.buyerCollections + b.farmerPayouts - (a.buyerCollections + a.farmerPayouts)
    ),
    transactionTypeBreakdown: Array.from(typeMap.values()).sort((a, b) => b.count - a.count),
    estimatedMandiCommissionAndCharges,
    netMandiWorkingCapital,
  };
}

export function computeRelationalAudit(input: RelationalAnalyticsInput): RelationalAuditResult {
  const { farmers, buyers, inwardLots, tollEntries, farmerBills, buyerBills, transactions } = input;
  const issues: LedgerAuditIssue[] = [];
  let totalChecksPerformed = 0;

  const farmerMap = new Map(farmers.map((f) => [f.id, f]));
  const buyerMap = new Map(buyers.map((b) => [b.id, b]));
  const inwardLotMap = new Map(inwardLots.map((l) => [l.id, l]));
  const tollMap = new Map(tollEntries.map((t) => [t.id, t]));
  const farmerBillMap = new Map(farmerBills.map((b) => [b.id, b]));
  const buyerBillMap = new Map(buyerBills.map((b) => [b.id, b]));

  // 1. Verify Farmer Bills -> Farmer FK & Ledger Credit/Payout Consistency
  farmerBills.forEach((fb) => {
    totalChecksPerformed += 1;
    if (!farmerMap.has(fb.farmerId)) {
      issues.push({
        id: `AUD-FB-FK-${fb.id}`,
        severity: 'error',
        entityType: 'FarmerBill',
        entityId: fb.id,
        label: fb.billNumber,
        description: `Missing farmer master record (${fb.farmerName}) for Patti ${fb.billNumber}`,
      });
    }

    totalChecksPerformed += 1;
    const expectedBalance = roundCurrency(Math.max(0, fb.netPayable - fb.paidAmount));
    if (Math.abs(roundCurrency(fb.balanceAmount) - expectedBalance) > 0.5) {
      issues.push({
        id: `AUD-FB-MATH-${fb.id}`,
        severity: 'error',
        entityType: 'FarmerBill',
        entityId: fb.id,
        label: fb.billNumber,
        description: `Bill arithmetic balance mismatch on ${fb.billNumber}`,
        expectedValue: `₹${expectedBalance}`,
        actualValue: `₹${fb.balanceAmount}`,
      });
    }

    totalChecksPerformed += 1;
    const creditTx = transactions.find(
      (t) =>
        t.id === `TX-FB-${fb.id}` ||
        (t.partyType === 'farmer' && t.type === 'Crop Credit (Patti)' && t.referenceId === fb.id)
    );
    if (!creditTx) {
      issues.push({
        id: `AUD-FB-TXMISSING-${fb.id}`,
        severity: 'error',
        entityType: 'FarmerBill',
        entityId: fb.id,
        label: fb.billNumber,
        description: `Missing Crop Credit ledger entry for Patti ${fb.billNumber}`,
        expectedValue: `Cr ₹${fb.netPayable}`,
        actualValue: 'Missing',
      });
    } else if (Math.abs(creditTx.credit - fb.netPayable) > 0.5) {
      issues.push({
        id: `AUD-FB-TXAMT-${fb.id}`,
        severity: 'error',
        entityType: 'FarmerBill',
        entityId: fb.id,
        label: fb.billNumber,
        description: `Ledger Crop Credit amount differs from Patti ${fb.billNumber} net payable`,
        expectedValue: `₹${fb.netPayable}`,
        actualValue: `₹${creditTx.credit}`,
      });
    }
  });

  // 2. Verify Buyer Bills -> Buyer FK & Ledger Debit/Collection Consistency
  buyerBills.forEach((bb) => {
    totalChecksPerformed += 1;
    if (!buyerMap.has(bb.buyerId)) {
      issues.push({
        id: `AUD-BB-FK-${bb.id}`,
        severity: 'error',
        entityType: 'BuyerBill',
        entityId: bb.id,
        label: bb.invoiceNumber,
        description: `Missing buyer master record (${bb.buyerName}) for Invoice ${bb.invoiceNumber}`,
      });
    }

    totalChecksPerformed += 1;
    const expectedDue = roundCurrency(Math.max(0, bb.netAmount - bb.cashPaid));
    if (Math.abs(roundCurrency(bb.balanceDue) - expectedDue) > 0.5) {
      issues.push({
        id: `AUD-BB-MATH-${bb.id}`,
        severity: 'error',
        entityType: 'BuyerBill',
        entityId: bb.id,
        label: bb.invoiceNumber,
        description: `Invoice arithmetic due mismatch on ${bb.invoiceNumber}`,
        expectedValue: `₹${expectedDue}`,
        actualValue: `₹${bb.balanceDue}`,
      });
    }

    totalChecksPerformed += 1;
    const invTx = transactions.find(
      (t) =>
        t.id === `TX-BB-${bb.id}` ||
        (t.partyType === 'buyer' && t.type === 'Dispatch Invoice' && t.referenceId === bb.id)
    );
    if (!invTx) {
      issues.push({
        id: `AUD-BB-TXMISSING-${bb.id}`,
        severity: 'error',
        entityType: 'BuyerBill',
        entityId: bb.id,
        label: bb.invoiceNumber,
        description: `Missing Dispatch Invoice ledger entry for ${bb.invoiceNumber}`,
        expectedValue: `Dr ₹${bb.netAmount}`,
        actualValue: 'Missing',
      });
    } else if (Math.abs(invTx.debit - bb.netAmount) > 0.5) {
      issues.push({
        id: `AUD-BB-TXAMT-${bb.id}`,
        severity: 'error',
        entityType: 'BuyerBill',
        entityId: bb.id,
        label: bb.invoiceNumber,
        description: `Ledger Dispatch Invoice debit differs from ${bb.invoiceNumber} net amount`,
        expectedValue: `₹${bb.netAmount}`,
        actualValue: `₹${invTx.debit}`,
      });
    }
  });

  // 3. Verify Farmer Old Balances & Opening Advances vs Ledger Entries
  farmers.forEach((f) => {
    totalChecksPerformed += 1;
    if (f.oldBalance > 0) {
      const hasOldBalTx = transactions.some(
        (t) =>
          t.partyType === 'farmer' &&
          t.partyId === f.id &&
          t.type === 'Old Balance' &&
          Math.abs(t.debit - f.oldBalance) <= 0.5
      );
      if (!hasOldBalTx) {
        issues.push({
          id: `AUD-F-OLDBAL-${f.id}`,
          severity: 'warning',
          entityType: 'FarmerOpening',
          entityId: f.id,
          label: `${f.name} (${f.accountNumber})`,
          description: 'Farmer Old Balance is not synced with an Old Balance ledger transaction',
          expectedValue: `Dr ₹${f.oldBalance}`,
          actualValue: 'Out of Sync',
        });
      }
    }

    totalChecksPerformed += 1;
    if (f.advanceGiven > 0) {
      const hasAdvTx = transactions.some(
        (t) =>
          t.partyType === 'farmer' &&
          t.partyId === f.id &&
          t.type === 'Harvest Advance' &&
          Math.abs(t.debit - f.advanceGiven) <= 0.5
      );
      if (!hasAdvTx) {
        issues.push({
          id: `AUD-F-ADV-${f.id}`,
          severity: 'warning',
          entityType: 'FarmerOpening',
          entityId: f.id,
          label: `${f.name} (${f.accountNumber})`,
          description: 'Farmer Harvest Advance is not synced with a Harvest Advance ledger entry',
          expectedValue: `Dr ₹${f.advanceGiven}`,
          actualValue: 'Out of Sync',
        });
      }
    }
  });

  // 4. Verify Buyer Opening Deposits vs Ledger Entries
  buyers.forEach((b) => {
    totalChecksPerformed += 1;
    if (b.openingDeposit > 0) {
      const hasOpenDep = transactions.some(
        (t) =>
          t.partyType === 'buyer' &&
          t.partyId === b.id &&
          t.type === 'Advance Deposit' &&
          Math.abs(t.credit - b.openingDeposit) <= 0.5
      );
      if (!hasOpenDep) {
        issues.push({
          id: `AUD-B-DEP-${b.id}`,
          severity: 'warning',
          entityType: 'BuyerOpening',
          entityId: b.id,
          label: `${b.name} (${b.buyerCode})`,
          description: 'Buyer Opening Deposit is not synced with an Advance Deposit ledger entry',
          expectedValue: `Cr ₹${b.openingDeposit}`,
          actualValue: 'Out of Sync',
        });
      }
    }
  });

  // 5. Verify InwardLot & TollEntry bidirectional links to Bills
  inwardLots.forEach((lot) => {
    totalChecksPerformed += 1;
    if (lot.status === 'Billed' && lot.linkedBillId && !farmerBillMap.has(lot.linkedBillId)) {
      issues.push({
        id: `AUD-LOT-STALE-${lot.id}`,
        severity: 'warning',
        entityType: 'InwardLot',
        entityId: lot.id,
        label: `Lot #${lot.lotNumber}`,
        description: `Lot #${lot.lotNumber} is marked Billed against missing Farmer Bill (${lot.linkedBillId})`,
      });
    }
    const masterFarmer = farmerMap.get(lot.farmerId);
    if (
      masterFarmer &&
      (lot.farmerName !== masterFarmer.name || lot.accountNumber !== masterFarmer.accountNumber)
    ) {
      issues.push({
        id: `AUD-LOT-PARTYDRIFT-${lot.id}`,
        severity: 'warning',
        entityType: 'InwardLot',
        entityId: lot.id,
        label: `Lot #${lot.lotNumber}`,
        description: `Lot #${lot.lotNumber} party info (${lot.farmerName}) differs from master farmer (${masterFarmer.name})`,
      });
    }
  });

  farmerBills.forEach((fb) => {
    totalChecksPerformed += 1;
    (fb.linkedLotIds || []).forEach((lotId) => {
      const lot = inwardLotMap.get(lotId);
      if (lot && (lot.status !== 'Billed' || lot.linkedBillId !== fb.id)) {
        issues.push({
          id: `AUD-FB-LOT-DESYNC-${fb.id}-${lotId}`,
          severity: 'warning',
          entityType: 'InwardLot',
          entityId: lot.id,
          label: `Lot #${lot.lotNumber}`,
          description: `Lot #${lot.lotNumber} is linked to Patti ${fb.billNumber} but not marked Billed against it`,
        });
      }
    });
    (fb.linkedTollIds || []).forEach((tollId) => {
      const toll = tollMap.get(tollId);
      if (toll && (!toll.farmerBilled || toll.linkedFarmerBillId !== fb.id)) {
        issues.push({
          id: `AUD-FB-TOLL-DESYNC-${fb.id}-${tollId}`,
          severity: 'warning',
          entityType: 'TollEntry',
          entityId: toll.id,
          label: `Toll #${toll.tollNumber}`,
          description: `Toll #${toll.tollNumber} is linked to Patti ${fb.billNumber} but farmerBilled flag is out of sync`,
        });
      }
    });
    const masterFarmer = farmerMap.get(fb.farmerId);
    if (
      masterFarmer &&
      (fb.farmerName !== masterFarmer.name || fb.accountNumber !== masterFarmer.accountNumber)
    ) {
      issues.push({
        id: `AUD-FB-PARTYDRIFT-${fb.id}`,
        severity: 'warning',
        entityType: 'FarmerBill',
        entityId: fb.id,
        label: fb.billNumber,
        description: `Patti ${fb.billNumber} farmer info (${fb.farmerName}) differs from master farmer (${masterFarmer.name})`,
      });
    }
  });

  buyerBills.forEach((bb) => {
    totalChecksPerformed += 1;
    (bb.linkedTollIds || []).forEach((tollId) => {
      const toll = tollMap.get(tollId);
      if (toll && (!toll.buyerBilled || toll.linkedBuyerBillId !== bb.id)) {
        issues.push({
          id: `AUD-BB-TOLL-DESYNC-${bb.id}-${tollId}`,
          severity: 'warning',
          entityType: 'TollEntry',
          entityId: toll.id,
          label: `Toll #${toll.tollNumber}`,
          description: `Toll #${toll.tollNumber} is linked to Invoice ${bb.invoiceNumber} but buyerBilled flag is out of sync`,
        });
      }
    });
    const masterBuyer = buyerMap.get(bb.buyerId);
    if (
      masterBuyer &&
      (bb.buyerName !== masterBuyer.name || bb.buyerCode !== masterBuyer.buyerCode)
    ) {
      issues.push({
        id: `AUD-BB-PARTYDRIFT-${bb.id}`,
        severity: 'warning',
        entityType: 'BuyerBill',
        entityId: bb.id,
        label: bb.invoiceNumber,
        description: `Invoice ${bb.invoiceNumber} buyer info (${bb.buyerName}) differs from master buyer (${masterBuyer.name})`,
      });
    }
  });

  tollEntries.forEach((toll) => {
    totalChecksPerformed += 1;
    if (toll.lotId && !inwardLotMap.has(toll.lotId)) {
      issues.push({
        id: `AUD-TOLL-LOT-${toll.id}`,
        severity: 'warning',
        entityType: 'TollEntry',
        entityId: toll.id,
        label: `Toll #${toll.tollNumber}`,
        description: `Toll #${toll.tollNumber} references deleted/split Gate Lot (${toll.lotId})`,
      });
    }
    if (toll.farmerBilled && toll.linkedFarmerBillId && !farmerBillMap.has(toll.linkedFarmerBillId)) {
      issues.push({
        id: `AUD-TOLL-FB-${toll.id}`,
        severity: 'warning',
        entityType: 'TollEntry',
        entityId: toll.id,
        label: `Toll #${toll.tollNumber}`,
        description: `Toll #${toll.tollNumber} references deleted Farmer Bill (${toll.linkedFarmerBillId})`,
      });
    }
    if (toll.buyerBilled && toll.linkedBuyerBillId && !buyerBillMap.has(toll.linkedBuyerBillId)) {
      issues.push({
        id: `AUD-TOLL-BB-${toll.id}`,
        severity: 'warning',
        entityType: 'TollEntry',
        entityId: toll.id,
        label: `Toll #${toll.tollNumber}`,
        description: `Toll #${toll.tollNumber} references deleted Buyer Invoice (${toll.linkedBuyerBillId})`,
      });
    }
    const masterFarmer = farmerMap.get(toll.farmerId);
    const masterBuyer = buyerMap.get(toll.buyerId);
    if (
      (masterFarmer &&
        (toll.farmerName !== masterFarmer.name ||
          toll.farmerAccountNumber !== masterFarmer.accountNumber)) ||
      (masterBuyer &&
        (toll.buyerName !== masterBuyer.name || toll.buyerCode !== masterBuyer.buyerCode))
    ) {
      issues.push({
        id: `AUD-TOLL-PARTYDRIFT-${toll.id}`,
        severity: 'warning',
        entityType: 'TollEntry',
        entityId: toll.id,
        label: `Toll #${toll.tollNumber}`,
        description: `Toll #${toll.tollNumber} party details differ from updated master farmer/buyer record`,
      });
    }
  });

  // 6. Check orphan LedgerTransactions & party name/code drift
  transactions.forEach((tx) => {
    totalChecksPerformed += 1;
    if (tx.partyType === 'farmer') {
      const f = farmerMap.get(tx.partyId);
      if (!f) {
        issues.push({
          id: `AUD-TX-ORPHAN-${tx.id}`,
          severity: 'warning',
          entityType: 'LedgerTransaction',
          entityId: tx.id,
          label: tx.id,
          description: `Orphan Farmer ledger entry (${tx.type}) for deleted farmer "${tx.partyName}"`,
        });
      } else if (tx.partyName !== f.name || tx.partyCode !== f.accountNumber) {
        issues.push({
          id: `AUD-TX-PARTYDRIFT-${tx.id}`,
          severity: 'warning',
          entityType: 'LedgerTransaction',
          entityId: tx.id,
          label: tx.id,
          description: `Farmer ledger entry (${tx.type}) shows "${tx.partyName}" instead of "${f.name}"`,
        });
      }
    } else if (tx.partyType === 'buyer') {
      const b = buyerMap.get(tx.partyId);
      if (!b) {
        issues.push({
          id: `AUD-TX-ORPHAN-${tx.id}`,
          severity: 'warning',
          entityType: 'LedgerTransaction',
          entityId: tx.id,
          label: tx.id,
          description: `Orphan Buyer ledger entry (${tx.type}) for deleted buyer "${tx.partyName}"`,
        });
      } else if (tx.partyName !== b.name || tx.partyCode !== b.buyerCode) {
        issues.push({
          id: `AUD-TX-PARTYDRIFT-${tx.id}`,
          severity: 'warning',
          entityType: 'LedgerTransaction',
          entityId: tx.id,
          label: tx.id,
          description: `Buyer ledger entry (${tx.type}) shows "${tx.partyName}" instead of "${b.name}"`,
        });
      }
    }
  });

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.filter((i) => i.severity === 'warning').length;

  return {
    isHealthy: issues.length === 0,
    totalChecksPerformed,
    issueCount: issues.length,
    errorCount,
    warningCount,
    issues,
  };
}

export function computeCrossOperatorAnalytics(
  input: RelationalAnalyticsInput
): OperatorAnalyticsRow[] {
  const { operators, farmerBills, buyerBills, tollEntries, transactions, activityLogs } = input;
  const map = new Map<string, OperatorAnalyticsRow>();

  const isSystemFallbackName = (rawName?: string): boolean => {
    const clean = (rawName || '').trim().toLowerCase();
    if (!clean) return true;
    if ((clean === 'mst' || clean === 'system') && !operators.some((op) => op.name.toLowerCase() === clean)) {
      return true;
    }
    return false;
  };

  const ensureOperator = (rawName: string): OperatorAnalyticsRow => {
    const cleanName = (rawName || 'MST').trim();
    const existing = map.get(cleanName);
    if (existing) return existing;

    const matchedOp = operators.find(
      (op) => op.name.toLowerCase() === cleanName.toLowerCase()
    );
    const row: OperatorAnalyticsRow = {
      operatorName: matchedOp?.name || cleanName,
      roleLabel: matchedOp?.isSuperAdmin
        ? 'Super Admin'
        : matchedOp?.role === 'owner'
        ? 'Co Prop'
        : 'Operator',
      designation: matchedOp?.designation || 'Mandi Operator',
      farmerBillsCount: 0,
      farmerBillsKg: 0,
      farmerBillsNetValue: 0,
      farmerBillsCounterPaid: 0,
      buyerBillsCount: 0,
      buyerBillsKg: 0,
      buyerBillsNetValue: 0,
      buyerBillsCounterCollected: 0,
      tollEntriesCount: 0,
      tollWeighedKg: 0,
      handoversCompleted: 0,
      ledgerTxsCount: 0,
      ledgerVolumeRupees: 0,
      auditEventsTotal: 0,
      createEvents: 0,
      updateEvents: 0,
      paymentEvents: 0,
      deleteEvents: 0,
      printEvents: 0,
      lastActiveAt: '',
    };
    map.set(cleanName, row);
    return row;
  };

  // Seed with all registered operators so everyone appears in scorecard
  operators.forEach((op) => ensureOperator(op.name));

  const touchLastActive = (row: OperatorAnalyticsRow, iso?: string) => {
    if (!iso) return;
    if (!row.lastActiveAt || iso > row.lastActiveAt) {
      row.lastActiveAt = iso;
    }
  };

  farmerBills.forEach((fb) => {
    if (!isSystemFallbackName(fb.createdBy)) {
      const creator = ensureOperator(fb.createdBy);
      creator.farmerBillsCount += 1;
      creator.farmerBillsKg = roundCurrency(creator.farmerBillsKg + (Number(fb.totalWeightKg) || 0));
      creator.farmerBillsNetValue = roundCurrency(creator.farmerBillsNetValue + (Number(fb.netPayable) || 0));
      creator.farmerBillsCounterPaid = roundCurrency(creator.farmerBillsCounterPaid + (Number(fb.paidAmount) || 0));
      touchLastActive(creator, fb.createdAt);
    }

    if (fb.isGiven && fb.givenBy && !isSystemFallbackName(fb.givenBy)) {
      const giver = ensureOperator(fb.givenBy);
      giver.handoversCompleted += 1;
      touchLastActive(giver, fb.givenAt);
    }
  });

  buyerBills.forEach((bb) => {
    if (!isSystemFallbackName(bb.createdBy)) {
      const creator = ensureOperator(bb.createdBy);
      creator.buyerBillsCount += 1;
      creator.buyerBillsKg = roundCurrency(creator.buyerBillsKg + (Number(bb.totalWeightKg) || 0));
      creator.buyerBillsNetValue = roundCurrency(creator.buyerBillsNetValue + (Number(bb.netAmount) || 0));
      creator.buyerBillsCounterCollected = roundCurrency(creator.buyerBillsCounterCollected + (Number(bb.cashPaid) || 0));
      touchLastActive(creator, bb.createdAt);
    }

    if (bb.isGiven && bb.givenBy && !isSystemFallbackName(bb.givenBy)) {
      const giver = ensureOperator(bb.givenBy);
      giver.handoversCompleted += 1;
      touchLastActive(giver, bb.givenAt);
    }
  });

  tollEntries.forEach((t) => {
    if (!isSystemFallbackName(t.createdBy)) {
      const creator = ensureOperator(t.createdBy);
      creator.tollEntriesCount += 1;
      creator.tollWeighedKg = roundCurrency(creator.tollWeighedKg + (Number(t.quantityKg) || 0));
      touchLastActive(creator, t.createdAt);
    }
  });

  transactions.forEach((tx) => {
    if (!isSystemFallbackName(tx.createdBy)) {
      const creator = ensureOperator(tx.createdBy);
      creator.ledgerTxsCount += 1;
      creator.ledgerVolumeRupees = roundCurrency(
        creator.ledgerVolumeRupees + Math.max(Number(tx.credit) || 0, Number(tx.debit) || 0)
      );
      touchLastActive(creator, tx.createdAt);
    }
  });

  activityLogs.forEach((log) => {
    if (!isSystemFallbackName(log.userName)) {
      const actor = ensureOperator(log.userName);
      actor.auditEventsTotal += 1;
      if (log.action === 'CREATE') actor.createEvents += 1;
      else if (log.action === 'UPDATE') actor.updateEvents += 1;
      else if (log.action === 'PAYMENT') actor.paymentEvents += 1;
      else if (log.action === 'DELETE') actor.deleteEvents += 1;
      else if (log.action === 'PRINT') actor.printEvents += 1;
      touchLastActive(actor, log.timestamp);
    }
  });

  return Array.from(map.values()).sort(
    (a, b) =>
      b.farmerBillsNetValue +
      b.buyerBillsNetValue +
      b.auditEventsTotal * 100 -
      (a.farmerBillsNetValue + a.buyerBillsNetValue + a.auditEventsTotal * 100)
  );
}

export function computePartyRankings(input: RelationalAnalyticsInput): {
  topFarmers: PartyRankingRow[];
  topBuyers: PartyRankingRow[];
} {
  const { farmers, buyers, farmerBills, buyerBills, transactions } = input;

  const topFarmers: PartyRankingRow[] = farmers
    .map((f) => {
      const fBills = farmerBills.filter((b) => b.farmerId === f.id);
      const fTxs = transactions.filter((t) => t.partyType === 'farmer' && t.partyId === f.id);
      const totalCr = fTxs.reduce((s, t) => s + (Number(t.credit) || 0), 0);
      const totalDr = fTxs.reduce((s, t) => s + (Number(t.debit) || 0), 0);
      return {
        id: f.id,
        code: f.accountNumber,
        name: f.name,
        subLabel: f.village,
        partyType: 'farmer' as const,
        billsCount: fBills.length,
        totalKg: roundCurrency(fBills.reduce((s, b) => s + (Number(b.totalWeightKg) || 0), 0)),
        totalValue: roundCurrency(fBills.reduce((s, b) => s + (Number(b.netPayable) || 0), 0)),
        settledValue: roundCurrency(fBills.reduce((s, b) => s + (Number(b.paidAmount) || 0), 0)),
        netLedgerBalance: roundCurrency(totalCr - totalDr),
      };
    })
    .sort((a, b) => b.totalValue - a.totalValue || b.totalKg - a.totalKg);

  const topBuyers: PartyRankingRow[] = buyers
    .map((b) => {
      const bBills = buyerBills.filter((bill) => bill.buyerId === b.id);
      const bTxs = transactions.filter((t) => t.partyType === 'buyer' && t.partyId === b.id);
      const totalCr = bTxs.reduce((s, t) => s + (Number(t.credit) || 0), 0);
      const totalDr = bTxs.reduce((s, t) => s + (Number(t.debit) || 0), 0);
      return {
        id: b.id,
        code: b.buyerCode,
        name: b.name,
        subLabel: b.location,
        partyType: 'buyer' as const,
        billsCount: bBills.length,
        totalKg: roundCurrency(bBills.reduce((s, bill) => s + (Number(bill.totalWeightKg) || 0), 0)),
        totalValue: roundCurrency(bBills.reduce((s, bill) => s + (Number(bill.netAmount) || 0), 0)),
        settledValue: roundCurrency(bBills.reduce((s, bill) => s + (Number(bill.cashPaid) || 0), 0)),
        netLedgerBalance: roundCurrency(totalDr - totalCr),
      };
    })
    .sort((a, b) => b.totalValue - a.totalValue || b.totalKg - a.totalKg);

  return { topFarmers, topBuyers };
}

export function exportRowsToCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number): string => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export interface SeasonProfitLossVarietyRow {
  variety: string;
  farmerKg: number;
  farmerAuction100Value: number;
  farmer90PurchaseCost: number;
  buyerKg: number;
  buyerSalesRevenue: number;
  commissionAndSpread: number;
}

export interface SeasonProfitLossSummary {
  seasonId: string;
  seasonName: string;
  year: number;
  startDate: string;
  endDate: string;
  isActive: boolean;
  isArchived: boolean;
  inwardLotCount: number;
  inwardKg: number;
  tollEntryCount: number;
  tollKg: number;
  farmerBillCount: number;
  farmerBilledKg: number;
  buyerBillCount: number;
  buyerDispatchedKg: number;
  weightVarianceKg: number;
  // Revenue & Cost Components
  buyerCropGrossSales: number;
  buyerLoadingCharges: number;
  buyerOtherCharges: number;
  buyerRcDeductions: number;
  buyerNetBilled: number;
  farmerAuction100Value: number;
  farmerCropGrossPurchase: number;
  farmer10PctCommission: number;
  farmerUnloadingDeduction: number;
  farmerVehicleRentDeduction: number;
  farmerOtherExpenditure: number;
  farmerAdvanceDeduction: number;
  farmerNetPayable: number;
  // P&L Bottom Line
  grossCropMargin: number;
  rateAndWeightSpread: number;
  netFeeAndChargeMargin: number;
  mandiPurchaseCount: number;
  mandiPurchasedKg: number;
  mandiPurchaseTotalCost: number;
  exportLoadCount: number;
  exportDispatchedKg: number;
  exportLandedCost: number;
  exportNetRealization: number;
  exportNetProfitLoss: number;
  netProfitLoss: number;
  profitMarginPct: number;
  // Cashflow & Working Capital
  buyerCashCollected: number;
  buyerPendingReceivable: number;
  farmerCashPaidOut: number;
  mandiPurchasePayouts: number;
  farmerPendingPayable: number;
  realizedCashSurplus: number;
  varieties: SeasonProfitLossVarietyRow[];
}

export function computeSeasonProfitLossSummary(
  season: Season,
  allInwardLots: InwardLot[],
  allTollEntries: TollEntry[],
  allFarmerBills: FarmerBill[],
  allBuyerBills: BuyerBill[],
  allTransactions: LedgerTransaction[],
  allMandiPurchases: MandiPurchase[] = [],
  allOwnVehicleExports: OwnVehicleExport[] = []
): SeasonProfitLossSummary {
  const belongsToSeason = <T extends { seasonId?: string }>(item: T) =>
    item.seasonId ? item.seasonId === season.id : season.id === 'SEASON-2026';

  const lots = allInwardLots.filter(belongsToSeason);
  const tolls = allTollEntries.filter(belongsToSeason);
  const fBills = allFarmerBills.filter(belongsToSeason);
  const bBills = allBuyerBills.filter(belongsToSeason);
  const mPurchases = allMandiPurchases.filter(belongsToSeason);
  const vExports = allOwnVehicleExports.filter(belongsToSeason);
  const txs = allTransactions.filter(belongsToSeason);

  const inwardKg = roundCurrency(lots.reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0));
  const tollKg = roundCurrency(tolls.reduce((s, t) => s + (Number(t.quantityKg) || 0), 0));
  const farmerBilledKg = roundCurrency(fBills.reduce((s, b) => s + (Number(b.totalWeightKg) || 0), 0));
  const buyerDispatchedKg = roundCurrency(bBills.reduce((s, b) => s + (Number(b.totalWeightKg) || 0), 0));

  const buyerCropGrossSales = roundCurrency(bBills.reduce((s, b) => s + (Number(b.subTotal) || 0), 0));
  const buyerLoadingCharges = roundCurrency(bBills.reduce((s, b) => s + (Number(b.loadingCharge) || 0), 0));
  const buyerOtherCharges = roundCurrency(bBills.reduce((s, b) => s + (Number(b.otherCharges) || 0), 0));
  const buyerRcDeductions = roundCurrency(bBills.reduce((s, b) => s + (Number(b.rcDeduction) || 0), 0));
  const buyerNetBilled = roundCurrency(bBills.reduce((s, b) => s + (Number(b.netAmount) || 0), 0));

  let farmerAuction100Raw = 0;
  const varietyMap = new Map<string, SeasonProfitLossVarietyRow>();
  const ensureVar = (name: string): SeasonProfitLossVarietyRow => {
    const clean = (name || 'Unspecified').trim();
    const existing = varietyMap.get(clean);
    if (existing) return existing;
    const row: SeasonProfitLossVarietyRow = {
      variety: clean,
      farmerKg: 0,
      farmerAuction100Value: 0,
      farmer90PurchaseCost: 0,
      buyerKg: 0,
      buyerSalesRevenue: 0,
      commissionAndSpread: 0,
    };
    varietyMap.set(clean, row);
    return row;
  };

  fBills.forEach((fb) => {
    fb.items.forEach((item) => {
      const qty = Number(item.quantityKg) || 0;
      const fullRate = Number(item.ratePerKg) || 0;
      const auction100 = Math.round(qty * fullRate);
      const gross90 = Number(item.grossAmount) || 0;
      farmerAuction100Raw += auction100;

      const vr = ensureVar(item.variety);
      vr.farmerKg = roundCurrency(vr.farmerKg + qty);
      vr.farmerAuction100Value = roundCurrency(vr.farmerAuction100Value + auction100);
      vr.farmer90PurchaseCost = roundCurrency(vr.farmer90PurchaseCost + gross90);
    });
  });

  bBills.forEach((bb) => {
    bb.items.forEach((item) => {
      const qty = Number(item.totalWeightKg) || 0;
      const amt = Number(item.amount) || 0;
      const vr = ensureVar(item.variety);
      vr.buyerKg = roundCurrency(vr.buyerKg + qty);
      vr.buyerSalesRevenue = roundCurrency(vr.buyerSalesRevenue + amt);
    });
  });

  const varieties = Array.from(varietyMap.values())
    .map((v) => ({
      ...v,
      commissionAndSpread: roundCurrency(v.buyerSalesRevenue - v.farmer90PurchaseCost),
    }))
    .sort((a, b) => Math.abs(b.commissionAndSpread) - Math.abs(a.commissionAndSpread));

  const farmerAuction100Value = roundCurrency(farmerAuction100Raw);
  const farmerCropGrossPurchase = roundCurrency(fBills.reduce((s, b) => s + (Number(b.grossAmount) || 0), 0));
  const farmer10PctCommission = roundCurrency(farmerAuction100Value - farmerCropGrossPurchase);
  const farmerUnloadingDeduction = roundCurrency(fBills.reduce((s, b) => s + (Number(b.unloadingDeduction) || 0), 0));
  const farmerVehicleRentDeduction = roundCurrency(fBills.reduce((s, b) => s + (Number(b.vehicleRentDeduction) || 0), 0));
  const farmerOtherExpenditure = roundCurrency(fBills.reduce((s, b) => s + (Number(b.otherExpenditure) || 0), 0));
  const farmerAdvanceDeduction = roundCurrency(fBills.reduce((s, b) => s + (Number(b.advanceDeduction) || 0), 0));
  const farmerNetPayable = roundCurrency(fBills.reduce((s, b) => s + (Number(b.netPayable) || 0), 0));

  const mandiPurchasedKg = roundCurrency(
    mPurchases.reduce((s, p) => s + (Number(p.totalWeightKg) || 0), 0)
  );
  const mandiPurchaseTotalCost = roundCurrency(
    mPurchases.reduce((s, p) => s + (Number(p.netPurchaseAmount) || 0), 0)
  );
  const exportDispatchedKg = roundCurrency(
    vExports.reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0)
  );
  const exportLandedCost = roundCurrency(
    vExports.reduce((s, l) => s + (Number(l.totalLandedCost) || 0), 0)
  );
  const exportNetRealization = roundCurrency(
    vExports.reduce((s, l) => s + (Number(l.netExportRealization) || 0), 0)
  );
  const exportNetProfitLoss = roundCurrency(exportNetRealization - exportLandedCost);

  const grossCropMargin = roundCurrency(buyerCropGrossSales - farmerCropGrossPurchase);
  const rateAndWeightSpread = roundCurrency(buyerCropGrossSales - farmerAuction100Value);
  const netFeeAndChargeMargin = roundCurrency(
    buyerLoadingCharges +
      buyerOtherCharges +
      farmerUnloadingDeduction +
      farmerOtherExpenditure +
      farmerVehicleRentDeduction -
      buyerRcDeductions
  );
  const netProfitLoss = roundCurrency(
    grossCropMargin + netFeeAndChargeMargin + exportNetProfitLoss
  );
  const totalSalesDenominator = roundCurrency(buyerNetBilled + exportNetRealization);
  const profitMarginPct =
    totalSalesDenominator > 0 ? roundCurrency((netProfitLoss / totalSalesDenominator) * 100) : 0;

  const buyerTxs = txs.filter((t) => t.partyType === 'buyer');
  const farmerTxs = txs.filter((t) => t.partyType === 'farmer');

  const buyerCashCollected = roundCurrency(
    buyerTxs
      .filter((t) => t.type === 'Buyer Collection' || t.type === 'Advance Deposit')
      .reduce((s, t) => s + (Number(t.credit) || 0), 0)
  );
  const buyerPendingReceivable = roundCurrency(
    buyerTxs.reduce((s, t) => s + (Number(t.debit) || 0) - (Number(t.credit) || 0), 0)
  );
  const farmerCashPaidOut = roundCurrency(
    farmerTxs
      .filter((t) => t.type === 'Farmer Payout' || t.type === 'Harvest Advance')
      .reduce((s, t) => s + (Number(t.debit) || 0), 0)
  );
  const mandiPurchasePayouts = roundCurrency(
    buyerTxs
      .filter((t) => t.type === 'Mandi Purchase Payout')
      .reduce((s, t) => s + (Number(t.debit) || 0), 0)
  );
  const farmerPendingPayable = roundCurrency(
    farmerTxs.reduce((s, t) => s + (Number(t.credit) || 0) - (Number(t.debit) || 0), 0)
  );
  const realizedCashSurplus = roundCurrency(
    buyerCashCollected - farmerCashPaidOut - mandiPurchasePayouts
  );

  return {
    seasonId: season.id,
    seasonName: season.name,
    year: season.year,
    startDate: season.startDate,
    endDate: season.endDate || '',
    isActive: season.isActive,
    isArchived: season.isArchived,
    inwardLotCount: lots.length,
    inwardKg,
    tollEntryCount: tolls.length,
    tollKg,
    farmerBillCount: fBills.length,
    farmerBilledKg,
    buyerBillCount: bBills.length,
    buyerDispatchedKg,
    weightVarianceKg: roundCurrency(buyerDispatchedKg - farmerBilledKg),
    buyerCropGrossSales,
    buyerLoadingCharges,
    buyerOtherCharges,
    buyerRcDeductions,
    buyerNetBilled,
    farmerAuction100Value,
    farmerCropGrossPurchase,
    farmer10PctCommission,
    farmerUnloadingDeduction,
    farmerVehicleRentDeduction,
    farmerOtherExpenditure,
    farmerAdvanceDeduction,
    farmerNetPayable,
    grossCropMargin,
    rateAndWeightSpread,
    netFeeAndChargeMargin,
    mandiPurchaseCount: mPurchases.length,
    mandiPurchasedKg,
    mandiPurchaseTotalCost,
    exportLoadCount: vExports.length,
    exportDispatchedKg,
    exportLandedCost,
    exportNetRealization,
    exportNetProfitLoss,
    netProfitLoss,
    profitMarginPct,
    buyerCashCollected,
    buyerPendingReceivable,
    farmerCashPaidOut,
    mandiPurchasePayouts,
    farmerPendingPayable,
    realizedCashSurplus,
    varieties,
  };
}

export function computeAllSeasonsProfitLoss(
  seasons: Season[],
  allInwardLots: InwardLot[],
  allTollEntries: TollEntry[],
  allFarmerBills: FarmerBill[],
  allBuyerBills: BuyerBill[],
  allTransactions: LedgerTransaction[],
  allMandiPurchases: MandiPurchase[] = [],
  allOwnVehicleExports: OwnVehicleExport[] = []
): SeasonProfitLossSummary[] {
  return seasons.map((season) =>
    computeSeasonProfitLossSummary(
      season,
      allInwardLots,
      allTollEntries,
      allFarmerBills,
      allBuyerBills,
      allTransactions,
      allMandiPurchases,
      allOwnVehicleExports
    )
  );
}

