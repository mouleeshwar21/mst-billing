import React, { useEffect, useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  Truck,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  Scale,
  QrCode,
  Users,
  BookOpen,
  TrendingUp,
  Globe,
  ShoppingBag,
  IndianRupee,
  Search,
  Package,
  ArrowLeftRight,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useMandi } from '../context/MandiContext';
import { ActiveModule } from '../types';
import { formatINR, formatNumberIN } from '../utils/formatters';

interface DashboardViewProps {
  onNavigate: (mod: ActiveModule) => void;
}

interface AnimatedCounterProps {
  value: number;
  formatter: (val: number) => string;
  duration?: number;
  delay?: number;
}

const AnimatedCounter: React.FC<AnimatedCounterProps> = ({
  value,
  formatter,
  duration = 650,
  delay = 100,
}) => {
  const [displayValue, setDisplayValue] = useState<number>(0);

  useEffect(() => {
    let rafId: number;
    let startTime: number | null = null;

    const timerId = window.setTimeout(() => {
      const step = (timestamp: number) => {
        if (!startTime) startTime = timestamp;
        const elapsed = timestamp - startTime;
        const progress = Math.min(elapsed / duration, 1);
        const eased = 1 - Math.pow(1 - progress, 3);
        setDisplayValue(value * eased);

        if (progress < 1) {
          rafId = window.requestAnimationFrame(step);
        } else {
          setDisplayValue(value);
        }
      };
      rafId = window.requestAnimationFrame(step);
    }, delay);

    return () => {
      window.clearTimeout(timerId);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [value, duration, delay]);

  return <>{formatter(displayValue)}</>;
};

const bentoContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.02,
    },
  },
};

const bentoCardVariants = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring' as const,
      stiffness: 360,
      damping: 28,
      mass: 0.85,
    },
  },
};

type UnifiedBillType = 'ALL' | 'FARMER_PATTI' | 'MANDI_PURCHASE' | 'BUYER_INVOICE';
type UnifiedStatusFilter = 'ALL' | 'UNPAID' | 'PARTIAL' | 'SETTLED';

interface UnifiedOperationalRow {
  id: string;
  type: 'FARMER_PATTI' | 'MANDI_PURCHASE' | 'BUYER_INVOICE';
  refNumber: string;
  date: string;
  createdAt: string;
  partyName: string;
  partyCode: string;
  subLabel: string;
  varietiesSummary: string;
  totalWeightKg: number;
  netAmount: number;
  balanceAmount: number;
  status: 'UNPAID' | 'PARTIAL' | 'SETTLED';
  isGiven: boolean;
  vehicleNumber?: string;
  hasPass?: boolean;
  targetModule: ActiveModule;
}

