import React, { useState, useMemo } from 'react';
import {
  Search,
  Printer,
  MessageSquare,
  CheckCircle2,
  Plus,
  FileSpreadsheet,
  ArrowDownLeft,
  ArrowUpRight,
  X,
  Send,
  UserPlus,
  Trash2,
  FileDown,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { BalanceDirectionFilter, LedgerTransaction } from '../types';
import { formatINR, getTodayISO } from '../utils/formatters';
import { PartyStatementModal } from './PartyStatementDocuments';
import {
  downloadOutstandingLedgersPdf,
  downloadPartyStatementPdf,
} from '../utils/pdfExport';

interface ComputedPartySummary {
  id: string;
  partyType: 'farmer' | 'buyer';
  code: string;
  name: string;
  locationOrVillage: string;
  mobile: string;
  totalCredit: number;
  totalDebit: number;
  /**
   * Specification conventions:
   * - For Farmer: netBalance = totalCredit (Crop Patti payable) - totalDebit (Old Balance + Harvest Advance + Payouts)
   *   * netBalance < 0 => Farmer owes MST ("🔻 Who are balance to me")
   *   * netBalance > 0 => MST owes Farmer ("🔺 Whom I am balance to")
   * - For Buyer: netBalance = totalDebit (Dispatch Invoices) - totalCredit (Advance Deposits + Collections)
   *   * netBalance > 0 => Buyer owes MST ("🔻 Who are balance to me")
   *   * netBalance < 0 => MST owes Buyer / holds advance deposit ("🔺 Whom I am balance to")
   */
  netBalance: number;
  owesToMst: boolean; // True if in "🔻 Who are balance to me"
  mstOwesToParty: boolean; // True if in "🔺 Whom I am balance to"
  isSettled: boolean;
  absBalance: number;
  transactions: LedgerTransaction[];
  partnerRoleLabel?: string;
}

export const PartyLedgersView: React.FC = () => {
  const {
    farmers,
    buyers,
    farmerBills,
    buyerBills,
    inwardLots,
    mandiPurchases,
    transactions,
    seasons,
    selectedSeasonId,
    businessLogo,
    currentUser,
    saveFarmer,
    saveBuyer,
    recordLedgerTransaction,
    matchMutualPartyBills,
    deleteLedgerTransaction,
  } = useMandi();

  const [categoryTab, setCategoryTab] = useState<'farmer' | 'buyer' | 'combined'>('farmer');
  const [viewMode, setViewMode] = useState<'statement' | 'outstanding'>('outstanding');
  const [balanceFilter, setBalanceFilter] = useState<BalanceDirectionFilter>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedPartyId, setSelectedPartyId] = useState<string>('');

  // Modals
  const [clearDuesParty, setClearDuesParty] = useState<ComputedPartySummary | null>(null);
  const [settlementAmount, setSettlementAmount] = useState<string>('');
  const [settlementMode, setSettlementMode] = useState<'Cash' | 'UPI' | 'NEFT'>('Cash');
  const [settlementNotes, setSettlementNotes] = useState<string>('');
  const [settlementDirection, setSettlementDirection] = useState<'collect' | 'payout' | 'contra'>('payout');
  const [contraBuyerBillId, setContraBuyerBillId] = useState<string>('');
  const [contraPurchaseId, setContraPurchaseId] = useState<string>('');

  const [smsParty, setSmsParty] = useState<ComputedPartySummary | null>(null);
  const [smsChannel, setSmsChannel] = useState<'WhatsApp' | 'SMS'>('WhatsApp');
  const [smsSentBanner, setSmsSentBanner] = useState<string>('');
  const [pdfStatementParty, setPdfStatementParty] = useState<ComputedPartySummary | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState<boolean>(false);

  // Create New Farmer / Buyer Account Modal State
  const [createPartyType, setCreatePartyType] = useState<'farmer' | 'buyer' | null>(null);
  const [newPartyCode, setNewPartyCode] = useState<string>('');
  const [hasNoAccountNo, setHasNoAccountNo] = useState<boolean>(false);
  const [newPartyName, setNewPartyName] = useState<string>('');
  const [newPartyLocation, setNewPartyLocation] = useState<string>('');
  const [newPartyMobile, setNewPartyMobile] = useState<string>('');
  const [newBuyerVehicle, setNewBuyerVehicle] = useState<string>('');
  const [newFarmerOldBal, setNewFarmerOldBal] = useState<string>('0');
  const [newFarmerAdvance, setNewFarmerAdvance] = useState<string>('0');
  const [newBuyerOpeningDeposit, setNewBuyerOpeningDeposit] = useState<string>('0');

  const getNextFarmerCode = () => {
    const nums = farmers
      .map((f) => {
        const m = f.accountNumber.match(/^F-(\d+)$/i);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => n > 0);
    const maxNum = nums.length > 0 ? Math.max(...nums) : 28;
    return `F-${String(maxNum + 1).padStart(4, '0')}`;
  };

  const getNextBuyerCode = () => {
    const nums = buyers
      .map((b) => {
        const m = b.buyerCode.match(/^B-(\d+)$/i);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => n > 0);
    const maxNum = nums.length > 0 ? Math.max(...nums) : buyers.length;
    return `B-${String(maxNum + 1).padStart(2, '0')}`;
  };

  const openCreatePartyModal = (type: 'farmer' | 'buyer') => {
    setCreatePartyType(type);
    setHasNoAccountNo(false);
    setNewPartyCode(type === 'farmer' ? getNextFarmerCode() : getNextBuyerCode());
    setNewPartyName('');
    setNewPartyLocation('');
    setNewPartyMobile('');
    setNewBuyerVehicle('');
    setNewFarmerOldBal('0');
    setNewFarmerAdvance('0');
    setNewBuyerOpeningDeposit('0');
  };

  const handleCreateNewParty = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!createPartyType || !newPartyName.trim()) return;

    const seasonToUse = selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId;
    const nowIso = new Date().toISOString();

    if (createPartyType === 'farmer') {
      const fId = `FARMER-${Date.now()}`;
      const accCode = hasNoAccountNo ? '0' : newPartyCode.trim() || getNextFarmerCode();
      const oldVal = Math.max(0, parseFloat(newFarmerOldBal) || 0);
      const advVal = Math.max(0, parseFloat(newFarmerAdvance) || 0);

      await saveFarmer({
        id: fId,
        accountNumber: accCode,
        name: newPartyName.trim(),
        village: newPartyLocation.trim() || 'Srinivasapur',
        mobile: newPartyMobile.trim() || 'N/A',
        oldBalance: oldVal,
        advanceGiven: advVal,
        seasonId: seasonToUse,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      setCategoryTab('farmer');
      setSelectedPartyId(fId);
      setSmsSentBanner(`Created new Farmer Account: ${newPartyName.trim()} (${accCode})`);
    } else {
      const bId = `BUYER-${Date.now()}`;
      const bCode = newPartyCode.trim() || getNextBuyerCode();
      const depositVal = Math.max(0, parseFloat(newBuyerOpeningDeposit) || 0);

      await saveBuyer({
        id: bId,
        buyerCode: bCode,
        name: newPartyName.trim(),
        location: newPartyLocation.trim() || 'APMC Market',
        mobile: newPartyMobile.trim() || 'N/A',
        vehicleNumber: newBuyerVehicle.trim() || 'N/A',
        openingDeposit: depositVal,
        seasonId: seasonToUse,
        createdAt: nowIso,
        updatedAt: nowIso,
      });

      setCategoryTab('buyer');
      setSelectedPartyId(bId);
      setSmsSentBanner(`Created new Buyer Account: ${newPartyName.trim()} (${bCode})`);
    }

    setCreatePartyType(null);
  };

  // Compute all party ledger summaries
  const allPartySummaries: ComputedPartySummary[] = useMemo(() => {
    const farmerList: ComputedPartySummary[] = farmers.map((f) => {
      const partyTxs = transactions.filter(
        (t) => t.partyType === 'farmer' && t.partyId === f.id
      );
      const totalCredit = partyTxs.reduce((s, t) => s + (Number(t.credit) || 0), 0);
      const totalDebit = partyTxs.reduce((s, t) => s + (Number(t.debit) || 0), 0);
      const netBalance = Math.round((totalCredit - totalDebit) * 100) / 100;

      const owesToMst = netBalance < -0.01;
      const mstOwesToParty = netBalance > 0.01;
      const isSettled = !owesToMst && !mstOwesToParty;

      return {
        id: f.id,
        partyType: 'farmer',
        code: f.accountNumber,
        name: f.name,
        locationOrVillage: f.village,
        mobile: f.mobile,
        totalCredit,
        totalDebit,
        netBalance,
        owesToMst,
        mstOwesToParty,
        isSettled,
        absBalance: Math.abs(netBalance),
        transactions: partyTxs,
      };
    });

    const buyerList: ComputedPartySummary[] = buyers.map((b) => {
      const partyTxs = transactions.filter(
        (t) => t.partyType === 'buyer' && t.partyId === b.id
      );
      const totalCredit = partyTxs.reduce((s, t) => s + (Number(t.credit) || 0), 0);
      const totalDebit = partyTxs.reduce((s, t) => s + (Number(t.debit) || 0), 0);
      const netBalance = Math.round((totalDebit - totalCredit) * 100) / 100;

      const owesToMst = netBalance > 0.01;
      const mstOwesToParty = netBalance < -0.01;
      const isSettled = !owesToMst && !mstOwesToParty;

      const hasPurchases = mandiPurchases.some((p) => p.supplierBuyerId === b.id);
      const hasDispatches = buyerBills.some((bill) => bill.buyerId === b.id);
      const partnerRoleLabel =
        b.partnerRole === 'both' || (hasPurchases && hasDispatches)
          ? 'Two-Way Mandi'
          : b.partnerRole === 'mandi_supplier' || hasPurchases
          ? 'Supplier Mandi'
          : undefined;

      return {
        id: b.id,
        partyType: 'buyer',
        code: b.buyerCode,
        name: b.name,
        locationOrVillage: b.location,
        mobile: b.mobile,
        totalCredit,
        totalDebit,
        netBalance,
        owesToMst,
        mstOwesToParty,
        isSettled,
        absBalance: Math.abs(netBalance),
        transactions: partyTxs,
        partnerRoleLabel,
      };
    });

    return [...farmerList, ...buyerList];
  }, [farmers, buyers, transactions, mandiPurchases, buyerBills]);

  // Filter by Category Tab (Farmer | Buyer | Combined)
  const categoryParties = useMemo(() => {
    if (categoryTab === 'farmer') {
      return allPartySummaries.filter((p) => p.partyType === 'farmer');
    }
    if (categoryTab === 'buyer') {
      return allPartySummaries.filter((p) => p.partyType === 'buyer');
    }
    return allPartySummaries;
  }, [allPartySummaries, categoryTab]);

  // Compute live filter counts & rupee totals for the Balance Direction Filter Bar
  const filterMetrics = useMemo(() => {
    const oweMeList = categoryParties.filter((p) => p.owesToMst);
    const iOweList = categoryParties.filter((p) => p.mstOwesToParty);
    const settledList = categoryParties.filter((p) => p.isSettled);

    const totalRecoverable = oweMeList.reduce((s, p) => s + p.absBalance, 0);
    const totalPayable = iOweList.reduce((s, p) => s + p.absBalance, 0);
    const netMandiPosition = totalRecoverable - totalPayable;

    return {
      allCount: categoryParties.length,
      oweMeCount: oweMeList.length,
      oweMeRupees: totalRecoverable,
      iOweCount: iOweList.length,
      iOweRupees: totalPayable,
      settledCount: settledList.length,
      netMandiPosition,
    };
  }, [categoryParties]);

  // Apply Balance Direction Filter + Search Query
  const filteredParties = useMemo(() => {
    return categoryParties.filter((p) => {
      if (balanceFilter === 'owe_me' && !p.owesToMst) return false;
      if (balanceFilter === 'i_owe' && !p.mstOwesToParty) return false;
      if (balanceFilter === 'settled' && !p.isSettled) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          p.name.toLowerCase().includes(q) ||
          p.code.toLowerCase().includes(q) ||
          p.locationOrVillage.toLowerCase().includes(q) ||
          p.mobile.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [categoryParties, balanceFilter, searchQuery]);

  // Currently selected party for Account Statement view
  const activeStatementParty = useMemo(() => {
    const inFiltered = filteredParties.find((p) => p.id === selectedPartyId);
    if (inFiltered) return inFiltered;
    if (filteredParties.length > 0) return filteredParties[0];
    return categoryParties[0] || null;
  }, [filteredParties, categoryParties, selectedPartyId]);

  const seasonLabel = useMemo(() => {
    if (selectedSeasonId === 'ALL') return 'All Seasons';
    return seasons.find((s) => s.id === selectedSeasonId)?.name || selectedSeasonId;
  }, [seasons, selectedSeasonId]);

  const handleDownloadPartyStatementPdf = async (party: ComputedPartySummary) => {
    setIsDownloadingPdf(true);
    try {
      const farmer =
        party.partyType === 'farmer' ? farmers.find((f) => f.id === party.id) : undefined;
      const buyer =
        party.partyType === 'buyer' ? buyers.find((b) => b.id === party.id) : undefined;
      await downloadPartyStatementPdf({
        partyType: party.partyType,
        farmer,
        buyer,
        farmerBills,
        buyerBills,
        inwardLots,
        mandiPurchases,
        transactions,
        businessLogo,
        seasonLabel,
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleGlobalDownloadPdf = async () => {
    if (viewMode === 'statement' && activeStatementParty) {
      await handleDownloadPartyStatementPdf(activeStatementParty);
      return;
    }
    if (filteredParties.length === 0) return;
    setIsDownloadingPdf(true);
    try {
      await downloadOutstandingLedgersPdf({
        parties: filteredParties,
        categoryTab,
        balanceFilter,
        totalRecoverable: filterMetrics.oweMeRupees,
        totalPayable: filterMetrics.iOweRupees,
        netMandiPosition: filterMetrics.netMandiPosition,
        businessLogo,
        seasonLabel,
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const clearDuesUnpaidInvoices = useMemo(() => {
    if (!clearDuesParty || clearDuesParty.partyType !== 'buyer') return [];
    return buyerBills.filter((b) => b.buyerId === clearDuesParty.id && b.balanceDue > 0.01);
  }, [clearDuesParty, buyerBills]);

  const clearDuesUnpaidPurchases = useMemo(() => {
    if (!clearDuesParty || clearDuesParty.partyType !== 'buyer') return [];
    return mandiPurchases.filter((p) => p.supplierBuyerId === clearDuesParty.id && p.balancePayable > 0.01);
  }, [clearDuesParty, mandiPurchases]);

  const openClearDuesModal = (party: ComputedPartySummary) => {
    setClearDuesParty(party);
    setSettlementAmount(String(party.absBalance || 10000));
    setSettlementDirection(party.owesToMst ? 'collect' : 'payout');
    setSettlementNotes('');
    if (party.partyType === 'buyer') {
      const invs = buyerBills.filter((b) => b.buyerId === party.id && b.balanceDue > 0.01);
      const purcs = mandiPurchases.filter((p) => p.supplierBuyerId === party.id && p.balancePayable > 0.01);
      setContraBuyerBillId(invs[0]?.id || '');
      setContraPurchaseId(purcs[0]?.id || '');
    } else {
      setContraBuyerBillId('');
      setContraPurchaseId('');
    }
  };

  const handleConfirmSettlement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clearDuesParty) return;
    const amt = Math.max(1, parseFloat(settlementAmount) || 0);

    if (clearDuesParty.partyType === 'buyer' && settlementDirection === 'contra') {
      if (!contraBuyerBillId || !contraPurchaseId) return;
      await matchMutualPartyBills({
        partyId: clearDuesParty.id,
        buyerBillId: contraBuyerBillId,
        mandiPurchaseId: contraPurchaseId,
        amount: amt,
        notes: settlementNotes.trim() || undefined,
      });
      setSmsSentBanner(`Matched Buyer Invoice against Mandi Purchase (Contra ₹${amt.toLocaleString('en-IN')}).`);
      setClearDuesParty(null);
      return;
    }

    const nowIso = new Date().toISOString();
    const staffName = currentUser?.name || 'MST';

    let txType: LedgerTransaction['type'] = 'Adjustment';
    let credit = 0;
    let debit = 0;

    if (clearDuesParty.partyType === 'farmer') {
      if (settlementDirection === 'payout') {
        // Paying money to farmer reduces farmer's positive crop credit (debit entry)
        txType = 'Farmer Payout';
        debit = amt;
      } else {
        // Collecting due/advance recovery from farmer (credit entry)
        txType = 'Adjustment';
        credit = amt;
      }
    } else {
      if (settlementDirection === 'collect') {
        // Collecting invoice balance from buyer (credit entry)
        txType = 'Buyer Collection';
        credit = amt;
      } else {
        // Paying Partner Mandi for inward mango purchases / refunding credit (debit entry)
        txType = 'Mandi Purchase Payout';
        debit = amt;
      }
    }

    const newTx: LedgerTransaction = {
      id: `TX-SETTLE-${Date.now()}`,
      date: getTodayISO(),
      partyType: clearDuesParty.partyType,
      partyId: clearDuesParty.id,
      partyName: clearDuesParty.name,
      partyCode: clearDuesParty.code,
      type: txType,
      description:
        settlementNotes.trim() ||
        `${
          settlementDirection === 'collect' ? 'Dues Recovery Received' : 'Payout Disbursed'
        } via ${settlementMode}`,
      credit,
      debit,
      paymentMode: settlementMode,
      seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
      createdBy: staffName,
      createdAt: nowIso,
    };

    await recordLedgerTransaction(newTx);
    setClearDuesParty(null);
  };

  const generateMiniStatementText = (party: ComputedPartySummary): string => {
    const statusLine = party.isSettled
      ? 'Current Account Balance: ₹0.00 (SETTLED ✓)'
      : party.owesToMst
      ? `Balance Payable to MST Mandi: ${formatINR(party.absBalance)} (Due to MST)`
      : `Net Credit Payable by MST Mandi to You: ${formatINR(party.absBalance)}`;

    const recent3 = party.transactions.slice(-3);
    const txLines = recent3
      .map(
        (t) =>
          `• ${t.date}: ${t.type} — ${
            t.credit > 0 ? `Cr ${formatINR(t.credit)}` : `Dr ${formatINR(t.debit)}`
          }`
      )
      .join('\n');

    return `॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥
*SRI MANJUNATHASWAMY TRADERS (MST)*
Srinivasapur APMC Yard

Namaskara *${party.name}* (${party.code}),
Here is your latest Mandi Ledger Mini-Statement:

${txLines || '• Opening Account Statement'}

*${statusLine}*
Thank you for trading with MST Srinivasapur!`;
  };

  return (
    <div className="space-y-6">
      {smsSentBanner && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{smsSentBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSmsSentBanner('')}
            className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top Category Tabs + View Mode Toggle */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => setCategoryTab('farmer')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              categoryTab === 'farmer'
                ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Farmer Ledgers ({farmers.length})
          </button>
          <button
            type="button"
            onClick={() => setCategoryTab('buyer')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              categoryTab === 'buyer'
                ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Buyer Ledgers ({buyers.length})
          </button>
          <button
            type="button"
            onClick={() => setCategoryTab('combined')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              categoryTab === 'combined'
                ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Combined ({farmers.length + buyers.length})
          </button>
        </div>

        {/* View Mode Toggle + Create New Farmer / Buyer Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openCreatePartyModal('farmer')}
            className="px-3.5 py-2 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ New Farmer Account</span>
          </button>
          <button
            type="button"
            onClick={() => openCreatePartyModal('buyer')}
            className="px-3.5 py-2 rounded-lg text-xs font-bold bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-amber-400 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ New Buyer Account</span>
          </button>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => setViewMode('outstanding')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'outstanding'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Outstanding Table
            </button>
            <button
              type="button"
              onClick={() => setViewMode('statement')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                viewMode === 'statement'
                  ? 'bg-amber-500 text-slate-950 shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Account Statement
            </button>
          </div>

          <button
            type="button"
            disabled={
              isDownloadingPdf ||
              (viewMode === 'statement' ? !activeStatementParty : filteredParties.length === 0)
            }
            onClick={handleGlobalDownloadPdf}
            title={
              viewMode === 'statement' && activeStatementParty
                ? `Download ${activeStatementParty.name}'s Statement PDF`
                : `Download Outstanding Ledger PDF (${filteredParties.length} accounts)`
            }
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap shadow-xs"
          >
            <FileDown className="w-4 h-4" />
            <span>
              {isDownloadingPdf
                ? 'Generating PDF...'
                : viewMode === 'statement'
                ? 'Download PDF'
                : `Download PDF (${filteredParties.length})`}
            </span>
          </button>
        </div>
      </div>

      {/* Prominent Ledger Balance Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setBalanceFilter('all')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            balanceFilter === 'all'
              ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400 shadow-md'
              : 'bg-white dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">All Parties</span>
            <span className="text-xs font-mono font-bold opacity-80">
              {filterMetrics.allCount} Accts
            </span>
          </div>
          <p className="text-lg font-black font-mono mt-1.5">
            Net: {formatINR(filterMetrics.netMandiPosition)}
          </p>
          <p
            className={`text-[11px] mt-0.5 ${
              balanceFilter === 'all' ? 'text-slate-400 dark:text-slate-900/80' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Combined active ledgers
          </p>
        </button>

        <button
          type="button"
          onClick={() => setBalanceFilter('owe_me')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            balanceFilter === 'owe_me'
              ? 'bg-red-950 text-white border-red-800 shadow-md'
              : 'bg-white dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700/80 hover:border-red-300 dark:hover:border-red-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Owe Me (Receivable)</span>
            <span className="text-xs font-mono font-bold text-red-500 dark:text-red-400">
              {filterMetrics.oweMeCount} Accts
            </span>
          </div>
          <p className={`text-lg font-black font-mono mt-1.5 ${balanceFilter === 'owe_me' ? 'text-red-300' : 'text-red-600 dark:text-red-400'}`}>
            {formatINR(filterMetrics.oweMeRupees)}
          </p>
          <p
            className={`text-[11px] mt-0.5 ${
              balanceFilter === 'owe_me' ? 'text-red-200' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Buyers / Parties who owe MST
          </p>
        </button>

        <button
          type="button"
          onClick={() => setBalanceFilter('i_owe')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            balanceFilter === 'i_owe'
              ? 'bg-emerald-950 text-white border-emerald-800 shadow-md'
              : 'bg-white dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700/80 hover:border-emerald-300 dark:hover:border-emerald-700'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">I Owe (Payable)</span>
            <span className="text-xs font-mono font-bold text-emerald-500 dark:text-emerald-400">
              {filterMetrics.iOweCount} Accts
            </span>
          </div>
          <p className={`text-lg font-black font-mono mt-1.5 ${balanceFilter === 'i_owe' ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {formatINR(filterMetrics.iOweRupees)}
          </p>
          <p
            className={`text-[11px] mt-0.5 ${
              balanceFilter === 'i_owe' ? 'text-emerald-200' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Crop credit payable by MST
          </p>
        </button>

        <button
          type="button"
          onClick={() => setBalanceFilter('settled')}
          className={`p-4 rounded-xl border text-left transition-all cursor-pointer ${
            balanceFilter === 'settled'
              ? 'bg-slate-800 text-white border-slate-600 shadow-md'
              : 'bg-white dark:bg-slate-900/75 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700/80 hover:border-slate-300 dark:hover:border-slate-600'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold">Settled (₹0)</span>
            <span className="text-xs font-mono font-bold opacity-80">
              {filterMetrics.settledCount} Accts
            </span>
          </div>
          <p className="text-lg font-black font-mono mt-1.5">₹0.00</p>
          <p
            className={`text-[11px] mt-0.5 ${
              balanceFilter === 'settled' ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            Zero balance closed accounts
          </p>
        </button>
      </div>

      {/* Filter-Aware Searchable Party Bar & Quick-Switch Horizontal Chips */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <div className="relative w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by party name, code, village..."
                className="w-full pl-9 pr-8 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={activeStatementParty?.id || ''}
              onChange={(e) => {
                setSelectedPartyId(e.target.value);
                setViewMode('statement');
              }}
              className="px-3 py-1.5 bg-slate-50 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 min-w-[260px] cursor-pointer"
            >
              {filteredParties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} · {p.name} —{' '}
                  {p.isSettled
                    ? 'Settled ₹0'
                    : p.owesToMst
                    ? `🔻 Owes MST ${formatINR(p.absBalance, false)}`
                    : `🔺 MST Owes ${formatINR(p.absBalance, false)}`}
                </option>
              ))}
            </select>

            {viewMode === 'statement' && (
              <button
                type="button"
                onClick={() => setViewMode('outstanding')}
                className="px-3 py-1.5 bg-slate-900 dark:bg-slate-800 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Close Statement</span>
              </button>
            )}
          </div>

          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click any party chip below to inspect chronological Account Statement
          </span>
        </div>

        {/* Horizontal Quick-Switch Party Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {filteredParties.map((p) => {
            const isSelected = activeStatementParty?.id === p.id && viewMode === 'statement';
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setSelectedPartyId(p.id);
                  setViewMode('statement');
                }}
                className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 shrink-0 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400 font-bold'
                    : 'bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 font-medium'
                }`}
              >
                <span className="font-mono text-[11px] opacity-75">{p.code}</span>
                <span>{p.name}</span>
                <span
                  className={`font-mono text-[11px] font-bold ${
                    isSelected
                      ? 'text-amber-400 dark:text-slate-950'
                      : p.isSettled
                      ? 'text-slate-500 dark:text-slate-400'
                      : p.owesToMst
                      ? 'text-red-600 dark:text-red-400'
                      : 'text-emerald-600 dark:text-emerald-400'
                  }`}
                >
                  {p.isSettled
                    ? '✓ ₹0'
                    : p.owesToMst
                    ? `🔻 ${formatINR(p.absBalance, false)}`
                    : `🔺 ${formatINR(p.absBalance, false)}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* VIEW MODE 1: ALL OUTSTANDING TABLE */}
      {viewMode === 'outstanding' ? (
        <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Master Party Balances & Outstanding Table ({filteredParties.length} Parties)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                <span className="inline-flex items-center gap-1">
                  <svg
                    viewBox="0 0 10 10"
                    className="w-2.5 h-2.5 text-red-600 dark:text-red-400 fill-current shrink-0"
                    aria-hidden="true"
                  >
                    <polygon points="1,2 9,2 5,8.5" />
                  </svg>
                  <span>
                    <strong className="font-semibold text-red-600 dark:text-red-400">Red</strong> indicates party owes money to MST
                  </span>
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1">
                  <svg
                    viewBox="0 0 10 10"
                    className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 fill-current shrink-0"
                    aria-hidden="true"
                  >
                    <polygon points="5,1.5 9,8 1,8" />
                  </svg>
                  <span>
                    <strong className="font-semibold text-emerald-600 dark:text-emerald-400">Green</strong> indicates MST owes money to party
                  </span>
                </span>
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-300 uppercase">
                  <th className="py-3 px-4">Code & Type</th>
                  <th className="py-3 px-4">Party Name & Location</th>
                  <th className="py-3 px-4 text-right">Total Credits (₹)</th>
                  <th className="py-3 px-4 text-right">Total Debits (₹)</th>
                  <th className="py-3 px-4 text-right">Net Balance</th>
                  <th className="py-3 px-4">Balance Direction</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                {filteredParties.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No party accounts match the selected balance direction filter.
                    </td>
                  </tr>
                ) : (
                  filteredParties.map((party) => (
                    <tr key={party.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                      <td className="py-3 px-4 font-mono">
                        <span className="font-bold text-slate-900 dark:text-slate-100">{party.code}</span>
                        <span className="text-slate-400"> · </span>
                        <span className="uppercase text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {party.partyType}
                        </span>
                        {party.partnerRoleLabel && (
                          <div className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 text-[10px] font-sans font-bold">
                            {party.partnerRoleLabel}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 dark:text-slate-100">{party.name}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {party.locationOrVillage} · {party.mobile}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-emerald-700 dark:text-emerald-400 font-semibold">
                        {formatINR(party.totalCredit)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-red-700 dark:text-red-400 font-semibold">
                        {formatINR(party.totalDebit)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-black text-sm">
                        <span
                          className={
                            party.isSettled
                              ? 'text-slate-500 dark:text-slate-400'
                              : party.owesToMst
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          }
                        >
                          {formatINR(party.netBalance)}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {party.isSettled ? (
                          <span className="text-slate-600 dark:text-slate-400 font-semibold">✓ Settled (₹0.00)</span>
                        ) : party.owesToMst ? (
                          <span className="text-red-700 dark:text-red-400 font-bold">
                            🔻 Balance to Me (Owes MST {formatINR(party.absBalance, false)})
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                            🔺 I am Balance to (MST Owes {formatINR(party.absBalance, false)})
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedPartyId(party.id);
                              setViewMode('statement');
                            }}
                            className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 font-semibold rounded-md cursor-pointer whitespace-nowrap"
                          >
                            Statement
                          </button>

                          <button
                            type="button"
                            onClick={() => openClearDuesModal(party)}
                            className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-md cursor-pointer whitespace-nowrap"
                          >
                            Clear Dues
                          </button>

                          <button
                            type="button"
                            disabled={isDownloadingPdf}
                            onClick={() => handleDownloadPartyStatementPdf(party)}
                            title="Download Statement PDF"
                            className="p-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 disabled:opacity-50 rounded-md cursor-pointer"
                          >
                            <FileDown className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setPdfStatementParty(party)}
                            title="Preview & Print Statement Report"
                            className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => setSmsParty(party)}
                            title="Send SMS / WhatsApp Mini-Statement"
                            className="p-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded-md cursor-pointer"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* VIEW MODE 2: SINGLE PARTY CHRONOLOGICAL ACCOUNT STATEMENT */
        activeStatementParty && (
          <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
            <div className="p-6 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-amber-400">
                    {activeStatementParty.code}
                  </span>
                  <span className="text-slate-500">·</span>
                  <h3 className="text-lg font-bold">{activeStatementParty.name}</h3>
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  {activeStatementParty.locationOrVillage} · Mob: {activeStatementParty.mobile} ·{' '}
                  <span className="uppercase">
                    {activeStatementParty.partnerRoleLabel || `${activeStatementParty.partyType} Ledger`}
                  </span>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="text-right mr-2">
                  <span className="text-[11px] text-slate-400 block">
                    {activeStatementParty.isSettled
                      ? 'Account Settled'
                      : activeStatementParty.owesToMst
                      ? '🔻 Party Owes MST'
                      : '🔺 MST Owes Party'}
                  </span>
                  <span
                    className={`text-xl font-black font-mono ${
                      activeStatementParty.isSettled
                        ? 'text-slate-200'
                        : activeStatementParty.owesToMst
                        ? 'text-red-400'
                        : 'text-emerald-400'
                    }`}
                  >
                    {formatINR(activeStatementParty.netBalance)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openClearDuesModal(activeStatementParty)}
                  className="px-3.5 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Clear Dues / Post Entry</span>
                </button>

                <button
                  type="button"
                  disabled={isDownloadingPdf}
                  onClick={() => handleDownloadPartyStatementPdf(activeStatementParty)}
                  className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <FileDown className="w-4 h-4" />
                  <span>{isDownloadingPdf ? 'Generating...' : 'Download PDF'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setPdfStatementParty(activeStatementParty)}
                  className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <FileSpreadsheet className="w-4 h-4 text-amber-400" />
                  <span>Preview Report</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSmsParty(activeStatementParty)}
                  className="px-3 py-2 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>WhatsApp / SMS</span>
                </button>

                <button
                  type="button"
                  onClick={() => setViewMode('outstanding')}
                  className="px-3 py-2 bg-slate-800 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>
            </div>

            {/* Chronological Running Balance Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-300 uppercase">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Transaction Type</th>
                    <th className="py-3 px-4">Particulars / Description</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4 text-right">Credit (₹)</th>
                    <th className="py-3 px-4 text-right">Debit (₹)</th>
                    <th className="py-3 px-4 text-right">Running Balance</th>
                    <th className="py-3 px-4 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                  {(() => {
                    let running = 0;
                    return activeStatementParty.transactions.map((tx) => {
                      if (activeStatementParty.partyType === 'farmer') {
                        running += (Number(tx.credit) || 0) - (Number(tx.debit) || 0);
                      } else {
                        running += (Number(tx.debit) || 0) - (Number(tx.credit) || 0);
                      }
                      return (
                        <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                          <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400">{tx.date}</td>
                          <td className="py-3 px-4 font-bold text-slate-900 dark:text-slate-100">{tx.type}</td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">{tx.description}</td>
                          <td className="py-3 px-4 font-mono text-slate-500 dark:text-slate-400">{tx.paymentMode}</td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                            {tx.credit > 0 ? formatINR(tx.credit) : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-red-700 dark:text-red-400">
                            {tx.debit > 0 ? formatINR(tx.debit) : '—'}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                            {formatINR(running)}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteLedgerTransaction(tx.id);
                                setSmsSentBanner(
                                  `Deleted "${tx.type}" entry and synced across Bills History & Party Ledgers.`
                                );
                              }}
                              title="Delete transaction & sync with linked bill / balance"
                              className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/60 rounded-md cursor-pointer inline-flex items-center justify-center"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    });
                  })()}
                </tbody>
              </table>
            </div>
          </div>
        )
      )}

      {/* Clear Dues / Post Settlement Modal */}
      {clearDuesParty && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Clear Dues / Ledger Entry — {clearDuesParty.name}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Current Net Balance: {formatINR(clearDuesParty.netBalance)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setClearDuesParty(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmSettlement} className="mt-4 space-y-4">
              <div
                className={`grid gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg ${
                  clearDuesParty.partyType === 'buyer' &&
                  clearDuesUnpaidInvoices.length > 0 &&
                  clearDuesUnpaidPurchases.length > 0
                    ? 'grid-cols-3'
                    : 'grid-cols-2'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setSettlementDirection('collect')}
                  className={`py-2 px-2 rounded-md text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    settlementDirection === 'collect'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ArrowDownLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Receive</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSettlementDirection('payout')}
                  className={`py-2 px-2 rounded-md text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                    settlementDirection === 'payout'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <ArrowUpRight className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {clearDuesParty.partyType === 'buyer'
                      ? 'Pay Mandi'
                      : 'Pay Party'}
                  </span>
                </button>
                {clearDuesParty.partyType === 'buyer' &&
                  clearDuesUnpaidInvoices.length > 0 &&
                  clearDuesUnpaidPurchases.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSettlementDirection('contra');
                        const inv =
                          clearDuesUnpaidInvoices.find((b) => b.id === contraBuyerBillId) ||
                          clearDuesUnpaidInvoices[0];
                        const pur =
                          clearDuesUnpaidPurchases.find((p) => p.id === contraPurchaseId) ||
                          clearDuesUnpaidPurchases[0];
                        if (inv && pur) {
                          setContraBuyerBillId(inv.id);
                          setContraPurchaseId(pur.id);
                          setSettlementAmount(String(Math.min(inv.balanceDue, pur.balancePayable)));
                        }
                      }}
                      className={`py-2 px-2 rounded-md text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                        settlementDirection === 'contra'
                          ? 'bg-indigo-600 text-white'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>Match Bills</span>
                    </button>
                  )}
              </div>

              {clearDuesParty.partyType === 'buyer' && settlementDirection === 'payout' && (
                <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                  Posts a <strong>Mandi Purchase Payout (Debit)</strong> and settles any unpaid Mandi Purchases FIFO.
                </p>
              )}

              {clearDuesParty.partyType === 'buyer' && settlementDirection === 'contra' && (
                <div className="space-y-2.5 p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 text-xs">
                  <p className="text-[11px] font-semibold text-indigo-900 dark:text-indigo-200">
                    Mutual Contra Offset: Marks the selected Dispatch Invoice and Mandi Purchase settled against each other without altering net running balance.
                  </p>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Unpaid Dispatch Invoice (Receivable)
                    </label>
                    <select
                      value={contraBuyerBillId}
                      onChange={(e) => {
                        setContraBuyerBillId(e.target.value);
                        const inv = clearDuesUnpaidInvoices.find((b) => b.id === e.target.value);
                        const pur = clearDuesUnpaidPurchases.find((p) => p.id === contraPurchaseId);
                        if (inv && pur) {
                          setSettlementAmount(String(Math.min(inv.balanceDue, pur.balancePayable)));
                        }
                      }}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono"
                    >
                      {clearDuesUnpaidInvoices.map((inv) => (
                        <option key={inv.id} value={inv.id}>
                          {inv.invoiceNumber} ({inv.date}) — Due {formatINR(inv.balanceDue)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                      Unpaid Mandi Purchase (Payable)
                    </label>
                    <select
                      value={contraPurchaseId}
                      onChange={(e) => {
                        setContraPurchaseId(e.target.value);
                        const inv = clearDuesUnpaidInvoices.find((b) => b.id === contraBuyerBillId);
                        const pur = clearDuesUnpaidPurchases.find((p) => p.id === e.target.value);
                        if (inv && pur) {
                          setSettlementAmount(String(Math.min(inv.balanceDue, pur.balancePayable)));
                        }
                      }}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono"
                    >
                      {clearDuesUnpaidPurchases.map((pur) => (
                        <option key={pur.id} value={pur.id}>
                          {pur.purchaseNumber} ({pur.date}) — Bal {formatINR(pur.balancePayable)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {settlementDirection === 'contra' ? 'Contra Match Amount (₹) *' : 'Amount (₹) *'}
                </label>
                <input
                  type="number"
                  required
                  min="1"
                  max={
                    settlementDirection === 'contra'
                      ? (() => {
                          const inv = clearDuesUnpaidInvoices.find((b) => b.id === contraBuyerBillId);
                          const pur = clearDuesUnpaidPurchases.find((p) => p.id === contraPurchaseId);
                          return inv && pur ? Math.min(inv.balanceDue, pur.balancePayable) : undefined;
                        })()
                      : undefined
                  }
                  value={settlementAmount}
                  onChange={(e) => setSettlementAmount(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-sm font-mono font-bold text-slate-900 dark:text-slate-100"
                />
              </div>

              {settlementDirection !== 'contra' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Payment Mode
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Cash', 'UPI', 'NEFT'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setSettlementMode(m)}
                        className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                          settlementMode === m
                            ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                            : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Narration / Remarks
                </label>
                <input
                  type="text"
                  value={settlementNotes}
                  onChange={(e) => setSettlementNotes(e.target.value)}
                  placeholder={
                    settlementDirection === 'contra'
                      ? 'e.g., Mutual purchase vs dispatch invoice contra offset'
                      : 'e.g., Full account settlement at Mandi counter'
                  }
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setClearDuesParty(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`px-4 py-2 text-xs font-bold text-white rounded-lg cursor-pointer ${
                    settlementDirection === 'contra'
                      ? 'bg-indigo-600 hover:bg-indigo-700'
                      : 'bg-amber-600 hover:bg-amber-700'
                  }`}
                >
                  {settlementDirection === 'contra' ? 'Match & Offset Bills' : 'Post Ledger Settlement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Simulated SMS / WhatsApp Mini-Statement & Payment Receipt Sender */}
      {smsParty && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Send Mini-Statement & Receipt
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  To: {smsParty.name} (+91 {smsParty.mobile})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSmsParty(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
                {(['WhatsApp', 'SMS'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setSmsChannel(ch)}
                    className={`flex-1 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                      smsChannel === ch
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {ch} Dispatch
                  </button>
                ))}
              </div>

              <pre className="p-3.5 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] whitespace-pre-wrap leading-relaxed border border-slate-800">
                {generateMiniStatementText(smsParty)}
              </pre>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSmsParty(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  setSmsSentBanner(
                    `Dispatched ${smsChannel} Mini-Statement to ${smsParty.name} (+91 ${smsParty.mobile})!`
                  );
                  setSmsParty(null);
                }}
                className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Send {smsChannel} Now</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modernized Role-Specific Printable PDF Statement Modal */}
      {pdfStatementParty && (
        <PartyStatementModal
          partyType={pdfStatementParty.partyType}
          partyId={pdfStatementParty.id}
          onClose={() => setPdfStatementParty(null)}
        />
      )}

      {/* Create New Farmer / Buyer Account Modal */}
      {createPartyType && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700 max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  {createPartyType === 'farmer'
                    ? 'Register New Farmer Account'
                    : 'Register New Buyer Account'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {createPartyType === 'farmer'
                    ? 'Creates a permanent Farmer ledger & enables instant selection in Inward Lots and Farmer Billing'
                    : 'Creates a permanent Buyer ledger & enables instant selection in Buyer Dispatch Invoices'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreatePartyType(null)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateNewParty} className="mt-4 space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    {createPartyType === 'farmer' ? 'Farmer Account No.' : 'Buyer Code'}
                  </label>
                  {createPartyType === 'farmer' && (
                    <label className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={hasNoAccountNo}
                        onChange={(e) => {
                          setHasNoAccountNo(e.target.checked);
                          setNewPartyCode(e.target.checked ? '0' : getNextFarmerCode());
                        }}
                      />
                      <span>Walk-in / No Account (Reset to 0)</span>
                    </label>
                  )}
                </div>
                <input
                  type="text"
                  required
                  disabled={createPartyType === 'farmer' && hasNoAccountNo}
                  value={createPartyType === 'farmer' && hasNoAccountNo ? '0' : newPartyCode}
                  onChange={(e) => setNewPartyCode(e.target.value)}
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-800"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {createPartyType === 'farmer' ? 'Farmer Full Name *' : 'Buyer / Trader Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={newPartyName}
                  onChange={(e) => setNewPartyName(e.target.value)}
                  placeholder={
                    createPartyType === 'farmer'
                      ? 'e.g., Munireddy K'
                      : 'e.g., Royal Fruit Traders'
                  }
                  className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {createPartyType === 'farmer' ? 'Village / Town' : 'Market / City'}
                  </label>
                  <input
                    type="text"
                    value={newPartyLocation}
                    onChange={(e) => setNewPartyLocation(e.target.value)}
                    placeholder={
                      createPartyType === 'farmer' ? 'e.g., Srinivasapur' : 'e.g., Bengaluru'
                    }
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    value={newPartyMobile}
                    onChange={(e) => setNewPartyMobile(e.target.value)}
                    placeholder="10-digit mobile"
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                  />
                </div>
              </div>

              {createPartyType === 'farmer' ? (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Old Season Balance (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newFarmerOldBal}
                      onChange={(e) => setNewFarmerOldBal(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Harvest Advance Given (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newFarmerAdvance}
                      onChange={(e) => setNewFarmerAdvance(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Default Lorry / Vehicle No.
                    </label>
                    <input
                      type="text"
                      value={newBuyerVehicle}
                      onChange={(e) => setNewBuyerVehicle(e.target.value)}
                      placeholder="e.g., KA-07-A-4590"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Opening Advance Deposit (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={newBuyerOpeningDeposit}
                      onChange={(e) => setNewBuyerOpeningDeposit(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreatePartyType(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg cursor-pointer"
                >
                  Save {createPartyType === 'farmer' ? 'Farmer' : 'Buyer'} Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
