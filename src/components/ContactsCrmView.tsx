import React, { useState, useMemo } from 'react';
import {
  Users,
  UserPlus,
  Building2,
  Search,
  Edit3,
  Trash2,
  Phone,
  MapPin,
  Truck,
  CheckCircle2,
  AlertTriangle,
  X,
  Filter,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useMandi } from '../context/MandiContext';
import { Farmer, Buyer, PartnerRole } from '../types';
import { formatINR } from '../utils/formatters';

type CrmTab = 'farmers' | 'buyers' | 'all';

export const ContactsCrmView: React.FC = () => {
  const {
    farmers,
    buyers,
    inwardLots,
    farmerBills,
    buyerBills,
    mandiPurchases,
    selectedSeasonId,
    saveFarmer,
    deleteFarmer,
    saveBuyer,
    deleteBuyer,
  } = useMandi();

  const [activeTab, setActiveTab] = useState<CrmTab>('farmers');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [locationFilter, setLocationFilter] = useState<string>('ALL');
  const [buyerRoleFilter, setBuyerRoleFilter] = useState<'ALL' | 'NO_MANDI' | 'HAS_MANDI'>('ALL');
  const [bannerMsg, setBannerMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');

  // Farmer Add/Edit Modal State
  const [isFarmerModalOpen, setIsFarmerModalOpen] = useState<boolean>(false);
  const [editingFarmer, setEditingFarmer] = useState<Farmer | null>(null);
  const [farmerAccNo, setFarmerAccNo] = useState<string>('');
  const [farmerName, setFarmerName] = useState<string>('');
  const [farmerVillage, setFarmerVillage] = useState<string>('');
  const [farmerMobile, setFarmerMobile] = useState<string>('');
  const [farmerOldBalance, setFarmerOldBalance] = useState<string>('0');
  const [farmerAdvance, setFarmerAdvance] = useState<string>('0');
  const [farmerNotes, setFarmerNotes] = useState<string>('');
  const [isSavingFarmer, setIsSavingFarmer] = useState<boolean>(false);

  // Buyer Add/Edit Modal State
  const [isBuyerModalOpen, setIsBuyerModalOpen] = useState<boolean>(false);
  const [editingBuyer, setEditingBuyer] = useState<Buyer | null>(null);
  const [buyerCode, setBuyerCode] = useState<string>('');
  const [buyerName, setBuyerName] = useState<string>('');
  const [buyerCompany, setBuyerCompany] = useState<string>('');
  const [buyerMandiName, setBuyerMandiName] = useState<string>('');
  const [buyerMandiMobile, setBuyerMandiMobile] = useState<string>('');
  const [buyerLocation, setBuyerLocation] = useState<string>('');
  const [buyerMobile, setBuyerMobile] = useState<string>('');
  const [buyerVehicle, setBuyerVehicle] = useState<string>('');
  const [buyerDeposit, setBuyerDeposit] = useState<string>('0');
  const [buyerPartnerRole, setBuyerPartnerRole] = useState<PartnerRole>('buyer');
  const [isSavingBuyer, setIsSavingBuyer] = useState<boolean>(false);

  // Delete Confirmation Modal State
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'farmer' | 'buyer';
    id: string;
    name: string;
    code: string;
    activityCount: number;
  } | null>(null);
  const [isDeleting, setIsDeleting] = useState<boolean>(false);

  // Compute next suggested Account Number / Buyer Code
  const suggestedFarmerAccNo = useMemo(() => {
    const nums = farmers
      .map((f) => {
        const m = f.accountNumber.match(/(\d+)/);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => n > 0 && n < 9000);
    const maxNum = nums.length > 0 ? Math.max(...nums) : farmers.length;
    return `F-${String(maxNum + 1).padStart(4, '0')}`;
  }, [farmers]);

  const suggestedBuyerCode = useMemo(() => {
    const nums = buyers
      .map((b) => {
        const m = b.buyerCode.match(/(\d+)/);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => n > 0 && n < 9000);
    const maxNum = nums.length > 0 ? Math.max(...nums) : buyers.length;
    return `B-${String(maxNum + 1).padStart(2, '0')}`;
  }, [buyers]);

  // Unique villages & buyer locations for dropdown filter
  const availableLocations = useMemo(() => {
    const set = new Set<string>();
    if (activeTab === 'farmers' || activeTab === 'all') {
      farmers.forEach((f) => {
        if (f.village && f.village.trim()) set.add(f.village.trim());
      });
    }
    if (activeTab === 'buyers' || activeTab === 'all') {
      buyers.forEach((b) => {
        if (b.location && b.location.trim()) set.add(b.location.trim());
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [farmers, buyers, activeTab]);

  // Filtered Farmers & Buyers
  const filteredFarmers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return farmers.filter((f) => {
      if (locationFilter !== 'ALL' && f.village.trim() !== locationFilter) {
        return false;
      }
      if (!q) return true;
      return (
        f.name.toLowerCase().includes(q) ||
        f.accountNumber.toLowerCase().includes(q) ||
        f.village.toLowerCase().includes(q) ||
        f.mobile.toLowerCase().includes(q) ||
        (f.notes && f.notes.toLowerCase().includes(q))
      );
    });
  }, [farmers, searchQuery, locationFilter]);

  const filteredBuyers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return buyers.filter((b) => {
      const hasMandi = b.partnerRole === 'both' || b.partnerRole === 'mandi_supplier';
      if (buyerRoleFilter === 'NO_MANDI' && hasMandi) {
        return false;
      }
      if (buyerRoleFilter === 'HAS_MANDI' && !hasMandi) {
        return false;
      }
      if (locationFilter !== 'ALL' && b.location.trim() !== locationFilter) {
        return false;
      }
      if (!q) return true;
      return (
        b.name.toLowerCase().includes(q) ||
        b.buyerCode.toLowerCase().includes(q) ||
        b.location.toLowerCase().includes(q) ||
        b.mobile.toLowerCase().includes(q) ||
        b.vehicleNumber.toLowerCase().includes(q) ||
        (b.companyName && b.companyName.toLowerCase().includes(q))
      );
    });
  }, [buyers, searchQuery, locationFilter, buyerRoleFilter]);

  // Activity counts per farmer / buyer
  const farmerLotCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    inwardLots.forEach((l) => {
      map[l.farmerId] = (map[l.farmerId] || 0) + 1;
    });
    return map;
  }, [inwardLots]);

  const farmerBillCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    farmerBills.forEach((b) => {
      map[b.farmerId] = (map[b.farmerId] || 0) + 1;
    });
    return map;
  }, [farmerBills]);

  const buyerInvoiceCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    buyerBills.forEach((b) => {
      map[b.buyerId] = (map[b.buyerId] || 0) + 1;
    });
    return map;
  }, [buyerBills]);

  const buyerPurchaseCountMap = useMemo(() => {
    const map: Record<string, number> = {};
    mandiPurchases.forEach((p) => {
      map[p.supplierBuyerId] = (map[p.supplierBuyerId] || 0) + 1;
    });
    return map;
  }, [mandiPurchases]);

  // Open Farmer Modal (Add or Edit)
  const openAddFarmerModal = () => {
    setEditingFarmer(null);
    setFarmerAccNo(suggestedFarmerAccNo);
    setFarmerName('');
    setFarmerVillage('Srinivasapur');
    setFarmerMobile('');
    setFarmerOldBalance('0');
    setFarmerAdvance('0');
    setFarmerNotes('');
    setErrorMsg('');
    setIsFarmerModalOpen(true);
  };

  const openEditFarmerModal = (farmer: Farmer) => {
    setEditingFarmer(farmer);
    setFarmerAccNo(farmer.accountNumber);
    setFarmerName(farmer.name);
    setFarmerVillage(farmer.village);
    setFarmerMobile(farmer.mobile === 'N/A' ? '' : farmer.mobile);
    setFarmerOldBalance(String(farmer.oldBalance || 0));
    setFarmerAdvance(String(farmer.advanceGiven || 0));
    setFarmerNotes(farmer.notes || '');
    setErrorMsg('');
    setIsFarmerModalOpen(true);
  };

  const handleSaveFarmerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmerName.trim()) {
      setErrorMsg('Farmer Name is required.');
      return;
    }
    setIsSavingFarmer(true);
    setErrorMsg('');
    try {
      const nowIso = new Date().toISOString();
      const cleanAcc = farmerAccNo.trim() || suggestedFarmerAccNo;
      const farmerDoc: Farmer = {
        id: editingFarmer ? editingFarmer.id : `FARMER-${Date.now()}`,
        accountNumber: cleanAcc,
        name: farmerName.trim(),
        village: farmerVillage.trim() || 'Srinivasapur',
        mobile: farmerMobile.trim() || 'N/A',
        oldBalance: Math.max(0, parseFloat(farmerOldBalance) || 0),
        advanceGiven: Math.max(0, parseFloat(farmerAdvance) || 0),
        ...(farmerNotes.trim() ? { notes: farmerNotes.trim() } : {}),
        seasonId: editingFarmer
          ? editingFarmer.seasonId
          : selectedSeasonId === 'ALL'
          ? 'SEASON-2026'
          : selectedSeasonId,
        createdAt: editingFarmer ? editingFarmer.createdAt : nowIso,
        updatedAt: nowIso,
      };
      await saveFarmer(farmerDoc, Boolean(editingFarmer));
      setBannerMsg(
        editingFarmer
          ? `Updated Farmer Account: ${farmerDoc.name} (${farmerDoc.accountNumber})`
          : `Added New Farmer Account: ${farmerDoc.name} (${farmerDoc.accountNumber})`
      );
      setIsFarmerModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Farmer account.');
    } finally {
      setIsSavingFarmer(false);
    }
  };

  // Open Buyer Modal (Add or Edit)
  const openAddBuyerModal = () => {
    setEditingBuyer(null);
    setBuyerCode(suggestedBuyerCode);
    setBuyerName('');
    setBuyerCompany('');
    setBuyerMandiName('');
    setBuyerMandiMobile('');
    setBuyerLocation('Bengaluru');
    setBuyerMobile('');
    setBuyerVehicle('');
    setBuyerDeposit('0');
    setBuyerPartnerRole('buyer');
    setErrorMsg('');
    setIsBuyerModalOpen(true);
  };

  const openEditBuyerModal = (buyer: Buyer) => {
    setEditingBuyer(buyer);
    setBuyerCode(buyer.buyerCode);
    setBuyerName(buyer.name);
    setBuyerCompany(buyer.companyName || '');
    setBuyerMandiName(buyer.mandiName || '');
    setBuyerMandiMobile(buyer.mandiMobile || '');
    setBuyerLocation(buyer.location);
    setBuyerMobile(buyer.mobile === 'N/A' ? '' : buyer.mobile);
    setBuyerVehicle(buyer.vehicleNumber || '');
    setBuyerDeposit(String(buyer.openingDeposit || 0));
    setBuyerPartnerRole(buyer.partnerRole || 'buyer');
    setErrorMsg('');
    setIsBuyerModalOpen(true);
  };

  const handleSaveBuyerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyerName.trim()) {
      setErrorMsg('Buyer Name is required.');
      return;
    }
    setIsSavingBuyer(true);
    setErrorMsg('');
    try {
      const nowIso = new Date().toISOString();
      const cleanCode = buyerCode.trim() || suggestedBuyerCode;
      const buyerDoc: Buyer = {
        id: editingBuyer ? editingBuyer.id : `BUYER-${Date.now()}`,
        buyerCode: cleanCode,
        name: buyerName.trim(),
        ...(buyerCompany.trim() ? { companyName: buyerCompany.trim() } : {}),
        ...(buyerMandiName.trim() ? { mandiName: buyerMandiName.trim() } : {}),
        ...(buyerMandiMobile.trim() ? { mandiMobile: buyerMandiMobile.trim() } : {}),
        partnerRole: buyerPartnerRole,
        location: buyerLocation.trim() || 'APMC Market',
        mobile: buyerMobile.trim() || 'N/A',
        vehicleNumber: buyerVehicle.trim().toUpperCase(),
        openingDeposit: Math.max(0, parseFloat(buyerDeposit) || 0),
        seasonId: editingBuyer
          ? editingBuyer.seasonId
          : selectedSeasonId === 'ALL'
          ? 'SEASON-2026'
          : selectedSeasonId,
        createdAt: editingBuyer ? editingBuyer.createdAt : nowIso,
        updatedAt: nowIso,
      };
      await saveBuyer(buyerDoc, Boolean(editingBuyer));
      setBannerMsg(
        editingBuyer
          ? `Updated Buyer Account: ${buyerDoc.name} (${buyerDoc.buyerCode})`
          : `Added New Buyer Account: ${buyerDoc.name} (${buyerDoc.buyerCode})`
      );
      setIsBuyerModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Buyer account.');
    } finally {
      setIsSavingBuyer(false);
    }
  };

  // Confirm Delete Execution
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      if (deleteTarget.type === 'farmer') {
        await deleteFarmer(deleteTarget.id);
        setBannerMsg(`Deleted Farmer Account: ${deleteTarget.name} (${deleteTarget.code})`);
      } else {
        await deleteBuyer(deleteTarget.id);
        setBannerMsg(`Deleted Buyer Account: ${deleteTarget.name} (${deleteTarget.code})`);
      }
      setDeleteTarget(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete account.');
    } finally {
      setIsDeleting(false);
    }
  };

  const totalFarmerOldAndAdv = useMemo(
    () => farmers.reduce((s, f) => s + (f.oldBalance || 0) + (f.advanceGiven || 0), 0),
    [farmers]
  );

  const totalBuyerDeposits = useMemo(
    () => buyers.reduce((s, b) => s + (b.openingDeposit || 0), 0),
    [buyers]
  );

  const uniqueVillagesCount = useMemo(
    () => new Set(farmers.map((f) => f.village.trim()).filter(Boolean)).size,
    [farmers]
  );

  const uniqueBuyerCitiesCount = useMemo(
    () => new Set(buyers.map((b) => b.location.trim()).filter(Boolean)).size,
    [buyers]
  );

  return (
    <div className="space-y-6">
      {/* Status Banner */}
      {bannerMsg && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{bannerMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMsg('')}
            className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top CRM KPI Cards & Primary Action Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
        <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-5 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Registered Farmers (ರೈತರ ಖಾತೆಗಳು)
            </span>
            <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">{farmers.length}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Across <strong className="text-slate-800 dark:text-slate-200">{uniqueVillagesCount} Villages</strong> ·
              Old/Adv: <strong className="font-mono text-amber-800 dark:text-amber-300">{formatINR(totalFarmerOldAndAdv, false)}</strong>
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/70 flex items-center justify-center text-amber-700 dark:text-amber-400">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="md:col-span-4 bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-5 flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Registered Buyers (ಖರೀದಿದಾರರ ಖಾತೆಗಳು)
            </span>
            <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">{buyers.length}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Across <strong className="text-slate-800 dark:text-slate-200">{uniqueBuyerCitiesCount} Markets</strong> ·
              Deposits: <strong className="font-mono text-emerald-700 dark:text-emerald-400">{formatINR(totalBuyerDeposits, false)}</strong>
            </p>
          </div>
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/70 flex items-center justify-center text-emerald-700 dark:text-emerald-400">
            <Building2 className="w-5 h-5" />
          </div>
        </div>

        <div className="md:col-span-4 bg-slate-900 text-white rounded-xl border border-slate-800 p-5 flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-amber-400">
              Dedicated Account Management (CRM)
            </span>
            <h3 className="text-sm font-bold mt-0.5">
              Add, Edit, or Remove Mandi Accounts
            </h3>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={openAddFarmerModal}
              className="py-2 px-3 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>+ Add Farmer</span>
            </button>
            <button
              type="button"
              onClick={openAddBuyerModal}
              className="py-2 px-3 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>+ Add Buyer</span>
            </button>
          </div>
        </div>
      </div>

      {/* Directory Controls: Tabs, Search & Location Filter */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-700/80">
          {/* Tabs */}
          <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => {
                setActiveTab('farmers');
                setLocationFilter('ALL');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'farmers'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Farmers Directory ({farmers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('buyers');
                setLocationFilter('ALL');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'buyers'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              Buyers Directory ({buyers.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('all');
                setLocationFilter('ALL');
              }}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                activeTab === 'all'
                  ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                  : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              All Contacts ({farmers.length + buyers.length})
            </button>
          </div>

          {/* Search & Location Filter */}
          <div className="flex flex-wrap items-center gap-3 flex-1 md:justify-end">
            <div className="relative min-w-[240px] sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search name, A/C code, village, mobile..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-medium text-slate-900 dark:text-slate-100 placeholder:text-slate-400"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 min-w-[185px] cursor-pointer"
              >
                <option value="ALL">All Villages / Markets</option>
                {availableLocations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* FARMERS DIRECTORY TABLE */}
        {(activeTab === 'farmers' || activeTab === 'all') && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Farmers Directory (ರೈತರ ಖಾತೆಗಳ ಪಟ್ಟಿ — {filteredFarmers.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Manage farmer account numbers, villages, phone numbers, and opening balances
                </p>
              </div>
              <button
                type="button"
                onClick={openAddFarmerModal}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ New Farmer</span>
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700/80 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                    <th className="py-3 px-4">A/C No.</th>
                    <th className="py-3 px-4">Farmer Name / ರೈತರ ಹೆಸರು</th>
                    <th className="py-3 px-4">Village / ಊರು</th>
                    <th className="py-3 px-4">Mobile</th>
                    <th className="py-3 px-4 text-right">Old Balance</th>
                    <th className="py-3 px-4 text-right">Harvest Advance</th>
                    <th className="py-3 px-4 text-center">Activity</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                  {filteredFarmers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        No matching farmer accounts found. Click "+ New Farmer" to register one.
                      </td>
                    </tr>
                  ) : (
                    filteredFarmers.map((farmer) => {
                      const lotCount = farmerLotCountMap[farmer.id] || 0;
                      const pattiCount = farmerBillCountMap[farmer.id] || 0;
                      return (
                        <tr key={farmer.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-amber-800 dark:text-amber-300">
                            {farmer.accountNumber}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-slate-100">{farmer.name}</div>
                            {farmer.notes && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-xs">
                                {farmer.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {farmer.village}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {farmer.mobile}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-slate-800 dark:text-slate-200">
                            {formatINR(farmer.oldBalance || 0, false)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-amber-800 dark:text-amber-300">
                            {formatINR(farmer.advanceGiven || 0, false)}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            {lotCount} Lots · {pattiCount} Pattis
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditFarmerModal(farmer)}
                                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title="Edit Farmer Account"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'farmer',
                                    id: farmer.id,
                                    name: farmer.name,
                                    code: farmer.accountNumber,
                                    activityCount: lotCount + pattiCount,
                                  })
                                }
                                className="px-2.5 py-1 bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/70 text-red-700 dark:text-red-300 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title="Delete Farmer Account"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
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
        )}

        {/* BUYERS DIRECTORY TABLE */}
        {(activeTab === 'buyers' || activeTab === 'all') && (
          <div className={`space-y-3 ${activeTab === 'all' ? 'pt-6 border-t border-slate-200 dark:border-slate-700/80' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Buyers & Traders Directory (ಖರೀದಿದಾರರ ಖಾತೆಗಳ ಪಟ್ಟಿ — {filteredBuyers.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Separate regular buyers (no mandi) from partner mandis (two-way or supplier)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => setBuyerRoleFilter('ALL')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      buyerRoleFilter === 'ALL'
                        ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    All Buyers
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuyerRoleFilter('NO_MANDI')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      buyerRoleFilter === 'NO_MANDI'
                        ? 'bg-slate-900 text-white dark:bg-emerald-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    Regular Buyers · No Mandi
                  </button>
                  <button
                    type="button"
                    onClick={() => setBuyerRoleFilter('HAS_MANDI')}
                    className={`px-2.5 py-1 rounded-md cursor-pointer transition-colors ${
                      buyerRoleFilter === 'HAS_MANDI'
                        ? 'bg-sky-700 text-white dark:bg-sky-500 dark:text-slate-950'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
                    }`}
                  >
                    Has Mandi Only
                  </button>
                </div>
                <button
                  type="button"
                  onClick={openAddBuyerModal}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Building2 className="w-3.5 h-3.5" />
                  <span>+ New Buyer</span>
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700/80 rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                    <th className="py-3 px-4">Buyer Code</th>
                    <th className="py-3 px-4">Buyer / Trader Name</th>
                    <th className="py-3 px-4">Market Location</th>
                    <th className="py-3 px-4">Mobile</th>
                    <th className="py-3 px-4">Vehicle / Lorry</th>
                    <th className="py-3 px-4 text-right">Opening Deposit</th>
                    <th className="py-3 px-4 text-center">Invoices</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                  {filteredBuyers.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-8 text-center text-slate-500 dark:text-slate-400">
                        No buyer accounts registered yet. Click "+ New Buyer" to add a buyer account.
                      </td>
                    </tr>
                  ) : (
                    filteredBuyers.map((buyer) => {
                      const invCount = buyerInvoiceCountMap[buyer.id] || 0;
                      const purCount = buyerPurchaseCountMap[buyer.id] || 0;
                      const isTwoWay = buyer.partnerRole === 'both' || (invCount > 0 && purCount > 0);
                      const isSupplierMandi = !isTwoWay && (buyer.partnerRole === 'mandi_supplier' || purCount > 0);
                      return (
                        <tr key={buyer.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-bold text-emerald-800 dark:text-emerald-300">
                            <div>{buyer.buyerCode}</div>
                            {isTwoWay ? (
                              <span className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300 text-[10px] font-sans font-bold">
                                Has Mandi · Two-Way
                              </span>
                            ) : isSupplierMandi ? (
                              <span className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950/60 text-indigo-800 dark:text-indigo-300 text-[10px] font-sans font-bold">
                                Has Mandi · Supplier
                              </span>
                            ) : (
                              <span className="mt-0.5 inline-block px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-sans font-semibold">
                                Regular Buyer (No Mandi)
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-slate-100">{buyer.name}</div>
                            {buyer.mandiName && (
                              <div className="text-[11px] font-semibold text-sky-700 dark:text-sky-400">🏪 {buyer.mandiName}</div>
                            )}
                            {buyer.mandiMobile && (
                              <div className="text-[11px] font-mono text-sky-600 dark:text-sky-400">📞 {buyer.mandiMobile}</div>
                            )}
                            {buyer.companyName && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">{buyer.companyName}</div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-slate-700 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-slate-400" />
                              {buyer.location}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {buyer.mobile}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-slate-700 dark:text-slate-300">
                            {buyer.vehicleNumber ? (
                              <span className="inline-flex items-center gap-1">
                                <Truck className="w-3 h-3 text-slate-400" />
                                {buyer.vehicleNumber}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-3 px-4 text-right font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                            {formatINR(buyer.openingDeposit || 0, false)}
                          </td>
                          <td className="py-3 px-4 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400">
                            <div>{invCount} Invoices</div>
                            {purCount > 0 && (
                              <div className="text-sky-700 dark:text-sky-400 font-semibold">
                                {purCount} Purchases
                              </div>
                            )}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditBuyerModal(buyer)}
                                className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title="Edit Buyer Account"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setDeleteTarget({
                                    type: 'buyer',
                                    id: buyer.id,
                                    name: buyer.name,
                                    code: buyer.buyerCode,
                                    activityCount: invCount + purCount,
                                  })
                                }
                                className="px-2.5 py-1 bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/70 text-red-700 dark:text-red-300 rounded-md font-semibold inline-flex items-center gap-1 cursor-pointer"
                                title="Delete Buyer Account"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Delete</span>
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
        )}
      </div>

      {/* ======================================================================
          FLOATING MODAL: ADD / EDIT FARMER ACCOUNT
         ====================================================================== */}
      <AnimatePresence>
        {isFarmerModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <UserPlus className="w-5 h-5 text-amber-400" />
                  <div>
                    <h3 className="text-sm font-bold">
                      {editingFarmer
                        ? `Edit Farmer Account (${editingFarmer.accountNumber})`
                        : 'Register New Farmer Account (ಹೊಸ ರೈತರ ಖಾತೆ)'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Synced directly with Gate Arrival, Farmer Patti & Party Ledgers
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFarmerModalOpen(false)}
                  aria-label="Close modal"
                  className="px-3 py-1.5 bg-slate-800 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>

              <form onSubmit={handleSaveFarmerSubmit} className="p-6 space-y-4">
                {errorMsg && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-800 dark:text-red-200 font-semibold">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Account No. *
                    </label>
                    <input
                      type="text"
                      required
                      value={farmerAccNo}
                      onChange={(e) => setFarmerAccNo(e.target.value)}
                      placeholder="F-0029"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Farmer Full Name / ರೈತರ ಹೆಸರು *
                    </label>
                    <input
                      type="text"
                      required
                      value={farmerName}
                      onChange={(e) => setFarmerName(e.target.value)}
                      placeholder="Enter Farmer Name"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Village / ಊರು
                    </label>
                    <input
                      type="text"
                      value={farmerVillage}
                      onChange={(e) => setFarmerVillage(e.target.value)}
                      placeholder="e.g. Srinivasapur"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={farmerMobile}
                      onChange={(e) => setFarmerMobile(e.target.value)}
                      placeholder="10-digit Mobile"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Old Balance Due (ಹಳೆಯ ಬಾಕಿ ₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={farmerOldBalance}
                      onChange={(e) => setFarmerOldBalance(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Harvest Advance Given (ಮುಂಗಡ ₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={farmerAdvance}
                      onChange={(e) => setFarmerAdvance(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Notes / Remarks (Optional)
                  </label>
                  <input
                    type="text"
                    value={farmerNotes}
                    onChange={(e) => setFarmerNotes(e.target.value)}
                    placeholder="Orchard details, preferred payment mode, etc."
                    className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsFarmerModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingFarmer}
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    {isSavingFarmer
                      ? 'Saving...'
                      : editingFarmer
                      ? 'Save Changes'
                      : 'Create Farmer Account'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ======================================================================
          FLOATING MODAL: ADD / EDIT BUYER ACCOUNT
         ====================================================================== */}
      <AnimatePresence>
        {isBuyerModalOpen && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-lg bg-white rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-5 h-5 text-emerald-400" />
                  <div>
                    <h3 className="text-sm font-bold">
                      {editingBuyer
                        ? `Edit Buyer Account (${editingBuyer.buyerCode})`
                        : 'Register New Buyer Account (ಹೊಸ ಖರೀದಿದಾರರ ಖಾತೆ)'}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Synced directly with Buyer Dispatch Invoices & Party Ledgers
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsBuyerModalOpen(false)}
                  aria-label="Close modal"
                  className="px-3 py-1.5 bg-slate-800 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>

              <form onSubmit={handleSaveBuyerSubmit} className="p-6 space-y-4">
                {errorMsg && (
                  <div className="p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-lg text-xs text-red-800 dark:text-red-200 font-semibold">
                    {errorMsg}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Buyer Code *
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerCode}
                      onChange={(e) => setBuyerCode(e.target.value)}
                      placeholder="B-01"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Buyer / Trader Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={buyerName}
                      onChange={(e) => setBuyerName(e.target.value)}
                      placeholder="Enter Buyer Full Name"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Company / Mandi Firm Name
                    </label>
                    <input
                      type="text"
                      value={buyerCompany}
                      onChange={(e) => setBuyerCompany(e.target.value)}
                      placeholder="e.g. Royal Fruit Traders"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Market Location / City
                    </label>
                    <input
                      type="text"
                      value={buyerLocation}
                      onChange={(e) => setBuyerLocation(e.target.value)}
                      placeholder="e.g. Bengaluru / Chennai / Delhi"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mobile Number
                    </label>
                    <input
                      type="text"
                      value={buyerMobile}
                      onChange={(e) => setBuyerMobile(e.target.value)}
                      placeholder="10-digit Mobile"
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-700">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Has Mandi? / Account Type (ಮಂಡಿ ಇದೆಯೇ?)
                    </label>
                    <select
                      value={buyerPartnerRole}
                      onChange={(e) => setBuyerPartnerRole(e.target.value as PartnerRole)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="buyer">No — Regular Buyer Only (Sell Only)</option>
                      <option value="both">Yes — Buyer + Has Own Mandi (Sell &amp; Buy)</option>
                      <option value="mandi_supplier">Yes — Other Mandi Supplier Only (Buy Only)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Opening Advance Deposit (ಮುಂಗಡ ಠೇವಣಿ ₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={buyerDeposit}
                      onChange={(e) => setBuyerDeposit(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                {/* Mandi-specific identification — visible only when Has Mandi */}
                {(buyerPartnerRole === 'both' || buyerPartnerRole === 'mandi_supplier') && (
                  <div className="space-y-3 p-3 bg-sky-50 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl">
                    <p className="text-[11px] font-bold text-sky-700 dark:text-sky-400 flex items-center gap-1.5">
                      <span className="inline-block w-2 h-2 rounded-full bg-sky-500"></span>
                      Mandi Identification (ಮಂಡಿ ವಿವರ — avoids confusion in dropdowns)
                    </p>
                    <div>
                      <label className="block text-xs font-semibold text-sky-800 dark:text-sky-300 mb-1">
                        Mandi / Firm Name (ಮಂಡಿ / ಅಂಗಡಿ ಹೆಸರು) *
                      </label>
                      <input
                        type="text"
                        value={buyerMandiName}
                        onChange={(e) => setBuyerMandiName(e.target.value)}
                        placeholder="e.g. Sri Ramakrishna Mango Traders, APMC Chintamani"
                        className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100"
                      />
                      <p className="text-[10px] text-sky-600 dark:text-sky-400 mt-1">
                        This name appears in all billing dropdowns to distinguish this mandi
                      </p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-sky-800 dark:text-sky-300 mb-1">
                          Mandi Owner / Contact Mobile
                        </label>
                        <input
                          type="text"
                          value={buyerMandiMobile}
                          onChange={(e) => setBuyerMandiMobile(e.target.value)}
                          placeholder="Owner / Manager Mobile No."
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-sky-800 dark:text-sky-300 mb-1">
                          Company / Registered Firm (Optional)
                        </label>
                        <input
                          type="text"
                          value={buyerCompany}
                          onChange={(e) => setBuyerCompany(e.target.value)}
                          placeholder="e.g. R K Fruit Traders Pvt Ltd"
                          className="w-full px-3 py-2 bg-white dark:bg-slate-900 border border-sky-300 dark:border-sky-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                )}

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsBuyerModalOpen(false)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingBuyer}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    {isSavingBuyer
                      ? 'Saving...'
                      : editingBuyer
                      ? 'Save Changes'
                      : 'Create Buyer Account'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* ======================================================================
          FLOATING MODAL: DELETE ACCOUNT CONFIRMATION
         ====================================================================== */}
      <AnimatePresence>
        {deleteTarget && (
          <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 12 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-md bg-white rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden"
            >
              <div className="px-6 py-4 bg-red-600 text-white flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" />
                  <h3 className="text-sm font-bold">
                    Confirm Delete {deleteTarget.type === 'farmer' ? 'Farmer' : 'Buyer'} Account
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(null)}
                  aria-label="Close modal"
                  className="px-3 py-1.5 bg-red-700 hover:bg-red-800 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                  Are you sure you want to remove{' '}
                  <strong className="text-slate-950 dark:text-white">{deleteTarget.name}</strong> (
                  <span className="font-mono font-bold">{deleteTarget.code}</span>) from the
                  directory?
                </p>

                {deleteTarget.activityCount > 0 && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800 rounded-lg text-xs text-amber-900 dark:text-amber-200">
                    <strong>Note:</strong> This account has{' '}
                    <strong>{deleteTarget.activityCount}</strong> recorded lot(s) or bill(s).
                    Existing bills in Bills History will remain intact for audit records.
                  </div>
                )}

                <div className="pt-2 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(null)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={isDeleting}
                    onClick={handleConfirmDelete}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    {isDeleting ? 'Deleting...' : 'Yes, Delete Account'}
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