export const DashboardView: React.FC<DashboardViewProps> = ({ onNavigate }) => {
  const {
    currentUser,
    inwardLots,
    tollEntries,
    farmerBills,
    buyerBills,
    mandiPurchases,
    ownVehicleExports,
    farmers,
    buyers,
    transactions,
    setLotToConvert,
  } = useMandi();

  const [billTypeFilter, setBillTypeFilter] = useState<UnifiedBillType>('ALL');
  const [billStatusFilter, setBillStatusFilter] = useState<UnifiedStatusFilter>('ALL');
  const [billSearchQuery, setBillSearchQuery] = useState<string>('');
  const [watchlistSearch, setWatchlistSearch] = useState<string>('');

  const canViewProfitLoss = Boolean(
    currentUser?.canViewProfitLoss === true && currentUser?.loginAccountId === 'mstraders2011'
  );

  // 1. Available Stock (KG) by variety: unbilled arrived lots + unbilled toll entries + unexported mandi purchases
  const arrivedLots = useMemo(
    () => inwardLots.filter((l) => l.status === 'Arrived'),
    [inwardLots]
  );

  const stockSummary = useMemo(() => {
    const varietyMap = new Map<string, number>();
    let totalKg = 0;

    arrivedLots.forEach((lot) => {
      const kg = Number(lot.totalWeightKg) || 0;
      if (kg <= 0) return;
      totalKg += kg;
      const v = (lot.variety || 'Mixed').trim();
      varietyMap.set(v, (varietyMap.get(v) || 0) + kg);
    });

    tollEntries
      .filter((t) => !t.buyerBilled && (Number(t.quantityKg) || 0) > 0)
      .forEach((t) => {
        const kg = Number(t.quantityKg) || 0;
        totalKg += kg;
        const v = (t.variety || 'Mixed').trim();
        varietyMap.set(v, (varietyMap.get(v) || 0) + kg);
      });

    mandiPurchases
      .filter((mp) => !mp.linkedExportLoadId && (Number(mp.totalWeightKg) || 0) > 0)
      .forEach((mp) => {
        const kg = Number(mp.totalWeightKg) || 0;
        totalKg += kg;
        if (mp.items.length > 0) {
          mp.items.forEach((it) => {
            const itKg = Number(it.totalWeightKg) || 0;
            const v = (it.variety || 'Mixed').trim();
            varietyMap.set(v, (varietyMap.get(v) || 0) + itKg);
          });
        } else {
          varietyMap.set('Mandi Stock', (varietyMap.get('Mandi Stock') || 0) + kg);
        }
      });

    const topVarieties = Array.from(varietyMap.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);

    return { totalKg, topVarieties };
  }, [arrivedLots, tollEntries, mandiPurchases]);

  // 2. Pending Farmer Payouts (₹)
  const farmerPayoutStats = useMemo(() => {
    let pendingAmount = 0;
    let pendingCount = 0;
    let givenCount = 0;
    farmerBills.forEach((fb) => {
      const bal = Math.max(0, Number(fb.balanceAmount) || 0);
      if (bal > 0) {
        pendingAmount += bal;
        pendingCount += 1;
      }
      if (fb.isGiven) givenCount += 1;
    });
    const handoverPct =
      farmerBills.length > 0 ? Math.round((givenCount / farmerBills.length) * 100) : 0;
    return { pendingAmount, pendingCount, givenCount, handoverPct };
  }, [farmerBills]);

  // 3. Net Receivables (Buyers owe MST) vs Payables (MST owes outside Mandis/Suppliers)
  const receivablesVsPayables = useMemo(() => {
    const buyerReceivable = buyerBills.reduce(
      (sum, bb) => sum + Math.max(0, Number(bb.balanceDue) || 0),
      0
    );
    const mandiPayable = mandiPurchases.reduce(
      (sum, mp) => sum + Math.max(0, Number(mp.balancePayable) || 0),
      0
    );
    const unpaidBuyerCount = buyerBills.filter((b) => (Number(b.balanceDue) || 0) > 0).length;
    const unpaidMandiCount = mandiPurchases.filter(
      (p) => (Number(p.balancePayable) || 0) > 0
    ).length;
    return {
      buyerReceivable,
      mandiPayable,
      netPosition: buyerReceivable - mandiPayable,
      unpaidBuyerCount,
      unpaidMandiCount,
    };
  }, [buyerBills, mandiPurchases]);

  // 4. Active Truck Dispatches (Own Vehicle Loads in Loading / In Transit + Buyer Dispatches with E-Way / Gate Pass)
  const dispatchStats = useMemo(() => {
    const activeExports = ownVehicleExports.filter(
      (ex) => ex.status === 'Loading' || ex.status === 'In Transit'
    );
    const ewayCount = buyerBills.filter((bb) => Boolean(bb.ewayBillNumber?.trim())).length;
    const gatePassCount = buyerBills.filter((bb) => Boolean(bb.gatePassNumber?.trim())).length;
    return {
      activeExportCount: activeExports.length,
      totalDispatches: buyerBills.length + ownVehicleExports.length,
      ewayCount,
      gatePassCount,
    };
  }, [ownVehicleExports, buyerBills]);

  // 5. Operational Table: Unified Recent Bills & Dispatches
  const unifiedRows = useMemo<UnifiedOperationalRow[]>(() => {
    const rows: UnifiedOperationalRow[] = [];

    farmerBills.forEach((fb) => {
      const status: 'UNPAID' | 'PARTIAL' | 'SETTLED' =
        fb.paymentStatus === 'Paid' || fb.balanceAmount <= 0
          ? 'SETTLED'
          : fb.paymentStatus === 'Partial'
          ? 'PARTIAL'
          : 'UNPAID';
      rows.push({
        id: `FB-${fb.id}`,
        type: 'FARMER_PATTI',
        refNumber: fb.billNumber,
        date: fb.date,
        createdAt: fb.createdAt,
        partyName: fb.farmerName,
        partyCode: fb.accountNumber,
        subLabel: fb.village || 'Farmer',
        varietiesSummary: fb.items
          .map((i) => `${i.variety} (${formatNumberIN(i.quantityKg, 0)}kg)`)
          .join(', '),
        totalWeightKg: fb.totalWeightKg,
        netAmount: fb.netPayable,
        balanceAmount: Math.max(0, fb.balanceAmount),
        status,
        isGiven: Boolean(fb.isGiven),
        targetModule: 'bills_history',
      });
    });

    mandiPurchases.forEach((mp) => {
      const status: 'UNPAID' | 'PARTIAL' | 'SETTLED' =
        mp.paymentStatus === 'Paid' || mp.balancePayable <= 0
          ? 'SETTLED'
          : mp.paymentStatus === 'Partial'
          ? 'PARTIAL'
          : 'UNPAID';
      rows.push({
        id: `MP-${mp.id}`,
        type: 'MANDI_PURCHASE',
        refNumber: mp.purchaseNumber,
        date: mp.date,
        createdAt: mp.createdAt,
        partyName: mp.supplierName,
        partyCode: mp.supplierCode,
        subLabel: mp.supplierLocation || 'Outside Mandi',
        varietiesSummary: mp.items
          .map((i) => `${i.variety} (${formatNumberIN(i.totalWeightKg, 0)}kg)`)
          .join(', '),
        totalWeightKg: mp.totalWeightKg,
        netAmount: mp.netPurchaseAmount,
        balanceAmount: Math.max(0, mp.balancePayable),
        status,
        isGiven: Boolean(mp.isGiven),
        vehicleNumber: mp.vehicleNumber,
        targetModule: 'own_export',
      });
    });

    buyerBills.forEach((bb) => {
      const status: 'UNPAID' | 'PARTIAL' | 'SETTLED' =
        bb.paymentStatus === 'Paid' || bb.balanceDue <= 0
          ? 'SETTLED'
          : bb.paymentStatus === 'Partial'
          ? 'PARTIAL'
          : 'UNPAID';
      rows.push({
        id: `BB-${bb.id}`,
        type: 'BUYER_INVOICE',
        refNumber: bb.invoiceNumber,
        date: bb.date,
        createdAt: bb.createdAt,
        partyName: bb.buyerName,
        partyCode: bb.buyerCode,
        subLabel: bb.location || 'Buyer Dispatch',
        varietiesSummary: bb.items
          .map((i) => `${i.variety} (${formatNumberIN(i.totalWeightKg, 0)}kg)`)
          .join(', '),
        totalWeightKg: bb.totalWeightKg,
        netAmount: bb.netAmount,
        balanceAmount: Math.max(0, bb.balanceDue),
        status,
        isGiven: Boolean(bb.isGiven),
        vehicleNumber: bb.vehicleNumber,
        hasPass: Boolean(bb.ewayBillNumber?.trim() || bb.gatePassNumber?.trim()),
        targetModule: 'bills_history',
      });
    });

    return rows.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      if (dateCmp !== 0) return dateCmp;
      return (b.createdAt || '').localeCompare(a.createdAt || '');
    });
  }, [farmerBills, mandiPurchases, buyerBills]);

  const filteredOperationalRows = useMemo(() => {
    const q = billSearchQuery.trim().toLowerCase();
    return unifiedRows
      .filter((row) => {
        if (billTypeFilter !== 'ALL' && row.type !== billTypeFilter) return false;
        if (billStatusFilter !== 'ALL' && row.status !== billStatusFilter) return false;
        if (!q) return true;
        return (
          row.refNumber.toLowerCase().includes(q) ||
          row.partyName.toLowerCase().includes(q) ||
          row.partyCode.toLowerCase().includes(q) ||
          row.varietiesSummary.toLowerCase().includes(q) ||
          (row.vehicleNumber && row.vehicleNumber.toLowerCase().includes(q))
        );
      })
      .slice(0, 15);
  }, [unifiedRows, billTypeFilter, billStatusFilter, billSearchQuery]);

  // 6. Unified Party Balance Watchlist (prioritizing two-way/mutual parties + active balances)
  const watchlistParties = useMemo(() => {
    const buyerSalesMap = new Map<string, number>();
    const mandiPurchaseMap = new Map<string, number>();
    const txNetMap = new Map<string, { dr: number; cr: number }>();

    buyerBills.forEach((bb) => {
      buyerSalesMap.set(bb.buyerId, (buyerSalesMap.get(bb.buyerId) || 0) + (Number(bb.netAmount) || 0));
    });
    mandiPurchases.forEach((mp) => {
      mandiPurchaseMap.set(
        mp.supplierBuyerId,
        (mandiPurchaseMap.get(mp.supplierBuyerId) || 0) + (Number(mp.netPurchaseAmount) || 0)
      );
    });
    transactions.forEach((tx) => {
      if (tx.partyType !== 'buyer') return;
      const cur = txNetMap.get(tx.partyId) || { dr: 0, cr: 0 };
      cur.dr += Number(tx.debit) || 0;
      cur.cr += Number(tx.credit) || 0;
      txNetMap.set(tx.partyId, cur);
    });

    const list = buyers.map((b) => {
      const salesTotal = buyerSalesMap.get(b.id) || 0;
      const purchaseTotal = mandiPurchaseMap.get(b.id) || 0;
      const txTotals = txNetMap.get(b.id) || { dr: 0, cr: 0 };
      const netDr = Math.round((txTotals.dr - txTotals.cr) * 100) / 100;
      const isMutual = b.partnerRole === 'both' || (salesTotal > 0 && purchaseTotal > 0);
      return {
        id: b.id,
        code: b.buyerCode,
        name: b.name,
        mandiName: b.mandiName || b.companyName || '',
        contact: b.mandiMobile || (b.mobile !== 'N/A' ? b.mobile : ''),
        location: b.location,
        isMutual,
        partnerRole: b.partnerRole || 'buyer',
        salesTotal,
        purchaseTotal,
        netDr, // > 0 => Receivable (Dr), < 0 => Payable (Cr)
      };
    });

    const q = watchlistSearch.trim().toLowerCase();
    return list
      .filter((item) => {
        const hasActivity = item.isMutual || item.salesTotal > 0 || item.purchaseTotal > 0 || Math.abs(item.netDr) > 0;
        if (!hasActivity && !q) return false;
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          item.code.toLowerCase().includes(q) ||
          item.mandiName.toLowerCase().includes(q) ||
          item.contact.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.isMutual !== b.isMutual) return a.isMutual ? -1 : 1;
        return Math.abs(b.netDr) - Math.abs(a.netDr);
      })
      .slice(0, 12);
  }, [buyers, buyerBills, mandiPurchases, transactions, watchlistSearch]);

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Compact Header & One-Click Quick Action Bar */}
      <motion.div
        variants={bentoCardVariants}
        className="relative overflow-hidden rounded-2xl mst-hero-card border text-white p-5 shadow-[0_14px_35px_rgba(16,43,36,0.2)]"
      >
        <div
          className="pointer-events-none absolute -right-16 -top-20 w-80 h-80 rounded-full blur-3xl opacity-30"
          style={{
            background:
              'radial-gradient(circle, rgba(245, 158, 11, 0.55) 0%, rgba(16, 185, 129, 0.25) 60%, transparent 100%)',
          }}
        />

        <div className="relative z-10 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-emerald-300/90">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Sri Manjunathaswamy Traders · Srinivasapur APMC Yard</span>
            </div>
            <h2 className="text-lg md:text-xl font-extrabold tracking-tight text-white">
              Operational Mandi &amp; Unified Ledger Command Center
            </h2>
          </div>

          {/* Quick Action Bar (One-Click Entry) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('farmer_billing')}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>+ New Farmer Patti</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('own_export')}
              className="px-3.5 py-2 rounded-xl bg-sky-400 hover:bg-sky-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>+ New Mandi Purchase</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('buyer_billing')}
              className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>+ New Buyer / Export Invoice</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('party_ledgers')}
              className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer backdrop-blur-md"
            >
              <ArrowLeftRight className="w-3.5 h-3.5 text-amber-300" />
              <span>+ Record Payment / Contra</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('inward_lots')}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-amber-300" />
              <span>+ Gate Lot</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              onClick={() => onNavigate('toll_section')}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <Scale className="w-3.5 h-3.5 text-emerald-300" />
              <span>+ Toll Weighment</span>
            </motion.button>

            {canViewProfitLoss && (
              <motion.button
                type="button"
                whileHover={{ y: -2 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => onNavigate('profit_loss')}
                className="px-3 py-2 rounded-xl bg-white text-emerald-950 hover:bg-amber-50 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shadow-md border border-amber-300"
              >
                <TrendingUp className="w-3.5 h-3.5 text-emerald-700" />
                <span>P&amp;L</span>
              </motion.button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Top High-Contrast KPI Strip (4 Operational Cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* KPI 1: Available Stock (in kg) by Variety */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -3 }}
          onClick={() => onNavigate('inward_lots')}
          className="bg-white dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Available Stock (On Hand)
              </span>
              <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/70 dark:border-amber-700/50 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:bg-amber-500 group-hover:text-white transition-colors">
                <Package className="w-4 h-4" />
              </div>
            </div>

            <p className="text-2xl font-black font-mono text-slate-900 dark:text-white mt-2 tracking-tight">
              <AnimatedCounter
                value={stockSummary.totalKg}
                formatter={(v) => `${formatNumberIN(Math.round(v), 0)} KG`}
                delay={60}
              />
            </p>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800">
            {stockSummary.topVarieties.length === 0 ? (
              <span className="text-[11px] text-slate-500 dark:text-slate-400">
                No unbilled loose stock on yard
              </span>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {stockSummary.topVarieties.map(([variety, kg]) => (
                  <span
                    key={variety}
                    className="px-2 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/60 border border-amber-200/70 dark:border-amber-800 text-[10px] font-bold text-amber-900 dark:text-amber-200 font-mono"
                  >
                    {variety}: {formatNumberIN(Math.round(kg), 0)}kg
                  </span>
                ))}
              </div>
            )}
          </div>
        </motion.div>

        {/* KPI 2: Pending Farmer Payouts (₹) */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -3 }}
          onClick={() => onNavigate('farmer_billing')}
          className="bg-white dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Pending Farmer Payouts
              </span>
              <div className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200/70 dark:border-rose-700/50 flex items-center justify-center text-rose-600 dark:text-rose-400 group-hover:bg-rose-600 group-hover:text-white transition-colors">
                <IndianRupee className="w-4 h-4" />
              </div>
            </div>

            <p className="text-2xl font-black font-mono text-rose-700 dark:text-rose-400 mt-2 tracking-tight">
              <AnimatedCounter
                value={farmerPayoutStats.pendingAmount}
                formatter={(v) => formatINR(Math.round(v), false)}
                delay={110}
              />
            </p>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-slate-600 dark:text-slate-300">
              <strong>{farmerPayoutStats.pendingCount}</strong> Unpaid / Partial Pattis
            </span>
            <span className="font-bold text-emerald-700 dark:text-emerald-300">
              {farmerPayoutStats.givenCount}/{farmerBills.length} ✓ Given
            </span>
          </div>
        </motion.div>

        {/* KPI 3: Net Receivables vs. Payables (₹) */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -3 }}
          onClick={() => onNavigate('party_ledgers')}
          className="bg-white dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Receivables vs. Mandi Payables
              </span>
              <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-700/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
                <BookOpen className="w-4 h-4" />
              </div>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2">
              <div className="p-2 rounded-lg bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-800/60">
                <div className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 uppercase">
                  Buyers Owe You
                </div>
                <div className="text-sm font-black font-mono text-emerald-900 dark:text-emerald-200">
                  {formatINR(Math.round(receivablesVsPayables.buyerReceivable), false)}
                </div>
              </div>
              <div className="p-2 rounded-lg bg-amber-50/70 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-800/60">
                <div className="text-[10px] font-bold text-amber-800 dark:text-amber-300 uppercase">
                  Owe Mandis
                </div>
                <div className="text-sm font-black font-mono text-amber-950 dark:text-amber-200">
                  {formatINR(Math.round(receivablesVsPayables.mandiPayable), false)}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="text-slate-500 dark:text-slate-400">
              {receivablesVsPayables.unpaidBuyerCount} Buyer · {receivablesVsPayables.unpaidMandiCount} Mandi Open
            </span>
            <span
              className={`font-mono font-bold ${
                receivablesVsPayables.netPosition >= 0
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              Net {receivablesVsPayables.netPosition >= 0 ? 'Dr' : 'Cr'}{' '}
              {formatINR(Math.abs(Math.round(receivablesVsPayables.netPosition)), false)}
            </span>
          </div>
        </motion.div>

        {/* KPI 4: Active Truck Dispatches & Passes */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -3 }}
          onClick={() => onNavigate('buyer_billing')}
          className="bg-white dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Active Truck Dispatches
              </span>
              <div className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-sky-950/60 border border-sky-200/70 dark:border-sky-700/50 flex items-center justify-center text-sky-600 dark:text-sky-400 group-hover:bg-sky-600 group-hover:text-white transition-colors">
                <Truck className="w-4 h-4" />
              </div>
            </div>

            <div className="mt-2 flex items-baseline gap-2">
              <p className="text-2xl font-black font-mono text-slate-900 dark:text-white tracking-tight">
                <AnimatedCounter
                  value={dispatchStats.totalDispatches}
                  formatter={(v) => `${Math.round(v)}`}
                  delay={150}
                />
              </p>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Total Dispatches
              </span>
              {dispatchStats.activeExportCount > 0 && (
                <span className="ml-auto px-2 py-0.5 rounded-full bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 text-[10px] font-bold">
                  {dispatchStats.activeExportCount} In Transit
                </span>
              )}
            </div>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px]">
            <span className="inline-flex items-center gap-1 font-semibold text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
              {dispatchStats.gatePassCount} APMC Pass · {dispatchStats.ewayCount} E-Way
            </span>
            <span className="font-bold text-sky-700 dark:text-sky-300 flex items-center gap-0.5">
              <span>Dispatch</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </span>
          </div>
        </motion.div>
      </div>

      {/* Operational Tables Below the Fold */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left 7 Cols: Recent Bills & Dispatches Table (Filterable by Type & Status) */}
        <motion.div
          variants={bentoCardVariants}
          className="xl:col-span-7 bg-white dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Recent Bills &amp; Dispatches ({filteredOperationalRows.length})
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Unified live log across Farmer Pattis, Outside Mandi Purchases &amp; Buyer Invoices
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('bills_history')}
                className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Full Bills History</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Search & Filter Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[180px]">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={billSearchQuery}
                  onChange={(e) => setBillSearchQuery(e.target.value)}
                  placeholder="Search bill #, party, variety, lorry..."
                  className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                />
              </div>

              <select
                value={billTypeFilter}
                onChange={(e) => setBillTypeFilter(e.target.value as UnifiedBillType)}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="ALL">All Types</option>
                <option value="FARMER_PATTI">Farmer Patti</option>
                <option value="MANDI_PURCHASE">Mandi Purchase</option>
                <option value="BUYER_INVOICE">Buyer Invoice</option>
              </select>

              <select
                value={billStatusFilter}
                onChange={(e) => setBillStatusFilter(e.target.value as UnifiedStatusFilter)}
                className="px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="UNPAID">Unpaid / Pending</option>
                <option value="PARTIAL">Partial</option>
                <option value="SETTLED">Settled / Paid</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 px-4">Ref # &amp; Date</th>
                  <th className="py-2.5 px-4">Party / Stock</th>
                  <th className="py-2.5 px-4 text-right">Net / Bal</th>
                  <th className="py-2.5 px-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                {filteredOperationalRows.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No matching bills or dispatches found.
                    </td>
                  </tr>
                ) : (
                  filteredOperationalRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={() => onNavigate(row.targetModule)}
                      className="hover:bg-slate-50/90 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4 align-top">
                        <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          {row.refNumber}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase ${
                              row.type === 'FARMER_PATTI'
                                ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300'
                                : row.type === 'MANDI_PURCHASE'
                                ? 'bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300'
                                : 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300'
                            }`}
                          >
                            {row.type === 'FARMER_PATTI'
                              ? 'Farmer Patti'
                              : row.type === 'MANDI_PURCHASE'
                              ? 'Mandi Buy'
                              : 'Buyer Inv'}
                          </span>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            {row.date}
                          </span>
                        </div>
                      </td>

                      <td className="py-2.5 px-4 align-top">
                        <div className="font-bold text-slate-900 dark:text-slate-100">
                          {row.partyName}{' '}
                          <span className="font-mono font-normal text-[11px] text-slate-500 dark:text-slate-400">
                            ({row.partyCode})
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                          {row.varietiesSummary || row.subLabel}
                        </div>
                      </td>

                      <td className="py-2.5 px-4 text-right font-mono align-top">
                        <div className="font-black text-slate-900 dark:text-slate-100">
                          {formatINR(row.netAmount, false)}
                        </div>
                        {row.balanceAmount > 0 && (
                          <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400">
                            Bal: {formatINR(row.balanceAmount, false)}
                          </div>
                        )}
                      </td>

                      <td className="py-2.5 px-4 text-center align-top">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                            row.status === 'SETTLED'
                              ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                              : row.status === 'PARTIAL'
                              ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                              : 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300'
                          }`}
                        >
                          {row.status === 'SETTLED'
                            ? 'Paid / Settled'
                            : row.status === 'PARTIAL'
                            ? 'Partial'
                            : 'Pending / Credit'}
                        </span>
                        <div className="mt-0.5 text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {row.hasPass ? 'Pass ✓ · ' : ''}
                          {row.isGiven ? '✓ Given' : 'Not Given'}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </motion.div>

        {/* Right 5 Cols: Unified Party Balance Watchlist */}
        <motion.div
          variants={bentoCardVariants}
          className="xl:col-span-5 bg-white dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-700/80 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Unified Party Balance Watchlist
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Mutual Buyer + Mandi partners &amp; open running balances (Dr / Cr)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('party_ledgers')}
                className="text-xs font-bold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Open Ledgers</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={watchlistSearch}
                onChange={(e) => setWatchlistSearch(e.target.value)}
                placeholder="Filter by party, mandi name, or contact..."
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs flex-1">
            {watchlistParties.length === 0 ? (
              <div className="p-8 text-center text-slate-500 dark:text-slate-400">
                No mutual or open-balance buyer/mandi accounts yet.
              </div>
            ) : (
              watchlistParties.map((p) => (
                <div
                  key={p.id}
                  onClick={() => onNavigate('party_ledgers')}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-slate-100 truncate">
                        {p.name}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        ({p.code})
                      </span>
                      {p.isMutual && (
                        <span className="px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-300 text-[9px] font-extrabold">
                          Two-Way Mandi
                        </span>
                      )}
                    </div>
                    {(p.mandiName || p.contact) && (
                      <div className="text-[11px] text-sky-700 dark:text-sky-400 font-medium truncate mt-0.5">
                        {p.mandiName ? `🏪 ${p.mandiName}` : p.location}
                        {p.contact ? ` · 📞 ${p.contact}` : ''}
                      </div>
                    )}
                    <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      Sales: {formatINR(p.salesTotal, false)} · Buy: {formatINR(p.purchaseTotal, false)}
                    </div>
                  </div>

                  <div className="text-right font-mono shrink-0">
                    <div
                      className={`text-sm font-black ${
                        p.netDr > 0
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : p.netDr < 0
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatINR(Math.abs(p.netDr), false)}
                    </div>
                    <div className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      {p.netDr > 0 ? 'Dr (Receivable)' : p.netDr < 0 ? 'Cr (Payable)' : 'Settled'}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </motion.div>
      </div>

      {/* Unbilled Gate Arrivals Ready for Farmer Patti */}
      <motion.div
        variants={bentoCardVariants}
        className="bg-white dark:bg-slate-900/95 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs"
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Unbilled Gate Arrivals Ready for Farmer Patti ({arrivedLots.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                One-click conversion from arrived gate lot directly into a Farmer Harvest Bill
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('inward_lots')}
            className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-1 cursor-pointer"
          >
            <span>All Inward Lots</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-700/70">
          {arrivedLots.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No pending gate lots. Record a new Gate Arrival to begin.
            </div>
          ) : (
            arrivedLots.map((lot) => (
              <div
                key={lot.id}
                className="px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 hover:bg-amber-50/40 dark:hover:bg-slate-800/60 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl mst-hero-card border text-amber-300 font-mono font-black text-xs flex items-center justify-center shadow-xs">
                    #{lot.lotNumber}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                      {lot.farmerName}{' '}
                      <span className="font-mono font-normal text-slate-500 dark:text-slate-400">
                        ({lot.accountNumber})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {lot.variety} · {lot.boxCount} Boxes ·{' '}
                      <strong className="font-mono text-slate-800 dark:text-slate-200">
                        {formatNumberIN(lot.totalWeightKg, 1)} KG
                      </strong>{' '}
                      · Barcode: <span className="font-mono">{lot.barcode}</span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setLotToConvert(lot);
                    onNavigate('farmer_billing');
                  }}
                  className="px-3.5 py-2 mst-hero-card border hover:opacity-90 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
                  <span>Convert to Farmer Bill</span>
                </button>
              </div>
            ))
          )}
        </div>
      </motion.div>

      {/* Bottom Quick Directory & Module Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('contacts_crm')}
          className="p-4 bg-white dark:bg-slate-900/95 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl text-left flex items-center justify-between cursor-pointer shadow-xs"
        >
          <div className="flex items-center gap-3">
            <Users className="w-5 h-5 text-slate-600 dark:text-slate-300" />
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Contacts &amp; Partner Mandis
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {farmers.length} Farmers · {buyers.length} Buyers / Mandis
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('bills_history')}
          className="p-4 bg-white dark:bg-slate-900/95 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl text-left flex items-center justify-between cursor-pointer shadow-xs"
        >
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Bills History &amp; Handover
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {farmerBills.length} Farmer Pattis · {buyerBills.length} Buyer Invoices
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('own_export')}
          className="p-4 bg-white dark:bg-slate-900/95 hover:bg-slate-50 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl text-left flex items-center justify-between cursor-pointer shadow-xs"
        >
          <div className="flex items-center gap-3">
            <Globe className="w-5 h-5 text-sky-600 dark:text-sky-400" />
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Outside Mandi Buy &amp; Export
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {mandiPurchases.length} Mandi Purchases · {ownVehicleExports.length} Exports
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400" />
        </button>
      </div>
    </motion.div>
  );
};
