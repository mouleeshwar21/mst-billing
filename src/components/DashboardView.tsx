import React, { useEffect, useState } from 'react';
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
  duration = 750,
  delay = 140,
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
        // Cubic ease-out curve matching Dashboard V22 count-up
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
      staggerChildren: 0.065,
      delayChildren: 0.04,
    },
  },
};

const bentoCardVariants = {
  hidden: { opacity: 0, y: 24, scale: 0.95 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      type: 'spring' as const,
      stiffness: 340,
      damping: 28,
      mass: 0.85,
    },
  },
};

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
    setLotToConvert,
  } = useMandi();

  const canViewProfitLoss = Boolean(
    currentUser?.canViewProfitLoss === true && currentUser?.loginAccountId === 'mstraders2011'
  );

  const arrivedLots = inwardLots.filter((l) => l.status === 'Arrived');

  const totalInwardWeight = inwardLots.reduce((s, l) => s + l.totalWeightKg, 0);
  const totalFarmerPattiNet = farmerBills.reduce((s, b) => s + b.netPayable, 0);
  const totalBuyerDispatchNet = buyerBills.reduce((s, b) => s + b.netAmount, 0);

  const farmerGivenCount = farmerBills.filter((b) => b.isGiven).length;
  const buyerGivenCount = buyerBills.filter((b) => b.isGiven).length;

  const farmerHandoverPct =
    farmerBills.length > 0 ? Math.round((farmerGivenCount / farmerBills.length) * 100) : 0;
  const buyerHandoverPct =
    buyerBills.length > 0 ? Math.round((buyerGivenCount / buyerBills.length) * 100) : 0;
  const billedLotsPct =
    inwardLots.length > 0
      ? Math.round(((inwardLots.length - arrivedLots.length) / inwardLots.length) * 100)
      : 0;

  return (
    <motion.div
      variants={bentoContainerVariants}
      initial="hidden"
      animate="visible"
      className="space-y-6"
    >
      {/* Dashboard V22 Signature Hero Banner Card */}
      <motion.div
        variants={bentoCardVariants}
        whileHover={{ y: -3 }}
        className="relative overflow-hidden rounded-3xl mst-hero-card border text-white p-6 md:p-7 shadow-[0_20px_50px_rgba(16,43,36,0.22)]"
      >
        {/* Subtle Ambient Radial Glow inside Hero Card */}
        <div
          className="pointer-events-none absolute -right-20 -top-24 w-96 h-96 rounded-full blur-3xl opacity-35"
          style={{
            background:
              'radial-gradient(circle, rgba(245, 158, 11, 0.55) 0%, rgba(16, 185, 129, 0.25) 60%, transparent 100%)',
          }}
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-emerald-300/90">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              <span>Srinivasapur APMC Yard · Live Mandi Workspace</span>
            </div>
            <h2 className="text-xl md:text-2xl font-extrabold tracking-tight leading-snug text-white">
              Complete Mango Mandi{' '}
              <motion.span
                initial={{ scale: 0.88, rotate: -4, opacity: 0 }}
                animate={{ scale: 1, rotate: -1.5, opacity: 1 }}
                transition={{ delay: 0.22, type: 'spring', stiffness: 380, damping: 22 }}
                className="inline-block px-3.5 py-0.5 mx-1 rounded-full bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black shadow-md"
              >
                Billing & Weighment
              </motion.span>{' '}
              Synchronized
            </h2>
            <p className="text-xs text-emerald-100/75 leading-relaxed">
              Gate Arrivals, Multi-Farmer Vehicle Weighment (Toll Section), 90% Farmer Harvest
              Pattis, Buyer Dispatch Invoices, and Party Ledgers update in real time.
            </p>
          </div>

          {/* Quick Action Pill Buttons */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <motion.button
              type="button"
              whileHover={{ y: -3, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('inward_lots')}
              className="px-4 py-2.5 rounded-2xl bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold flex items-center gap-2 cursor-pointer backdrop-blur-md"
            >
              <QrCode className="w-4 h-4 text-amber-300" />
              <span>+ Gate Arrival</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -3, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('toll_section')}
              className="px-4 py-2.5 rounded-2xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <Scale className="w-4 h-4" />
              <span>+ Toll Weighment</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -3, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('farmer_billing')}
              className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-lg"
            >
              <FileSpreadsheet className="w-4 h-4" />
              <span>+ Farmer Patti</span>
            </motion.button>

            <motion.button
              type="button"
              whileHover={{ y: -3, scale: 1.02 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onNavigate('own_export')}
              className="px-4 py-2.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-xs font-extrabold flex items-center gap-2 cursor-pointer backdrop-blur-md"
            >
              <Globe className="w-4 h-4 text-emerald-300" />
              <span>Mandi Buy / Export</span>
            </motion.button>

            {canViewProfitLoss && (
              <motion.button
                type="button"
                whileHover={{ y: -3, scale: 1.02 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => onNavigate('profit_loss')}
                className="px-4 py-2.5 rounded-2xl bg-white text-emerald-950 hover:bg-amber-50 text-xs font-extrabold flex items-center gap-2 cursor-pointer shadow-lg border border-amber-300"
              >
                <TrendingUp className="w-4 h-4 text-emerald-700" />
                <span>Season Profit &amp; Loss</span>
              </motion.button>
            )}
          </div>
        </div>
      </motion.div>

      {/* Top Bento KPI Strip with Animated Counters & Progress Bars */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Card 1: Gate Inward Mango Lots */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          onClick={() => onNavigate('inward_lots')}
          className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Gate Inward Mango Lots</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/60 dark:border-amber-700/50 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:bg-amber-500 group-hover:text-white transition-colors">
              <Scale className="w-4 h-4" />
            </div>
          </div>

          <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-3 tracking-tight">
            <AnimatedCounter
              value={totalInwardWeight}
              formatter={(v) => `${formatNumberIN(Math.round(v), 0)} KG`}
              delay={120}
            />
          </p>

          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">{inwardLots.length} Total Lots</span>
              <span className="font-bold text-amber-700 dark:text-amber-300 flex items-center gap-0.5">
                <ArrowUpRight className="w-3.5 h-3.5" />
                {arrivedLots.length} Pending
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(12, billedLotsPct)}%` }}
                transition={{ delay: 0.3, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-amber-500"
              />
            </div>
          </div>
        </motion.div>

        {/* Card 2: Farmer Harvest Pattis */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          onClick={() => onNavigate('farmer_billing')}
          className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Farmer Harvest Pattis</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/60 dark:border-emerald-700/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
          </div>

          <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-3 tracking-tight">
            <AnimatedCounter
              value={totalFarmerPattiNet}
              formatter={(v) => formatINR(Math.round(v), false)}
              delay={180}
            />
          </p>

          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">{farmerBills.length} Pattis Issued</span>
              <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-0.5">
                <ArrowUpRight className="w-3.5 h-3.5" />
                {farmerGivenCount}/{farmerBills.length} ✓ Given
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(10, farmerHandoverPct)}%` }}
                transition={{ delay: 0.36, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-emerald-500"
              />
            </div>
          </div>
        </motion.div>

        {/* Card 3: Buyer Dispatch Invoices */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          onClick={() => onNavigate('buyer_billing')}
          className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs cursor-pointer group"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Buyer Dispatch Invoices</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/60 dark:border-amber-700/50 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:bg-amber-600 group-hover:text-white transition-colors">
              <Truck className="w-4 h-4" />
            </div>
          </div>

          <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-3 tracking-tight">
            <AnimatedCounter
              value={totalBuyerDispatchNet}
              formatter={(v) => formatINR(Math.round(v), false)}
              delay={240}
            />
          </p>

          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-slate-400">{buyerBills.length} Dispatch Bills</span>
              <span className="font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-0.5">
                <ArrowUpRight className="w-3.5 h-3.5" />
                {buyerGivenCount}/{buyerBills.length} ✓ Given
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${Math.max(10, buyerHandoverPct)}%` }}
                transition={{ delay: 0.42, duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                className="h-full rounded-full bg-amber-500"
              />
            </div>
          </div>
        </motion.div>

        {/* Card 4: Active Directory & Toll Trips */}
        <motion.div
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          onClick={() => onNavigate('contacts_crm')}
          className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 shadow-xs cursor-pointer group flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">Mandi Network & Toll</span>
            <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 group-hover:bg-slate-900 group-hover:text-amber-300 transition-colors">
              <Users className="w-4 h-4" />
            </div>
          </div>

          <div className="mt-2 flex items-baseline gap-2">
            <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 tracking-tight">
              <AnimatedCounter
                value={farmers.length + buyers.length}
                formatter={(v) => `${Math.round(v)}`}
                delay={280}
              />
            </p>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Registered Accounts
            </span>
          </div>

          <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              <strong>{farmers.length}</strong> Farmers · <strong>{buyers.length}</strong> Buyers
            </span>
            <span className="font-mono font-bold text-emerald-700 dark:text-emerald-300">
              {tollEntries.length} Toll Trips
            </span>
          </div>
        </motion.div>
      </div>

      {/* Main Split: Arrived Lots Ready for Patti Billing + Recent Bills */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <motion.div
          variants={bentoCardVariants}
          className="lg:col-span-7 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Unbilled Gate Arrivals Ready for Farmer Patti ({arrivedLots.length})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                One-click conversion from arrived gate lot directly into a Farmer Harvest Bill
              </p>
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
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No pending gate lots. Record a new Gate Arrival to begin.
              </div>
            ) : (
              arrivedLots.map((lot, idx) => (
                <motion.div
                  key={lot.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    delay: 0.22 + idx * 0.045,
                    duration: 0.3,
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="p-4 flex flex-wrap items-center justify-between gap-4 hover:bg-amber-50/40 dark:hover:bg-slate-800/60 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl mst-hero-card border text-amber-300 font-mono font-black text-xs flex items-center justify-center shadow-xs">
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

                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.03, y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={() => {
                      setLotToConvert(lot);
                      onNavigate('farmer_billing');
                    }}
                    className="px-3.5 py-2 mst-hero-card border hover:opacity-90 text-white text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-amber-300" />
                    <span>Convert to Farmer Bill</span>
                  </motion.button>
                </motion.div>
              ))
            )}
          </div>
        </motion.div>

        {/* Recent Farmer Pattis & Buyer Invoices */}
        <motion.div
          variants={bentoCardVariants}
          className="lg:col-span-5 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden shadow-xs"
        >
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Recent Farmer Pattis & Buyer Invoices
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rates entered manually per lot & dispatch invoice
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('bills_history')}
              className="text-xs font-bold text-amber-700 dark:text-amber-300 hover:underline cursor-pointer"
            >
              View All Bills
            </button>
          </div>

          <div className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
            {farmerBills.length === 0 && buyerBills.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                No Farmer Pattis or Buyer Invoices generated yet.
              </div>
            ) : (
              <>
                {farmerBills.slice(0, 3).map((fb, idx) => (
                  <motion.div
                    key={fb.id}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: 0.26 + idx * 0.045,
                      duration: 0.3,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="px-5 py-3.5 flex items-center justify-between hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {fb.billNumber} · {fb.farmerName}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {fb.items.map((i) => `${i.variety} @ ₹${i.effectiveRatePerKg}/kg`).join(', ')}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-black text-slate-900 dark:text-slate-100 text-sm">
                        {formatINR(fb.netPayable, false)}
                      </div>
                      <div
                        className={`text-[10px] font-bold ${
                          fb.isGiven ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {fb.isGiven ? '✓ Given' : 'Not Given'}
                      </div>
                    </div>
                  </motion.div>
                ))}
                {buyerBills.slice(0, 2).map((bb, idx) => (
                  <motion.div
                    key={bb.id}
                    initial={{ opacity: 0, x: 12 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{
                      delay: 0.36 + idx * 0.045,
                      duration: 0.3,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="px-5 py-3.5 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/30 hover:bg-slate-100/60 dark:hover:bg-slate-800/60 transition-colors"
                  >
                    <div>
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {bb.invoiceNumber} · {bb.buyerName} ({bb.buyerCode})
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {bb.items.map((i) => `${i.variety} @ ₹${i.rate}/kg`).join(', ')}
                      </div>
                    </div>
                    <div className="text-right font-mono">
                      <div className="font-black text-slate-900 dark:text-slate-100 text-sm">
                        {formatINR(bb.netAmount, false)}
                      </div>
                      <div
                        className={`text-[10px] font-bold ${
                          bb.isGiven ? 'text-emerald-700 dark:text-emerald-300' : 'text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {bb.isGiven ? '✓ Given' : 'Not Given'}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </>
            )}
          </div>
        </motion.div>
      </div>

      {/* Bottom Quick Navigation Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <motion.button
          type="button"
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigate('buyer_billing')}
          className="p-5 bg-white dark:bg-slate-900/90 hover:bg-amber-50/30 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl text-left flex items-center justify-between cursor-pointer shadow-xs group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/70 dark:border-amber-700/50 flex items-center justify-center text-amber-600 dark:text-amber-400 group-hover:bg-amber-500 group-hover:text-white transition-colors">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">New Buyer Dispatch Invoice</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                By Boxes or Weight with Loading, Other & RC
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
        </motion.button>

        <motion.button
          type="button"
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigate('party_ledgers')}
          className="p-5 bg-white dark:bg-slate-900/90 hover:bg-emerald-50/30 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl text-left flex items-center justify-between cursor-pointer shadow-xs group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-700/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">Party Financial Ledgers</div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Synchronized Farmer & Buyer running accounts
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
        </motion.button>

        <motion.button
          type="button"
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigate('bills_history')}
          className="p-5 bg-white dark:bg-slate-900/90 hover:bg-emerald-50/30 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl text-left flex items-center justify-between cursor-pointer shadow-xs group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-700/50 flex items-center justify-center text-emerald-600 dark:text-emerald-400 group-hover:bg-emerald-600 group-hover:text-white transition-colors">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Bills History & `✓ Given` Handover
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Search, batch settle & thermal/A4 invoice print
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
        </motion.button>

        <motion.button
          type="button"
          variants={bentoCardVariants}
          whileHover={{ y: -5 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => onNavigate('own_export')}
          className="p-5 bg-white dark:bg-slate-900/90 hover:bg-emerald-50/30 dark:hover:bg-slate-800/80 border border-slate-200 dark:border-slate-700/80 rounded-2xl text-left flex items-center justify-between cursor-pointer shadow-xs group"
        >
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200/70 dark:border-emerald-700/50 flex items-center justify-center text-emerald-700 dark:text-emerald-400 group-hover:bg-[#102b24] group-hover:text-amber-300 transition-colors">
              <Globe className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Partner Mandi Buy &amp; Own Export
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {mandiPurchases.length} Mandi Purchase(s) · {ownVehicleExports.length} Export Load(s)
              </div>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
        </motion.button>
      </div>
    </motion.div>
  );
};
