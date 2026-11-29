import React, { useMemo, useState } from 'react';
import {
  TrendingUp,
  TrendingDown,
  Download,
  Printer,
  Calendar,
  Scale,
  Wallet,
  CheckCircle2,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Layers,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import {
  computeAllSeasonsProfitLoss,
  exportRowsToCsv,
  SeasonProfitLossSummary,
  SeasonProfitLossVarietyRow,
} from '../utils/mandiAnalytics';
import { formatINR, formatNumberIN } from '../utils/formatters';

export const SeasonProfitLossView: React.FC = () => {
  const {
    currentUser,
    seasons,
    selectedSeasonId,
    allInwardLots,
    allTollEntries,
    allFarmerBills,
    allBuyerBills,
    allMandiPurchases,
    allOwnVehicleExports,
    allTransactions,
  } = useMandi();

  const isAuthorized = Boolean(
    currentUser?.canViewProfitLoss === true && currentUser?.loginAccountId === 'mstraders2011'
  );

  const [focusedSeasonId, setFocusedSeasonId] = useState<string>(() =>
    selectedSeasonId !== 'ALL' ? selectedSeasonId : 'ALL'
  );

  const allSeasonSummaries = useMemo(
    () =>
      computeAllSeasonsProfitLoss(
        seasons,
        allInwardLots,
        allTollEntries,
        allFarmerBills,
        allBuyerBills,
        allTransactions,
        allMandiPurchases,
        allOwnVehicleExports
      ),
    [
      seasons,
      allInwardLots,
      allTollEntries,
      allFarmerBills,
      allBuyerBills,
      allTransactions,
      allMandiPurchases,
      allOwnVehicleExports,
    ]
  );

  const combinedTotals = useMemo(() => {
    const acc = {
      seasonId: 'ALL',
      seasonName: 'All Harvest Seasons Combined',
      year: new Date().getFullYear(),
      startDate: '',
      endDate: '',
      isActive: false,
      isArchived: false,
      inwardLotCount: 0,
      inwardKg: 0,
      tollEntryCount: 0,
      tollKg: 0,
      farmerBillCount: 0,
      farmerBilledKg: 0,
      buyerBillCount: 0,
      buyerDispatchedKg: 0,
      weightVarianceKg: 0,
      buyerCropGrossSales: 0,
      buyerLoadingCharges: 0,
      buyerOtherCharges: 0,
      buyerRcDeductions: 0,
      buyerNetBilled: 0,
      farmerAuction100Value: 0,
      farmerCropGrossPurchase: 0,
      farmer10PctCommission: 0,
      farmerUnloadingDeduction: 0,
      farmerVehicleRentDeduction: 0,
      farmerOtherExpenditure: 0,
      farmerAdvanceDeduction: 0,
      farmerNetPayable: 0,
      grossCropMargin: 0,
      rateAndWeightSpread: 0,
      netFeeAndChargeMargin: 0,
      mandiPurchaseCount: 0,
      mandiPurchasedKg: 0,
      mandiPurchaseTotalCost: 0,
      exportLoadCount: 0,
      exportDispatchedKg: 0,
      exportLandedCost: 0,
      exportNetRealization: 0,
      exportNetProfitLoss: 0,
      netProfitLoss: 0,
      profitMarginPct: 0,
      buyerCashCollected: 0,
      buyerPendingReceivable: 0,
      farmerCashPaidOut: 0,
      mandiPurchasePayouts: 0,
      farmerPendingPayable: 0,
      realizedCashSurplus: 0,
      varieties: [] as SeasonProfitLossVarietyRow[],
    };

    const varMap = new Map<string, SeasonProfitLossVarietyRow>();
    const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

    allSeasonSummaries.forEach((s) => {
      acc.inwardLotCount += s.inwardLotCount;
      acc.inwardKg = r2(acc.inwardKg + s.inwardKg);
      acc.tollEntryCount += s.tollEntryCount;
      acc.tollKg = r2(acc.tollKg + s.tollKg);
      acc.farmerBillCount += s.farmerBillCount;
      acc.farmerBilledKg = r2(acc.farmerBilledKg + s.farmerBilledKg);
      acc.buyerBillCount += s.buyerBillCount;
      acc.buyerDispatchedKg = r2(acc.buyerDispatchedKg + s.buyerDispatchedKg);
      acc.buyerCropGrossSales = r2(acc.buyerCropGrossSales + s.buyerCropGrossSales);
      acc.buyerLoadingCharges = r2(acc.buyerLoadingCharges + s.buyerLoadingCharges);
      acc.buyerOtherCharges = r2(acc.buyerOtherCharges + s.buyerOtherCharges);
      acc.buyerRcDeductions = r2(acc.buyerRcDeductions + s.buyerRcDeductions);
      acc.buyerNetBilled = r2(acc.buyerNetBilled + s.buyerNetBilled);
      acc.farmerAuction100Value = r2(acc.farmerAuction100Value + s.farmerAuction100Value);
      acc.farmerCropGrossPurchase = r2(acc.farmerCropGrossPurchase + s.farmerCropGrossPurchase);
      acc.farmer10PctCommission = r2(acc.farmer10PctCommission + s.farmer10PctCommission);
      acc.farmerUnloadingDeduction = r2(acc.farmerUnloadingDeduction + s.farmerUnloadingDeduction);
      acc.farmerVehicleRentDeduction = r2(
        acc.farmerVehicleRentDeduction + s.farmerVehicleRentDeduction
      );
      acc.farmerOtherExpenditure = r2(acc.farmerOtherExpenditure + s.farmerOtherExpenditure);
      acc.farmerAdvanceDeduction = r2(acc.farmerAdvanceDeduction + s.farmerAdvanceDeduction);
      acc.farmerNetPayable = r2(acc.farmerNetPayable + s.farmerNetPayable);
      acc.grossCropMargin = r2(acc.grossCropMargin + s.grossCropMargin);
      acc.rateAndWeightSpread = r2(acc.rateAndWeightSpread + s.rateAndWeightSpread);
      acc.netFeeAndChargeMargin = r2(acc.netFeeAndChargeMargin + s.netFeeAndChargeMargin);
      acc.mandiPurchaseCount += s.mandiPurchaseCount;
      acc.mandiPurchasedKg = r2(acc.mandiPurchasedKg + s.mandiPurchasedKg);
      acc.mandiPurchaseTotalCost = r2(acc.mandiPurchaseTotalCost + s.mandiPurchaseTotalCost);
      acc.exportLoadCount += s.exportLoadCount;
      acc.exportDispatchedKg = r2(acc.exportDispatchedKg + s.exportDispatchedKg);
      acc.exportLandedCost = r2(acc.exportLandedCost + s.exportLandedCost);
      acc.exportNetRealization = r2(acc.exportNetRealization + s.exportNetRealization);
      acc.exportNetProfitLoss = r2(acc.exportNetProfitLoss + s.exportNetProfitLoss);
      acc.netProfitLoss = r2(acc.netProfitLoss + s.netProfitLoss);
      acc.buyerCashCollected = r2(acc.buyerCashCollected + s.buyerCashCollected);
      acc.buyerPendingReceivable = r2(acc.buyerPendingReceivable + s.buyerPendingReceivable);
      acc.farmerCashPaidOut = r2(acc.farmerCashPaidOut + s.farmerCashPaidOut);
      acc.mandiPurchasePayouts = r2(acc.mandiPurchasePayouts + s.mandiPurchasePayouts);
      acc.farmerPendingPayable = r2(acc.farmerPendingPayable + s.farmerPendingPayable);
      acc.realizedCashSurplus = r2(acc.realizedCashSurplus + s.realizedCashSurplus);

      s.varieties.forEach((v) => {
        const existing = varMap.get(v.variety) || {
          variety: v.variety,
          farmerKg: 0,
          farmerAuction100Value: 0,
          farmer90PurchaseCost: 0,
          buyerKg: 0,
          buyerSalesRevenue: 0,
          commissionAndSpread: 0,
        };
        existing.farmerKg = r2(existing.farmerKg + v.farmerKg);
        existing.farmerAuction100Value = r2(
          existing.farmerAuction100Value + v.farmerAuction100Value
        );
        existing.farmer90PurchaseCost = r2(
          existing.farmer90PurchaseCost + v.farmer90PurchaseCost
        );
        existing.buyerKg = r2(existing.buyerKg + v.buyerKg);
        existing.buyerSalesRevenue = r2(existing.buyerSalesRevenue + v.buyerSalesRevenue);
        existing.commissionAndSpread = r2(existing.buyerSalesRevenue - existing.farmer90PurchaseCost);
        varMap.set(v.variety, existing);
      });
    });

    acc.weightVarianceKg = r2(acc.buyerDispatchedKg - acc.farmerBilledKg);
    const totalSalesDenom = r2(acc.buyerNetBilled + acc.exportNetRealization);
    acc.profitMarginPct =
      totalSalesDenom > 0 ? r2((acc.netProfitLoss / totalSalesDenom) * 100) : 0;
    acc.varieties = Array.from(varMap.values()).sort(
      (a, b) => Math.abs(b.commissionAndSpread) - Math.abs(a.commissionAndSpread)
    );

    return acc as SeasonProfitLossSummary;
  }, [allSeasonSummaries]);

  if (!isAuthorized) {
    return null;
  }

  const activeReport: SeasonProfitLossSummary =
    focusedSeasonId === 'ALL'
      ? combinedTotals
      : allSeasonSummaries.find((s) => s.seasonId === focusedSeasonId) || combinedTotals;

  const isProfit = activeReport.netProfitLoss >= 0;

  const handleExportSeasonsCsv = () => {
    exportRowsToCsv(
      `mst-seasons-profit-loss-${new Date().toISOString().slice(0, 10)}.csv`,
      [
        'Season Name',
        'Year',
        'Status',
        'Start Date',
        'End Date',
        'Inward KG',
        'Farmer Billed KG',
        'Buyer Dispatched KG',
        'Buyer Crop Gross Sales (INR)',
        'Buyer Loading & Other Charges (INR)',
        'Buyer 2% RC Deductions (INR)',
        'Buyer Net Billed (INR)',
        'Farmer 100% Auction Value (INR)',
        'Farmer 90% Crop Cost (INR)',
        '10% Mandi Commission Retained (INR)',
        'Rate & Weight Spread (INR)',
        'Farmer Unloading + Rent + Other Recovered (INR)',
        'Partner Mandi Purchases Cost (INR)',
        'Own Vehicle Export Realized (INR)',
        'Own Vehicle Export Landed Cost (INR)',
        'Own Vehicle Export Net P&L (INR)',
        'Net Operating Profit / Loss (INR)',
        'Operating Margin %',
        'Buyer Cash Collected (INR)',
        'Buyer Pending Receivable (INR)',
        'Farmer Cash Paid Out (INR)',
        'Mandi Purchase Payouts (INR)',
        'Farmer Pending Payable (INR)',
        'Realized Cash Surplus (INR)',
      ],
      allSeasonSummaries.map((s) => [
        s.seasonName,
        s.year,
        s.isActive ? 'Ongoing' : s.isArchived ? 'Archived / Ended' : 'Ended',
        s.startDate,
        s.endDate || 'Ongoing (End date unknown)',
        s.inwardKg,
        s.farmerBilledKg,
        s.buyerDispatchedKg,
        s.buyerCropGrossSales,
        s.buyerLoadingCharges + s.buyerOtherCharges,
        s.buyerRcDeductions,
        s.buyerNetBilled,
        s.farmerAuction100Value,
        s.farmerCropGrossPurchase,
        s.farmer10PctCommission,
        s.rateAndWeightSpread,
        s.farmerUnloadingDeduction + s.farmerVehicleRentDeduction + s.farmerOtherExpenditure,
        s.mandiPurchaseTotalCost,
        s.exportNetRealization,
        s.exportLandedCost,
        s.exportNetProfitLoss,
        s.netProfitLoss,
        s.profitMarginPct,
        s.buyerCashCollected,
        s.buyerPendingReceivable,
        s.farmerCashPaidOut,
        s.mandiPurchasePayouts,
        s.farmerPendingPayable,
        s.realizedCashSurplus,
      ])
    );
  };

  const handleExportVarietyPnlCsv = () => {
    exportRowsToCsv(
      `mst-season-variety-pnl-${activeReport.seasonId.toLowerCase()}.csv`,
      [
        'Season',
        'Mango Variety',
        'Farmer Billed KG',
        'Farmer 100% Auction Value (INR)',
        'Farmer 90% Crop Cost (INR)',
        'Buyer Dispatched KG',
        'Buyer Crop Sales (INR)',
        'Gross Commission & Spread (INR)',
      ],
      activeReport.varieties.map((v) => [
        activeReport.seasonName,
        v.variety,
        v.farmerKg,
        v.farmerAuction100Value,
        v.farmer90PurchaseCost,
        v.buyerKg,
        v.buyerSalesRevenue,
        v.commissionAndSpread,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Control Header (Hidden in Print) */}
      <div className="no-print bg-white rounded-2xl border border-slate-200 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#102b24] text-amber-300 flex items-center justify-center shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              Season-Wise Profit &amp; Loss Statement (Executive Financial View)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Complete P&amp;L across {seasons.length} harvest season(s): Buyer Dispatch Revenue vs 90%
              Farmer Crop Purchase, 10% Commission, Charges &amp; Realized Cashflow
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={focusedSeasonId}
            onChange={(e) => setFocusedSeasonId(e.target.value)}
            aria-label="Filter Profit and Loss by Season"
            className="px-3.5 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-xl text-xs font-bold text-slate-900 dark:text-slate-100 cursor-pointer"
          >
            <option value="ALL">All Seasons Combined ({seasons.length})</option>
            {seasons.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.endDate ? `Ended ${s.endDate}` : 'Ongoing'})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={handleExportSeasonsCsv}
            className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Seasons P&amp;L CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-xl flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print P&amp;L Statement</span>
          </button>
        </div>
      </div>

      {/* Printable Report Body */}
      <div id="printable-area" className="relative space-y-6">
        <img
          src="/assets/aistudio/watermark_3d5be2f0.jpeg"
          alt=""
          aria-hidden="true"
          className="mst-print-watermark pointer-events-none select-none hidden print:block w-[440px] max-w-[75%] object-contain opacity-[0.32] mix-blend-multiply z-20"
        />
        {/* Print-Only Formal Letterhead */}
        <div className="hidden print:block border-b-2 border-slate-900 pb-3 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-kannada text-xs font-bold">॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥</p>
              <h1 className="text-xl font-black text-slate-900">
                Sri Manjunathaswamy Traders (MST) — Srinivasapur APMC
              </h1>
              <p className="text-xs text-slate-600">
                Season Profit &amp; Loss Financial Statement · {activeReport.seasonName}
              </p>
            </div>
            <div className="text-right text-xs text-slate-600 font-mono">
              Generated: {new Date().toLocaleDateString('en-IN')}
            </div>
          </div>
        </div>

        {/* Selected Scope Banner + Headline P&L KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* Card 1: Net Operating Profit / Loss */}
          <div
            className={`sm:col-span-2 lg:col-span-1 rounded-2xl border p-5 ${
              isProfit
                ? 'bg-emerald-950 text-white border-emerald-700'
                : 'bg-rose-950 text-white border-rose-700'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold opacity-85">
              <span>{isProfit ? 'NET SEASON PROFIT' : 'NET SEASON LOSS'}</span>
              {isProfit ? (
                <ArrowUpRight className="w-4 h-4 text-emerald-300" />
              ) : (
                <ArrowDownRight className="w-4 h-4 text-rose-300" />
              )}
            </div>
            <div className="mt-2 text-2xl font-black font-mono tabular-nums">
              {activeReport.netProfitLoss < 0 ? '-' : ''}
              {formatINR(Math.abs(activeReport.netProfitLoss), false)}
            </div>
            <div className="mt-2 text-[11px] font-mono opacity-85 flex items-center justify-between">
              <span>Margin: {activeReport.profitMarginPct}%</span>
              <span>
                {activeReport.seasonId === 'ALL'
                  ? `${seasons.length} Seasons`
                  : activeReport.endDate
                  ? `Ended ${activeReport.endDate}`
                  : 'Ongoing'}
              </span>
            </div>
          </div>

          {/* Card 2: Buyer Dispatch Sales Revenue */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Buyer Net Sales Billed
            </div>
            <div className="mt-2 text-xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(activeReport.buyerNetBilled, false)}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between font-mono">
              <span>Crop: {formatINR(activeReport.buyerCropGrossSales, false)}</span>
              <span>{formatNumberIN(activeReport.buyerDispatchedKg, 0)} KG</span>
            </div>
          </div>

          {/* Card 3: Farmer 90% Crop Purchase Cost */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Farmer 90% Crop Cost
            </div>
            <div className="mt-2 text-xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(activeReport.farmerCropGrossPurchase, false)}
            </div>
            <div className="mt-2 text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold flex items-center justify-between font-mono">
              <span>10% Comm: {formatINR(activeReport.farmer10PctCommission, false)}</span>
              <span>{formatNumberIN(activeReport.farmerBilledKg, 0)} KG</span>
            </div>
          </div>

          {/* Card 4: Charges & Fee Recovery Net */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Net Charges &amp; Spread
            </div>
            <div className="mt-2 text-xl font-black font-mono tabular-nums text-slate-900 dark:text-slate-100">
              {formatINR(
                activeReport.netFeeAndChargeMargin + activeReport.rateAndWeightSpread,
                false
              )}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between font-mono">
              <span>Spread: {formatINR(activeReport.rateAndWeightSpread, false)}</span>
              <span>Fees: {formatINR(activeReport.netFeeAndChargeMargin, false)}</span>
            </div>
          </div>

          {/* Card 5: Realized Cash Surplus */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="text-xs font-bold text-slate-500 dark:text-slate-400">
              Realized Cash Surplus
            </div>
            <div
              className={`mt-2 text-xl font-black font-mono tabular-nums ${
                activeReport.realizedCashSurplus >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-700 dark:text-rose-400'
              }`}
            >
              {activeReport.realizedCashSurplus < 0 ? '-' : ''}
              {formatINR(Math.abs(activeReport.realizedCashSurplus), false)}
            </div>
            <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 flex items-center justify-between font-mono">
              <span>In: {formatINR(activeReport.buyerCashCollected, false)}</span>
              <span>Out: {formatINR(activeReport.farmerCashPaidOut, false)}</span>
            </div>
          </div>
        </div>

        {/* Multi-Season Profit & Loss Comparison Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print-avoid-break">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  All Harvest Seasons — Profit &amp; Loss Summary ({allSeasonSummaries.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click any season row to inspect its full Income, Cost &amp; Variety P&amp;L Statement
                </p>
              </div>
            </div>
            {focusedSeasonId !== 'ALL' && (
              <button
                type="button"
                onClick={() => setFocusedSeasonId('ALL')}
                className="no-print px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 rounded-lg cursor-pointer"
              >
                Show Combined All Seasons
              </button>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                  <th className="py-3 px-4">Season &amp; Dates</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Farmer / Buyer KG</th>
                  <th className="py-3 px-4 text-right">Buyer Net Sales</th>
                  <th className="py-3 px-4 text-right">Farmer 90% Cost</th>
                  <th className="py-3 px-4 text-right">10% Comm.</th>
                  <th className="py-3 px-4 text-right">Net Charges</th>
                  <th className="py-3 px-4 text-right">Net Profit / (Loss)</th>
                  <th className="py-3 px-4 text-right">Margin</th>
                  <th className="py-3 px-4 text-right">Cash Surplus</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {allSeasonSummaries.map((s) => {
                  const selected = focusedSeasonId === s.seasonId;
                  const sProfit = s.netProfitLoss >= 0;
                  return (
                    <tr
                      key={s.seasonId}
                      onClick={() => setFocusedSeasonId(s.seasonId)}
                      className={`cursor-pointer transition-colors ${
                        selected
                          ? 'bg-emerald-50/80 dark:bg-emerald-950/40'
                          : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-extrabold text-slate-900 dark:text-slate-100">
                          {s.seasonName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                          {s.startDate} → {s.endDate || 'Ongoing (End date unknown)'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        {s.isActive ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300">
                            <CheckCircle2 className="w-3 h-3" />
                            Ongoing
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            <Clock className="w-3 h-3" />
                            {s.endDate ? 'Ended' : 'Closed'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        <div>{formatNumberIN(s.farmerBilledKg, 0)} KG</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatNumberIN(s.buyerDispatchedKg, 0)} KG sold
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {formatINR(s.buyerNetBilled, false)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-700 dark:text-slate-300">
                        {formatINR(s.farmerCropGrossPurchase, false)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatINR(s.farmer10PctCommission, false)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatINR(s.netFeeAndChargeMargin, false)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-black ${
                          sProfit
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {s.netProfitLoss < 0 ? '-' : ''}
                        {formatINR(Math.abs(s.netProfitLoss), false)}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                          sProfit
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {s.profitMarginPct}%
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold ${
                          s.realizedCashSurplus >= 0
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {s.realizedCashSurplus < 0 ? '-' : ''}
                        {formatINR(Math.abs(s.realizedCashSurplus), false)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white text-xs font-mono font-bold">
                  <td colSpan={3} className="py-3 px-4 font-sans">
                    ALL SEASONS TOTAL ({allSeasonSummaries.length} Seasons)
                  </td>
                  <td className="py-3 px-4 text-right">
                    {formatINR(combinedTotals.buyerNetBilled, false)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {formatINR(combinedTotals.farmerCropGrossPurchase, false)}
                  </td>
                  <td className="py-3 px-4 text-right text-emerald-300">
                    {formatINR(combinedTotals.farmer10PctCommission, false)}
                  </td>
                  <td className="py-3 px-4 text-right">
                    {formatINR(combinedTotals.netFeeAndChargeMargin, false)}
                  </td>
                  <td
                    className={`py-3 px-4 text-right ${
                      combinedTotals.netProfitLoss >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {combinedTotals.netProfitLoss < 0 ? '-' : ''}
                    {formatINR(Math.abs(combinedTotals.netProfitLoss), false)}
                  </td>
                  <td className="py-3 px-4 text-right">{combinedTotals.profitMarginPct}%</td>
                  <td className="py-3 px-4 text-right text-amber-300">
                    {combinedTotals.realizedCashSurplus < 0 ? '-' : ''}
                    {formatINR(Math.abs(combinedTotals.realizedCashSurplus), false)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Detailed Season Profit & Loss Statement + Cashflow & Volume Reconciliation */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 print-avoid-break">
          {/* Left: Structured P&L Statement */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {isProfit ? (
                  <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                )}
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Profit &amp; Loss Account — {activeReport.seasonName}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {activeReport.seasonId === 'ALL'
                      ? 'Aggregate operating statement across every harvest season'
                      : `${activeReport.startDate} → ${
                          activeReport.endDate || 'Ongoing (End date unknown)'
                        }`}
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold ${
                  isProfit
                    ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-800 dark:text-emerald-300'
                    : 'bg-rose-100 dark:bg-rose-950/70 text-rose-800 dark:text-rose-300'
                }`}
              >
                {isProfit ? 'PROFITABLE' : 'LOSS'}
              </span>
            </div>

            <div className="p-6 space-y-5 text-xs">
              {/* Income / Revenue */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                  A. Revenue &amp; Buyer Invoicing ({activeReport.buyerBillCount} Invoices)
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600 dark:text-slate-300">
                      Buyer Mango Sales Gross ({formatNumberIN(activeReport.buyerDispatchedKg, 1)} KG)
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatINR(activeReport.buyerCropGrossSales, false)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600 dark:text-slate-300">
                      (+) Loading &amp; Other Buyer Charges Billed
                    </span>
                    <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {formatINR(
                        activeReport.buyerLoadingCharges + activeReport.buyerOtherCharges,
                        false
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600 dark:text-slate-300">
                      (-) Buyer 2% RC Deductions Allowed
                    </span>
                    <span className="font-mono font-semibold text-rose-700 dark:text-rose-400">
                      - {formatINR(activeReport.buyerRcDeductions, false)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 font-bold">
                    <span className="text-slate-900 dark:text-slate-100">Total Net Buyer Invoiced</span>
                    <span className="font-mono text-slate-900 dark:text-slate-100">
                      {formatINR(activeReport.buyerNetBilled, false)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Direct Purchase Cost & Recoveries */}
              <div className="space-y-2">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-800 dark:text-amber-400">
                  B. Farmer Purchases &amp; Fee Recoveries ({activeReport.farmerBillCount} Pattis)
                </div>
                <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600 dark:text-slate-300">
                      100% Reference Auction Value ({formatNumberIN(activeReport.farmerBilledKg, 1)} KG)
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {formatINR(activeReport.farmerAuction100Value, false)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600 dark:text-slate-300">
                      (-) 10% Mandi Commission Margin Retained
                    </span>
                    <span className="font-mono font-bold text-emerald-700 dark:text-emerald-400">
                      {formatINR(activeReport.farmer10PctCommission, false)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5 bg-slate-50 dark:bg-slate-800/50 font-bold">
                    <span className="text-slate-900 dark:text-slate-100">
                      90% Farmer Crop Cost (Effective Purchase)
                    </span>
                    <span className="font-mono text-slate-900 dark:text-slate-100">
                      {formatINR(activeReport.farmerCropGrossPurchase, false)}
                    </span>
                  </div>
                  <div className="flex justify-between px-4 py-2.5">
                    <span className="text-slate-600 dark:text-slate-300">
                      (+) Unloading + Vehicle Rent + Other Recoveries on Pattis
                    </span>
                    <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                      {formatINR(
                        activeReport.farmerUnloadingDeduction +
                          activeReport.farmerVehicleRentDeduction +
                          activeReport.farmerOtherExpenditure,
                        false
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Operating P&L Bridge */}
              <div className="rounded-xl bg-slate-900 text-white p-4 space-y-2 font-mono">
                <div className="flex justify-between text-slate-300">
                  <span>Gross Crop Margin (Buyer Crop Sales - 90% Farmer Cost):</span>
                  <span>
                    {activeReport.grossCropMargin < 0 ? '-' : ''}
                    {formatINR(Math.abs(activeReport.grossCropMargin), false)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-300">
                  <span>Net Charge &amp; Fee Margin (Loading + Recoveries - 2% RC):</span>
                  <span>
                    {activeReport.netFeeAndChargeMargin < 0 ? '-' : ''}
                    {formatINR(Math.abs(activeReport.netFeeAndChargeMargin), false)}
                  </span>
                </div>
                {(activeReport.exportLoadCount > 0 || activeReport.mandiPurchaseCount > 0) && (
                  <div className="flex justify-between text-sky-300">
                    <span>
                      Own Vehicle Export Net P&amp;L ({activeReport.exportLoadCount} Loads ·{' '}
                      {formatNumberIN(activeReport.exportDispatchedKg, 0)} KG):
                    </span>
                    <span>
                      {activeReport.exportNetProfitLoss < 0 ? '-' : '+'}
                      {formatINR(Math.abs(activeReport.exportNetProfitLoss), false)}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-700 flex justify-between items-baseline text-sm">
                  <span className="font-sans font-extrabold text-amber-300">
                    NET SEASON OPERATING PROFIT / (LOSS):
                  </span>
                  <span
                    className={`text-lg font-black ${
                      isProfit ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {activeReport.netProfitLoss < 0 ? '-' : ''}
                    {formatINR(Math.abs(activeReport.netProfitLoss), false)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Right: Working Capital Cashflow & Volume Reconciliation */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <Wallet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    Cashflow &amp; Receivables / Payables Position
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Actual cash collected vs paid out &amp; pending balances
                  </p>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">Buyer Cash Collected</span>
                  <strong className="font-mono text-emerald-700 dark:text-emerald-400">
                    {formatINR(activeReport.buyerCashCollected, false)}
                  </strong>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-600 dark:text-slate-300">
                    Farmer Payouts + Advances Disbursed
                  </span>
                  <strong className="font-mono text-rose-700 dark:text-rose-400">
                    - {formatINR(activeReport.farmerCashPaidOut, false)}
                  </strong>
                </div>
                {activeReport.mandiPurchasePayouts > 0 && (
                  <div className="flex justify-between py-1.5 border-b border-slate-100 dark:border-slate-800">
                    <span className="text-slate-600 dark:text-slate-300">
                      Partner Mandi Purchase Payouts
                    </span>
                    <strong className="font-mono text-rose-700 dark:text-rose-400">
                      - {formatINR(activeReport.mandiPurchasePayouts, false)}
                    </strong>
                  </div>
                )}
                <div className="flex justify-between py-2 bg-slate-50 dark:bg-slate-800/50 px-3 rounded-xl">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    Realized Cash Surplus / (Deficit)
                  </span>
                  <strong
                    className={`font-mono ${
                      activeReport.realizedCashSurplus >= 0
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-rose-700 dark:text-rose-400'
                    }`}
                  >
                    {activeReport.realizedCashSurplus < 0 ? '-' : ''}
                    {formatINR(Math.abs(activeReport.realizedCashSurplus), false)}
                  </strong>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/60">
                    <div className="text-[11px] font-semibold text-amber-900 dark:text-amber-300">
                      Buyer Receivable Due
                    </div>
                    <div className="text-sm font-black font-mono text-slate-900 dark:text-white mt-1">
                      {formatINR(activeReport.buyerPendingReceivable, false)}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700">
                    <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      Farmer Net Balance Due
                    </div>
                    <div className="text-sm font-black font-mono text-slate-900 dark:text-white mt-1">
                      {formatINR(activeReport.farmerPendingPayable, false)}
                    </div>
                  </div>
                </div>

                <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                  Advance deductions recovered on Farmer Pattis (
                  <strong className="font-mono">
                    {formatINR(activeReport.farmerAdvanceDeduction, false)}
                  </strong>
                  ) offset prior Harvest Advances and are excluded from Profit/Loss to avoid
                  double-counting.
                </p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
                <Scale className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Season Material Throughput
                </h3>
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                    Gate Inward Lots ({activeReport.inwardLotCount})
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatNumberIN(activeReport.inwardKg, 1)} KG
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                    Toll Weighed ({activeReport.tollEntryCount})
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatNumberIN(activeReport.tollKg, 1)} KG
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                    Farmer Billed Weight
                  </div>
                  <div className="font-bold text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {formatNumberIN(activeReport.farmerBilledKg, 1)} KG
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                  <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">
                    Buyer Dispatched Weight
                  </div>
                  <div className="font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {formatNumberIN(activeReport.buyerDispatchedKg, 1)} KG
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Variety-Wise Profit & Loss Breakdown Table */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden print-avoid-break">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Variety-Wise Margin &amp; Commission Breakdown — {activeReport.seasonName}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Compares buyer dispatch revenue against 90% farmer purchase cost per mango variety
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportVarietyPnlCsv}
              className="no-print px-3.5 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Variety P&amp;L CSV</span>
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                  <th className="py-3 px-4">Mango Variety</th>
                  <th className="py-3 px-4 text-right">Farmer KG</th>
                  <th className="py-3 px-4 text-right">100% Auction Value</th>
                  <th className="py-3 px-4 text-right">90% Farmer Cost</th>
                  <th className="py-3 px-4 text-right">Buyer Sold KG</th>
                  <th className="py-3 px-4 text-right">Buyer Sales Revenue</th>
                  <th className="py-3 px-4 text-right">Commission &amp; Spread (P&amp;L)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {activeReport.varieties.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-8 text-center text-slate-500 dark:text-slate-400">
                      No billed farmer or buyer variety records found for {activeReport.seasonName}.
                    </td>
                  </tr>
                ) : (
                  activeReport.varieties.map((v) => {
                    const pos = v.commissionAndSpread >= 0;
                    return (
                      <tr key={v.variety} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">
                          {v.variety}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatNumberIN(v.farmerKg, 1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600 dark:text-slate-400">
                          {formatINR(v.farmerAuction100Value, false)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(v.farmer90PurchaseCost, false)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
                          {formatNumberIN(v.buyerKg, 1)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                          {formatINR(v.buyerSalesRevenue, false)}
                        </td>
                        <td
                          className={`py-3 px-4 text-right font-mono tabular-nums font-black ${
                            pos
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {v.commissionAndSpread < 0 ? '-' : ''}
                          {formatINR(Math.abs(v.commissionAndSpread), false)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
