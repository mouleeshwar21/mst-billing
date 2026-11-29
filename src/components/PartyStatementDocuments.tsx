import React, { useMemo, useState } from 'react';
import { Printer, Download, X, Calendar, FileDown } from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import {
  amountToIndianWords,
  formatDateTimeIN,
  formatINR,
  formatNumberIN,
} from '../utils/formatters';
import {
  StatementLedgerRow,
  FarmerStatementComputation,
  BuyerStatementComputation,
  computeFarmerStatementData,
  computeBuyerStatementData,
  exportPartyStatementCsv,
  formatPeriodLabel,
} from '../utils/statementHelpers';
import { downloadPartyStatementPdf } from '../utils/pdfExport';

export type {
  StatementLedgerRow,
  FarmerStatementComputation,
  BuyerStatementComputation,
};
export {
  computeFarmerStatementData,
  computeBuyerStatementData,
  exportPartyStatementCsv,
};

interface StatementRangeProps {
  fromDate?: string;
  toDate?: string;
  documentId?: string;
}

interface FarmerStatementProps extends StatementRangeProps {
  farmerId: string;
}

interface BuyerStatementProps extends StatementRangeProps {
  buyerId: string;
}

function formatClosingWords(amount: number): string {
  return amountToIndianWords(Math.round(Math.abs(amount)));
}

/* ============================================================================
   1. FARMER STATEMENT — "GROWER HARVEST & SETTLEMENT BROADSHEET"
   Editorial Institutional Aesthetic · Warm Alabaster & Srinivasapur Forest Ink
   ============================================================================ */
