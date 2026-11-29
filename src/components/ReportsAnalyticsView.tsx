import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { Database, SqlJsStatic } from 'sql.js';
import {
  BarChart3,
  Scale,
  ShieldCheck,
  AlertTriangle,
  Users,
  Download,
  RefreshCw,
  CheckCircle2,
  ArrowRight,
  Award,
  Wallet,
  Calendar,
  Database as DatabaseIcon,
  Play,
  Table2,
  FileCode2,
  FileText,
  Printer,
  Search,
  TrendingUp,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { SeasonProfitLossView } from './SeasonProfitLossView';
import {
  FarmerModernStatement,
  BuyerModernStatement,
  computeFarmerStatementData,
  computeBuyerStatementData,
  exportPartyStatementCsv,
} from './PartyStatementDocuments';
import { formatINR, formatNumberIN, formatDateTimeIN } from '../utils/formatters';
import {
  computePipelineFlow,
  computeVarietyAnalytics,
  computeVillageAnalytics,
  computeBuyerLocationAnalytics,
  computeFinancialTrialBalance,
  computeRelationalAudit,
  computeCrossOperatorAnalytics,
  computePartyRankings,
  exportRowsToCsv,
  RelationalAnalyticsInput,
} from '../utils/mandiAnalytics';
import {
  getSqlEngine,
  buildMandiSqlDatabase,
  queryPipelineFlowSql,
  queryVarietyAnalyticsSql,
  queryVillageAnalyticsSql,
  queryBuyerLocationAnalyticsSql,
  queryFinancialTrialBalanceSql,
  queryCrossOperatorAnalyticsSql,
  queryPartyRankingsSql,
  querySqlForeignKeyViolations,
  querySqlTableCounts,
  executeSafeReadOnlySql,
  downloadSqliteDatabaseFile,
  downloadPortableSqlDump,
  MANDI_SQL_SCHEMA_CATALOG,
  MANDI_SQL_PRESETS,
  SafeSqlExecutionResult,
} from '../utils/sqlDatabase';

export type AnalyticsTab =
  | 'material'
  | 'financial'
  | 'operators'
  | 'rankings'
  | 'statements'
  | 'sql'
  | 'profit_loss';

interface ReportsAnalyticsViewProps {
  initialTab?: AnalyticsTab;
}

export const ReportsAnalyticsView: React.FC<ReportsAnalyticsViewProps> = ({ initialTab }) => {
  const {
    currentUser,
    farmers,
    buyers,
    inwardLots,
    tollEntries,
    farmerBills,
    buyerBills,
    mandiPurchases,
    ownVehicleExports,
    transactions,
    activityLogs,
    operators,
    selectedSeasonId,
    seasons,
    reconcileAndRepairLedger,
    isSuperAdmin,
  } = useMandi();

  const canViewProfitLoss = Boolean(
    currentUser?.canViewProfitLoss === true && currentUser?.loginAccountId === 'mstraders2011'
  );

  const [activeTab, setActiveTab] = useState<AnalyticsTab>(() => {
    if (initialTab === 'profit_loss' && !canViewProfitLoss) {
      return 'material';
    }
    return initialTab || 'material';
  });

  useEffect(() => {
    if (!canViewProfitLoss && activeTab === 'profit_loss') {
      setActiveTab('material');
    }
  }, [canViewProfitLoss, activeTab]);
  const [fromDate, setFromDate] = useState<string>('');
  const [toDate, setToDate] = useState<string>('');
  const [selectedOperatorName, setSelectedOperatorName] = useState<string>('ALL');
  const [isReconciling, setIsReconciling] = useState<boolean>(false);
  const [reconcileBanner, setReconcileBanner] = useState<string>('');
  const [statementRole, setStatementRole] = useState<'farmer' | 'buyer'>('farmer');
  const [statementSearch, setStatementSearch] = useState<string>('');
  const [selectedStatementPartyId, setSelectedStatementPartyId] = useState<string>('');

  const [sqlEngine, setSqlEngine] = useState<SqlJsStatic | null>(null);
  const [sqlQueryText, setSqlQueryText] = useState<string>(MANDI_SQL_PRESETS[0].sql);
  const sqlQueryTextRef = useRef<string>(sqlQueryText);
  sqlQueryTextRef.current = sqlQueryText;
  const [selectedPresetId, setSelectedPresetId] = useState<string>(MANDI_SQL_PRESETS[0].id);
  const [sqlQueryResult, setSqlQueryResult] = useState<SafeSqlExecutionResult | null>(null);
  const [sqlDatabases, setSqlDatabases] = useState<{
    filteredDb: Database;
    fullDb: Database;
    open: boolean;
  } | null>(null);

  const activeSeasonLabel = useMemo(() => {
    if (selectedSeasonId === 'ALL') return 'All Seasons';
    return seasons.find((s) => s.id === selectedSeasonId)?.name || selectedSeasonId;
  }, [selectedSeasonId, seasons]);

  const statementPartyOptions = useMemo(() => {
    const q = statementSearch.trim().toLowerCase();
    if (statementRole === 'farmer') {
      return farmers
        .filter((f) => {
          if (!q) return true;
          return (
            f.name.toLowerCase().includes(q) ||
            f.accountNumber.toLowerCase().includes(q) ||
            f.village.toLowerCase().includes(q) ||
            f.mobile.toLowerCase().includes(q)
          );
        })
        .map((f) => ({
          id: f.id,
          code: f.accountNumber,
          name: f.name,
          sublabel: f.village,
          mobile: f.mobile,
        }));
    }
    return buyers
      .filter((b) => {
        if (!q) return true;
        return (
          b.name.toLowerCase().includes(q) ||
          (b.companyName || '').toLowerCase().includes(q) ||
          b.buyerCode.toLowerCase().includes(q) ||
          b.location.toLowerCase().includes(q) ||
          b.mobile.toLowerCase().includes(q)
        );
      })
      .map((b) => ({
        id: b.id,
        code: b.buyerCode,
        name: b.companyName ? `${b.companyName} (${b.name})` : b.name,
        sublabel: b.location,
        mobile: b.mobile,
      }));
  }, [statementRole, statementSearch, farmers, buyers]);

  const activeStatementPartyId = useMemo(() => {
    if (statementPartyOptions.some((p) => p.id === selectedStatementPartyId)) {
      return selectedStatementPartyId;
    }
    return statementPartyOptions[0]?.id || '';
  }, [statementPartyOptions, selectedStatementPartyId]);

  const handleExportActiveStatementCsv = () => {
    if (!activeStatementPartyId) return;
    if (statementRole === 'farmer') {
      const farmer = farmers.find((f) => f.id === activeStatementPartyId);
      if (!farmer) return;
      const computed = computeFarmerStatementData(
        farmer,
        farmerBills,
        inwardLots,
        transactions,
        fromDate || undefined,
        toDate || undefined
      );
      exportPartyStatementCsv({
        partyType: 'farmer',
        partyName: farmer.name,
        partyCode: farmer.accountNumber,
        openingBalance: computed.openingBalance,
        hasPriorEntries: computed.hasPriorEntries,
        ledgerRows: computed.ledgerRows,
        closingBalance: computed.closingBalance,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
    } else {
      const buyer = buyers.find((b) => b.id === activeStatementPartyId);
      if (!buyer) return;
      const computed = computeBuyerStatementData(
        buyer,
        buyerBills,
        transactions,
        fromDate || undefined,
        toDate || undefined,
        mandiPurchases
      );
      exportPartyStatementCsv({
        partyType: 'buyer',
        partyName: buyer.name,
        partyCode: buyer.buyerCode,
        openingBalance: computed.openingReceivable,
        hasPriorEntries: computed.hasPriorEntries,
        ledgerRows: computed.ledgerRows,
        closingBalance: computed.closingReceivable,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      });
    }
  };

  const dateFilteredInput: RelationalAnalyticsInput = useMemo(() => {
    const inRange = (dateStr?: string) => {
      if (!dateStr) return true;
      const d = dateStr.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    return {
      farmers,
      buyers,
      inwardLots: inwardLots.filter((l) => inRange(l.date)),
      tollEntries: tollEntries.filter((t) => inRange(t.date)),
      farmerBills: farmerBills.filter((b) => inRange(b.date)),
      buyerBills: buyerBills.filter((b) => inRange(b.date)),
      transactions: transactions.filter((t) => inRange(t.date)),
      activityLogs: activityLogs.filter((a) => inRange(a.timestamp)),
      operators,
    };
  }, [
    farmers,
    buyers,
    inwardLots,
    tollEntries,
    farmerBills,
    buyerBills,
    transactions,
    activityLogs,
    operators,
    fromDate,
    toDate,
  ]);

  const kgStockReconciliation = useMemo(() => {
    const inRange = (dateStr?: string) => {
      if (!dateStr) return true;
      const d = dateStr.slice(0, 10);
      if (fromDate && d < fromDate) return false;
      if (toDate && d > toDate) return false;
      return true;
    };

    const lotsRange = inwardLots.filter((l) => inRange(l.date));
    const purchasesRange = mandiPurchases.filter((p) => inRange(p.date));
    const buyerBillsRange = buyerBills.filter((b) => inRange(b.date));
    const exportsRange = ownVehicleExports.filter((ex) => inRange(ex.dispatchDate));

    const farmerInwardKg = Math.round(lotsRange.reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0) * 100) / 100;
    const mandiPurchaseKg = Math.round(purchasesRange.reduce((s, p) => s + (Number(p.totalWeightKg) || 0), 0) * 100) / 100;
    const totalInwardKg = Math.round((farmerInwardKg + mandiPurchaseKg) * 100) / 100;

    const buyerInvoiceOutwardKg = Math.round(buyerBillsRange.reduce((s, b) => s + (Number(b.totalWeightKg) || 0), 0) * 100) / 100;
    const directExportOutwardKg = Math.round(
      exportsRange
        .filter((ex) => !ex.linkedBuyerBillId)
        .reduce((s, ex) => s + (Number(ex.totalWeightKg) || 0), 0) * 100
    ) / 100;
    const totalOutwardKg = Math.round((buyerInvoiceOutwardKg + directExportOutwardKg) * 100) / 100;

    const isKeel = (v?: string) => (v || '').toLowerCase().includes('keel');
    const keelInwardKg = Math.round(
      (lotsRange.filter((l) => isKeel(l.variety)).reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0) +
        purchasesRange.reduce(
          (s, p) => s + p.items.filter((i) => isKeel(i.variety)).reduce((is, i) => is + (Number(i.totalWeightKg) || 0), 0),
          0
        )) *
        100
    ) / 100;
    const keelOutwardKg = Math.round(
      (buyerBillsRange.reduce(
        (s, b) => s + b.items.filter((i) => isKeel(i.variety)).reduce((is, i) => is + (Number(i.totalWeightKg) || 0), 0),
        0
      ) +
        exportsRange
          .filter((ex) => !ex.linkedBuyerBillId)
          .reduce(
            (s, ex) => s + ex.cargoItems.filter((i) => isKeel(i.variety)).reduce((is, i) => is + (Number(i.totalWeightKg) || 0), 0),
            0
          )) *
        100
    ) / 100;

    const unbilledYardKg = Math.round(
      lotsRange.filter((l) => l.status === 'Arrived').reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0) * 100
    ) / 100;

    const netShrinkageDeltaKg = Math.round((totalInwardKg - totalOutwardKg - unbilledYardKg) * 100) / 100;

    return {
      farmerInwardKg,
      mandiPurchaseKg,
      totalInwardKg,
      buyerInvoiceOutwardKg,
      directExportOutwardKg,
      totalOutwardKg,
      keelInwardKg,
      keelOutwardKg,
      unbilledYardKg,
      netShrinkageDeltaKg,
    };
  }, [inwardLots, mandiPurchases, buyerBills, ownVehicleExports, fromDate, toDate]);

  const fullSeasonInput: RelationalAnalyticsInput = useMemo(
    () => ({
      farmers,
      buyers,
      inwardLots,
      tollEntries,
      farmerBills,
      buyerBills,
      transactions,
      activityLogs,
      operators,
    }),
    [
      farmers,
      buyers,
      inwardLots,
      tollEntries,
      farmerBills,
      buyerBills,
      transactions,
      activityLogs,
      operators,
    ]
  );

  useEffect(() => {
    let active = true;
    getSqlEngine()
      .then((engine) => {
        if (active) setSqlEngine(engine);
      })
      .catch((err) => {
        console.error('SQL engine initialization failed:', err);
      });
    return () => {
      active = false;
    };
  }, []);

  // Build and synchronize normalized SQLite databases whenever records or date filters update
  useEffect(() => {
    if (!sqlEngine) return;
    let entry: { filteredDb: Database; fullDb: Database; open: boolean } | null = null;
    try {
      const filteredDb = buildMandiSqlDatabase(sqlEngine, dateFilteredInput);
      const fullDb = buildMandiSqlDatabase(sqlEngine, fullSeasonInput);
      entry = { filteredDb, fullDb, open: true };
      setSqlDatabases(entry);
      setSqlQueryResult(executeSafeReadOnlySql(filteredDb, sqlQueryTextRef.current));
    } catch (err) {
      console.error('SQL hydration error:', err);
    }

    return () => {
      if (entry) {
        entry.open = false;
        try {
          entry.filteredDb.close();
        } catch {
          // ignore
        }
        try {
          entry.fullDb.close();
        } catch {
          // ignore
        }
      }
    };
  }, [sqlEngine, dateFilteredInput, fullSeasonInput]);

  const pipeline = useMemo(
    () =>
      sqlDatabases?.open
        ? queryPipelineFlowSql(sqlDatabases.filteredDb)
        : computePipelineFlow(dateFilteredInput),
    [sqlDatabases, dateFilteredInput]
  );
  const varietyRows = useMemo(
    () =>
      sqlDatabases?.open
        ? queryVarietyAnalyticsSql(sqlDatabases.filteredDb)
        : computeVarietyAnalytics(dateFilteredInput),
    [sqlDatabases, dateFilteredInput]
  );
  const villageRows = useMemo(
    () =>
      sqlDatabases?.open
        ? queryVillageAnalyticsSql(sqlDatabases.filteredDb)
        : computeVillageAnalytics(dateFilteredInput),
    [sqlDatabases, dateFilteredInput]
  );
  const buyerLocRows = useMemo(
    () =>
      sqlDatabases?.open
        ? queryBuyerLocationAnalyticsSql(sqlDatabases.filteredDb)
        : computeBuyerLocationAnalytics(dateFilteredInput),
    [sqlDatabases, dateFilteredInput]
  );
  const trialBalance = useMemo(
    () =>
      sqlDatabases?.open
        ? queryFinancialTrialBalanceSql(sqlDatabases.filteredDb)
        : computeFinancialTrialBalance(dateFilteredInput),
    [sqlDatabases, dateFilteredInput]
  );
  const sqlFkViolations = useMemo(
    () => (sqlDatabases?.open ? querySqlForeignKeyViolations(sqlDatabases.fullDb) : []),
    [sqlDatabases]
  );
  const sqlTableCounts = useMemo(
    () => (sqlDatabases?.open ? querySqlTableCounts(sqlDatabases.filteredDb) : {}),
    [sqlDatabases]
  );
  const auditResult = useMemo(() => {
    const base = computeRelationalAudit(fullSeasonInput);
    if (sqlFkViolations.length === 0) return base;
    const fkIssues = sqlFkViolations.map((v, idx) => ({
      id: `SQL-FK-${v.table}-${v.rowid}-${idx}`,
      severity: 'error' as const,
      entityType: 'LedgerTransaction' as const,
      entityId: `${v.table}#${v.rowid}`,
      label: `${v.table} (row ${v.rowid})`,
      description: `SQL FOREIGN KEY violation referencing ${v.parentTable}`,
      expectedValue: `Valid ${v.parentTable}.id`,
      actualValue: 'Missing parent row',
    }));
    const merged = [...base.issues, ...fkIssues];
    return {
      isHealthy: merged.length === 0,
      totalChecksPerformed: base.totalChecksPerformed + MANDI_SQL_SCHEMA_CATALOG.length,
      issueCount: merged.length,
      errorCount: merged.filter((i) => i.severity === 'error').length,
      warningCount: merged.filter((i) => i.severity === 'warning').length,
      issues: merged,
    };
  }, [fullSeasonInput, sqlFkViolations]);
  const operatorRows = useMemo(
    () =>
      sqlDatabases?.open
        ? queryCrossOperatorAnalyticsSql(sqlDatabases.filteredDb)
        : computeCrossOperatorAnalytics(dateFilteredInput),
    [sqlDatabases, dateFilteredInput]
  );
  const rankings = useMemo(
    () =>
      sqlDatabases?.open
        ? queryPartyRankingsSql(sqlDatabases.filteredDb)
        : computePartyRankings(dateFilteredInput),
    [sqlDatabases, dateFilteredInput]
  );

  const focusedOperator = useMemo(() => {
    if (selectedOperatorName === 'ALL') return null;
    return operatorRows.find((r) => r.operatorName === selectedOperatorName) || null;
  }, [operatorRows, selectedOperatorName]);

  const focusedOperatorLogs = useMemo(() => {
    if (selectedOperatorName === 'ALL') return dateFilteredInput.activityLogs.slice(0, 20);
    return dateFilteredInput.activityLogs
      .filter((l) => l.userName.toLowerCase() === selectedOperatorName.toLowerCase())
      .slice(0, 25);
  }, [dateFilteredInput.activityLogs, selectedOperatorName]);

  const focusedOperatorBills = useMemo(() => {
    const fList = dateFilteredInput.farmerBills
      .filter(
        (b) =>
          selectedOperatorName === 'ALL' ||
          b.createdBy.toLowerCase() === selectedOperatorName.toLowerCase()
      )
      .map((b) => ({
        id: b.id,
        docNo: b.billNumber,
        kind: 'Farmer Patti' as const,
        date: b.date,
        party: `${b.farmerName} (${b.accountNumber})`,
        kg: b.totalWeightKg,
        amount: b.netPayable,
        operator: b.createdBy,
        isGiven: b.isGiven,
      }));
    const bList = dateFilteredInput.buyerBills
      .filter(
        (b) =>
          selectedOperatorName === 'ALL' ||
          b.createdBy.toLowerCase() === selectedOperatorName.toLowerCase()
      )
      .map((b) => ({
        id: b.id,
        docNo: b.invoiceNumber,
        kind: 'Buyer Invoice' as const,
        date: b.date,
        party: `${b.buyerName} (${b.buyerCode})`,
        kg: b.totalWeightKg,
        amount: b.netAmount,
        operator: b.createdBy,
        isGiven: b.isGiven,
      }));
    return [...fList, ...bList].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 20);
  }, [dateFilteredInput.farmerBills, dateFilteredInput.buyerBills, selectedOperatorName]);

  const handleRunReconciliation = async () => {
    setIsReconciling(true);
    try {
      const res = await reconcileAndRepairLedger();
      setReconcileBanner(res.summary);
    } finally {
      setIsReconciling(false);
    }
  };

  const handleExportVarietyCsv = () => {
    exportRowsToCsv(
      `mst-variety-report-${activeSeasonLabel.replace(/\s+/g, '-').toLowerCase()}.csv`,
      [
        'Variety',
        'Inward Lots',
        'Inward KG',
        'Toll Trips',
        'Toll KG',
        'Farmer Billed KG',
        'Avg Farmer Effective Rate (INR/KG)',
        'Farmer Gross (INR)',
        'Buyer Boxes',
        'Buyer Dispatched KG',
        'Avg Buyer Rate (INR/KG)',
        'Buyer Gross (INR)',
        'Gross Trading Spread (INR)',
      ],
      varietyRows.map((r) => [
        r.variety,
        r.inwardLots,
        r.inwardKg,
        r.tollTrips,
        r.tollKg,
        r.farmerBilledKg,
        r.avgFarmerEffectiveRate,
        r.farmerGrossTotal,
        r.buyerBoxes,
        r.buyerDispatchedKg,
        r.avgBuyerRate,
        r.buyerGrossTotal,
        r.estimatedSpread,
      ])
    );
  };

  const handleExportOperatorsCsv = () => {
    exportRowsToCsv(
      `mst-cross-operator-analytics-${activeSeasonLabel.replace(/\s+/g, '-').toLowerCase()}.csv`,
      [
        'Operator Name',
        'Designation',
        'Farmer Pattis',
        'Farmer Billed KG',
        'Farmer Patti Net (INR)',
        'Buyer Invoices',
        'Buyer Dispatched KG',
        'Buyer Invoice Net (INR)',
        'Toll Weighments',
        'Toll Weighed KG',
        'Handovers Given',
        'Ledger Entries',
        'Ledger Volume (INR)',
        'Total Audit Events',
        'Last Active',
      ],
      operatorRows.map((r) => [
        r.operatorName,
        r.designation,
        r.farmerBillsCount,
        r.farmerBillsKg,
        r.farmerBillsNetValue,
        r.buyerBillsCount,
        r.buyerBillsKg,
        r.buyerBillsNetValue,
        r.tollEntriesCount,
        r.tollWeighedKg,
        r.handoversCompleted,
        r.ledgerTxsCount,
        r.ledgerVolumeRupees,
        r.auditEventsTotal,
        r.lastActiveAt ? formatDateTimeIN(r.lastActiveAt) : '—',
      ])
    );
  };

  const handleExportTrialBalanceCsv = () => {
    exportRowsToCsv(
      `mst-financial-trial-balance-${activeSeasonLabel.replace(/\s+/g, '-').toLowerCase()}.csv`,
      ['Transaction Type', 'Entry Count', 'Total Credit (INR)', 'Total Debit (INR)'],
      trialBalance.transactionTypeBreakdown.map((r) => [
        r.type,
        r.count,
        r.creditTotal,
        r.debitTotal,
      ])
    );
  };

  const handleRunSqlQuery = (overrideSql?: string) => {
    const text = overrideSql ?? sqlQueryText;
    if (overrideSql !== undefined) {
      setSqlQueryText(overrideSql);
    }
    if (!sqlDatabases?.open) return;
    setSqlQueryResult(executeSafeReadOnlySql(sqlDatabases.filteredDb, text));
  };

  const handleSelectPresetSql = (presetId: string) => {
    setSelectedPresetId(presetId);
    const preset = MANDI_SQL_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      handleRunSqlQuery(preset.sql);
    }
  };

  const handleExportSqlResultCsv = () => {
    if (!sqlQueryResult || sqlQueryResult.columns.length === 0) return;
    exportRowsToCsv(
      `mst-sql-query-${activeSeasonLabel.replace(/\s+/g, '-').toLowerCase()}.csv`,
      sqlQueryResult.columns,
      sqlQueryResult.values.map((row) =>
        row.map((cell) => (cell === null || cell === undefined ? '' : String(cell)))
      )
    );
  };

  const handleDownloadSqliteDb = () => {
    if (!sqlDatabases?.open) return;
    downloadSqliteDatabaseFile(
      sqlDatabases.fullDb,
      `mst-mandi-database-${activeSeasonLabel.replace(/\s+/g, '-').toLowerCase()}.sqlite`
    );
  };

  const handleDownloadSqlDump = () => {
    downloadPortableSqlDump(
      fullSeasonInput,
      `mst-mandi-sql-dump-${activeSeasonLabel.replace(/\s+/g, '-').toLowerCase()}.sql`
    );
  };

  return (
    <div className="space-y-6">
      {reconcileBanner && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-950 dark:text-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{reconcileBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setReconcileBanner('')}
            className="text-emerald-800 dark:text-emerald-300 font-bold hover:underline cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Controls & Segmented Analytics Navigation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#102b24] text-amber-300 flex items-center justify-center shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
                Relational Reports, Ledger Audit & Cross-Operator Analytics
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {activeSeasonLabel} · {farmers.length} Farmers · {buyers.length} Buyers ·{' '}
                {dateFilteredInput.farmerBills.length + dateFilteredInput.buyerBills.length} Bills ·{' '}
                {dateFilteredInput.transactions.length} Ledger Entries
              </p>
            </div>
          </div>

          {/* Date Range Slicer */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs">
              <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span className="text-slate-500 dark:text-slate-400 font-semibold">From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-transparent! shadow-none! border-0! font-mono text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              />
            </div>
            <div className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-xl text-xs">
              <span className="text-slate-500 dark:text-slate-400 font-semibold">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-transparent! shadow-none! border-0! font-mono text-slate-800 dark:text-slate-100 focus:outline-none cursor-pointer"
              />
            </div>
            {(fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setFromDate('');
                  setToDate('');
                }}
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-xl cursor-pointer"
              >
                Reset Dates
              </button>
            )}
          </div>
        </div>

        {/* Segmented Analytics Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setActiveTab('material')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'material'
                  ? 'bg-[#102b24] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Scale className="w-3.5 h-3.5" />
              <span>Material & Variety Flow</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('financial')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'financial'
                  ? 'bg-[#102b24] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>Financial Trial Balance & Audit</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('operators')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'operators'
                  ? 'bg-[#102b24] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Cross-Operator Analytics ({operatorRows.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('rankings')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'rankings'
                  ? 'bg-[#102b24] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Top Farmers & Buyers</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('statements')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'statements'
                  ? 'bg-[#102b24] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Farmer &amp; Buyer Statements</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sql')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'sql'
                  ? 'bg-[#102b24] text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <DatabaseIcon className="w-3.5 h-3.5" />
              <span>SQL Workbench & Schema</span>
            </button>
            {canViewProfitLoss && (
              <button
                type="button"
                onClick={() => setActiveTab('profit_loss')}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'profit_loss'
                    ? 'bg-emerald-900 text-amber-300 shadow-xs'
                    : 'text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Season Profit &amp; Loss</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadSqliteDb}
              disabled={!sqlDatabases?.fullDb}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>.sqlite DB</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadSqlDump}
              className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <FileCode2 className="w-3.5 h-3.5" />
              <span>.sql Dump</span>
            </button>
            <span
              className={`text-xs font-bold flex items-center gap-1.5 ${
                auditResult.isHealthy
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {auditResult.isHealthy ? (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>SQL & Ledger Verified ({auditResult.totalChecksPerformed} checks)</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>{auditResult.issueCount} Sync Check(s) Attention</span>
                </>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          TAB 1: MATERIAL & VARIETY FLOW RECONCILIATION
         ===================================================================== */}
      {activeTab === 'material' && (
        <div className="space-y-6">
          {/* End-to-End Material Pipeline Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">01. Gate Inward Arrivals</div>
              <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatNumberIN(pipeline.inwardTotalKg, 1)} KG
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center justify-between">
                <span>
                  {pipeline.inwardLotCount} Lots · Loose Bulk (KG)
                </span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                  {formatNumberIN(pipeline.unbilledInwardKg, 0)} KG Unbilled
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">02. Toll Weighbridge</div>
              <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatNumberIN(pipeline.tollTotalKg, 1)} KG
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center justify-between">
                <span>
                  {pipeline.tollCompletedCount}/{pipeline.tollEntryCount} Completed
                </span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">
                  {pipeline.tollPendingWeightCount} Pending Wt
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">03. Farmer Harvest Pattis</div>
              <div className="text-2xl font-black font-mono tabular-nums text-emerald-800 dark:text-emerald-400 mt-2">
                {formatNumberIN(pipeline.farmerBilledKg, 1)} KG
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center justify-between">
                <span>{pipeline.farmerBillCount} Pattis Issued</span>
                <span className="font-mono font-bold text-amber-700 dark:text-amber-400">
                  {formatNumberIN(pipeline.unbilledTollFarmerKg, 0)} KG Toll Unbilled
                </span>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">04. Buyer Dispatch Outward</div>
              <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatNumberIN(pipeline.buyerDispatchedKg, 1)} KG
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2 flex items-center justify-between">
                <span>
                  {pipeline.buyerBillCount} Invoices · {pipeline.buyerDispatchedBoxes} Boxes
                </span>
                <span
                  className={`font-mono font-bold ${
                    pipeline.weightVarianceKg >= 0
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  Δ {pipeline.weightVarianceKg >= 0 ? '+' : ''}
                  {formatNumberIN(pipeline.weightVarianceKg, 1)} KG
                </span>
              </div>
            </div>
          </div>

          {/* Kilogram-Only Stock & Wastage Reconciliation */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Stock &amp; Wastage Reconciliation (Strictly Kilograms · KG)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Reconciles loose inward stock (Farmer Yard + Partner Mandis) against outward dispatches (loose &amp; crated converted to KG), unbilled yard stock, and Keel wastage.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-mono font-bold text-slate-700 dark:text-slate-300">
                Unit: KG Only
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 block">
                  Total Inward Loose Stock
                </span>
                <span className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1 block">
                  {formatNumberIN(kgStockReconciliation.totalInwardKg, 1)} KG
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block font-mono">
                  Yard {formatNumberIN(kgStockReconciliation.farmerInwardKg, 0)} + Mandi {formatNumberIN(kgStockReconciliation.mandiPurchaseKg, 0)}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-300 block">
                  Total Outward Dispatched
                </span>
                <span className="text-lg font-black font-mono tabular-nums text-emerald-900 dark:text-emerald-200 mt-1 block">
                  {formatNumberIN(kgStockReconciliation.totalOutwardKg, 1)} KG
                </span>
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400 mt-1 block font-mono">
                  Buyer Inv {formatNumberIN(kgStockReconciliation.buyerInvoiceOutwardKg, 0)} + Export {formatNumberIN(kgStockReconciliation.directExportOutwardKg, 0)}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                <span className="text-[11px] font-bold text-amber-800 dark:text-amber-300 block">
                  Unbilled Yard Balance
                </span>
                <span className="text-lg font-black font-mono tabular-nums text-amber-900 dark:text-amber-200 mt-1 block">
                  {formatNumberIN(kgStockReconciliation.unbilledYardKg, 1)} KG
                </span>
                <span className="text-[11px] text-amber-700 dark:text-amber-400 mt-1 block font-mono">
                  Loose lots awaiting Farmer Patti
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 block">
                  Keel (Wastage) &amp; Shrinkage Δ
                </span>
                <span className="text-lg font-black font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-1 block">
                  {kgStockReconciliation.netShrinkageDeltaKg >= 0 ? '+' : ''}
                  {formatNumberIN(kgStockReconciliation.netShrinkageDeltaKg, 1)} KG
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 block font-mono">
                  Keel Sorted: In {formatNumberIN(kgStockReconciliation.keelInwardKg, 0)} / Out {formatNumberIN(kgStockReconciliation.keelOutwardKg, 0)} KG
                </span>
              </div>
            </div>
          </div>

          {/* Variety-Wise Multi-Table Reconciliation Matrix */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Variety-Wise Multi-Table Supply & Margin Matrix ({varietyRows.length} Varieties)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Joins Gate Lots, Toll Weighments, 90% Farmer Pattis, and Buyer Dispatch Invoices by Mango Variety
                </p>
              </div>
              <button
                type="button"
                onClick={handleExportVarietyCsv}
                className="px-3.5 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Export CSV</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    <th className="py-3 px-4">Mango Variety</th>
                    <th className="py-3 px-4 text-right">Inward KG</th>
                    <th className="py-3 px-4 text-right">Toll KG</th>
                    <th className="py-3 px-4 text-right">Farmer Billed KG</th>
                    <th className="py-3 px-4 text-right">Avg Farmer Rate</th>
                    <th className="py-3 px-4 text-right">Farmer Gross (₹)</th>
                    <th className="py-3 px-4 text-right">Buyer Outward KG</th>
                    <th className="py-3 px-4 text-right">Avg Buyer Rate</th>
                    <th className="py-3 px-4 text-right">Buyer Gross (₹)</th>
                    <th className="py-3 px-4 text-right">Spread (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {varietyRows.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 text-center text-slate-500 dark:text-slate-400">
                        No variety records found in the selected season or date range.
                      </td>
                    </tr>
                  ) : (
                    varietyRows.map((row) => (
                      <tr key={row.variety} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">{row.variety}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatNumberIN(row.inwardKg, 1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatNumberIN(row.tollKg, 1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-800 dark:text-emerald-400">
                          {formatNumberIN(row.farmerBilledKg, 1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {row.avgFarmerEffectiveRate > 0 ? formatINR(row.avgFarmerEffectiveRate) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(row.farmerGrossTotal, false)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatNumberIN(row.buyerDispatchedKg, 1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {row.avgBuyerRate > 0 ? formatINR(row.avgBuyerRate) : '—'}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(row.buyerGrossTotal, false)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                            row.estimatedSpread >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {formatINR(row.estimatedSpread, false)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Village-Wise Supply & Buyer Location Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Village-Wise Farmer Supply & Ledger Balance ({villageRows.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Aggregated tonnage, net Patti payable, and live ledger balance by village
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-2.5 px-4">Village</th>
                      <th className="py-2.5 px-4 text-right">Farmers</th>
                      <th className="py-2.5 px-4 text-right">Billed KG</th>
                      <th className="py-2.5 px-4 text-right">Net Patti (₹)</th>
                      <th className="py-2.5 px-4 text-right">Ledger Net (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {villageRows.map((v) => (
                      <tr key={v.village} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">{v.village}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {v.farmerCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {formatNumberIN(v.billedKg, 0)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(v.netPayable, false)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                            v.outstandingDue > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : v.outstandingDue < 0
                              ? 'text-red-700 dark:text-red-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatINR(v.outstandingDue, false)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Market Location-Wise Buyer Dispatch & Receivables ({buyerLocRows.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Dispatch volume, boxes, net invoiced, and recoverable buyer dues by destination
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-2.5 px-4">Destination</th>
                      <th className="py-2.5 px-4 text-right">Buyers</th>
                      <th className="py-2.5 px-4 text-right">Outward KG</th>
                      <th className="py-2.5 px-4 text-right">Net Invoiced (₹)</th>
                      <th className="py-2.5 px-4 text-right">Ledger Due (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {buyerLocRows.map((b) => (
                      <tr key={b.location} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">{b.location}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {b.buyerCount}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                          {formatNumberIN(b.dispatchedKg, 0)}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(b.netInvoiced, false)}
                        </td>
                        <td
                          className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                            b.outstandingDue > 0
                              ? 'text-red-700 dark:text-red-400'
                              : b.outstandingDue < 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {formatINR(b.outstandingDue, false)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: FINANCIAL TRIAL BALANCE & RELATIONAL LEDGER AUDIT
         ===================================================================== */}
      {activeTab === 'financial' && (
        <div className="space-y-6">
          {/* Financial Position Summary Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Farmer Net Patti Payable</div>
              <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatINR(trialBalance.farmerNetPayable, false)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Gross {formatINR(trialBalance.farmerGrossTotal, false)} · Ded{' '}
                {formatINR(trialBalance.farmerDeductionsTotal, false)}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Buyer Net Dispatched</div>
              <div className="text-2xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100 mt-2">
                {formatINR(trialBalance.buyerNetInvoiced, false)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Collected on Bills: {formatINR(trialBalance.buyerCollectedOnBills, false)}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Net Mandi Ledger Working Capital</div>
              <div
                className={`text-2xl font-black font-mono tabular-nums mt-2 ${
                  trialBalance.netMandiWorkingCapital >= 0
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {formatINR(trialBalance.netMandiWorkingCapital, false)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Buyer Recv {formatINR(trialBalance.buyerNetLedgerPosition, false)} vs Farmer Pay{' '}
                {formatINR(trialBalance.farmerNetLedgerPosition, false)}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <div className="text-xs font-bold text-slate-500 dark:text-slate-400">Billing Spread & Charges</div>
              <div className="text-2xl font-black font-mono tabular-nums text-amber-700 dark:text-amber-400 mt-2">
                {formatINR(trialBalance.estimatedMandiCommissionAndCharges, false)}
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mt-2">
                Loading {formatINR(trialBalance.buyerLoadingTotal, false)} · Unloading{' '}
                {formatINR(trialBalance.farmerUnloadingTotal, false)}
              </div>
            </div>
          </div>

          {/* Payment Mode Cashflow & Transaction Type Trial Balance */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Cashflow by Payment Mode (Cash · UPI · NEFT)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Real counter inflows from Buyers vs payouts & advances disbursed to Farmers
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-2.5 px-4">Mode</th>
                      <th className="py-2.5 px-4 text-right">Entries</th>
                      <th className="py-2.5 px-4 text-right">Collections (In)</th>
                      <th className="py-2.5 px-4 text-right">Payouts (Out)</th>
                      <th className="py-2.5 px-4 text-right">Net Cashflow</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {trialBalance.paymentModeBreakdown.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-500 dark:text-slate-400">
                          No cash/UPI/NEFT payment entries in this range.
                        </td>
                      </tr>
                    ) : (
                      trialBalance.paymentModeBreakdown.map((m) => (
                        <tr key={m.mode} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                          <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">{m.mode}</td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                            {m.txCount}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatINR(m.buyerCollections)}
                          </td>
                          <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-red-700 dark:text-red-400">
                            {formatINR(m.farmerPayouts)}
                          </td>
                          <td
                            className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                              m.netCashflow >= 0
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {formatINR(m.netCashflow)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Double-Entry Ledger Trial Balance by Voucher Type
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Complete breakdown of all {dateFilteredInput.transactions.length} ledger transactions
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleExportTrialBalanceCsv}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>CSV</span>
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-2.5 px-4">Voucher Type</th>
                      <th className="py-2.5 px-4 text-right">Count</th>
                      <th className="py-2.5 px-4 text-right">Total Credit (₹)</th>
                      <th className="py-2.5 px-4 text-right">Total Debit (₹)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {trialBalance.transactionTypeBreakdown.map((t) => (
                      <tr key={t.type} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-2.5 px-4 font-bold text-slate-900 dark:text-slate-100">{t.type}</td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {t.count}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                          {t.creditTotal > 0 ? formatINR(t.creditTotal) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-red-700 dark:text-red-400 font-semibold">
                          {t.debitTotal > 0 ? formatINR(t.debitTotal) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Live Relational Integrity & Ledger Reconciliation Inspector */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Multi-Table Referential Integrity & Ledger Accuracy Audit
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Verifies foreign keys & exact rupee parity across Farmers, Buyers, Lots, Toll, Bills, and Ledger Transactions ({auditResult.totalChecksPerformed} live checks)
                </p>
              </div>

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={handleRunReconciliation}
                  disabled={isReconciling}
                  className="px-4 py-2 bg-[#102b24] hover:bg-emerald-900 disabled:opacity-60 text-amber-300 text-xs font-extrabold rounded-xl flex items-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isReconciling ? 'animate-spin' : ''}`} />
                  <span>
                    {isReconciling ? 'Reconciling...' : 'Reconcile & Sync All Tables'}
                  </span>
                </button>
              )}
            </div>

            {auditResult.isHealthy ? (
              <div className="p-8 text-center space-y-2">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  100% Relational & Financial Parity Verified
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xl mx-auto">
                  Every Farmer Patti, Buyer Invoice, Opening Balance, Lot Link, Toll Weighment, and Ledger Transaction matches across all collections with zero discrepancies.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                      <th className="py-2.5 px-4">Severity</th>
                      <th className="py-2.5 px-4">Table / Entity</th>
                      <th className="py-2.5 px-4">Record</th>
                      <th className="py-2.5 px-4">Discrepancy Details</th>
                      <th className="py-2.5 px-4 text-right">Expected vs Actual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                    {auditResult.issues.map((issue) => (
                      <tr key={issue.id} className="hover:bg-amber-50/40 dark:hover:bg-amber-950/30">
                        <td className="py-2.5 px-4 font-bold">
                          <span
                            className={
                              issue.severity === 'error'
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {issue.severity === 'error' ? 'Error' : 'Sync Notice'}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 font-mono text-slate-700 dark:text-slate-300">
                          {issue.entityType}
                        </td>
                        <td className="py-2.5 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">
                          {issue.label}
                        </td>
                        <td className="py-2.5 px-4 text-slate-700 dark:text-slate-300">{issue.description}</td>
                        <td className="py-2.5 px-4 text-right font-mono text-slate-600 dark:text-slate-400">
                          {issue.expectedValue || '—'} / {issue.actualValue || '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 3: CROSS-OPERATOR ANALYTICS
         ===================================================================== */}
      {activeTab === 'operators' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Cross-Operator Productivity, Billing & Handover Scorecard
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compares Farmer Pattis, Buyer Invoices, Toll Weighments, Handovers (✓ Given), and Ledger Vouchers across all operators
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedOperatorName}
                  onChange={(e) => setSelectedOperatorName(e.target.value)}
                  className="px-3 py-1.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 min-w-[200px] cursor-pointer"
                >
                  <option value="ALL">All Operators ({operatorRows.length})</option>
                  {operatorRows.map((op) => (
                    <option key={op.operatorName} value={op.operatorName}>
                      {op.operatorName} ({op.roleLabel})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={handleExportOperatorsCsv}
                  className="px-3.5 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    <th className="py-3 px-4">Operator</th>
                    <th className="py-3 px-4 text-right">Farmer Pattis</th>
                    <th className="py-3 px-4 text-right">Patti Volume (₹)</th>
                    <th className="py-3 px-4 text-right">Buyer Invoices</th>
                    <th className="py-3 px-4 text-right">Invoice Volume (₹)</th>
                    <th className="py-3 px-4 text-right">Toll Weighed (KG)</th>
                    <th className="py-3 px-4 text-right">Handovers (`✓ Given`)</th>
                    <th className="py-3 px-4 text-right">Ledger Entries</th>
                    <th className="py-3 px-4 text-right">Audit Actions</th>
                    <th className="py-3 px-4 text-right">Last Active</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {operatorRows.map((op) => {
                    const isFocused = selectedOperatorName === op.operatorName;
                    return (
                      <tr
                        key={op.operatorName}
                        onClick={() =>
                          setSelectedOperatorName(isFocused ? 'ALL' : op.operatorName)
                        }
                        className={`cursor-pointer transition-colors ${
                          isFocused
                            ? 'bg-amber-50/70 dark:bg-amber-950/40'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-slate-100">{op.operatorName}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {op.roleLabel} · {op.designation}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                          {op.farmerBillsCount}
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">
                            {formatNumberIN(op.farmerBillsKg, 0)} KG
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-emerald-800 dark:text-emerald-400">
                          {formatINR(op.farmerBillsNetValue, false)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                          {op.buyerBillsCount}
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">
                            {formatNumberIN(op.buyerBillsKg, 0)} KG
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                          {formatINR(op.buyerBillsNetValue, false)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatNumberIN(op.tollWeighedKg, 0)} KG
                          <div className="text-[10px] text-slate-400 dark:text-slate-500">
                            {op.tollEntriesCount} trips
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
                          {op.handoversCompleted}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {op.ledgerTxsCount}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {op.auditEventsTotal}
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {op.lastActiveAt ? formatDateTimeIN(op.lastActiveAt) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Selected Operator Breakdown & Recent Cross-Module Trail */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {focusedOperator
                    ? `${focusedOperator.operatorName} — Bills & Invoices Issued`
                    : 'Recent Operator-Attributed Bills & Invoices'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {focusedOperator
                    ? `${focusedOperator.createEvents} creates · ${focusedOperator.paymentEvents} payments · ${focusedOperator.printEvents} prints`
                    : 'Click any operator row above to filter their individual activity & bills'}
                </p>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs max-h-[380px] overflow-y-auto">
                {focusedOperatorBills.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                    No bills or invoices recorded by {selectedOperatorName} in this date range.
                  </div>
                ) : (
                  focusedOperatorBills.map((item) => (
                    <div
                      key={item.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-slate-900 dark:text-slate-100 truncate">
                          <span className="font-mono">{item.docNo}</span> · {item.party}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.kind} · {item.date} · Operator: <strong>{item.operator}</strong>
                        </div>
                      </div>
                      <div className="text-right font-mono tabular-nums shrink-0">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {formatINR(item.amount, false)}
                        </div>
                        <div className="text-[10px] text-slate-500 dark:text-slate-400">
                          {formatNumberIN(item.kg, 0)} KG ·{' '}
                          {item.isGiven ? '✓ Given' : 'Pending Handover'}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  {focusedOperator
                    ? `${focusedOperator.operatorName} — Audit Timeline`
                    : 'Cross-Operator Audit Stream'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Every create, update, payment, print, handover, and delete attributed by user
                </p>
              </div>
              <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs max-h-[380px] overflow-y-auto">
                {focusedOperatorLogs.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                    No audit activity recorded for this selection.
                  </div>
                ) : (
                  focusedOperatorLogs.map((log) => (
                    <div key={log.id} className="px-5 py-3 space-y-1 hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {log.userName}{' '}
                          <span className="font-normal text-slate-500 dark:text-slate-400">
                            · {log.action} · {log.module}
                          </span>
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 dark:text-slate-500 shrink-0">
                          {formatDateTimeIN(log.timestamp)}
                        </span>
                      </div>
                      <p className="text-slate-700 dark:text-slate-300 leading-relaxed">{log.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 4: TOP FARMERS & BUYERS RANKINGS
         ===================================================================== */}
      {activeTab === 'rankings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Top Farmers by Patti Volume & Tonnage ({rankings.topFarmers.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ranked by total net crop credit issued across Pattis
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    <th className="py-2.5 px-4">Farmer</th>
                    <th className="py-2.5 px-4 text-right">Bills</th>
                    <th className="py-2.5 px-4 text-right">Weight (KG)</th>
                    <th className="py-2.5 px-4 text-right">Patti Total (₹)</th>
                    <th className="py-2.5 px-4 text-right">Ledger Net (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {rankings.topFarmers.slice(0, 15).map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {f.name}{' '}
                          <span className="font-mono font-normal text-slate-500 dark:text-slate-400">({f.code})</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{f.subLabel}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {f.billsCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {formatNumberIN(f.totalKg, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                        {formatINR(f.totalValue, false)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                          f.netLedgerBalance > 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : f.netLedgerBalance < 0
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {formatINR(f.netLedgerBalance, false)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Top Buyers by Dispatch Value & Realization ({rankings.topBuyers.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Ranked by total net dispatch invoice volume
                </p>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 dark:text-slate-500" />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                    <th className="py-2.5 px-4">Buyer</th>
                    <th className="py-2.5 px-4 text-right">Invoices</th>
                    <th className="py-2.5 px-4 text-right">Weight (KG)</th>
                    <th className="py-2.5 px-4 text-right">Invoiced (₹)</th>
                    <th className="py-2.5 px-4 text-right">Ledger Due (₹)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                  {rankings.topBuyers.slice(0, 15).map((b) => (
                    <tr key={b.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {b.name}{' '}
                          <span className="font-mono font-normal text-amber-700 dark:text-amber-400">({b.code})</span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{b.subLabel}</div>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                        {b.billsCount}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200">
                        {formatNumberIN(b.totalKg, 0)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-bold text-slate-900 dark:text-slate-100">
                        {formatINR(b.totalValue, false)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums font-bold ${
                          b.netLedgerBalance > 0
                            ? 'text-red-700 dark:text-red-400'
                            : b.netLedgerBalance < 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {formatINR(b.netLedgerBalance, false)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 5: RELATIONAL SQL WORKBENCH & NORMALIZED SCHEMA
         ===================================================================== */}
      {activeTab === 'sql' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          {/* Normalized Tables & Views Directory */}
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                  <Table2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                  <span>Relational SQL Schema (13 Tables · 4 Views)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any table or view to inspect its rows in SQL
                </p>
              </div>
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[620px] overflow-y-auto">
              {MANDI_SQL_SCHEMA_CATALOG.map((item) => (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleRunSqlQuery(`SELECT * FROM ${item.name} LIMIT 50;`)}
                  className="w-full px-5 py-3 text-left hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors flex items-start justify-between gap-3 cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-900 dark:text-slate-100">
                        {item.name}
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                          item.kind === 'view'
                            ? 'bg-amber-50 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800'
                            : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                        }`}
                      >
                        {item.kind}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">{item.description}</p>
                    <p className="font-mono text-[10px] text-slate-400 dark:text-slate-500 mt-0.5 truncate">
                      {item.keyColumns}
                    </p>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums text-slate-700 dark:text-slate-300 shrink-0">
                    {sqlTableCounts[item.name] ?? 0}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Read-Only SQL Query Workbench & Results */}
          <div className="xl:col-span-2 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Live Relational SQL Query Workbench
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Run multi-table SQL JOINs, aggregations, or foreign-key checks across live Mandi tables
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadSqliteDb}
                    disabled={!sqlDatabases?.fullDb}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export .sqlite</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadSqlDump}
                    className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                    <span>Export MySQL/SQLite .sql</span>
                  </button>
                </div>
              </div>

              {/* Preset Report Templates */}
              <div className="flex flex-wrap gap-1.5">
                {MANDI_SQL_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPresetSql(preset.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                      selectedPresetId === preset.id
                        ? 'bg-[#102b24] text-amber-300 border-[#102b24]'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                    }`}
                  >
                    {preset.title}
                  </button>
                ))}
              </div>

              <textarea
                value={sqlQueryText}
                onChange={(e) => setSqlQueryText(e.target.value)}
                rows={7}
                spellCheck={false}
                className="w-full p-4 rounded-xl bg-slate-950! text-emerald-200! font-mono text-xs leading-relaxed border border-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                placeholder="SELECT * FROM v_farmer_balances ORDER BY total_net_payable DESC;"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  Read-only SQL execution (`SELECT`, `WITH`, `PRAGMA`, `EXPLAIN`) · Foreign keys enforced via `PRAGMA foreign_keys = ON`
                </span>
                <div className="flex items-center gap-2">
                  {sqlQueryResult && !sqlQueryResult.error && sqlQueryResult.columns.length > 0 && (
                    <button
                      type="button"
                      onClick={handleExportSqlResultCsv}
                      className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export Result CSV</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleRunSqlQuery()}
                    disabled={!sqlDatabases?.filteredDb}
                    className="px-4 py-2 bg-[#102b24] hover:bg-emerald-900 disabled:opacity-50 text-amber-300 text-xs font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>Run SQL Query</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Query Result Grid */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100">SQL Result Set</h4>
                {sqlQueryResult && !sqlQueryResult.error && (
                  <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                    {sqlQueryResult.rowCount} row(s) · {sqlQueryResult.executionMs} ms
                  </span>
                )}
              </div>

              {sqlQueryResult?.error ? (
                <div className="p-6 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/60 font-mono">
                  {sqlQueryResult.error}
                </div>
              ) : !sqlQueryResult || sqlQueryResult.columns.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Select a preset report or click Run SQL Query to execute against the Mandi SQL database.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse">
                    <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700">
                      <tr className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                        {sqlQueryResult.columns.map((col) => (
                          <th key={col} className="py-2.5 px-4 whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                      {sqlQueryResult.values.length === 0 ? (
                        <tr>
                          <td
                            colSpan={sqlQueryResult.columns.length}
                            className="py-8 text-center text-slate-500 dark:text-slate-400"
                          >
                            Query returned 0 rows.
                          </td>
                        </tr>
                      ) : (
                        sqlQueryResult.values.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                            {row.map((val, cIdx) => {
                              const isNum = typeof val === 'number';
                              return (
                                <td
                                  key={cIdx}
                                  className={`py-2.5 px-4 whitespace-nowrap ${
                                    isNum
                                      ? 'font-mono tabular-nums text-slate-900 dark:text-slate-100 font-semibold'
                                      : 'text-slate-700 dark:text-slate-300'
                                  }`}
                                >
                                  {val === null || val === undefined ? 'NULL' : String(val)}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: MODERNIZED ROLE-SPECIFIC FARMER & BUYER STATEMENTS */}
      {activeTab === 'statements' && (
        <div className="space-y-6">
          {/* Statement Builder Controls (Hidden when printing) */}
          <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Modernized Account Statements — Distinct Farmer &amp; Buyer Formats
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {statementRole === 'farmer'
                    ? 'Farmer Format: Bilingual APMC Grower Harvest Broadsheet (90% Patti Breakdown + Passbook Running Balance)'
                    : 'Buyer Format: Commercial Dispatch & Trade Receivables Statement (Invoice Register + Collections Ledger)'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
                  <button
                    type="button"
                    onClick={() => {
                      setStatementRole('farmer');
                      setSelectedStatementPartyId('');
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      statementRole === 'farmer'
                        ? 'bg-[#14532d] text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Farmer Broadsheet ({farmers.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStatementRole('buyer');
                      setSelectedStatementPartyId('');
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      statementRole === 'buyer'
                        ? 'bg-slate-900 text-sky-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    Buyer Commercial Statement ({buyers.length})
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleExportActiveStatementCsv}
                  disabled={!activeStatementPartyId}
                  className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50 text-slate-800 dark:text-slate-100 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>

                <button
                  type="button"
                  onClick={() => window.print()}
                  disabled={!activeStatementPartyId}
                  className="px-4 py-2 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 text-xs font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print / Save PDF</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="md:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={statementSearch}
                  onChange={(e) => setStatementSearch(e.target.value)}
                  placeholder={
                    statementRole === 'farmer'
                      ? 'Filter farmers by name, F-code, village, mobile...'
                      : 'Filter buyers by firm, B-code, destination, mobile...'
                  }
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="md:col-span-7">
                <select
                  value={activeStatementPartyId}
                  onChange={(e) => setSelectedStatementPartyId(e.target.value)}
                  className="w-full px-3.5 py-2 border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  {statementPartyOptions.length === 0 ? (
                    <option value="">No matching {statementRole} accounts found</option>
                  ) : (
                    statementPartyOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.code} · {opt.name} — {opt.sublabel} ({opt.mobile || 'No Mobile'})
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>
          </div>

          {/* Live Rendered Printable Document Sheet */}
          {activeStatementPartyId ? (
            <div className="pb-6">
              {statementRole === 'farmer' ? (
                <FarmerModernStatement
                  farmerId={activeStatementPartyId}
                  fromDate={fromDate || undefined}
                  toDate={toDate || undefined}
                  documentId="printable-area"
                />
              ) : (
                <BuyerModernStatement
                  buyerId={activeStatementPartyId}
                  fromDate={fromDate || undefined}
                  toDate={toDate || undefined}
                  documentId="printable-area"
                />
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-500 dark:text-slate-400">
              No {statementRole} accounts match the current search filter.
            </div>
          )}
        </div>
      )}

      {/* TAB 7: SEASON PROFIT & LOSS STATEMENT (AUTHORIZED EXECUTIVE ONLY) */}
      {activeTab === 'profit_loss' && canViewProfitLoss && <SeasonProfitLossView />}
    </div>
  );
};
