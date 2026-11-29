import React, { useState, useEffect, useMemo } from 'react';
import { X, Printer, CheckCircle2, Clock, FileText, Copy, FileDown } from 'lucide-react';
import { FarmerBill, BuyerBill, MandiPurchase, PrintPaperFormat } from '../types';
import {
  formatINR,
  formatNumberIN,
  amountToIndianWords,
  formatDateTimeIN,
} from '../utils/formatters';
import { useMandi } from '../context/MandiContext';
import { BUSINESS_INFO } from '../data/seedData';
import { downloadBillsPdf } from '../utils/pdfExport';

type AnyBillDoc = FarmerBill | BuyerBill | MandiPurchase;
type BillKind = 'farmer' | 'buyer' | 'mandi_purchase';

const detectBillKind = (bill: AnyBillDoc): BillKind => {
  if ('farmerId' in bill) return 'farmer';
  if ('purchaseNumber' in bill) return 'mandi_purchase';
  return 'buyer';
};

interface PhysicalInvoiceModalProps {
  billType: BillKind;
  bills: AnyBillDoc[];
  autoPrint?: boolean;
  onClose: () => void;
}

type CopyMode = 'both' | 'original' | 'duplicate';

export const PhysicalInvoiceModal: React.FC<PhysicalInvoiceModalProps> = ({
  billType,
  bills: propBills,
  autoPrint = false,
  onClose,
}) => {
  const {
    businessLogo,
    farmerBills,
    buyerBills,
    mandiPurchases,
    toggleBillHandover,
    incrementBillPrintCount,
  } = useMandi();
  const [paperFormat, setPaperFormat] = useState<PrintPaperFormat>('A4');
  const [copyMode, setCopyMode] = useState<CopyMode>('both');
  const [printers, setPrinters] = useState<{ name: string; displayName?: string }[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState<string>('');
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  // Resolve live snapshots from MandiContext so handover & print metadata update instantaneously while open
  const bills = useMemo(() => {
    if (!propBills || propBills.length === 0) return [];
    const liveMap = new Map<string, AnyBillDoc>([
      ...farmerBills.map((b) => [b.id, b] as const),
      ...buyerBills.map((b) => [b.id, b] as const),
      ...mandiPurchases.map((p) => [p.id, p] as const),
    ]);
    return propBills.map((b) => liveMap.get(b.id) || b);
  }, [propBills, farmerBills, buyerBills, mandiPurchases]);

  useEffect(() => {
    const winAny = window as unknown as {
      electronAPI?: {
        isElectron?: boolean;
        getPrinters?: () => Promise<{ name: string; displayName?: string }[]>;
      };
    };
    if (winAny.electronAPI?.isElectron && winAny.electronAPI.getPrinters) {
      winAny.electronAPI.getPrinters().then((list) => {
        if (Array.isArray(list)) {
          setPrinters(list);
          if (list.length > 0) setSelectedPrinter(list[0].name);
        }
      });
    }
  }, []);

  const handlePrintNow = async () => {
    if (bills.length === 0) return;
    setIsPrinting(true);
    const fIds = bills.filter((b) => detectBillKind(b) === 'farmer').map((b) => b.id);
    const bIds = bills.filter((b) => detectBillKind(b) === 'buyer').map((b) => b.id);
    const mpIds = bills.filter((b) => detectBillKind(b) === 'mandi_purchase').map((b) => b.id);
    if (fIds.length > 0) await incrementBillPrintCount('farmer', fIds);
    if (bIds.length > 0) await incrementBillPrintCount('buyer', bIds);
    if (mpIds.length > 0) await incrementBillPrintCount('mandi_purchase', mpIds);

    const winAny = window as unknown as {
      electronAPI?: {
        isElectron?: boolean;
        printReceiptSilent?: (opts: {
          deviceName?: string;
          pageSize: string;
          copies: number;
        }) => Promise<{ success: boolean }>;
      };
    };

    if (winAny.electronAPI?.isElectron && winAny.electronAPI.printReceiptSilent) {
      await winAny.electronAPI.printReceiptSilent({
        deviceName: selectedPrinter || undefined,
        pageSize: paperFormat,
        copies: 1,
      });
    } else {
      window.print();
    }
    setIsPrinting(false);
  };

  const handleDownloadPdf = async () => {
    if (bills.length === 0) return;
    setIsDownloadingPdf(true);
    try {
      await downloadBillsPdf({
        bills,
        businessLogo,
        copyMode,
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  useEffect(() => {
    if (autoPrint && bills && bills.length > 0) {
      const timer = setTimeout(() => {
        handlePrintNow();
      }, 250);
      return () => clearTimeout(timer);
    }
  }, [autoPrint]);

  if (!bills || bills.length === 0) return null;

  const copiesToRender: ('original' | 'duplicate')[] =
    copyMode === 'both'
      ? ['original', 'duplicate']
      : copyMode === 'original'
      ? ['original']
      : ['duplicate'];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 max-w-5xl w-full shadow-2xl overflow-hidden my-6">
        {/* Top Modal Controls */}
        <div className="px-6 py-4 bg-slate-900 dark:bg-slate-950 text-white flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <FileText className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold">
                {bills.length > 1
                  ? `Batch Print Preview (${bills.length} ${
                      billType === 'farmer'
                        ? 'Farmer Pattis'
                        : billType === 'mandi_purchase'
                        ? 'Mandi Purchase Bills'
                        : 'Bills / Invoices'
                    })`
                  : billType === 'farmer'
                  ? `Farmer Harvest Patti — ${(bills[0] as FarmerBill).billNumber}`
                  : billType === 'mandi_purchase'
                  ? `Mandi Purchase Bill — ${(bills[0] as MandiPurchase).purchaseNumber}`
                  : `Buyer Dispatch Invoice — ${(bills[0] as BuyerBill).invoiceNumber}`}
              </h2>
              <p className="text-xs text-slate-400">
                Supports Dual Bill Copies (Original & Duplicate), A4, Dot-Matrix, and 80mm Thermal POS
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Paper Format, Copy Selector & Handover Bar */}
        <div className="px-6 py-3 bg-slate-100 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Paper:</span>
              <div className="flex items-center gap-1 p-1 bg-slate-200 dark:bg-slate-800 rounded-lg">
                {(['A4', 'dot-matrix', '80mm'] as PrintPaperFormat[]).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setPaperFormat(fmt)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      paperFormat === fmt
                        ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {fmt === 'A4'
                      ? 'A4 Sheet'
                      : fmt === 'dot-matrix'
                      ? 'Dot-Matrix'
                      : '80mm POS'}
                  </button>
                ))}
              </div>
            </div>

            {/* Dual Bill Copies Selector */}
            <div className="flex items-center gap-1.5">
              <Copy className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
              <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Bill Copies:</span>
              <div className="flex items-center gap-1 p-1 bg-slate-200 dark:bg-slate-800 rounded-lg">
                {(
                  [
                    { id: 'both', label: 'Both Copies' },
                    {
                      id: 'original',
                      label:
                        billType === 'farmer'
                          ? 'Farmer Copy (Original)'
                          : billType === 'mandi_purchase'
                          ? 'Mandi Copy (Original)'
                          : 'Buyer Copy (Original)',
                    },
                    { id: 'duplicate', label: 'Office Copy (Duplicate)' },
                  ] as const
                ).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setCopyMode(c.id)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      copyMode === c.id
                        ? 'bg-amber-600 text-white shadow-xs'
                        : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            {printers.length > 0 && (
              <select
                value={selectedPrinter}
                onChange={(e) => setSelectedPrinter(e.target.value)}
                className="px-2.5 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 min-w-[180px] cursor-pointer"
              >
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.displayName || p.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {bills.length === 1 && (
              <button
                type="button"
                onClick={() => toggleBillHandover(detectBillKind(bills[0]), bills[0].id)}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  bills[0].isGiven
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700'
                }`}
              >
                {bills[0].isGiven ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>✓ Given / ನೀಡಲಾಗಿದೆ</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                    <span>Mark Bill as Given ✓</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf}
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FileDown className="w-4 h-4" />
              <span>{isDownloadingPdf ? 'Generating PDF...' : 'Download PDF'}</span>
            </button>

            <button
              type="button"
              onClick={handlePrintNow}
              disabled={isPrinting}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>{isPrinting ? 'Sending to Printer...' : 'Print Receipt / Invoice'}</span>
            </button>
          </div>
        </div>

        {/* Printable Document Viewport */}
        <div
          id="printable-area"
          className="p-6 max-h-[75vh] overflow-y-auto bg-slate-200/70 dark:bg-slate-900/75 flex flex-col items-center gap-8"
        >
          {bills.map((bill) => {
            const kind = detectBillKind(bill);
            const isPaid = bill.paymentStatus === 'Paid';
            const isFarmer = kind === 'farmer';
            const isMandiPurchase = kind === 'mandi_purchase';
            const fb = bill as FarmerBill;
            const bb = bill as BuyerBill;
            const mp = bill as MandiPurchase;

            return copiesToRender.map((copyType) => {
              const copyLabel =
                copyType === 'original'
                  ? isFarmer
                    ? 'ರೈತರ ಪ್ರತಿ / ORIGINAL COPY'
                    : isMandiPurchase
                    ? 'ಮಂಡಿ ಪ್ರತಿ / ORIGINAL COPY'
                    : 'ಖರೀದಿದಾರರ ಪ್ರತಿ / ORIGINAL COPY'
                  : 'ಮಾಲೀಕರ ಪ್ರತಿ / DUPLICATE COPY';

              return (
                <div
                  key={`${bill.id}-${copyType}`}
                  className={`bg-white text-slate-950 relative overflow-hidden border border-slate-300 shadow-sm ${
                    paperFormat === '80mm'
                      ? 'w-[320px] p-4 text-xs'
                      : paperFormat === 'dot-matrix'
                      ? 'w-full max-w-[780px] p-6 font-mono text-xs border-dashed border-2 border-slate-500'
                      : 'w-full max-w-[820px] p-7 text-sm'
                  }`}
                >
                  {/* Official MST Document Watermark */}
                  <img
                    src="/assets/aistudio/watermark_3d5be2f0.jpeg"
                    alt=""
                    aria-hidden="true"
                    className={`pointer-events-none select-none absolute inset-0 m-auto object-contain opacity-[0.35] mix-blend-multiply z-20 ${
                      paperFormat === '80mm'
                        ? 'w-[84%] max-w-[230px]'
                        : 'w-[68%] max-w-[420px]'
                    }`}
                  />
                  {/* Visual PAID / ಪಾವತಿಸಲಾಗಿದೆ Stamp */}
                  {isPaid && (
                    <div className="pointer-events-none select-none absolute right-8 top-32 border-4 border-emerald-600/80 text-emerald-700/85 px-4 py-1.5 rounded-lg -rotate-12 text-center z-10 bg-white/80">
                      <p className="text-base font-black tracking-widest uppercase">
                        PAID / ಪಾವತಿಸಲಾಗಿದೆ
                      </p>
                      <p className="text-[10px] font-mono font-bold">
                        SRI MANJUNATHASWAMY TRADERS
                      </p>
                    </div>
                  )}

                  {/* Top Auspicious Invocation & Copy Badge */}
                  <div className="flex items-center justify-between border-b border-slate-200 pb-1.5 mb-2 text-xs">
                    <span className="font-mono font-bold text-[11px] text-slate-600">
                      Mob: {BUSINESS_INFO.phones.join(', ')}
                    </span>
                    <span className="font-kannada font-bold text-slate-900">
                      {BUSINESS_INFO.invocation}
                    </span>
                    <span className="px-2 py-0.5 bg-slate-100 border border-slate-300 rounded font-bold text-[10px] text-slate-800">
                      {copyLabel}
                    </span>
                  </div>

                  {/* Mandi Header */}
                  <div
                    className={`flex ${
                      paperFormat === '80mm'
                        ? 'flex-col items-center text-center gap-2'
                        : 'items-center justify-between gap-4'
                    } pb-3 border-b-2 border-slate-900`}
                  >
                    <div className="flex items-center gap-3">
                      <img
                        src={businessLogo}
                        alt="MST Business Seal"
                        referrerPolicy="no-referrer"
                        className={
                          paperFormat === '80mm'
                            ? 'w-12 h-12 rounded-full object-contain'
                            : 'w-16 h-16 rounded-full object-contain'
                        }
                      />
                      <div>
                        <div className="flex items-center gap-1.5 justify-center md:justify-start">
                          <h1
                            className={
                              paperFormat === '80mm'
                                ? 'text-sm font-black uppercase tracking-tight'
                                : 'text-xl font-black uppercase tracking-tight'
                            }
                          >
                            {BUSINESS_INFO.englishName}
                          </h1>
                          <span className="text-[10px] font-extrabold text-amber-800">MST</span>
                        </div>
                        <p className="font-kannada text-xs font-bold text-slate-900">
                          {BUSINESS_INFO.kannadaName}
                        </p>
                        <p className="text-xs font-semibold text-slate-700">
                          {BUSINESS_INFO.businessType} ({BUSINESS_INFO.businessTypeKannada})
                        </p>
                        <p className="text-[11px] text-slate-600">{BUSINESS_INFO.address}</p>
                        <p className="text-[11px] text-slate-700 font-medium mt-0.5">
                          Prop: <strong>M. Shivanna</strong> (ಮಾಲೀಕರು: ಎಂ. ಶಿವಣ್ಣ)
                        </p>
                      </div>
                    </div>

                    <div className={paperFormat === '80mm' ? 'text-center' : 'text-right shrink-0'}>
                      <div className="inline-block px-2.5 py-1 bg-slate-900 text-white text-xs font-bold rounded">
                        {isFarmer
                          ? 'FARMER PATTI / ರೈತರ ಪಟ್ಟಿ'
                          : isMandiPurchase
                          ? 'MANDI PURCHASE / ಮಂಡಿ ಖರೀದಿ ಬಿಲ್'
                          : 'BUYER INVOICE / ಖರೀದಿದಾರರ ಬಿಲ್'}
                      </div>
                      <p className="font-mono font-bold text-xs mt-1.5">
                        No: {isFarmer ? fb.billNumber : isMandiPurchase ? mp.purchaseNumber : bb.invoiceNumber}
                      </p>
                      <p className="text-xs text-slate-600">Date: {bill.date}</p>
                    </div>
                  </div>

                  {/* Party Information Row */}
                  <div
                    className={`grid ${
                      paperFormat === '80mm' ? 'grid-cols-1 gap-1.5' : 'grid-cols-2 gap-4'
                    } py-3 border-b border-slate-300 text-xs`}
                  >
                    {isFarmer ? (
                      <>
                        <div>
                          <p className="text-slate-500">
                            Farmer Name / ರೈತರ ಹೆಸರು:{' '}
                            <strong className="text-slate-950 text-sm">{fb.farmerName}</strong>
                          </p>
                          <p className="text-slate-600">
                            A/C No: <strong className="font-mono">{fb.accountNumber}</strong> ·
                            Village / ಊರು: <strong>{fb.village}</strong>
                          </p>
                        </div>
                        <div className={paperFormat === '80mm' ? '' : 'text-right'}>
                          <p className="text-slate-600">
                            Mobile / ಮೊಬೈಲ್: <strong className="font-mono">{fb.mobile}</strong>
                          </p>
                          <p className="text-slate-600">
                            Handover Status:{' '}
                            <strong className={fb.isGiven ? 'text-emerald-700' : 'text-amber-700'}>
                              {fb.isGiven
                                ? `✓ Given / ನೀಡಲಾಗಿದೆ (${formatDateTimeIN(fb.givenAt)})`
                                : 'Pending Handover'}
                            </strong>
                          </p>
                        </div>
                      </>
                    ) : isMandiPurchase ? (
                      <>
                        <div>
                          <p className="text-slate-500">
                            Purchased From (Mandi) / ಖರೀದಿಸಿದ ಮಂಡಿ:{' '}
                            <strong className="text-slate-950 text-sm">{mp.supplierName}</strong> (
                            <span className="font-mono font-bold">{mp.supplierCode}</span>)
                          </p>
                          <p className="text-slate-600">
                            Location / ಸ್ಥಳ: <strong>{mp.supplierLocation}</strong>
                          </p>
                        </div>
                        <div className={paperFormat === '80mm' ? '' : 'text-right'}>
                          <p className="text-slate-600">
                            Vehicle / ವಾಹನ ಸಂಖ್ಯೆ:{' '}
                            <strong className="font-mono">{mp.vehicleNumber || 'N/A'}</strong> ·
                            Mob: <strong className="font-mono">{mp.supplierMobile}</strong>
                          </p>
                          <p className="text-slate-600">
                            Handover:{' '}
                            <strong className={mp.isGiven ? 'text-emerald-700' : 'text-amber-700'}>
                              {mp.isGiven ? '✓ Given / ನೀಡಲಾಗಿದೆ' : 'Pending Handover'}
                            </strong>
                          </p>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <p className="text-slate-500">
                            Buyer / ಖರೀದಿದಾರರು:{' '}
                            <strong className="text-slate-950 text-sm">{bb.buyerName}</strong> (
                            <span className="font-mono font-bold">{bb.buyerCode}</span>)
                          </p>
                          <p className="text-slate-600">
                            Location / ಸ್ಥಳ: <strong>{bb.location}</strong>
                          </p>
                        </div>
                        <div className={paperFormat === '80mm' ? '' : 'text-right'}>
                          <p className="text-slate-600">
                            Lorry / ವಾಹನ ಸಂಖ್ಯೆ:{' '}
                            <strong className="font-mono">{bb.vehicleNumber || 'N/A'}</strong> ·
                            Mob: <strong className="font-mono">{bb.mobile}</strong>
                          </p>
                          {(bb.driverName || bb.driverMobile) && (
                            <p className="text-slate-600">
                              Driver:{' '}
                              <strong>{bb.driverName || '—'}</strong>
                              {bb.driverMobile ? (
                                <span className="font-mono"> ({bb.driverMobile})</span>
                              ) : null}
                            </p>
                          )}
                          {(bb.gatePassNumber || bb.ewayBillNumber) && (
                            <p className="text-slate-600 font-mono">
                              {bb.gatePassNumber ? `Gate Pass: ${bb.gatePassNumber}` : ''}
                              {bb.gatePassNumber && bb.ewayBillNumber ? ' · ' : ''}
                              {bb.ewayBillNumber ? `E-Way: ${bb.ewayBillNumber}` : ''}
                            </p>
                          )}
                          <p className="text-slate-600">
                            Handover:{' '}
                            <strong className={bb.isGiven ? 'text-emerald-700' : 'text-amber-700'}>
                              {bb.isGiven ? '✓ Given / ನೀಡಲಾಗಿದೆ' : 'Pending Handover'}
                            </strong>
                          </p>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Line Items Table */}
                  <div className="my-3 overflow-x-auto">
                    {isFarmer ? (
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b-2 border-slate-800 text-left bg-slate-50">
                            <th className="py-1.5 px-2">Lot #</th>
                            <th className="py-1.5 px-2">Variety / ಮಾವಿನ ತಳಿ</th>
                            <th className="py-1.5 px-2 text-right">Loose Net (KG)</th>
                            <th className="py-1.5 px-2 text-right">Rate/KG</th>
                            <th className="py-1.5 px-2 text-right">Gross (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {fb.items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-1.5 px-2 font-mono font-bold">#{item.lotNumber}</td>
                              <td className="py-1.5 px-2 font-semibold">{item.variety}</td>
                              <td className="py-1.5 px-2 text-right font-mono">
                                {formatNumberIN(item.quantityKg, 1)}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono font-bold">
                                ₹{item.effectiveRatePerKg}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono font-bold">
                                {formatINR(item.grossAmount, false)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : isMandiPurchase ? (
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b-2 border-slate-800 text-left bg-slate-50">
                            <th className="py-1.5 px-2">Variety / ತಳಿ</th>
                            <th className="py-1.5 px-2">Stock Form</th>
                            <th className="py-1.5 px-2 text-right">Loose Net (KG)</th>
                            <th className="py-1.5 px-2 text-right">Rate/KG</th>
                            <th className="py-1.5 px-2 text-right">Gross (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {mp.items.map((item) => (
                            <tr key={item.id}>
                              <td className="py-1.5 px-2 font-semibold">{item.variety}</td>
                              <td className="py-1.5 px-2 text-slate-600">Loose Bulk</td>
                              <td className="py-1.5 px-2 text-right font-mono">
                                {formatNumberIN(item.totalWeightKg, 1)}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono">
                                ₹{item.ratePerKg}
                              </td>
                              <td className="py-1.5 px-2 text-right font-mono font-bold">
                                {formatINR(item.amount, false)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="border-b-2 border-slate-800 text-left bg-slate-50">
                            <th className="py-1.5 px-2">Variety / ತಳಿ</th>
                            <th className="py-1.5 px-2">Mode</th>
                            <th className="py-1.5 px-2 text-right">Crates / Tare</th>
                            <th className="py-1.5 px-2 text-right">Total KG</th>
                            <th className="py-1.5 px-2 text-right">Rate</th>
                            <th className="py-1.5 px-2 text-right">Gross (₹)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {bb.items.map((item) => {
                            const crateDesc =
                              item.billingMode === 'boxes'
                                ? item.crateWeightMethod === 'gross_minus_tare'
                                  ? `${item.boxCount} C (${item.grossScaleKg || 0}kg − ${((item.boxCount || 0) * (item.tarePerCrateKg || 0)).toFixed(1)}kg tare)`
                                  : `${item.boxCount} × ${item.weightPerBoxKg}kg`
                                : 'Loose Weight';
                            const rateDisplay =
                              item.rateUnit === 'ton' && item.enteredRate
                                ? `₹${formatNumberIN(item.enteredRate, 0)}/Ton`
                                : `₹${item.rate}/kg`;
                            return (
                              <tr key={item.id}>
                                <td className="py-1.5 px-2 font-semibold">{item.variety}</td>
                                <td className="py-1.5 px-2 capitalize">
                                  {item.billingMode === 'boxes' ? 'Crates' : 'Loose'}
                                </td>
                                <td className="py-1.5 px-2 text-right font-mono">{crateDesc}</td>
                                <td className="py-1.5 px-2 text-right font-mono">
                                  {formatNumberIN(item.totalWeightKg, 1)}
                                </td>
                                <td className="py-1.5 px-2 text-right font-mono">{rateDisplay}</td>
                                <td className="py-1.5 px-2 text-right font-mono font-bold">
                                  {formatINR(item.amount, false)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {/* Deductions & Net Calculation */}
                  <div className="pt-3 border-t-2 border-slate-900 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <p className="font-semibold text-slate-700">Amount in Words / ಅಕ್ಷರಗಳಲ್ಲಿ:</p>
                      <p className="font-bold text-slate-900 italic">
                        {amountToIndianWords(
                          isFarmer ? fb.netPayable : isMandiPurchase ? mp.netPurchaseAmount : bb.netAmount
                        )}
                      </p>
                      <div className="pt-2 text-[11px] text-slate-600 space-y-0.5">
                        <p>
                          Payment Status / ಪಾವತಿ ಸ್ಥಿತಿ:{' '}
                          <strong className="uppercase">{bill.paymentStatus}</strong> (
                          {bill.paymentMode})
                        </p>
                        <p>Prepared By: {bill.createdBy}</p>
                      </div>
                    </div>

                    {isFarmer ? (
                      <div className="space-y-1 font-mono">
                        <div className="flex justify-between">
                          <span>Total Weight / ಒಟ್ಟು ತೂಕ:</span>
                          <strong>{formatNumberIN(fb.totalWeightKg, 1)} KG</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Gross Amount / ಒಟ್ಟು ಮೊತ್ತ:</span>
                          <strong>{formatINR(fb.grossAmount, false)}</strong>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>
                            Unloading / ಇಳಿಸುವ ಕೂಲಿ (₹{fb.unloadingRatePerKg >= 10 ? `${fb.unloadingRatePerKg}/1000kg` : `${fb.unloadingRatePerKg}/kg`}):
                          </span>
                          <span>- {formatINR(fb.unloadingDeduction, false)}</span>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>Vehicle Rent / ಬಾಡಿಗೆ:</span>
                          <span>- {formatINR(fb.vehicleRentDeduction, false)}</span>
                        </div>
                        {fb.advanceDeduction > 0 && (
                          <div className="flex justify-between text-slate-700">
                            <span>Advance Deduction / ಮುಂಗಡ ಕಡಿತ:</span>
                            <span>- {formatINR(fb.advanceDeduction, false)}</span>
                          </div>
                        )}
                        {fb.otherExpenditure > 0 && (
                          <div className="flex justify-between text-slate-700">
                            <span>Weighment Fee / Other Exp. / ತೂಕದ ಶುಲ್ಕ:</span>
                            <span>- {formatINR(fb.otherExpenditure, false)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-slate-800 font-bold border-t border-slate-200 pt-1">
                          <span>Total Expenditures / ಒಟ್ಟು ಖರ್ಚು:</span>
                          <span>- {formatINR(fb.totalDeductions, false)}</span>
                        </div>
                        <div className="flex justify-between pt-1.5 border-t border-slate-400 text-sm font-black text-slate-950">
                          <span>NET PAYABLE / ನಿವ್ವಳ ಮೊತ್ತ:</span>
                          <span>{formatINR(fb.netPayable, false)}</span>
                        </div>
                        <div className="flex justify-between text-emerald-700 font-bold">
                          <span>Paid / ಪಾವತಿಸಿದ ಮೊತ್ತ:</span>
                          <span>{formatINR(fb.paidAmount, false)}</span>
                        </div>
                        <div className="flex justify-between text-amber-800 font-bold">
                          <span>Balance Due / ಬಾಕಿ:</span>
                          <span>{formatINR(fb.balanceAmount, false)}</span>
                        </div>
                      </div>
                    ) : isMandiPurchase ? (
                      <div className="space-y-1 font-mono">
                        <div className="flex justify-between">
                          <span>Total Gross ({formatNumberIN(mp.totalWeightKg, 1)} KG):</span>
                          <strong>{formatINR(mp.subTotal, false)}</strong>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>Loading Charges / ತುಂಬುವ ಕೂಲಿ:</span>
                          <span>+ {formatINR(mp.loadingAndPacking || 0, false)}</span>
                        </div>
                        {mp.mandiCommission > 0 && (
                          <div className="flex justify-between text-slate-700">
                            <span>Mandi Commission:</span>
                            <span>+ {formatINR(mp.mandiCommission, false)}</span>
                          </div>
                        )}
                        {mp.transportToYard > 0 && (
                          <div className="flex justify-between text-slate-700">
                            <span>Transport Charges:</span>
                            <span>+ {formatINR(mp.transportToYard, false)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-slate-700">
                          <span>Other Charges / ಇತರೆ ಖರ್ಚು:</span>
                          <span>+ {formatINR(mp.otherCharges || 0, false)}</span>
                        </div>
                        {mp.rcApplicable && (mp.rcDeduction || 0) > 0 && (
                          <div className="flex justify-between text-slate-700">
                            <span>2% RC Deduction / ಆರ್.ಸಿ ಕಡಿತ:</span>
                            <span>- {formatINR(mp.rcDeduction || 0, false)}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-1.5 border-t border-slate-400 text-sm font-black text-slate-950">
                          <span>TOTAL NET PURCHASE / ಒಟ್ಟು ಖರೀದಿ:</span>
                          <span>{formatINR(mp.netPurchaseAmount, false)}</span>
                        </div>
                        <div className="flex justify-between text-emerald-700 font-bold">
                          <span>Cash Paid / ಪಾವತಿ:</span>
                          <span>{formatINR(mp.paidAmount, false)}</span>
                        </div>
                        <div className="flex justify-between text-red-700 font-bold">
                          <span>Balance Payable / ಬಾಕಿ ಮೊತ್ತ:</span>
                          <span>{formatINR(mp.balancePayable, false)}</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-1 font-mono">
                        <div className="flex justify-between">
                          <span>Total Gross ({formatNumberIN(bb.totalWeightKg, 1)} KG):</span>
                          <strong>{formatINR(bb.subTotal, false)}</strong>
                        </div>
                        <div className="flex justify-between text-slate-700">
                          <span>Loading Charges / ತುಂಬುವ ಕೂಲಿ:</span>
                          <span>+ {formatINR(bb.loadingCharge, false)}</span>
                        </div>
                        {(bb.apmcCessAmount || 0) > 0 && (
                          <div className="flex justify-between text-slate-700">
                            <span>APMC Market Cess / ಮಾರುಕಟ್ಟೆ ಶುಲ್ಕ:</span>
                            <span>+ {formatINR(bb.apmcCessAmount || 0, false)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-slate-700">
                          <span>Other Charges / ಇತರೆ ಖರ್ಚು:</span>
                          <span>+ {formatINR(bb.otherCharges, false)}</span>
                        </div>
                        {bb.rcApplicable && (
                          <div className="flex justify-between text-slate-700">
                            <span>2% RC Deduction / ಆರ್.ಸಿ ಕಡಿತ:</span>
                            <span>- {formatINR(bb.rcDeduction, false)}</span>
                          </div>
                        )}
                        <div className="flex justify-between pt-1.5 border-t border-slate-400 text-sm font-black text-slate-950">
                          <span>TOTAL NET AMOUNT / ಒಟ್ಟು ಬಿಲ್:</span>
                          <span>{formatINR(bb.netAmount, false)}</span>
                        </div>
                        <div className="flex justify-between text-emerald-700 font-bold">
                          <span>Cash Paid / ಪಾವತಿ:</span>
                          <span>{formatINR(bb.cashPaid, false)}</span>
                        </div>
                        <div className="flex justify-between text-red-700 font-bold">
                          <span>Remaining Balance / ಬಾಕಿ ಮೊತ್ತ:</span>
                          <span>{formatINR(bb.balanceDue, false)}</span>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Signatures Footer */}
                  <div className="mt-7 pt-4 border-t border-dashed border-slate-300 flex items-center justify-between text-xs text-slate-600">
                    <div>
                      <p>Receiver / Party Signature</p>
                      <p className="font-kannada text-[10px]">ಪಡೆದವರ ಸಹಿ</p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-slate-900">
                        For Sri Manjunathaswamy Traders (MST)
                      </p>
                      <p className="font-kannada text-[10px]">ಮಾಲೀಕರ / ಅಧಿಕೃತ ಸಹಿ</p>
                    </div>
                  </div>
                </div>
              );
            });
          })}
        </div>
      </div>
    </div>
  );
};