export const FarmerModernStatement: React.FC<FarmerStatementProps> = ({
  farmerId,
  fromDate,
  toDate,
  documentId,
}) => {
  const {
    farmers,
    farmerBills,
    inwardLots,
    transactions,
    businessLogo,
    seasons,
    selectedSeasonId,
  } = useMandi();

  const farmer = farmers.find((f) => f.id === farmerId);
  const seasonLabel = useMemo(() => {
    if (selectedSeasonId === 'ALL') return 'All Seasons';
    return seasons.find((s) => s.id === selectedSeasonId)?.name || selectedSeasonId;
  }, [seasons, selectedSeasonId]);

  const data = useMemo(() => {
    if (!farmer) return null;
    return computeFarmerStatementData(
      farmer,
      farmerBills,
      inwardLots,
      transactions,
      fromDate,
      toDate
    );
  }, [farmer, farmerBills, inwardLots, transactions, fromDate, toDate]);

  if (!farmer || !data) {
    return (
      <div className="mst-statement-paper p-10 text-center text-sm text-slate-600 border border-slate-200 rounded-xl">
        Select a farmer account to render the Grower Harvest & Settlement Statement.
      </div>
    );
  }

  const isSettled = Math.abs(data.closingBalance) < 0.01;
  const mstOwesFarmer = data.closingBalance > 0.01;
  const statementRef = `MST-F-STMT-${farmer.accountNumber.replace(/[^A-Z0-9]/gi, '')}`;

  return (
    <article
      id={documentId}
      className="mst-statement-paper relative w-full max-w-[880px] mx-auto bg-white text-slate-900 border border-stone-300 shadow-sm p-7 sm:p-9 space-y-6 overflow-hidden"
    >
      {/* Official MST Document Watermark */}
      <img
        src="/assets/aistudio/watermark_3d5be2f0.jpeg"
        alt=""
        aria-hidden="true"
        className="mst-print-watermark pointer-events-none select-none absolute inset-0 m-auto w-[70%] max-w-[460px] object-contain opacity-[0.35] mix-blend-multiply z-20"
      />
      {/* Masthead: Warm Broadsheet Header */}
      <header className="border-b-2 border-[#14532d] pb-5 space-y-3">
        <div className="flex items-center justify-between text-[11px] uppercase tracking-[0.14em] text-[#14532d] font-bold">
          <span>APMC Grower Passbook · Commission Mandi</span>
          <span className="font-kannada tracking-normal text-xs">
            ॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥
          </span>
          <span className="font-mono text-stone-600">REF: {statementRef}</span>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-4 pt-1">
          <div className="flex items-center gap-4">
            <img
              src={businessLogo}
              alt="MST Official Seal"
              referrerPolicy="no-referrer"
              className="w-14 h-14 object-contain rounded-full border border-stone-300 bg-[#faf8f2] p-0.5 shrink-0"
            />
            <div>
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#14532d] uppercase">
                Sri Manjunathaswamy Traders
              </h1>
              <p className="text-xs font-semibold text-stone-700 mt-0.5">
                Srinivasapur APMC Yard, Kolar Dist., Karnataka · Wholesale Mango Mandi & Patti Agents
              </p>
              <p className="text-xs font-kannada font-semibold text-amber-800 mt-1">
                ರೈತರ ಮಾವಿನ ಕಾಯಿ ಪಟ್ಟಿ ಮತ್ತು ವಾರ್ಷಿಕ ಖಾತೆ ವಿವರಣೆ · Grower Harvest &amp; Settlement Statement
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right border border-stone-300 bg-[#faf8f2] px-4 py-2.5">
            <p className="text-[10px] uppercase tracking-wider font-bold text-stone-500">
              Statement Issued
            </p>
            <p className="text-xs font-mono font-bold text-slate-900 mt-0.5">
              {formatDateTimeIN(new Date().toISOString())}
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5">
              Period: {formatPeriodLabel(fromDate, toDate, seasonLabel)}
            </p>
          </div>
        </div>
      </header>

      {/* Grower Identity Strip */}
      <section className="grid grid-cols-2 sm:grid-cols-5 border border-stone-300 bg-[#faf8f2] divide-y sm:divide-y-0 sm:divide-x divide-stone-300 text-xs print-avoid-break">
        <div className="p-3 col-span-2 sm:col-span-2">
          <span className="text-[10px] uppercase tracking-wider font-bold text-stone-500 block">
            Grower Name / ರೈತರ ಹೆಸರು
          </span>
          <span className="text-sm font-extrabold text-slate-900 mt-0.5 block">{farmer.name}</span>
          <span className="text-[11px] text-stone-600 block mt-0.5">
            Varieties: {data.varietiesSummary}
          </span>
        </div>
        <div className="p-3">
          <span className="text-[10px] uppercase tracking-wider font-bold text-stone-500 block">
            Account No.
          </span>
          <span className="text-sm font-mono font-bold text-[#14532d] mt-0.5 block">
            {farmer.accountNumber}
          </span>
          <span className="text-[11px] text-stone-600 block mt-0.5">Season: {seasonLabel}</span>
        </div>
        <div className="p-3">
          <span className="text-[10px] uppercase tracking-wider font-bold text-stone-500 block">
            Village / ಗ್ರಾಮ
          </span>
          <span className="text-sm font-bold text-slate-900 mt-0.5 block">{farmer.village}</span>
          <span className="text-[11px] text-stone-600 block mt-0.5">
            Lots Arrived: {data.lotsInRange.length}
          </span>
        </div>
        <div className="p-3">
          <span className="text-[10px] uppercase tracking-wider font-bold text-stone-500 block">
            Mobile Contact
          </span>
          <span className="text-sm font-mono font-bold text-slate-900 mt-0.5 block">
            {farmer.mobile || '—'}
          </span>
          <span className="text-[11px] text-stone-600 block mt-0.5">
            Pattis Issued: {data.billsInRange.length}
          </span>
        </div>
      </section>

      {/* Architectural Harvest & Settlement Summary Strip */}
      <section className="border border-stone-300 print-avoid-break">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-stone-300">
          <div className="p-3.5">
            <p className="text-[10px] uppercase tracking-wider font-bold text-stone-500">
              Harvest Supplied
            </p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {formatNumberIN(data.totalKg, 1)} <span className="text-xs font-sans">KG</span>
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5 font-mono tabular-nums">
              Loose Bulk · {data.billsInRange.length} Patti(s)
            </p>
          </div>

          <div className="p-3.5">
            <p className="text-[10px] uppercase tracking-wider font-bold text-stone-500">
              Gross Auction Value
            </p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-slate-900 mt-1">
              {formatINR(data.totalGross)}
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5 font-mono tabular-nums">
              90% Net Rate · Ded: {formatINR(data.totalDeductions, false)}
            </p>
          </div>

          <div className="p-3.5">
            <p className="text-[10px] uppercase tracking-wider font-bold text-stone-500">
              Net Patti Credits (+)
            </p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-[#14532d] mt-1">
              {formatINR(data.totalPeriodCredit)}
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5">
              {data.hasPriorEntries
                ? `Opening B/F: ${formatINR(data.openingBalance, false)}`
                : 'Crop earnings credited'}
            </p>
          </div>

          <div className="p-3.5">
            <p className="text-[10px] uppercase tracking-wider font-bold text-stone-500">
              Advances &amp; Payouts (-)
            </p>
            <p className="text-lg font-extrabold font-mono tabular-nums text-amber-800 mt-1">
              {formatINR(data.totalPeriodDebit)}
            </p>
            <p className="text-[11px] text-stone-600 mt-0.5">
              Old balance, cash advances &amp; payouts
            </p>
          </div>
        </div>

        {/* Unambiguous Settlement Position Bar */}
        <div
          className={`px-4 py-3 border-t border-stone-300 flex flex-wrap items-center justify-between gap-3 ${
            isSettled
              ? 'bg-stone-100 text-slate-900'
              : mstOwesFarmer
              ? 'bg-[#f0fdf4] text-[#14532d]'
              : 'bg-amber-50 text-amber-950'
          }`}
        >
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider">
              {isSettled
                ? 'Settlement Position: Account Fully Settled (ಖಾತೆ ಚುಕ್ತಾ)'
                : mstOwesFarmer
                ? 'Settlement Position: Net Balance Payable to Grower (ರೈತರಿಗೆ ನೀಡಬೇಕಾದ ಬಾಕಿ)'
                : 'Settlement Position: Net Advance / Old Balance Recoverable from Grower (ರೈತರಿಂದ ಬರಬೇಕಾದ ಬಾಕಿ)'}
            </p>
            <p className="text-[11px] opacity-85 mt-0.5">
              In Words: {formatClosingWords(data.closingBalance)}
            </p>
          </div>
          <div className="text-right">
            <span className="text-[10px] uppercase font-bold tracking-wider block opacity-75">
              Closing Net Balance
            </span>
            <span className="text-xl sm:text-2xl font-black font-mono tabular-nums">
              {formatINR(Math.abs(data.closingBalance))}
            </span>
          </div>
        </div>
      </section>

      {/* Section A: Harvest Patti & Deductions Register */}
      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-stone-300 pb-1.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#14532d]">
            Section A · Harvest Patti &amp; Deduction Register (ಮಾವಿನ ಕಾಯಿ ಪಟ್ಟಿ ವಿವರ)
          </h2>
          <span className="text-[11px] font-mono text-stone-500">
            {data.billsInRange.length} Patti Record(s)
          </span>
        </div>

        {data.billsInRange.length === 0 ? (
          <p className="py-4 px-3 text-xs text-stone-500 bg-[#faf8f2] border border-stone-200 italic">
            No Farmer Patti bills generated in the selected period.
          </p>
        ) : (
          <div className="overflow-x-auto border border-stone-300">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-[#faf8f2] border-b border-stone-300 text-stone-700 font-bold uppercase">
                  <th className="py-2 px-2.5">Patti No.</th>
                  <th className="py-2 px-2.5">Date</th>
                  <th className="py-2 px-2.5">Varieties &amp; Lots</th>
                  <th className="py-2 px-2.5 text-right">Loose Net (KG)</th>
                  <th className="py-2 px-2.5 text-right">Gross (₹)</th>
                  <th className="py-2 px-2.5 text-right">Deductions (₹)</th>
                  <th className="py-2 px-2.5 text-right">Net Patti (₹)</th>
                  <th className="py-2 px-2.5 text-right">Paid / Mode</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-200">
                {data.billsInRange.map((bill) => {
                  const lotInfo = bill.items
                    .map((i) => `${i.variety} (L${i.lotNumber})`)
                    .join(', ');
                  return (
                    <tr key={bill.id} className="align-top">
                      <td className="py-2 px-2.5 font-mono font-bold text-slate-900 whitespace-nowrap">
                        {bill.billNumber}
                      </td>
                      <td className="py-2 px-2.5 font-mono text-stone-700 whitespace-nowrap">
                        {bill.date}
                      </td>
                      <td className="py-2 px-2.5 text-slate-800 max-w-[200px]">{lotInfo}</td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumberIN(bill.totalWeightKg, 1)} KG
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                        {formatINR(bill.grossAmount, false)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums text-amber-900">
                        {formatINR(bill.totalDeductions, false)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-[#14532d]">
                        {formatINR(bill.netPayable)}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatINR(bill.paidAmount, false)} · {bill.paymentMode}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-[#faf8f2] border-t-2 border-stone-400 font-bold text-slate-900">
                  <td colSpan={3} className="py-2 px-2.5 uppercase text-[10px] tracking-wider">
                    Harvest Patti Totals
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                    {formatNumberIN(data.totalKg, 1)} KG
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                    {formatINR(data.totalGross, false)}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums text-amber-900">
                    {formatINR(data.totalDeductions, false)}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums text-[#14532d]">
                    {formatINR(data.totalNetPatti)}
                  </td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                    {formatINR(data.totalBillPaid, false)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>

      {/* Section B: Chronological Grower Passbook Ledger */}
      <section className="space-y-2">
        <div className="flex items-baseline justify-between border-b border-stone-300 pb-1.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-[#14532d]">
            Section B · Chronological Grower Passbook Ledger (ಖಾತೆ ಲೆಡ್ಜರ್)
          </h2>
          <span className="text-[11px] font-mono text-stone-500">
            Credit (+) Increases Payable · Debit (-) Advances &amp; Payouts
          </span>
        </div>

        <div className="overflow-x-auto border border-stone-300">
          <table className="w-full text-left border-collapse text-[11px]">
            <thead>
              <tr className="bg-[#faf8f2] border-b border-stone-300 text-stone-700 font-bold uppercase">
                <th className="py-2 px-2.5">Date</th>
                <th className="py-2 px-2.5">Category</th>
                <th className="py-2 px-2.5">Particulars</th>
                <th className="py-2 px-2.5">Mode</th>
                <th className="py-2 px-2.5 text-right">Credit + (₹)</th>
                <th className="py-2 px-2.5 text-right">Debit - (₹)</th>
                <th className="py-2 px-2.5 text-right">Running Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-200">
              {data.hasPriorEntries && (
                <tr className="bg-stone-50 font-semibold text-stone-800">
                  <td className="py-2 px-2.5 font-mono">{fromDate}</td>
                  <td className="py-2 px-2.5">Opening B/F</td>
                  <td className="py-2 px-2.5">Balance brought forward prior to {fromDate}</td>
                  <td className="py-2 px-2.5">—</td>
                  <td className="py-2 px-2.5 text-right font-mono">—</td>
                  <td className="py-2 px-2.5 text-right font-mono">—</td>
                  <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold">
                    {formatINR(Math.abs(data.openingBalance))}{' '}
                    <span className="text-[10px]">
                      {data.openingBalance >= 0 ? 'Cr (Payable)' : 'Dr (Due)'}
                    </span>
                  </td>
                </tr>
              )}

              {data.ledgerRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-stone-500 italic">
                    No ledger transactions recorded in this date window.
                  </td>
                </tr>
              ) : (
                data.ledgerRows.map((row) => {
                  const balLabel =
                    Math.abs(row.runningBalance) < 0.01
                      ? 'Settled'
                      : row.runningBalance > 0
                      ? 'Payable'
                      : 'Advance Due';
                  return (
                    <tr key={row.id} className="align-top">
                      <td className="py-2 px-2.5 font-mono text-stone-700 whitespace-nowrap">
                        {row.date}
                      </td>
                      <td className="py-2 px-2.5 font-semibold text-slate-900 whitespace-nowrap">
                        {row.type}
                      </td>
                      <td className="py-2 px-2.5 text-slate-700">{row.description}</td>
                      <td className="py-2 px-2.5 text-stone-600 whitespace-nowrap">
                        {row.paymentMode}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-[#14532d]">
                        {row.credit > 0 ? `+${formatINR(row.credit, false)}` : '—'}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-amber-900">
                        {row.debit > 0 ? `-${formatINR(row.debit, false)}` : '—'}
                      </td>
                      <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatINR(Math.abs(row.runningBalance))}{' '}
                        <span className="text-[10px] font-sans font-semibold text-stone-500">
                          {balLabel}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            <tfoot>
              <tr className="bg-[#faf8f2] border-t-2 border-[#14532d] font-bold text-slate-900">
                <td colSpan={4} className="py-2.5 px-2.5 uppercase text-[10px] tracking-wider">
                  Period Totals &amp; Closing Settlement Position
                </td>
                <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-[#14532d]">
                  +{formatINR(data.totalPeriodCredit)}
                </td>
                <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-amber-900">
                  -{formatINR(data.totalPeriodDebit)}
                </td>
                <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-sm">
                  {formatINR(Math.abs(data.closingBalance))}{' '}
                  <span className="text-[10px] font-sans uppercase">
                    {isSettled ? 'Settled' : mstOwesFarmer ? 'To Farmer' : 'From Farmer'}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Grower Certification & Dual Signature Footer */}
      <footer className="pt-4 border-t border-stone-300 grid grid-cols-1 sm:grid-cols-2 gap-6 text-[11px] text-stone-600 print-avoid-break">
        <div className="space-y-4">
          <p className="leading-relaxed">
            <strong>Certification:</strong> All arrival weights, unloading charges, vehicle rent, and
            90% effective Patti rates have been verified against Srinivasapur APMC Mandi records.
            Please verify entries and report discrepancies within 7 days.
          </p>
          <div className="pt-5 border-b border-dashed border-stone-400 w-56" />
          <p className="font-bold text-slate-800">
            Grower Signature / ರೈತರ ಸಹಿ ({farmer.name})
          </p>
        </div>

        <div className="sm:text-right flex flex-col justify-between items-start sm:items-end">
          <div>
            <p className="font-bold text-[#14532d] uppercase">
              For Sri Manjunathaswamy Traders (MST)
            </p>
            <p className="text-[10px] text-stone-500">Srinivasapur APMC Yard · Authorized Mandi Agent</p>
          </div>
          <div className="mt-8 pt-2 border-t border-stone-400 w-56 sm:text-right">
            <p className="font-bold text-slate-800">Proprietor / Mandi Accountant Seal</p>
          </div>
        </div>
      </footer>
    </article>
  );
};

/* ============================================================================
   2. BUYER STATEMENT — "COMMERCIAL DISPATCH & TRADE RECEIVABLES STATEMENT"
   Enterprise Commercial Finance Aesthetic · Executive Slate & Steel-Indigo
   ============================================================================ */
export const BuyerModernStatement: React.FC<BuyerStatementProps> = ({
  buyerId,
  fromDate,
  toDate,
  documentId,
}) => {
  const {
    buyers,
    buyerBills,
    mandiPurchases,
    transactions,
    businessLogo,
    seasons,
    selectedSeasonId,
  } = useMandi();

  const buyer = buyers.find((b) => b.id === buyerId);
  const seasonLabel = useMemo(() => {
    if (selectedSeasonId === 'ALL') return 'All Seasons';
    return seasons.find((s) => s.id === selectedSeasonId)?.name || selectedSeasonId;
  }, [seasons, selectedSeasonId]);

  const data = useMemo(() => {
    if (!buyer) return null;
    return computeBuyerStatementData(
      buyer,
      buyerBills,
      transactions,
      fromDate,
      toDate,
      mandiPurchases
    );
  }, [buyer, buyerBills, mandiPurchases, transactions, fromDate, toDate]);

  if (!buyer || !data) {
    return (
      <div className="mst-statement-paper p-10 text-center text-sm text-slate-600 border border-slate-200 rounded-xl">
        Select a buyer / trader account to render the Commercial Dispatch &amp; Receivables Statement.
      </div>
    );
  }

  const isSettled = Math.abs(data.closingReceivable) < 0.01;
  const buyerOwesMst = data.closingReceivable > 0.01;
  const statementRef = `MST-B-AR-${buyer.buyerCode.replace(/[^A-Z0-9]/gi, '')}`;
  const tonnageMt = data.totalKg / 1000;

  return (
    <article
      id={documentId}
      className="mst-statement-paper relative w-full max-w-[880px] mx-auto bg-white text-slate-900 border border-slate-300 shadow-sm overflow-hidden"
    >
      {/* Official MST Document Watermark */}
      <img
        src="/assets/aistudio/watermark_3d5be2f0.jpeg"
        alt=""
        aria-hidden="true"
        className="mst-print-watermark pointer-events-none select-none absolute inset-0 m-auto w-[70%] max-w-[460px] object-contain opacity-[0.35] mix-blend-multiply z-20"
      />
      {/* Executive Commercial Dark-Slate Top Banner */}
      <header className="bg-slate-900 text-white px-7 sm:px-9 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <img
              src={businessLogo}
              alt="MST Logo"
              referrerPolicy="no-referrer"
              className="w-12 h-12 rounded-lg bg-white p-1 object-contain shrink-0"
            />
            <div>
              <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-[0.18em] text-sky-300">
                <span>Accounts Receivable Ledger</span>
                <span>·</span>
                <span>Srinivasapur APMC Yard</span>
              </div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight uppercase mt-0.5">
                Commercial Dispatch &amp; Receivables Statement
              </h1>
              <p className="text-xs text-slate-300 mt-0.5">
                Sri Manjunathaswamy Traders (MST) · Wholesale Fruit Dispatch &amp; Billing Division
              </p>
            </div>
          </div>

          <div className="text-left sm:text-right font-mono text-xs border-l-0 sm:border-l border-slate-700 sm:pl-5 space-y-1">
            <div className="text-sky-300 font-bold">DOC: {statementRef}</div>
            <div className="text-slate-300 text-[11px]">
              Period: {formatPeriodLabel(fromDate, toDate, seasonLabel)}
            </div>
            <div className="text-slate-400 text-[10px]">
              Generated: {formatDateTimeIN(new Date().toISOString())}
            </div>
          </div>
        </div>
      </header>

      <div className="p-7 sm:p-9 space-y-6">
        {/* Bill-To Trader & Dispatch Logistics Strip */}
        <section className="grid grid-cols-1 md:grid-cols-12 gap-4 print-avoid-break">
          <div className="md:col-span-7 border border-slate-300 bg-slate-50 p-4 space-y-1.5">
            <p className="text-[10px] font-mono uppercase tracking-widest text-indigo-900 font-bold">
              Bill-To Trader / Buyer Account
            </p>
            <div className="flex flex-wrap items-baseline gap-2">
              <h2 className="text-base font-black text-slate-900">
                {buyer.companyName ? `${buyer.companyName} (${buyer.name})` : buyer.name}
              </h2>
              <span className="text-xs font-mono font-bold text-indigo-900">
                [{buyer.buyerCode}]
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-slate-700 pt-1">
              <div>
                <span className="text-slate-500">Destination Market:</span>{' '}
                <strong className="text-slate-900">{buyer.location}</strong>
              </div>
              <div>
                <span className="text-slate-500">Registered Vehicle:</span>{' '}
                <strong className="font-mono text-slate-900">{buyer.vehicleNumber || '—'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Contact Phone:</span>{' '}
                <strong className="font-mono text-slate-900">{buyer.mobile || '—'}</strong>
              </div>
              <div>
                <span className="text-slate-500">Trade Varieties:</span>{' '}
                <strong className="text-slate-900">{data.varietiesSummary}</strong>
              </div>
            </div>
          </div>

          {/* Closing Account Balance Card */}
          <div
            className={`md:col-span-5 border p-4 flex flex-col justify-between ${
              isSettled
                ? 'border-slate-300 bg-slate-50 text-slate-900'
                : buyerOwesMst
                ? 'border-indigo-900 bg-indigo-950 text-white'
                : 'border-emerald-800 bg-emerald-950 text-white'
            }`}
          >
            <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider opacity-80">
              <span>Net Account Position</span>
              <span>{seasonLabel}</span>
            </div>
            <div className="my-2">
              <p className="text-2xl sm:text-3xl font-black font-mono tabular-nums">
                {formatINR(Math.abs(data.closingReceivable))}
              </p>
              <p className="text-xs font-bold mt-1">
                {isSettled
                  ? 'Account Balanced — Zero Due'
                  : buyerOwesMst
                  ? 'Net Receivable Due from Buyer'
                  : data.purchasesInRange.length > 0 ||
                    buyer.partnerRole === 'mandi_supplier' ||
                    buyer.partnerRole === 'both'
                  ? 'Credit / Net Payable to Partner Mandi'
                  : 'Advance Credit Held on Account'}
              </p>
            </div>
            <p className="text-[10px] opacity-80 leading-snug">
              {formatClosingWords(data.closingReceivable)}
            </p>
          </div>
        </section>

        {/* 4-Column Commercial KPI Matrix */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 print-avoid-break">
          <div className="border border-slate-300 p-3.5 bg-white">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">
              Dispatch Volume
            </span>
            <span className="text-lg font-black font-mono tabular-nums text-slate-900 mt-1 block">
              {data.totalBoxes} <span className="text-xs font-sans font-bold">Crates</span>
            </span>
            <span className="text-[11px] font-mono text-slate-600 block mt-0.5 tabular-nums">
              {formatNumberIN(data.totalKg, 1)} KG ({formatNumberIN(tonnageMt, 2)} MT)
            </span>
          </div>

          <div className="border border-slate-300 p-3.5 bg-white">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">
              {data.purchasesInRange.length > 0 ? 'Inward Mandi Purchases' : 'Goods & Dispatch Fees'}
            </span>
            <span className="text-lg font-black font-mono tabular-nums text-slate-900 mt-1 block">
              {data.purchasesInRange.length > 0
                ? formatINR(data.totalPurchaseValue, false)
                : formatINR(data.totalSubTotal, false)}
            </span>
            <span className="text-[11px] font-mono text-slate-600 block mt-0.5 tabular-nums">
              {data.purchasesInRange.length > 0
                ? `${data.purchasesInRange.length} Vouch. · ${formatNumberIN(data.totalPurchasedKg, 0)} KG`
                : `Load/RC/Fees: ${formatINR(data.totalAncillaryCharges - data.totalRcDeduction, false)}`}
            </span>
          </div>

          <div className="border border-slate-300 p-3.5 bg-white">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">
              Billed &amp; Paid Debit (+)
            </span>
            <span className="text-lg font-black font-mono tabular-nums text-indigo-900 mt-1 block">
              {formatINR(data.totalPeriodDebit)}
            </span>
            <span className="text-[11px] text-slate-600 block mt-0.5">
              {data.billsInRange.length} Invoice(s) + Payouts ·{' '}
              {data.hasPriorEntries
                ? `Opening B/F: ${formatINR(data.openingReceivable, false)}`
                : 'Current period'}
            </span>
          </div>

          <div className="border border-slate-300 p-3.5 bg-white">
            <span className="text-[10px] font-mono uppercase text-slate-500 font-bold block">
              Coll. &amp; Purch. Credit (-)
            </span>
            <span className="text-lg font-black font-mono tabular-nums text-emerald-800 mt-1 block">
              {formatINR(data.totalPeriodCredit)}
            </span>
            <span className="text-[11px] text-slate-600 block mt-0.5">
              {data.purchasesInRange.length > 0
                ? 'Collections, Deposits & Mandi Purchases'
                : 'Deposits, Cash, UPI & NEFT receipts'}
            </span>
          </div>
        </section>

        {/* Section 01: Dispatch Invoice Register */}
        <section className="space-y-2">
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-1.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
              <span className="font-mono text-indigo-900 mr-2">01</span>
              Dispatch Invoice Register &amp; Settlement Breakdown
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              {data.billsInRange.length} Dispatch Invoice(s)
            </span>
          </div>

          {data.billsInRange.length === 0 ? (
            <p className="py-4 px-3 text-xs text-slate-500 bg-slate-50 border border-slate-200 italic">
              No Buyer Dispatch Invoices generated in the selected period.
            </p>
          ) : (
            <div className="overflow-x-auto border border-slate-300">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-slate-900 text-white font-mono text-[10px] uppercase">
                    <th className="py-2 px-2.5">Invoice No.</th>
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Lorry / Dest.</th>
                    <th className="py-2 px-2.5 text-right">Crates / KG</th>
                    <th className="py-2 px-2.5 text-right">Goods Value</th>
                    <th className="py-2 px-2.5 text-right">Charges / RC</th>
                    <th className="py-2 px-2.5 text-right">Net Invoice</th>
                    <th className="py-2 px-2.5 text-right">Paid</th>
                    <th className="py-2 px-2.5 text-right">Inv. Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.billsInRange.map((bill, idx) => {
                    const chargesNet =
                      (bill.loadingCharge || 0) +
                      (bill.tattiCharge || 0) +
                      (bill.commissionAmount || 0) +
                      (bill.otherCharges || 0) +
                      (bill.apmcCessAmount || 0) -
                      (bill.rcDeduction || 0);
                    return (
                      <tr key={bill.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                        <td className="py-2 px-2.5 font-mono font-bold text-indigo-950 whitespace-nowrap">
                          {bill.invoiceNumber}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-slate-700 whitespace-nowrap">
                          {bill.date}
                        </td>
                        <td className="py-2 px-2.5 text-slate-700 whitespace-nowrap">
                          {bill.vehicleNumber || '—'} · {bill.location}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {bill.totalBoxes} B / {formatNumberIN(bill.totalWeightKg, 1)} KG
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                          {formatINR(bill.subTotal, false)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600">
                          {chargesNet >= 0
                            ? `+${formatINR(chargesNet, false)}`
                            : formatINR(chargesNet, false)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                          {formatINR(bill.netAmount)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-emerald-800">
                          {formatINR(bill.cashPaid, false)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold whitespace-nowrap">
                          <span
                            className={
                              bill.paymentStatus === 'Paid'
                                ? 'text-emerald-700'
                                : bill.paymentStatus === 'Partial'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }
                          >
                            {bill.paymentStatus}
                          </span>
                          {bill.balanceDue > 0 && (
                            <span className="block text-[10px] text-slate-500">
                              Due {formatINR(bill.balanceDue, false)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-100 border-t-2 border-slate-900 font-bold text-slate-900">
                    <td colSpan={3} className="py-2 px-2.5 uppercase font-mono text-[10px]">
                      Dispatch Register Totals
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {data.totalBoxes} B / {formatNumberIN(data.totalKg, 1)} KG
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {formatINR(data.totalSubTotal, false)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {formatINR(data.totalAncillaryCharges - data.totalRcDeduction, false)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {formatINR(data.totalNetInvoiced)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums text-emerald-800">
                      {formatINR(data.totalCashPaidOnBills, false)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {formatINR(data.totalNetInvoiced - data.totalCashPaidOnBills, false)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        {/* Section 01B: Mandi Purchase Register (Inward From Partner Mandi) */}
        {data.purchasesInRange.length > 0 && (
          <section className="space-y-2">
            <div className="flex items-center justify-between border-b-2 border-emerald-900 pb-1.5">
              <h3 className="text-xs font-black uppercase tracking-wider text-emerald-950">
                <span className="font-mono text-emerald-800 mr-2">01B</span>
                Mandi Purchase Register (Inward Purchases From Partner Mandi)
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                {data.purchasesInRange.length} Purchase Voucher(s)
              </span>
            </div>

            <div className="overflow-x-auto border border-slate-300">
              <table className="w-full text-left border-collapse text-[11px]">
                <thead>
                  <tr className="bg-emerald-950 text-white font-mono text-[10px] uppercase">
                    <th className="py-2 px-2.5">Purchase No.</th>
                    <th className="py-2 px-2.5">Date</th>
                    <th className="py-2 px-2.5">Varieties &amp; Export Load</th>
                    <th className="py-2 px-2.5 text-right">Loose Net (KG)</th>
                    <th className="py-2 px-2.5 text-right">Goods Value</th>
                    <th className="py-2 px-2.5 text-right">Mandi Fees</th>
                    <th className="py-2 px-2.5 text-right">Net Purchase</th>
                    <th className="py-2 px-2.5 text-right">Spot Paid</th>
                    <th className="py-2 px-2.5 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {data.purchasesInRange.map((p, idx) => {
                    const fees =
                      (p.mandiCommission || 0) +
                      (p.loadingAndPacking || 0) +
                      (p.transportToYard || 0) +
                      (p.otherCharges || 0);
                    return (
                      <tr key={p.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                        <td className="py-2 px-2.5 font-mono font-bold text-emerald-950 whitespace-nowrap">
                          {p.purchaseNumber}
                        </td>
                        <td className="py-2 px-2.5 font-mono text-slate-700 whitespace-nowrap">
                          {p.date}
                        </td>
                        <td className="py-2 px-2.5 text-slate-700">
                          {p.items.map((it) => `${it.variety} (${formatNumberIN(it.totalWeightKg, 0)}kg)`).join(', ')}
                          {p.linkedExportLoadNumber ? ` · Load ${p.linkedExportLoadNumber}` : ''}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatNumberIN(p.totalWeightKg, 1)} KG
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                          {formatINR(p.subTotal, false)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-slate-600">
                          {formatINR(fees, false)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900">
                          {formatINR(p.netPurchaseAmount)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums text-emerald-800">
                          {formatINR(p.paidAmount, false)}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono font-bold whitespace-nowrap">
                          <span
                            className={
                              p.paymentStatus === 'Paid'
                                ? 'text-emerald-700'
                                : p.paymentStatus === 'Partial'
                                ? 'text-amber-700'
                                : 'text-red-700'
                            }
                          >
                            {p.paymentStatus}
                          </span>
                          {p.balancePayable > 0 && (
                            <span className="block text-[10px] text-slate-500">
                              Bal {formatINR(p.balancePayable, false)}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-emerald-50 border-t-2 border-emerald-900 font-bold text-slate-900">
                    <td colSpan={3} className="py-2 px-2.5 uppercase font-mono text-[10px]">
                      Mandi Purchase Register Totals
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {formatNumberIN(data.totalPurchasedKg, 1)} KG
                    </td>
                    <td colSpan={2} />
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {formatINR(data.totalPurchaseValue)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums text-emerald-800">
                      {formatINR(data.totalPurchasePaid, false)}
                    </td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums">
                      {formatINR(data.totalPurchaseValue - data.totalPurchasePaid, false)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        )}

        {/* Section 02: Trade Receivables & Two-Way Netting Ledger */}
        <section className="space-y-2">
          <div className="flex items-center justify-between border-b-2 border-slate-900 pb-1.5">
            <h3 className="text-xs font-black uppercase tracking-wider text-slate-900">
              <span className="font-mono text-indigo-900 mr-2">02</span>
              Trade Account Activity &amp; Two-Way Netting Ledger
            </h3>
            <span className="text-[11px] font-mono text-slate-500">
              Debit (+) Invoices &amp; Payouts · Credit (-) Collections, Deposits &amp; Mandi Purchases
            </span>
          </div>

          <div className="overflow-x-auto border border-slate-300">
            <table className="w-full text-left border-collapse text-[11px]">
              <thead>
                <tr className="bg-slate-100 border-b border-slate-300 text-slate-800 font-mono text-[10px] uppercase">
                  <th className="py-2 px-2.5">Date</th>
                  <th className="py-2 px-2.5">Voucher Type</th>
                  <th className="py-2 px-2.5">Particulars &amp; Reference</th>
                  <th className="py-2 px-2.5">Pay Mode</th>
                  <th className="py-2 px-2.5 text-right">Billed / Paid Debit + (₹)</th>
                  <th className="py-2 px-2.5 text-right">Coll. / Purch. Credit - (₹)</th>
                  <th className="py-2 px-2.5 text-right">Net Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {data.hasPriorEntries && (
                  <tr className="bg-slate-50 font-semibold text-slate-800">
                    <td className="py-2 px-2.5 font-mono">{fromDate}</td>
                    <td className="py-2 px-2.5">Opening Balance B/F</td>
                    <td className="py-2 px-2.5">
                      Trade balance brought forward before {fromDate}
                    </td>
                    <td className="py-2 px-2.5">—</td>
                    <td className="py-2 px-2.5 text-right font-mono">—</td>
                    <td className="py-2 px-2.5 text-right font-mono">—</td>
                    <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold">
                      {formatINR(Math.abs(data.openingReceivable))}{' '}
                      <span className="text-[10px]">
                        {data.openingReceivable >= 0 ? 'Dr (Due)' : 'Cr (Adv)'}
                      </span>
                    </td>
                  </tr>
                )}

                {data.ledgerRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-6 text-center text-slate-500 italic">
                      No account transactions recorded in this date window.
                    </td>
                  </tr>
                ) : (
                  data.ledgerRows.map((row, idx) => {
                    const statusSuffix =
                      Math.abs(row.runningBalance) < 0.01
                        ? 'Settled'
                        : row.runningBalance > 0
                        ? 'Due'
                        : 'Credit';
                    return (
                      <tr key={row.id} className={idx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white'}>
                        <td className="py-2 px-2.5 font-mono text-slate-700 whitespace-nowrap">
                          {row.date}
                        </td>
                        <td className="py-2 px-2.5 font-bold text-slate-900 whitespace-nowrap">
                          {row.type}
                        </td>
                        <td className="py-2 px-2.5 text-slate-700">{row.description}</td>
                        <td className="py-2 px-2.5 font-mono text-slate-600 whitespace-nowrap">
                          {row.paymentMode}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-indigo-950">
                          {row.debit > 0 ? `+${formatINR(row.debit, false)}` : '—'}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-semibold text-emerald-800">
                          {row.credit > 0 ? `-${formatINR(row.credit, false)}` : '—'}
                        </td>
                        <td className="py-2 px-2.5 text-right font-mono tabular-nums font-bold text-slate-900 whitespace-nowrap">
                          {formatINR(Math.abs(row.runningBalance))}{' '}
                          <span className="text-[10px] font-sans font-semibold text-slate-500">
                            {statusSuffix}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot>
                <tr className="bg-slate-900 text-white font-bold">
                  <td colSpan={4} className="py-2.5 px-2.5 font-mono uppercase text-[10px]">
                    Closing Trade Ledger Summary
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums">
                    +{formatINR(data.totalPeriodDebit)}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-emerald-300">
                    -{formatINR(data.totalPeriodCredit)}
                  </td>
                  <td className="py-2.5 px-2.5 text-right font-mono tabular-nums text-sm">
                    {formatINR(Math.abs(data.closingReceivable))}{' '}
                    <span className="text-[10px] font-sans uppercase text-sky-300">
                      {isSettled ? 'Settled' : buyerOwesMst ? 'Due' : 'Credit'}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Commercial Remittance & Authorized Signatory Footer */}
        <footer className="pt-4 border-t border-slate-300 grid grid-cols-1 sm:grid-cols-12 gap-5 text-[11px] text-slate-600 print-avoid-break">
          <div className="sm:col-span-7 border border-slate-200 bg-slate-50 p-3.5 space-y-1">
            <p className="font-mono text-[10px] uppercase tracking-wider font-bold text-slate-900">
              Remittance &amp; Commercial Settlement Terms
            </p>
            <p>
              1. Please quote Trader Code <strong className="font-mono text-slate-900">{buyer.buyerCode}</strong>{' '}
              on all NEFT / RTGS / UPI remittance remarks.
            </p>
            <p>
              2. Any weight or grade discrepancy on dispatch invoices must be notified within 48 hours
              of lorry dispatch from Srinivasapur APMC Yard.
            </p>
          </div>

          <div className="sm:col-span-5 flex flex-col justify-between items-start sm:items-end p-1">
            <div className="sm:text-right">
              <p className="font-black text-slate-900 uppercase">
                Sri Manjunathaswamy Traders
              </p>
              <p className="text-[10px] text-slate-500">Accounts &amp; Dispatch Billing Department</p>
            </div>
            <div className="mt-8 pt-2 border-t border-slate-400 w-56 sm:text-right">
              <p className="font-bold text-slate-800">Authorized Accounts Signatory</p>
            </div>
          </div>
        </footer>
      </div>
    </article>
  );
};

/* ============================================================================
   3. REUSABLE PRINTABLE STATEMENT MODAL (Used by PartyLedgersView & Anywhere Else)
   ============================================================================ */
interface PartyStatementModalProps {
  partyType: 'farmer' | 'buyer';
  partyId: string;
  initialFromDate?: string;
  initialToDate?: string;
  onClose: () => void;
}

export const PartyStatementModal: React.FC<PartyStatementModalProps> = ({
  partyType,
  partyId,
  initialFromDate = '',
  initialToDate = '',
  onClose,
}) => {
  const {
    farmers,
    buyers,
    farmerBills,
    buyerBills,
    inwardLots,
    mandiPurchases,
    transactions,
    businessLogo,
    seasons,
    selectedSeasonId,
  } = useMandi();
  const [fromDate, setFromDate] = useState<string>(initialFromDate);
  const [toDate, setToDate] = useState<string>(initialToDate);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);

  const seasonLabel = useMemo(() => {
    if (selectedSeasonId === 'ALL') return 'All Seasons';
    return seasons.find((s) => s.id === selectedSeasonId)?.name || selectedSeasonId;
  }, [seasons, selectedSeasonId]);

  const partyMeta = useMemo(() => {
    if (partyType === 'farmer') {
      const f = farmers.find((item) => item.id === partyId);
      return f ? { name: f.name, code: f.accountNumber } : null;
    }
    const b = buyers.find((item) => item.id === partyId);
    return b ? { name: b.name, code: b.buyerCode } : null;
  }, [partyType, partyId, farmers, buyers]);

  const handleDownloadPdf = async () => {
    setIsGeneratingPdf(true);
    try {
      const farmer = partyType === 'farmer' ? farmers.find((f) => f.id === partyId) : undefined;
      const buyer = partyType === 'buyer' ? buyers.find((b) => b.id === partyId) : undefined;
      await downloadPartyStatementPdf({
        partyType,
        farmer,
        buyer,
        farmerBills,
        buyerBills,
        inwardLots,
        mandiPurchases,
        transactions,
        businessLogo,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
        seasonLabel,
      });
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handleExportCsv = () => {
    if (!partyMeta) return;
    if (partyType === 'farmer') {
      const farmer = farmers.find((f) => f.id === partyId);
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
      const buyer = buyers.find((b) => b.id === partyId);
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

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-start justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-[940px] my-2 space-y-3">
        {/* Interactive Action Toolbar (Hidden when printing) */}
        <div className="no-print bg-slate-900 text-white rounded-xl border border-slate-700 px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 shadow-xl">
          <div>
            <h3 className="text-sm font-extrabold">
              {partyType === 'farmer'
                ? 'Farmer Harvest & Settlement Statement'
                : 'Buyer Commercial Dispatch & Receivables Statement'}
              {partyMeta ? ` — ${partyMeta.name} (${partyMeta.code})` : ''}
            </h3>
            <p className="text-[11px] text-slate-400">
              {partyType === 'farmer'
                ? 'Broadsheet Grower Passbook Format · 90% Patti & Advance Ledger'
                : 'Commercial APMC Receivables Format · Dispatch Invoices & Collections'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 bg-slate-800 border border-slate-700 rounded-lg px-2.5 py-1.5 text-[11px]">
              <Calendar className="w-3.5 h-3.5 text-slate-400" />
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                aria-label="Statement From Date"
                className="bg-transparent text-white font-mono focus:outline-none cursor-pointer"
              />
              <span className="text-slate-500">→</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                aria-label="Statement To Date"
                className="bg-transparent text-white font-mono focus:outline-none cursor-pointer"
              />
              {(fromDate || toDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                  }}
                  className="text-amber-300 hover:underline ml-1 cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isGeneratingPdf}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-extrabold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{isGeneratingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close statement modal"
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Distinct Role-Based Printable Statement Paper */}
        {partyType === 'farmer' ? (
          <FarmerModernStatement
            farmerId={partyId}
            fromDate={fromDate || undefined}
            toDate={toDate || undefined}
            documentId="printable-area"
          />
        ) : (
          <BuyerModernStatement
            buyerId={partyId}
            fromDate={fromDate || undefined}
            toDate={toDate || undefined}
            documentId="printable-area"
          />
        )}
      </div>
    </div>
  );
};
