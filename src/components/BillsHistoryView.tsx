import React, { useState, useMemo } from 'react';
import {
  Search,
  Printer,
  CheckCircle2,
  Clock,
  CreditCard,
  CheckSquare,
  FileText,
  Trash2,
  X,
  FileDown,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { FarmerBill, BuyerBill, MandiPurchase } from '../types';
import { formatINR, formatNumberIN, formatDateTimeIN } from '../utils/formatters';
import { PhysicalInvoiceModal } from './PhysicalInvoiceModal';
import { downloadBillsPdf } from '../utils/pdfExport';

type AnyBillDoc = FarmerBill | BuyerBill | MandiPurchase;
type BillHistoryTab = 'farmer' | 'buyer' | 'mandi_purchase' | 'all';

const detectBillKind = (item: AnyBillDoc): 'farmer' | 'buyer' | 'mandi_purchase' => {
  if ('farmerId' in item) return 'farmer';
  if ('purchaseNumber' in item) return 'mandi_purchase';
  return 'buyer';
};

export const BillsHistoryView: React.FC = () => {
  const {
    farmerBills,
    buyerBills,
    mandiPurchases,
    businessLogo,
    toggleBillHandover,
    batchToggleHandover,
    batchSettleBills,
    deleteFarmerBill,
    deleteBuyerBill,
    deleteMandiPurchase,
  } = useMandi();

  const [activeTab, setActiveTab] = useState<BillHistoryTab>('farmer');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('');
  const [handoverFilter, setHandoverFilter] = useState<'all' | 'given' | 'not_given'>('all');
  const [printFilter, setPrintFilter] = useState<'all' | 'printed' | 'unprinted'>('all');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Modals
  const [modalBillsToPrint, setModalBillsToPrint] = useState<AnyBillDoc[]>([]);
  const [showBatchSettleModal, setShowBatchSettleModal] = useState<boolean>(false);
  const [batchPaymentMode, setBatchPaymentMode] = useState<'Cash' | 'UPI' | 'NEFT'>('Cash');
  const [batchNotes, setBatchNotes] = useState<string>('');
  const [isSettling, setIsSettling] = useState<boolean>(false);
  const [confirmDeleteBill, setConfirmDeleteBill] = useState<AnyBillDoc | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  const switchTab = (tab: BillHistoryTab) => {
    setActiveTab(tab);
    setSelectedIds([]);
  };

  const matchingCountInOtherTabs = useMemo(() => {
    if (!searchQuery.trim()) return { farmer: 0, buyer: 0, mandi_purchase: 0 };
    const q = searchQuery.toLowerCase().trim();

    const farmerMatches = farmerBills.filter((fb) =>
      fb.billNumber.toLowerCase().includes(q) ||
      fb.id.toLowerCase().includes(q) ||
      fb.farmerName.toLowerCase().includes(q) ||
      fb.accountNumber.toLowerCase().includes(q) ||
      fb.village.toLowerCase().includes(q) ||
      (fb.mobile && fb.mobile.toLowerCase().includes(q)) ||
      fb.items.some((it) => it.variety.toLowerCase().includes(q))
    ).length;

    const buyerMatches = buyerBills.filter((bb) =>
      bb.invoiceNumber.toLowerCase().includes(q) ||
      bb.id.toLowerCase().includes(q) ||
      bb.buyerName.toLowerCase().includes(q) ||
      bb.buyerCode.toLowerCase().includes(q) ||
      bb.location.toLowerCase().includes(q) ||
      bb.vehicleNumber.toLowerCase().includes(q) ||
      (bb.linkedExportLoadNumber && bb.linkedExportLoadNumber.toLowerCase().includes(q)) ||
      (bb.mobile && bb.mobile.toLowerCase().includes(q)) ||
      bb.items.some(
        (it) =>
          it.variety.toLowerCase().includes(q) ||
          (it.lotRef && it.lotRef.toLowerCase().includes(q))
      )
    ).length;

    const mandiPurchaseMatches = mandiPurchases.filter((mp) =>
      mp.purchaseNumber.toLowerCase().includes(q) ||
      mp.id.toLowerCase().includes(q) ||
      mp.supplierName.toLowerCase().includes(q) ||
      mp.supplierCode.toLowerCase().includes(q) ||
      mp.supplierLocation.toLowerCase().includes(q) ||
      mp.vehicleNumber.toLowerCase().includes(q) ||
      (mp.supplierMobile && mp.supplierMobile.toLowerCase().includes(q)) ||
      mp.items.some(
        (it) =>
          it.variety.toLowerCase().includes(q) ||
          (it.lotRef && it.lotRef.toLowerCase().includes(q))
      )
    ).length;

    return { farmer: farmerMatches, buyer: buyerMatches, mandi_purchase: mandiPurchaseMatches };
  }, [searchQuery, farmerBills, buyerBills, mandiPurchases]);

  const activeList = useMemo(() => {
    let rawList: AnyBillDoc[] = [];
    if (activeTab === 'farmer') {
      rawList = farmerBills;
    } else if (activeTab === 'buyer') {
      rawList = buyerBills;
    } else if (activeTab === 'mandi_purchase') {
      rawList = mandiPurchases;
    } else {
      rawList = [...farmerBills, ...buyerBills, ...mandiPurchases].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
    }

    return rawList.filter((item) => {
      if (dateFilter && item.date !== dateFilter) return false;
      if (handoverFilter === 'given' && !item.isGiven) return false;
      if (handoverFilter === 'not_given' && item.isGiven) return false;
      const pCount = item.printCount || 0;
      if (printFilter === 'printed' && pCount === 0) return false;
      if (printFilter === 'unprinted' && pCount > 0) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const kind = detectBillKind(item);

        if (kind === 'farmer') {
          const fb = item as FarmerBill;
          const match =
            fb.billNumber.toLowerCase().includes(q) ||
            fb.id.toLowerCase().includes(q) ||
            fb.farmerName.toLowerCase().includes(q) ||
            fb.accountNumber.toLowerCase().includes(q) ||
            fb.village.toLowerCase().includes(q) ||
            (fb.mobile && fb.mobile.toLowerCase().includes(q)) ||
            fb.items.some((it) => it.variety.toLowerCase().includes(q));
          if (!match) return false;
        } else if (kind === 'mandi_purchase') {
          const mp = item as MandiPurchase;
          const match =
            mp.purchaseNumber.toLowerCase().includes(q) ||
            mp.id.toLowerCase().includes(q) ||
            mp.supplierName.toLowerCase().includes(q) ||
            mp.supplierCode.toLowerCase().includes(q) ||
            mp.supplierLocation.toLowerCase().includes(q) ||
            mp.vehicleNumber.toLowerCase().includes(q) ||
            (mp.supplierMobile && mp.supplierMobile.toLowerCase().includes(q)) ||
            mp.items.some(
              (it) =>
                it.variety.toLowerCase().includes(q) ||
                (it.lotRef && it.lotRef.toLowerCase().includes(q))
            );
          if (!match) return false;
        } else {
          const bb = item as BuyerBill;
          const match =
            bb.invoiceNumber.toLowerCase().includes(q) ||
            bb.id.toLowerCase().includes(q) ||
            bb.buyerName.toLowerCase().includes(q) ||
            bb.buyerCode.toLowerCase().includes(q) ||
            bb.location.toLowerCase().includes(q) ||
            bb.vehicleNumber.toLowerCase().includes(q) ||
            (bb.linkedExportLoadNumber && bb.linkedExportLoadNumber.toLowerCase().includes(q)) ||
            (bb.mobile && bb.mobile.toLowerCase().includes(q)) ||
            bb.items.some(
              (it) =>
                it.variety.toLowerCase().includes(q) ||
                (it.lotRef && it.lotRef.toLowerCase().includes(q))
            );
          if (!match) return false;
        }
      }
      return true;
    });
  }, [activeTab, farmerBills, buyerBills, mandiPurchases, dateFilter, handoverFilter, printFilter, searchQuery]);

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === activeList.length && activeList.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(activeList.map((i) => i.id));
    }
  };

  const selectedBillsObjects = useMemo(
    () => activeList.filter((b) => selectedIds.includes(b.id)),
    [activeList, selectedIds]
  );

  const selectedUnpaidTotal = useMemo(() => {
    return selectedBillsObjects.reduce((sum, b) => {
      const kind = detectBillKind(b);
      if (kind === 'farmer') {
        const fb = b as FarmerBill;
        return sum + Math.max(0, fb.netPayable - fb.paidAmount);
      } else if (kind === 'mandi_purchase') {
        const mp = b as MandiPurchase;
        return sum + Math.max(0, mp.balancePayable);
      } else {
        const bb = b as BuyerBill;
        return sum + Math.max(0, bb.balanceDue);
      }
    }, 0);
  }, [selectedBillsObjects]);

  const handleBatchToggleHandover = async (targetState: boolean) => {
    if (activeTab === 'all') {
      const farmerIds = selectedIds.filter((id) => farmerBills.some((b) => b.id === id));
      const buyerIds = selectedIds.filter((id) => buyerBills.some((b) => b.id === id));
      const mpIds = selectedIds.filter((id) => mandiPurchases.some((p) => p.id === id));
      if (farmerIds.length > 0) await batchToggleHandover('farmer', farmerIds, targetState);
      if (buyerIds.length > 0) await batchToggleHandover('buyer', buyerIds, targetState);
      if (mpIds.length > 0) await batchToggleHandover('mandi_purchase', mpIds, targetState);
    } else {
      await batchToggleHandover(activeTab, selectedIds, targetState);
    }
  };

  const handleConfirmBatchSettle = async () => {
    setIsSettling(true);
    if (activeTab === 'all') {
      const farmerIds = selectedIds.filter((id) => farmerBills.some((b) => b.id === id));
      const buyerIds = selectedIds.filter((id) => buyerBills.some((b) => b.id === id));
      const mpIds = selectedIds.filter((id) => mandiPurchases.some((p) => p.id === id));
      if (farmerIds.length > 0) {
        await batchSettleBills('farmer', farmerIds, batchPaymentMode, batchNotes);
      }
      if (buyerIds.length > 0) {
        await batchSettleBills('buyer', buyerIds, batchPaymentMode, batchNotes);
      }
      if (mpIds.length > 0) {
        await batchSettleBills('mandi_purchase', mpIds, batchPaymentMode, batchNotes);
      }
    } else {
      await batchSettleBills(activeTab, selectedIds, batchPaymentMode, batchNotes);
    }
    setIsSettling(false);
    setShowBatchSettleModal(false);
    setSelectedIds([]);
    setBatchNotes('');
  };

  const handleExecuteCascadingDelete = async () => {
    if (!confirmDeleteBill) return;
    const kind = detectBillKind(confirmDeleteBill);
    if (kind === 'farmer') {
      await deleteFarmerBill(confirmDeleteBill.id);
    } else if (kind === 'mandi_purchase') {
      await deleteMandiPurchase(confirmDeleteBill.id);
    } else {
      await deleteBuyerBill(confirmDeleteBill.id);
    }
    setSelectedIds((prev) => prev.filter((id) => id !== confirmDeleteBill.id));
    setConfirmDeleteBill(null);
  };

  const targetBillsList = useMemo(() => {
    if (activeTab === 'farmer') return farmerBills;
    if (activeTab === 'buyer') return buyerBills;
    if (activeTab === 'mandi_purchase') return mandiPurchases;
    return [...farmerBills, ...buyerBills, ...mandiPurchases];
  }, [activeTab, farmerBills, buyerBills, mandiPurchases]);

  const givenCount = targetBillsList.filter((b) => b.isGiven).length;
  const notGivenCount = targetBillsList.length - givenCount;

  const handleDownloadBillsPdf = async (billsToExport: AnyBillDoc[]) => {
    if (billsToExport.length === 0) return;
    setIsDownloadingPdf(true);
    try {
      await downloadBillsPdf({
        bills: billsToExport,
        businessLogo,
        copyMode: 'original',
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const globalPdfTargets = selectedBillsObjects.length > 0 ? selectedBillsObjects : activeList;

  return (
    <div className="space-y-6">
      {/* Top Category Switcher & Handover Summary */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => switchTab('farmer')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'farmer'
                ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Farmer Receipts ({farmerBills.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab('buyer')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'buyer'
                ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Buyer Dispatch Invoices ({buyerBills.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab('mandi_purchase')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'mandi_purchase'
                ? 'bg-[#102b24] text-amber-300 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Mandi Purchases ({mandiPurchases.length})
          </button>
          <button
            type="button"
            onClick={() => switchTab('all')}
            className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'all'
                ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            All Bills ({farmerBills.length + buyerBills.length + mandiPurchases.length})
          </button>
        </div>

        {/* Quick-Filter Tabs for Handover Status (All | Handed Over ✓ | Waiting Handover) */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setHandoverFilter('all')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                handoverFilter === 'all'
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All ({givenCount + notGivenCount})
            </button>
            <button
              type="button"
              onClick={() => setHandoverFilter('given')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                handoverFilter === 'given'
                  ? 'bg-emerald-600 text-white shadow-xs'
                  : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50'
              }`}
            >
              Given ✓ ({givenCount})
            </button>
            <button
              type="button"
              onClick={() => setHandoverFilter('not_given')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                handoverFilter === 'not_given'
                  ? 'bg-amber-600 text-white shadow-xs'
                  : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50'
              }`}
            >
              Not Given ({notGivenCount})
            </button>
          </div>

          {/* Print Status Filter */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
            {(['all', 'printed', 'unprinted'] as const).map((pf) => (
              <button
                key={pf}
                type="button"
                onClick={() => setPrintFilter(pf)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer ${
                  printFilter === pf
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {pf === 'all' ? 'All Print' : pf}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={isDownloadingPdf || globalPdfTargets.length === 0}
            onClick={() => handleDownloadBillsPdf(globalPdfTargets)}
            title={
              selectedBillsObjects.length > 0
                ? `Download PDF for ${selectedBillsObjects.length} selected bill(s)`
                : `Download PDF for ${activeList.length} filtered bill(s)`
            }
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <FileDown className="w-4 h-4" />
            <span>
              {isDownloadingPdf
                ? 'Generating PDF...'
                : selectedBillsObjects.length > 0
                ? `Download PDF (${selectedBillsObjects.length})`
                : `Download PDF (${activeList.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Prominent Search Bar & Filter Controls */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-4 shadow-xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by farmer name, buyer/mandi name, bill ID (MST-FB-2601, MST-INV-2601, MST-MP-2601), party code, lorry..."
              className="w-full pl-10 pr-9 py-2.5 bg-slate-50 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-600 focus:bg-white dark:focus:bg-slate-900 transition-all font-medium"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 rounded cursor-pointer"
                title="Clear search"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-3 py-2 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 rounded-lg">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Date:</span>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="bg-transparent! shadow-none! text-xs font-mono text-slate-700 dark:text-slate-200 focus:outline-none cursor-pointer"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs text-amber-700 dark:text-amber-400 hover:text-amber-800 font-semibold cursor-pointer ml-1"
                >
                  Clear
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                const today = new Date().toISOString().split('T')[0];
                setDateFilter(today);
              }}
              className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer transition-colors"
            >
              Today
            </button>
          </div>
        </div>

        {/* Search Results Summary & Cross-Tab Matching Suggestions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-700/80 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              Showing <strong className="text-slate-900 dark:text-white font-mono">{activeList.length}</strong>{' '}
              {activeTab === 'farmer'
                ? 'farmer'
                : activeTab === 'buyer'
                ? 'buyer'
                : activeTab === 'mandi_purchase'
                ? 'mandi purchase'
                : ''}{' '}
              bill(s)
              {searchQuery.trim() && (
                <span>
                  {' '}
                  for "<span className="text-amber-700 dark:text-amber-400 font-semibold">{searchQuery}</span>"
                </span>
              )}
            </span>

            {/* Smart cross-tab match alerts */}
            {searchQuery.trim() && activeTab !== 'buyer' && matchingCountInOtherTabs.buyer > 0 && (
              <button
                type="button"
                onClick={() => switchTab('buyer')}
                className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/70 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-md font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>Found {matchingCountInOtherTabs.buyer} Buyer Invoice(s) → View</span>
              </button>
            )}

            {searchQuery.trim() && activeTab !== 'farmer' && matchingCountInOtherTabs.farmer > 0 && (
              <button
                type="button"
                onClick={() => switchTab('farmer')}
                className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/70 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded-md font-semibold flex items-center gap-1 cursor-pointer transition-colors"
              >
                <span>Found {matchingCountInOtherTabs.farmer} Farmer Receipt(s) → View</span>
              </button>
            )}

            {searchQuery.trim() &&
              activeTab !== 'mandi_purchase' &&
              matchingCountInOtherTabs.mandi_purchase > 0 && (
                <button
                  type="button"
                  onClick={() => switchTab('mandi_purchase')}
                  className="px-2.5 py-1 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 rounded-md font-semibold flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <span>
                    Found {matchingCountInOtherTabs.mandi_purchase} Mandi Purchase(s) → View
                  </span>
                </button>
              )}

            {searchQuery.trim() &&
              activeTab !== 'all' &&
              (matchingCountInOtherTabs.farmer > 0 ||
                matchingCountInOtherTabs.buyer > 0 ||
                matchingCountInOtherTabs.mandi_purchase > 0) && (
                <button
                  type="button"
                  onClick={() => switchTab('all')}
                  className="px-2 py-1 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white underline font-medium cursor-pointer"
                >
                  View combined in All Bills
                </button>
              )}
          </div>

          {(searchQuery || dateFilter || handoverFilter !== 'all' || printFilter !== 'all') && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setDateFilter('');
                setHandoverFilter('all');
                setPrintFilter('all');
              }}
              className="text-xs text-slate-500 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 font-medium cursor-pointer"
            >
              Reset all filters
            </button>
          )}
        </div>
      </div>

      {/* Multi-Select Batch Action Toolbar */}
      {selectedIds.length > 0 && (
        <div className="bg-slate-900 text-white rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-lg">
          <div className="flex items-center gap-3">
            <CheckSquare className="w-5 h-5 text-amber-400" />
            <span className="text-xs font-bold">
              {selectedIds.length}{' '}
              {activeTab === 'farmer'
                ? 'Farmer Bill(s)'
                : activeTab === 'buyer'
                ? 'Buyer Invoice(s)'
                : activeTab === 'mandi_purchase'
                ? 'Mandi Purchase Bill(s)'
                : 'Bill(s)'}{' '}
              Selected
            </span>
            <span className="text-xs text-slate-400 font-mono">
              · Unpaid Balance: {formatINR(selectedUnpaidTotal, false)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleBatchToggleHandover(true)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Mark Selected Given ✓</span>
            </button>

            <button
              type="button"
              onClick={() => handleBatchToggleHandover(false)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
            >
              Mark Not Given
            </button>

            <button
              type="button"
              onClick={() => setModalBillsToPrint(selectedBillsObjects)}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5 text-amber-400" />
              <span>Batch Print ({selectedIds.length})</span>
            </button>

            <button
              type="button"
              disabled={isDownloadingPdf}
              onClick={() => handleDownloadBillsPdf(selectedBillsObjects)}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Download PDF ({selectedIds.length})</span>
            </button>

            {selectedUnpaidTotal > 0 && (
              <button
                type="button"
                onClick={() => setShowBatchSettleModal(true)}
                className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Batch Settle ({formatINR(selectedUnpaidTotal, false)})</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Bills Table */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                <th className="py-3 px-4 w-10">
                  <input
                    type="checkbox"
                    checked={
                      activeList.length > 0 && selectedIds.length === activeList.length
                    }
                    onChange={toggleSelectAll}
                    className="w-4 h-4 accent-amber-600 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-4">Bill / Invoice #</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">
                  {activeTab === 'farmer'
                    ? 'Farmer & Village'
                    : activeTab === 'buyer'
                    ? 'Buyer & Lorry'
                    : activeTab === 'mandi_purchase'
                    ? 'Supplier Mandi & Lorry'
                    : 'Party & Location'}
                </th>
                <th className="py-3 px-4 text-right">Weight (KG)</th>
                <th className="py-3 px-4 text-right">Net Amount</th>
                <th className="py-3 px-4 text-right">Balance Due</th>
                <th className="py-3 px-4">Payment</th>
                <th className="py-3 px-4">Handover (`✓ Given`)</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
              {activeList.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-12 text-center text-slate-500 dark:text-slate-400">
                    <p className="font-semibold text-slate-700 dark:text-slate-200">No bills match the search criteria.</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Try searching with different terms or clear the filters.
                    </p>
                  </td>
                </tr>
              ) : (
                activeList.map((item) => {
                  const kind = detectBillKind(item);
                  const fb = item as FarmerBill;
                  const bb = item as BuyerBill;
                  const mp = item as MandiPurchase;
                  const docNo =
                    kind === 'farmer'
                      ? fb.billNumber
                      : kind === 'mandi_purchase'
                      ? mp.purchaseNumber
                      : bb.invoiceNumber;
                  const netVal =
                    kind === 'farmer'
                      ? fb.netPayable
                      : kind === 'mandi_purchase'
                      ? mp.netPurchaseAmount
                      : bb.netAmount;
                  const balVal =
                    kind === 'farmer'
                      ? fb.balanceAmount
                      : kind === 'mandi_purchase'
                      ? mp.balancePayable
                      : bb.balanceDue;
                  const pCount = item.printCount || 0;

                  return (
                    <tr key={item.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.id)}
                          onChange={() => toggleSelectOne(item.id)}
                          className="w-4 h-4 accent-amber-600 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-mono font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                          <span>{docNo}</span>
                          {kind === 'buyer' && (bb.billCategory === 'export_sale' || bb.linkedExportLoadNumber) && (
                            <span className="text-[10px] font-sans font-bold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800">
                              Export{bb.linkedExportLoadNumber ? ` · ${bb.linkedExportLoadNumber}` : ''}
                            </span>
                          )}
                          {activeTab === 'all' && (
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                kind === 'farmer'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800'
                                  : kind === 'mandi_purchase'
                                  ? 'bg-teal-50 dark:bg-teal-950/70 text-teal-800 dark:text-teal-300 border border-teal-200 dark:border-teal-800'
                                  : 'bg-blue-50 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-800'
                              }`}
                            >
                              {kind === 'farmer'
                                ? 'Farmer'
                                : kind === 'mandi_purchase'
                                ? 'Mandi Buy'
                                : 'Buyer'}
                            </span>
                          )}
                        </div>
                        <div className="font-mono text-[10px] text-slate-400">{item.id}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">{item.date}</td>
                      <td className="py-3 px-4">
                        {kind === 'farmer' ? (
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {fb.farmerName}{' '}
                              <span className="font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                                ({fb.accountNumber})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400">{fb.village}</div>
                          </div>
                        ) : kind === 'mandi_purchase' ? (
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {mp.supplierName}{' '}
                              <span className="font-mono text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                                ({mp.supplierCode})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {mp.supplierLocation} · Lorry: {mp.vehicleNumber || 'N/A'}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {bb.buyerName}{' '}
                              <span className="font-mono text-[11px] font-bold text-amber-700 dark:text-amber-400">
                                ({bb.buyerCode})
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono">
                              {bb.location} · Lorry: {bb.vehicleNumber}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-800 dark:text-slate-200">
                        {formatNumberIN(item.totalWeightKg, 1)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatINR(netVal, false)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-semibold text-red-700 dark:text-red-400">
                        {formatINR(balVal, false)}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-bold ${
                            item.paymentStatus === 'Paid'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : item.paymentStatus === 'Partial'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {item.paymentStatus}
                        </span>
                        <span className="text-slate-400"> · {item.paymentMode}</span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => toggleBillHandover(kind, item.id)}
                          title={
                            item.isGiven
                              ? `Given by ${item.givenBy || 'MST'} at ${formatDateTimeIN(item.givenAt)}`
                              : 'Click to mark as ✓ Given'
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                            item.isGiven
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 border border-emerald-200 dark:border-emerald-800'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          {item.isGiven ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>✓ Given</span>
                            </>
                          ) : (
                            <>
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>Not Given</span>
                            </>
                          )}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {pCount > 0 ? `Printed ${pCount}×` : 'Unprinted'}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDownloadBillsPdf([item])}
                            disabled={isDownloadingPdf}
                            title="Download Professional PDF Invoice"
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <FileDown className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setModalBillsToPrint([item])}
                            className="px-2.5 py-1 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-semibold rounded-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5 text-amber-400" />
                            <span>Invoice</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteBill(item)}
                            title="Delete Bill & Linked Ledger Transactions"
                            className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Cascading Delete Confirmation Modal */}
      {confirmDeleteBill && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-700/80">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Delete{' '}
                {detectBillKind(confirmDeleteBill) === 'farmer'
                  ? 'Farmer Patti'
                  : detectBillKind(confirmDeleteBill) === 'mandi_purchase'
                  ? 'Mandi Purchase Bill'
                  : 'Buyer Invoice'}
                ?
              </h3>
              <button
                type="button"
                onClick={() => setConfirmDeleteBill(null)}
                aria-label="Close modal"
                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-3 leading-relaxed">
              Are you sure you want to delete{' '}
              <strong className="font-mono text-slate-900 dark:text-white">
                {detectBillKind(confirmDeleteBill) === 'farmer'
                  ? (confirmDeleteBill as FarmerBill).billNumber
                  : detectBillKind(confirmDeleteBill) === 'mandi_purchase'
                  ? (confirmDeleteBill as MandiPurchase).purchaseNumber
                  : (confirmDeleteBill as BuyerBill).invoiceNumber}
              </strong>{' '}
              for{' '}
              <strong className="text-slate-900 dark:text-white">
                {detectBillKind(confirmDeleteBill) === 'farmer'
                  ? (confirmDeleteBill as FarmerBill).farmerName
                  : detectBillKind(confirmDeleteBill) === 'mandi_purchase'
                  ? (confirmDeleteBill as MandiPurchase).supplierName
                  : (confirmDeleteBill as BuyerBill).buyerName}
              </strong>
              ? This performs a <strong>Cascading Delete</strong> and automatically removes its
              linked ledger transactions from the party account.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteBill(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleExecuteCascadingDelete}
                className="px-4 py-2 text-xs font-bold bg-red-600 hover:bg-red-700 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Bill & Transactions</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Batch Payment Settlement Modal */}
      {showBatchSettleModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700/80">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Batch Payment Settlement ({selectedIds.length}{' '}
                  {activeTab === 'farmer'
                    ? 'Farmer Bills'
                    : activeTab === 'buyer'
                    ? 'Buyer Invoices'
                    : activeTab === 'mandi_purchase'
                    ? 'Mandi Purchases'
                    : 'Bills'})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Automatically marks selected bills as PAID and posts ledger entries
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBatchSettleModal(false)}
                aria-label="Close modal"
                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Total Settlement Amount:
                </span>
                <span className="text-xl font-black font-mono text-slate-900 dark:text-white">
                  {formatINR(selectedUnpaidTotal, false)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                  Settlement Payment Mode
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['Cash', 'UPI', 'NEFT'] as const).map((mode) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setBatchPaymentMode(mode)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                        batchPaymentMode === mode
                          ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                          : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700'
                      }`}
                    >
                      {mode}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Reference / UTR / Voucher Notes
                </label>
                <input
                  type="text"
                  value={batchNotes}
                  onChange={(e) => setBatchNotes(e.target.value)}
                  placeholder="Optional UTR number or counter voucher reference"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-white bg-white dark:bg-slate-900"
                />
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBatchSettleModal(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmBatchSettle}
                disabled={isSettling}
                className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
              >
                {isSettling ? 'Posting to Ledger...' : `Settle ${formatINR(selectedUnpaidTotal, false)}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Physical Invoice & Batch Print Modal */}
      {modalBillsToPrint.length > 0 && (
        <PhysicalInvoiceModal
          billType={detectBillKind(modalBillsToPrint[0])}
          bills={modalBillsToPrint}
          onClose={() => setModalBillsToPrint([])}
        />
      )}
    </div>
  );
};
