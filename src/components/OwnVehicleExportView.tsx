import React, { useMemo, useState } from 'react';
import {
  Truck,
  ShoppingBag,
  Globe,
  Plus,
  Trash2,
  Edit3,
  Printer,
  Search,
  CheckCircle2,
  Package,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  ArrowRight,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import {
  ActiveModule,
  BuyerBill,
  InwardLot,
  MandiPurchase,
  OwnVehicleCargoItem,
  OwnVehicleExport,
  TollEntry,
} from '../types';
import { formatINR, formatNumberIN, getTodayISO } from '../utils/formatters';
import { roundCurrency } from '../utils/mandiAnalytics';
import { BuyerBillingView } from './BuyerBillingView';
import { PhysicalInvoiceModal } from './PhysicalInvoiceModal';

type ExportWorkspaceTab = 'purchases' | 'exports';

export interface OwnVehicleExportViewProps {
  onNavigate?: (module: ActiveModule) => void;
}

export const OwnVehicleExportView: React.FC<OwnVehicleExportViewProps> = ({
  onNavigate,
}) => {
  const {
    buyerBills,
    mandiPurchases,
    ownVehicleExports,
    tollEntries,
    inwardLots,
    varieties,
    currentUser,
    selectedSeasonId,
    deleteMandiPurchase,
    saveOwnVehicleExport,
    deleteOwnVehicleExport,
    setExportLoadForBuyerBill,
  } = useMandi();

  const [activeTab, setActiveTab] = useState<ExportWorkspaceTab>('purchases');
  const [bannerMsg, setBannerMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const buyerBillById = useMemo(() => {
    const map = new Map<string, BuyerBill>();
    buyerBills.forEach((b) => map.set(b.id, b));
    return map;
  }, [buyerBills]);

  // =========================================================================
  // TAB 1: MANDI PURCHASES REGISTER SEARCH & MODAL STATE
  // =========================================================================
  const [mpSearch, setMpSearch] = useState<string>('');
  const [previewPurchase, setPreviewPurchase] = useState<MandiPurchase | null>(null);
  const [deletePurchaseTarget, setDeletePurchaseTarget] = useState<MandiPurchase | null>(null);

  const filteredPurchases = useMemo(() => {
    const q = mpSearch.trim().toLowerCase();
    return mandiPurchases.filter((p) => {
      if (!q) return true;
      return (
        p.purchaseNumber.toLowerCase().includes(q) ||
        p.supplierName.toLowerCase().includes(q) ||
        p.supplierCode.toLowerCase().includes(q) ||
        p.supplierLocation.toLowerCase().includes(q) ||
        (p.linkedExportLoadNumber && p.linkedExportLoadNumber.toLowerCase().includes(q)) ||
        p.items.some((it) => it.variety.toLowerCase().includes(q))
      );
    });
  }, [mandiPurchases, mpSearch]);

  const purchaseRegisterSummary = useMemo(() => {
    const count = filteredPurchases.length;
    const totalKg = roundCurrency(
      filteredPurchases.reduce((s, p) => s + (Number(p.totalWeightKg) || 0), 0)
    );
    const totalCost = roundCurrency(
      filteredPurchases.reduce((s, p) => s + (Number(p.netPurchaseAmount) || 0), 0)
    );
    const totalBalance = roundCurrency(
      filteredPurchases.reduce((s, p) => s + (Number(p.balancePayable) || 0), 0)
    );
    return { count, totalKg, totalCost, totalBalance };
  }, [filteredPurchases]);

  // =========================================================================
  // TAB 2: OWN VEHICLE & EXPORT STATE & HANDLERS
  // =========================================================================
  const generateNextLoadNumber = () => {
    const year = new Date().getFullYear();
    const nums = ownVehicleExports
      .map((l) => {
        const m = l.loadNumber.match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 0;
      })
      .filter((n) => n > 0 && n < 9000);
    const next = (nums.length > 0 ? Math.max(...nums) : ownVehicleExports.length) + 1;
    return `MST-EXP-${year}-${String(next).padStart(3, '0')}`;
  };

  const [editingExportId, setEditingExportId] = useState<string | null>(null);
  const [exLoadNumber, setExLoadNumber] = useState<string>(() => generateNextLoadNumber());
  const [exDispatchDate, setExDispatchDate] = useState<string>(getTodayISO());
  const [exVehicleNumber, setExVehicleNumber] = useState<string>('');
  const [exDriverName, setExDriverName] = useState<string>('');
  const [exDriverMobile, setExDriverMobile] = useState<string>('');
  const [exDestination, setExDestination] = useState<string>('');
  const [exStatus, setExStatus] = useState<OwnVehicleExport['status']>('Loading');
  const [exCargoItems, setExCargoItems] = useState<OwnVehicleCargoItem[]>([]);
  const [exFreight, setExFreight] = useState<string>('0');
  const [exPackingCost, setExPackingCost] = useState<string>('0');
  const [exLabourCost, setExLabourCost] = useState<string>('0');
  const [exCustomsCost, setExCustomsCost] = useState<string>('0');
  const [exOtherExpenses, setExOtherExpenses] = useState<string>('0');
  const [exNotes, setExNotes] = useState<string>('');
  const [exSearch, setExSearch] = useState<string>('');
  const [previewBuyerInvoice, setPreviewBuyerInvoice] = useState<BuyerBill | null>(null);
  const [deleteExportTarget, setDeleteExportTarget] = useState<OwnVehicleExport | null>(null);

  // Track My Mandi tolls & gate lots already assigned to cargo or another saved export load
  const alreadyLoadedInOtherExportTollIds = useMemo(() => {
    const ids = new Set<string>();
    ownVehicleExports.forEach((ex) => {
      if (editingExportId && ex.id === editingExportId) return;
      ex.cargoItems.forEach((c) => {
        if (c.sourceTollId) ids.add(c.sourceTollId);
      });
    });
    return ids;
  }, [ownVehicleExports, editingExportId]);

  const alreadyLoadedInOtherExportLotIds = useMemo(() => {
    const ids = new Set<string>();
    ownVehicleExports.forEach((ex) => {
      if (editingExportId && ex.id === editingExportId) return;
      ex.cargoItems.forEach((c) => {
        if (c.sourceType === 'yard_stock' && c.sourceLotId) ids.add(c.sourceLotId);
      });
    });
    return ids;
  }, [ownVehicleExports, editingExportId]);

  // Pullable My Mandi farmer toll weighments (unbilled & not already loaded)
  const pullableMyMandiTolls = useMemo(() => {
    const alreadyInCargoTollIds = new Set(
      exCargoItems
        .map((c) => c.sourceTollId)
        .filter((id): id is string => Boolean(id))
    );
    const vehicleUpper = exVehicleNumber.trim().toUpperCase();
    return tollEntries
      .filter(
        (t) =>
          !t.buyerBilled &&
          t.quantityKg > 0 &&
          !alreadyInCargoTollIds.has(t.id) &&
          !alreadyLoadedInOtherExportTollIds.has(t.id)
      )
      .sort((a, b) => {
        if (vehicleUpper) {
          const aMatch = (a.vehicleNumber || '').toUpperCase() === vehicleUpper ? 1 : 0;
          const bMatch = (b.vehicleNumber || '').toUpperCase() === vehicleUpper ? 1 : 0;
          if (aMatch !== bMatch) return bMatch - aMatch;
        }
        return (b.date || '').localeCompare(a.date || '');
      });
  }, [tollEntries, exCargoItems, alreadyLoadedInOtherExportTollIds, exVehicleNumber]);

  // Pullable My Mandi arrived gate lots (not yet billed/loaded)
  const pullableArrivedLots = useMemo(() => {
    const alreadyInCargoLotIds = new Set(
      exCargoItems
        .map((c) => c.sourceLotId)
        .filter((id): id is string => Boolean(id))
    );
    return inwardLots.filter(
      (l) =>
        l.status === 'Arrived' &&
        l.totalWeightKg > 0 &&
        !alreadyInCargoLotIds.has(l.id) &&
        !alreadyLoadedInOtherExportLotIds.has(l.id)
    );
  }, [inwardLots, exCargoItems, alreadyLoadedInOtherExportLotIds]);

  // Pullable partner mandi purchases: unlinked, or already pulled into this load
  const pullablePurchases = useMemo(() => {
    const alreadyInCargoIds = new Set(
      exCargoItems
        .map((c) => c.sourcePurchaseId)
        .filter((id): id is string => Boolean(id))
    );
    return mandiPurchases.filter(
      (mp) =>
        !alreadyInCargoIds.has(mp.id) &&
        (!mp.linkedExportLoadId || (editingExportId && mp.linkedExportLoadId === editingExportId))
    );
  }, [mandiPurchases, exCargoItems, editingExportId]);

  const handlePullMandiPurchaseIntoLoad = (mp: MandiPurchase) => {
    const totalKg = mp.totalWeightKg || 0;
    const totalAncillaryFees = roundCurrency((mp.netPurchaseAmount || 0) - (mp.subTotal || 0));
    const feePerKg = totalKg > 0 ? totalAncillaryFees / totalKg : 0;

    const pulledRows: OwnVehicleCargoItem[] = mp.items.map((it, idx) => {
      const wt = Number(it.totalWeightKg) || 0;
      const allocatedFee = idx === mp.items.length - 1
        ? roundCurrency(
            totalAncillaryFees -
              mp.items
                .slice(0, idx)
                .reduce((acc, prevIt) => acc + roundCurrency((Number(prevIt.totalWeightKg) || 0) * feePerKg), 0)
          )
        : roundCurrency(wt * feePerKg);
      const landedCargoCost = roundCurrency((Number(it.amount) || 0) + allocatedFee);
      const effectiveCostPerKg = wt > 0 ? roundCurrency(landedCargoCost / wt) : Number(it.ratePerKg) || 0;
      return {
        id: `EXP-CI-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        sourceType: 'mandi_purchase',
        sourcePurchaseId: mp.id,
        sourceRef: `Other Mandi · ${mp.purchaseNumber} (${mp.supplierCode} · ${mp.supplierName})`,
        variety: it.variety,
        boxCount: Number(it.boxCount) || 0,
        totalWeightKg: wt,
        costRatePerKg: effectiveCostPerKg,
        cargoCost: landedCargoCost,
      };
    });

    setExCargoItems((prev) => [...prev, ...pulledRows]);
    setBannerMsg(
      `Pulled ${pulledRows.length} Other Mandi item(s) (${formatNumberIN(mp.totalWeightKg, 1)} KG, ${formatINR(mp.netPurchaseAmount)}) from ${mp.purchaseNumber} into vehicle load.`
    );
  };

  const handlePullTollEntryIntoLoad = (t: TollEntry) => {
    const wt = Number(t.quantityKg) || 0;
    const rate = Number(t.referenceRatePerKg) || 0;
    const row: OwnVehicleCargoItem = {
      id: `EXP-TOLL-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sourceType: 'my_mandi_toll',
      sourceTollId: t.id,
      sourceLotId: t.lotId,
      sourceRef: `My Mandi · Lot #${t.lotNumber} (${t.farmerName} · ${t.tollNumber})`,
      variety: t.variety,
      boxCount: Number(t.boxCount) || 0,
      totalWeightKg: wt,
      costRatePerKg: rate,
      cargoCost: roundCurrency(wt * rate),
    };
    if (!exVehicleNumber.trim() && t.vehicleNumber && t.vehicleNumber !== 'N/A') {
      setExVehicleNumber(t.vehicleNumber.toUpperCase());
    }
    setExCargoItems((prev) => [...prev, row]);
    setBannerMsg(
      `Pulled My Mandi Farmer Lot #${t.lotNumber} (${t.farmerName} · ${t.variety}, ${formatNumberIN(wt, 1)} KG @ ₹${rate}/kg) into vehicle load.`
    );
  };

  const handlePullInwardLotIntoLoad = (lot: InwardLot) => {
    const wt = Number(lot.totalWeightKg) || 0;
    const row: OwnVehicleCargoItem = {
      id: `EXP-LOT-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      sourceType: 'yard_stock',
      sourceLotId: lot.id,
      sourceRef: `My Mandi · Gate Lot #${lot.lotNumber} (${lot.farmerName})`,
      variety: lot.variety,
      boxCount: Number(lot.boxCount) || 0,
      totalWeightKg: wt,
      costRatePerKg: 0,
      cargoCost: 0,
    };
    if (!exVehicleNumber.trim() && lot.vehicleNumber && lot.vehicleNumber !== 'N/A') {
      setExVehicleNumber(lot.vehicleNumber.toUpperCase());
    }
    setExCargoItems((prev) => [...prev, row]);
    setBannerMsg(
      `Pulled My Mandi Gate Lot #${lot.lotNumber} (${lot.farmerName} · ${lot.variety}, ${formatNumberIN(wt, 1)} KG) into vehicle load. Enter cost/kg if applicable.`
    );
  };

  const handleAddYardStockRow = () => {
    setExCargoItems((prev) => [
      ...prev,
      {
        id: `EXP-YARD-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        sourceType: 'yard_stock',
        sourceRef: 'My Mandi · Manual Yard Stock',
        variety: varieties[0] || 'Totapuri',
        boxCount: 0,
        totalWeightKg: 0,
        costRatePerKg: 0,
        cargoCost: 0,
      },
    ]);
  };

  const handleUpdateCargoRow = (idx: number, patch: Partial<OwnVehicleCargoItem>) => {
    setExCargoItems((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, ...patch };
        if ('totalWeightKg' in patch || 'costRatePerKg' in patch) {
          next.cargoCost = roundCurrency(
            (Number(next.totalWeightKg) || 0) * (Number(next.costRatePerKg) || 0)
          );
        }
        return next;
      })
    );
  };

  const editingExportLoad = useMemo(
    () => (editingExportId ? ownVehicleExports.find((l) => l.id === editingExportId) : undefined),
    [editingExportId, ownVehicleExports]
  );

  const editingLinkedBuyerBill = useMemo(
    () =>
      editingExportLoad?.linkedBuyerBillId
        ? buyerBillById.get(editingExportLoad.linkedBuyerBillId)
        : undefined,
    [editingExportLoad, buyerBillById]
  );

  const exTotals = useMemo(() => {
    const totalBoxes = exCargoItems.reduce((s, i) => s + (Number(i.boxCount) || 0), 0);
    const totalWeightKg = roundCurrency(
      exCargoItems.reduce((s, i) => s + (Number(i.totalWeightKg) || 0), 0)
    );
    const totalCargoCost = roundCurrency(
      exCargoItems.reduce((s, i) => s + (Number(i.cargoCost) || 0), 0)
    );
    const freight = Math.max(0, parseFloat(exFreight) || 0);
    const packing = Math.max(0, parseFloat(exPackingCost) || 0);
    const labour = Math.max(0, parseFloat(exLabourCost) || 0);
    const customs = Math.max(0, parseFloat(exCustomsCost) || 0);
    const other = Math.max(0, parseFloat(exOtherExpenses) || 0);
    const totalExpenses = roundCurrency(freight + packing + labour + customs + other);
    const totalLandedCost = roundCurrency(totalCargoCost + totalExpenses);
    const landedCostPerKg = totalWeightKg > 0 ? roundCurrency(totalLandedCost / totalWeightKg) : 0;

    const netExportRealization = editingLinkedBuyerBill
      ? roundCurrency(editingLinkedBuyerBill.netAmount)
      : roundCurrency(editingExportLoad?.netExportRealization || 0);
    const netProfitLoss = roundCurrency(netExportRealization - totalLandedCost);

    return {
      totalBoxes,
      totalWeightKg,
      totalCargoCost,
      freight,
      packing,
      labour,
      customs,
      other,
      totalExpenses,
      totalLandedCost,
      landedCostPerKg,
      netExportRealization,
      netProfitLoss,
    };
  }, [
    exCargoItems,
    exFreight,
    exPackingCost,
    exLabourCost,
    exCustomsCost,
    exOtherExpenses,
    editingLinkedBuyerBill,
    editingExportLoad,
  ]);

  const resetExportForm = () => {
    setEditingExportId(null);
    setExLoadNumber(generateNextLoadNumber());
    setExDispatchDate(getTodayISO());
    setExVehicleNumber('');
    setExDriverName('');
    setExDriverMobile('');
    setExDestination('');
    setExStatus('Loading');
    setExCargoItems([]);
    setExFreight('0');
    setExPackingCost('0');
    setExLabourCost('0');
    setExCustomsCost('0');
    setExOtherExpenses('0');
    setExNotes('');
  };

  const handleLoadExportForEdit = (load: OwnVehicleExport) => {
    setActiveTab('exports');
    setEditingExportId(load.id);
    setExLoadNumber(load.loadNumber);
    setExDispatchDate(load.dispatchDate);
    setExVehicleNumber(load.vehicleNumber);
    setExDriverName(load.driverName || '');
    setExDriverMobile(load.driverMobile || '');
    setExDestination(load.destinationMarket);
    setExStatus(load.status);
    setExCargoItems(load.cargoItems.map((c) => ({ ...c })));
    setExFreight(String(load.vehicleFreight || 0));
    setExPackingCost(String(load.packingAndBoxesCost || 0));
    setExLabourCost(String(load.loadingAndLabourCost || 0));
    setExCustomsCost(String(load.exportAndCustomsCost || 0));
    setExOtherExpenses(String(load.otherExpenses || 0));
    setExNotes(load.notes || '');
    setErrorMsg('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const persistExportLoad = async (openInBuyerBill: boolean) => {
    setErrorMsg('');
    if (!exVehicleNumber.trim() || !exDestination.trim()) {
      setErrorMsg('Own Vehicle Number and Destination Market are required.');
      return;
    }
    if (exCargoItems.length === 0) {
      setErrorMsg('Add at least one mango cargo item (pull from a Mandi Purchase or add Yard Stock).');
      return;
    }

    setIsSaving(true);
    try {
      const existing = editingExportId
        ? ownVehicleExports.find((l) => l.id === editingExportId)
        : undefined;
      const linkedBill = existing?.linkedBuyerBillId
        ? buyerBillById.get(existing.linkedBuyerBillId)
        : undefined;
      const nowIso = new Date().toISOString();

      const grossSale = linkedBill
        ? roundCurrency(linkedBill.subTotal)
        : roundCurrency(existing?.grossExportSale || 0);
      const destDeductions = linkedBill
        ? roundCurrency(linkedBill.rcDeduction || 0)
        : roundCurrency(existing?.destinationDeductions || 0);
      const netRealized = linkedBill
        ? roundCurrency(linkedBill.netAmount)
        : roundCurrency(existing?.netExportRealization || 0);
      const received = linkedBill
        ? roundCurrency(linkedBill.cashPaid)
        : roundCurrency(existing?.receivedAmount || 0);
      const balanceRec = linkedBill
        ? roundCurrency(linkedBill.balanceDue)
        : roundCurrency(existing?.balanceReceivable || 0);

      const loadDoc: OwnVehicleExport = {
        id: existing ? existing.id : `EXP-${Date.now()}`,
        loadNumber: exLoadNumber.trim() || generateNextLoadNumber(),
        dispatchDate: exDispatchDate || getTodayISO(),
        vehicleNumber: exVehicleNumber.trim().toUpperCase(),
        driverName: exDriverName.trim(),
        driverMobile: exDriverMobile.trim(),
        destinationMarket: exDestination.trim(),
        ...(linkedBill
          ? {
              exportBuyerId: linkedBill.buyerId,
              exportBuyerCode: linkedBill.buyerCode,
              exportBuyerName: linkedBill.buyerName,
              linkedBuyerBillId: linkedBill.id,
              linkedBuyerInvoiceNumber: linkedBill.invoiceNumber,
            }
          : existing?.exportBuyerId
          ? {
              exportBuyerId: existing.exportBuyerId,
              exportBuyerCode: existing.exportBuyerCode,
              exportBuyerName: existing.exportBuyerName,
            }
          : {
              exportBuyerName: exDestination.trim(),
            }),
        postToExportBuyerLedger: false,
        cargoItems: exCargoItems,
        totalBoxes: exTotals.totalBoxes,
        totalWeightKg: exTotals.totalWeightKg,
        totalCargoCost: exTotals.totalCargoCost,
        vehicleFreight: exTotals.freight,
        packingAndBoxesCost: exTotals.packing,
        loadingAndLabourCost: exTotals.labour,
        exportAndCustomsCost: exTotals.customs,
        otherExpenses: exTotals.other,
        totalExpenses: exTotals.totalExpenses,
        totalLandedCost: exTotals.totalLandedCost,
        grossExportSale: grossSale,
        destinationDeductions: destDeductions,
        netExportRealization: netRealized,
        receivedAmount: received,
        balanceReceivable: balanceRec,
        netProfitLoss: roundCurrency(netRealized - exTotals.totalLandedCost),
        status: exStatus,
        ...(exNotes.trim() ? { notes: exNotes.trim() } : {}),
        seasonId: existing
          ? existing.seasonId
          : selectedSeasonId === 'ALL'
          ? 'SEASON-2026'
          : selectedSeasonId,
        createdBy: existing?.createdBy || currentUser?.name || 'MST Staff',
        createdAt: existing?.createdAt || nowIso,
        updatedAt: nowIso,
      };

      await saveOwnVehicleExport(loadDoc, Boolean(existing));
      resetExportForm();

      if (openInBuyerBill) {
        setExportLoadForBuyerBill(loadDoc);
        if (onNavigate) {
          onNavigate('buyer_billing');
        }
      } else {
        setBannerMsg(
          `${existing ? 'Updated' : 'Saved'} Own Vehicle Export Load ${loadDoc.loadNumber} (${loadDoc.vehicleNumber} → ${loadDoc.destinationMarket}).`
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save Own Vehicle Export Load.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveExportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistExportLoad(false);
  };

  const handleOpenLoadInBuyerBill = (load: OwnVehicleExport) => {
    setExportLoadForBuyerBill(load);
    if (onNavigate) {
      onNavigate('buyer_billing');
    }
  };

  const filteredExports = useMemo(() => {
    const q = exSearch.trim().toLowerCase();
    return ownVehicleExports.filter((l) => {
      if (!q) return true;
      return (
        l.loadNumber.toLowerCase().includes(q) ||
        l.vehicleNumber.toLowerCase().includes(q) ||
        l.destinationMarket.toLowerCase().includes(q) ||
        l.exportBuyerName.toLowerCase().includes(q) ||
        (l.linkedBuyerInvoiceNumber && l.linkedBuyerInvoiceNumber.toLowerCase().includes(q)) ||
        l.cargoItems.some((c) => c.variety.toLowerCase().includes(q) || c.sourceRef.toLowerCase().includes(q))
      );
    });
  }, [ownVehicleExports, exSearch]);

  const exportRegisterSummary = useMemo(() => {
    const loadCount = filteredExports.length;
    const exportedKg = roundCurrency(
      filteredExports.reduce((s, l) => s + (Number(l.totalWeightKg) || 0), 0)
    );
    const totalLanded = roundCurrency(
      filteredExports.reduce((s, l) => s + (Number(l.totalLandedCost) || 0), 0)
    );
    const totalRealized = roundCurrency(
      filteredExports.reduce((s, l) => {
        const linked = l.linkedBuyerBillId ? buyerBillById.get(l.linkedBuyerBillId) : undefined;
        return s + (linked ? Number(linked.netAmount) || 0 : Number(l.netExportRealization) || 0);
      }, 0)
    );
    const totalPnl = roundCurrency(totalRealized - totalLanded);
    return { loadCount, exportedKg, totalLanded, totalRealized, totalPnl };
  }, [filteredExports, buyerBillById]);

  return (
    <div className="space-y-6">
      {/* Header & Workspace Switcher */}
      <div className="bg-white rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#102b24] text-amber-300 flex items-center justify-center shrink-0">
            <Globe className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-slate-100">
              Other Mandi Purchases (For Export Only) &amp; Own Vehicle Assembly
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Buy mangoes from other mandis strictly for exporting, combine My Mandi’s farmers’ mangoes and Other Mandis’ stock onto your own vehicle, and issue exporting bills in Buyer Bill only.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => {
              setActiveTab('purchases');
              setErrorMsg('');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'purchases'
                ? 'bg-[#102b24] text-amber-300 shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
            }`}
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span>Buy From Other Mandis · Export Only ({mandiPurchases.length})</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('exports');
              setErrorMsg('');
            }}
            className={`px-3.5 py-2 rounded-lg text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors ${
              activeTab === 'exports'
                ? 'bg-[#102b24] text-amber-300 shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-slate-700'
            }`}
          >
            <Truck className="w-3.5 h-3.5" />
            <span>Own Vehicle &amp; Export Loads ({ownVehicleExports.length})</span>
          </button>
        </div>
      </div>

      {/* Feedback Banners */}
      {bannerMsg && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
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

      {errorMsg && (
        <div className="px-4 py-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-900 dark:text-red-200 flex items-center justify-between font-semibold">
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-red-700 dark:text-red-300 font-bold hover:underline cursor-pointer"
          >
            Close
          </button>
        </div>
      )}

      {/* =====================================================================
          TAB 1: BUY FROM OTHER MANDIS (Unified Buyer Billing Format)
         ===================================================================== */}
      {activeTab === 'purchases' && (
        <div className="space-y-6">
          <BuyerBillingView initialMode="buy_mandi" hideModeSwitch />

          {/* Mandi Purchases Register KPI & Table */}
          <div className="bg-white rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Partner Mandi Purchases Register ({purchaseRegisterSummary.count})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {formatNumberIN(purchaseRegisterSummary.totalKg, 1)} KG Purchased · Total Cost{' '}
                  {formatINR(purchaseRegisterSummary.totalCost, false)} · Unpaid Added to Ledgers{' '}
                  {formatINR(purchaseRegisterSummary.totalBalance, false)}
                </p>
              </div>

              <div className="relative w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={mpSearch}
                  onChange={(e) => setMpSearch(e.target.value)}
                  placeholder="Search purchase no, mandi, variety..."
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                    <th className="py-3 px-4">Voucher &amp; Date</th>
                    <th className="py-3 px-4">Partner Mandi</th>
                    <th className="py-3 px-4">Varieties &amp; Weight</th>
                    <th className="py-3 px-4">Export Load</th>
                    <th className="py-3 px-4 text-right">Net Cost</th>
                    <th className="py-3 px-4 text-right">Spot Paid / Bal.</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70">
                  {filteredPurchases.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-500 dark:text-slate-400">
                        No partner mandi purchases recorded yet in this season.
                      </td>
                    </tr>
                  ) : (
                    filteredPurchases.map((p) => (
                      <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-4">
                          <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                            {p.purchaseNumber}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">{p.date}</div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {p.supplierName}{' '}
                            <span className="font-mono text-[11px] text-slate-500">({p.supplierCode})</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.supplierLocation}
                            {p.vehicleNumber ? ` · ${p.vehicleNumber}` : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="text-slate-800 dark:text-slate-200 font-medium">
                            {p.items.map((it) => `${it.variety} (${formatNumberIN(it.totalWeightKg, 0)}kg @ ₹${it.ratePerKg})`).join(', ')}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500">
                            Loose Bulk · {formatNumberIN(p.totalWeightKg, 1)} KG
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          {p.linkedExportLoadNumber ? (
                            <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-mono text-[11px] font-bold">
                              {p.linkedExportLoadNumber}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab('exports');
                                handlePullMandiPurchaseIntoLoad(p);
                              }}
                              className="text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                            >
                              + Load into Vehicle
                            </button>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                          {formatINR(p.netPurchaseAmount, false)}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">
                          <div className="text-emerald-700 dark:text-emerald-400 font-semibold">
                            Paid {formatINR(p.paidAmount, false)}
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {p.paymentStatus} · Bal {formatINR(p.balancePayable, false)}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setPreviewPurchase(p)}
                              title="View / Print Purchase Bill"
                              className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                            >
                              <Printer className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletePurchaseTarget(p)}
                              title="Delete Mandi Purchase"
                              className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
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
        </div>
      )}

      {/* =====================================================================
          TAB 2: OWN VEHICLE & EXPORT LOADS
         ===================================================================== */}
      {activeTab === 'exports' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveExportSubmit}
            className="bg-white rounded-2xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-700/80">
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  {editingExportId
                    ? `Edit Own Vehicle Export Load (${exLoadNumber})`
                    : 'Assemble & Dispatch Own Vehicle Export Load (ಸ್ವಂತ ವಾಹನ ಮತ್ತು ರಫ್ತು ಲೋಡ್)'}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Combine My Mandi’s farmers’ mangoes (Toll / Gate Lots) and/or Other Mandi purchases onto your own vehicle, track trip freight &amp; packing costs, and monitor export net profit.
                </p>
              </div>
              {editingExportId && (
                <button
                  type="button"
                  onClick={resetExportForm}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg cursor-pointer"
                >
                  Cancel Edit
                </button>
              )}
            </div>

            {/* Vehicle & Route Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Load Number
                </label>
                <input
                  type="text"
                  required
                  value={exLoadNumber}
                  onChange={(e) => setExLoadNumber(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Dispatch Date *
                </label>
                <input
                  type="date"
                  required
                  value={exDispatchDate}
                  onChange={(e) => setExDispatchDate(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Own Vehicle / Container No. *
                </label>
                <input
                  type="text"
                  required
                  value={exVehicleNumber}
                  onChange={(e) => setExVehicleNumber(e.target.value)}
                  placeholder="e.g. KA-07-A-1088"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold uppercase bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Trip Status
                </label>
                <select
                  value={exStatus}
                  onChange={(e) => setExStatus(e.target.value as OwnVehicleExport['status'])}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <option value="Loading">Loading</option>
                  <option value="In Transit">In Transit</option>
                  <option value="Sold / Realized">Sold / Realized</option>
                  <option value="Closed">Closed</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Destination Port / Market *
                </label>
                <input
                  type="text"
                  required
                  value={exDestination}
                  onChange={(e) => setExDestination(e.target.value)}
                  placeholder="e.g. Dubai Port / Nhava Sheva / Delhi Azadpur"
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Driver Name &amp; Mobile
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="text"
                    value={exDriverName}
                    onChange={(e) => setExDriverName(e.target.value)}
                    placeholder="Driver name"
                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                  <input
                    type="text"
                    value={exDriverMobile}
                    onChange={(e) => setExDriverMobile(e.target.value)}
                    placeholder="Mobile"
                    className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Trip / Export Notes
                </label>
                <input
                  type="text"
                  value={exNotes}
                  onChange={(e) => setExNotes(e.target.value)}
                  placeholder="Cold storage, Phyto certificate ref, export container seal #, etc."
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* Pull My Mandi Mangoes (Farmers / Toll / Gate Lots) + Other Mandi Purchases */}
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
              {/* Source 1: My Mandi Mangoes */}
              <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-200 dark:border-emerald-800/50 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>
                      My Mandi Mangoes Ready for Export ({pullableMyMandiTolls.length} Toll · {pullableArrivedLots.length} Gate Lots)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddYardStockRow}
                    className="px-2.5 py-1 bg-[#102b24] hover:bg-emerald-900 text-amber-300 text-[11px] font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Manual Yard Stock Row</span>
                  </button>
                </div>

                {pullableMyMandiTolls.length === 0 && pullableArrivedLots.length === 0 ? (
                  <p className="text-[11px] text-emerald-900/80 dark:text-emerald-300/80">
                    No unbilled My Mandi Toll weighments or Arrived Gate Lots waiting. Weigh farmer lots in Toll Section or add a manual Yard Stock row.
                  </p>
                ) : (
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {pullableMyMandiTolls.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pullableMyMandiTolls.map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => handlePullTollEntryIntoLoad(t)}
                            className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50 border border-emerald-300 dark:border-emerald-700 text-left text-[11px] cursor-pointer transition-colors"
                          >
                            <span className="font-mono font-bold text-emerald-900 dark:text-emerald-300">
                              + Toll Lot #{t.lotNumber}
                            </span>{' '}
                            <span className="text-slate-700 dark:text-slate-300">
                              · {t.farmerName} · {t.variety} ({formatNumberIN(t.quantityKg, 0)} KG @ ₹{t.referenceRatePerKg})
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                    {pullableArrivedLots.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1 border-t border-emerald-200/70 dark:border-emerald-800/40">
                        {pullableArrivedLots.map((lot) => (
                          <button
                            key={lot.id}
                            type="button"
                            onClick={() => handlePullInwardLotIntoLoad(lot)}
                            className="px-2.5 py-1 rounded-lg bg-white/90 dark:bg-slate-900 hover:bg-emerald-100/70 dark:hover:bg-emerald-900/50 border border-emerald-200 dark:border-emerald-800 text-left text-[11px] cursor-pointer transition-colors"
                          >
                            <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              + Gate Lot #{lot.lotNumber}
                            </span>{' '}
                            <span className="text-slate-600 dark:text-slate-300">
                              · {lot.farmerName} · {lot.variety} ({formatNumberIN(lot.totalWeightKg, 0)} KG)
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Source 2: Other Mandi Purchases */}
              <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200 dark:border-amber-800/50 space-y-2.5">
                <div className="text-xs font-extrabold text-amber-950 dark:text-amber-200 flex items-center gap-1.5">
                  <ShoppingBag className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  <span>
                    Other Mandi Purchases Ready for Export ({pullablePurchases.length})
                  </span>
                </div>

                {pullablePurchases.length === 0 ? (
                  <p className="text-[11px] text-amber-900/80 dark:text-amber-300/80">
                    No unloaded Other Mandi purchases waiting. Record a purchase in Tab 1 (Buy From Other Mandis) if needed.
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {pullablePurchases.map((mp) => (
                      <button
                        key={mp.id}
                        type="button"
                        onClick={() => handlePullMandiPurchaseIntoLoad(mp)}
                        className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 hover:bg-amber-100/70 dark:hover:bg-amber-950/50 border border-amber-300 dark:border-amber-700 text-left text-[11px] cursor-pointer transition-colors"
                      >
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          + {mp.purchaseNumber}
                        </span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          · {mp.supplierName} ({formatNumberIN(mp.totalWeightKg, 0)} KG ·{' '}
                          {formatINR(mp.netPurchaseAmount, false)})
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Cargo Items Loaded Table */}
            <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3">Reference / Farmer or Mandi Lot</th>
                    <th className="py-2.5 px-3">Variety</th>
                    <th className="py-2.5 px-3 text-right">Boxes</th>
                    <th className="py-2.5 px-3 text-right">Weight (KG)</th>
                    <th className="py-2.5 px-3 text-right">Cost / KG (₹)</th>
                    <th className="py-2.5 px-3 text-right">Cargo Cost (₹)</th>
                    <th className="py-2.5 px-3 text-center">Del</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70">
                  {exCargoItems.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-6 text-center text-slate-500 dark:text-slate-400">
                        Pull My Mandi farmer lots and/or Other Mandi purchases above (or click &quot;Add Manual Yard Stock Row&quot;) to assemble your export vehicle cargo.
                      </td>
                    </tr>
                  ) : (
                    exCargoItems.map((c, idx) => (
                      <tr key={c.id}>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              c.sourceType === 'mandi_purchase'
                                ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                                : c.sourceType === 'my_mandi_toll'
                                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                                : 'bg-sky-100 dark:bg-sky-950/60 text-sky-800 dark:text-sky-300'
                            }`}
                          >
                            {c.sourceType === 'mandi_purchase'
                              ? 'Other Mandi'
                              : c.sourceType === 'my_mandi_toll'
                              ? 'My Mandi (Toll)'
                              : 'My Mandi / Yard'}
                          </span>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="text"
                            value={c.sourceRef}
                            onChange={(e) => handleUpdateCargoRow(idx, { sourceRef: e.target.value })}
                            className="w-full min-w-[160px] px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <select
                            value={c.variety}
                            onChange={(e) => handleUpdateCargoRow(idx, { variety: e.target.value })}
                            className="px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          >
                            {varieties.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="0"
                            value={c.boxCount || ''}
                            onChange={(e) =>
                              handleUpdateCargoRow(idx, { boxCount: parseInt(e.target.value, 10) || 0 })
                            }
                            className="w-16 ml-auto block text-right px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={c.totalWeightKg || ''}
                            onChange={(e) =>
                              handleUpdateCargoRow(idx, {
                                totalWeightKg: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-20 ml-auto block text-right px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg font-mono font-bold bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-2 px-3">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={c.costRatePerKg || ''}
                            onChange={(e) =>
                              handleUpdateCargoRow(idx, {
                                costRatePerKg: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-20 ml-auto block text-right px-2 py-1 border border-slate-300 dark:border-slate-700 rounded-lg font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-bold text-slate-900 dark:text-slate-100">
                          {formatINR(c.cargoCost, false)}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              setExCargoItems((prev) => prev.filter((_, i) => i !== idx))
                            }
                            className="p-1 text-red-600 hover:bg-red-50 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {exCargoItems.length > 0 && (
                  <tfoot>
                    <tr className="bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-700 font-bold text-slate-900 dark:text-slate-100">
                      <td colSpan={3} className="py-2.5 px-3">
                        Cargo Totals ({exCargoItems.length} Lot Rows)
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono">{exTotals.totalBoxes} B</td>
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatNumberIN(exTotals.totalWeightKg, 1)} KG
                      </td>
                      <td />
                      <td className="py-2.5 px-3 text-right font-mono">
                        {formatINR(exTotals.totalCargoCost, false)}
                      </td>
                      <td />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {/* Expenses & Live Landed Cost + Buyer Bill Link */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2">
              <div className="lg:col-span-7 space-y-4">
                <div>
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 mb-2">
                    Own Vehicle, Export Packaging &amp; Port / Customs Expenses
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Vehicle Freight (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={exFreight}
                        onChange={(e) => setExFreight(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Boxes / Packing (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={exPackingCost}
                        onChange={(e) => setExPackingCost(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Loading / Labour (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={exLabourCost}
                        onChange={(e) => setExLabourCost(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Customs / Border (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={exCustomsCost}
                        onChange={(e) => setExCustomsCost(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Other Exp. (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        value={exOtherExpenses}
                        onChange={(e) => setExOtherExpenses(e.target.value)}
                        className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-700/80 space-y-2">
                  <div className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
                    <span>Exporting Bill Rule (Buyer Bill Only)</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Combine My Mandi’s farmers’ mangoes and Other Mandis’ purchased mangoes onto your Own Vehicle here. When ready to bill the export buyer, click{' '}
                    <strong>Save &amp; Create Buyer Bill</strong> so the official exporting invoice is issued in{' '}
                    <strong>Buyer Cash &amp; Credit Invoices</strong> only.
                  </p>
                  {editingLinkedBuyerBill && (
                    <div className="mt-2 pt-2 border-t border-slate-200 dark:border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-mono font-bold text-emerald-800 dark:text-emerald-300">
                          Linked Buyer Bill: {editingLinkedBuyerBill.invoiceNumber}
                        </span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          · {editingLinkedBuyerBill.buyerName} · Net {formatINR(editingLinkedBuyerBill.netAmount, false)}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setPreviewBuyerInvoice(editingLinkedBuyerBill)}
                        className="px-2.5 py-1 bg-[#102b24] text-amber-300 text-[11px] font-bold rounded-lg inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>View / Print Buyer Bill</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Live Vehicle Landed Cost & Export Profit Summary */}
              <div className="lg:col-span-5 rounded-xl bg-slate-900 text-white p-5 flex flex-col justify-between space-y-4">
                <div className="space-y-2 font-mono text-xs">
                  <div className="text-amber-300 font-sans font-extrabold border-b border-slate-700 pb-2">
                    Own Vehicle Landed Cost &amp; Trip P&amp;L
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Mango Cargo Cost ({formatNumberIN(exTotals.totalWeightKg, 1)} KG):</span>
                    <span>{formatINR(exTotals.totalCargoCost, false)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Total Vehicle &amp; Export Expenses:</span>
                    <span>+ {formatINR(exTotals.totalExpenses, false)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-white border-t border-slate-800 pt-1.5">
                    <span>Total Landed Cost (₹{formatNumberIN(exTotals.landedCostPerKg, 2)}/kg):</span>
                    <span>{formatINR(exTotals.totalLandedCost, false)}</span>
                  </div>

                  {editingLinkedBuyerBill ? (
                    <>
                      <div className="flex justify-between text-sky-300 pt-1">
                        <span>Buyer Bill ({editingLinkedBuyerBill.invoiceNumber}):</span>
                        <span>{formatINR(exTotals.netExportRealization, false)}</span>
                      </div>
                      <div className="flex justify-between text-slate-400 text-[11px]">
                        <span>Buyer Bill Balance Due:</span>
                        <span>{formatINR(editingLinkedBuyerBill.balanceDue, false)}</span>
                      </div>
                      <div className="border-t border-slate-700 pt-2 flex justify-between items-baseline text-sm">
                        <span className="font-sans font-extrabold text-slate-200">
                          Net Export Profit / (Loss):
                        </span>
                        <span
                          className={`text-lg font-black ${
                            exTotals.netProfitLoss >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {exTotals.netProfitLoss < 0 ? '-' : ''}
                          {formatINR(Math.abs(exTotals.netProfitLoss), false)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="pt-2 border-t border-slate-800 text-[11px] font-sans text-slate-400">
                      Not billed yet. Save &amp; Create Export Buyer Bill to calculate final Export Net Profit.
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="submit"
                    disabled={isSaving}
                    className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white font-bold text-xs rounded-xl cursor-pointer transition-colors"
                  >
                    {isSaving
                      ? 'Saving...'
                      : editingExportId
                      ? 'Update Vehicle Load'
                      : 'Save Vehicle Load'}
                  </button>

                  {!editingLinkedBuyerBill && (
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => persistExportLoad(true)}
                      className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-extrabold text-xs rounded-xl flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      <span>Save &amp; Create Buyer Bill</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </div>
          </form>

          {/* Own Vehicle Export Register KPI + Table */}
          <div className="bg-white rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Own Vehicle &amp; Export Dispatch Register ({exportRegisterSummary.loadCount} Loads)
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                  {formatNumberIN(exportRegisterSummary.exportedKg, 1)} KG · Landed Cost{' '}
                  {formatINR(exportRegisterSummary.totalLanded, false)} · Realized{' '}
                  {formatINR(exportRegisterSummary.totalRealized, false)} · Net P&amp;L{' '}
                  <span
                    className={`font-bold ${
                      exportRegisterSummary.totalPnl >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {exportRegisterSummary.totalPnl < 0 ? '-' : ''}
                    {formatINR(Math.abs(exportRegisterSummary.totalPnl), false)}
                  </span>
                </p>
              </div>

              <div className="relative w-72">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={exSearch}
                  onChange={(e) => setExSearch(e.target.value)}
                  placeholder="Search load no, vehicle, destination..."
                  className="w-full pl-9 pr-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                    <th className="py-3 px-4">Load &amp; Vehicle</th>
                    <th className="py-3 px-4">Destination &amp; Buyer Bill</th>
                    <th className="py-3 px-4">Cargo Summary</th>
                    <th className="py-3 px-4 text-right">Landed Cost</th>
                    <th className="py-3 px-4 text-right">Buyer Bill / Recd</th>
                    <th className="py-3 px-4 text-right">Net P&amp;L</th>
                    <th className="py-3 px-4 text-center">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70">
                  {filteredExports.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                        No Own Vehicle export loads recorded yet in this season.
                      </td>
                    </tr>
                  ) : (
                    filteredExports.map((load) => {
                      const linkedBill = load.linkedBuyerBillId
                        ? buyerBillById.get(load.linkedBuyerBillId)
                        : undefined;
                      const realizedAmt = linkedBill
                        ? linkedBill.netAmount
                        : load.netExportRealization || 0;
                      const recdAmt = linkedBill ? linkedBill.cashPaid : load.receivedAmount || 0;
                      const pnlVal = roundCurrency(realizedAmt - (load.totalLandedCost || 0));
                      const pnlPos = pnlVal >= 0;
                      return (
                        <tr key={load.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                          <td className="py-3 px-4">
                            <div className="font-mono font-bold text-slate-900 dark:text-slate-100">
                              {load.loadNumber}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {load.dispatchDate} · {load.vehicleNumber}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {load.destinationMarket}
                            </div>
                            {linkedBill ? (
                              <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                                <span className="font-mono">{linkedBill.invoiceNumber}</span> · {linkedBill.buyerName}
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleOpenLoadInBuyerBill(load)}
                                className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer"
                              >
                                <span>Create Export Buyer Bill</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-800 dark:text-slate-200">
                              {load.cargoItems.length} Lot(s) ·{' '}
                              {Array.from(new Set(load.cargoItems.map((c) => c.variety))).join(', ')}
                            </div>
                            <div className="text-[11px] font-mono text-slate-500">
                              {load.totalBoxes} Crates · {formatNumberIN(load.totalWeightKg, 1)} KG
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono">
                            <div className="font-bold text-slate-900 dark:text-slate-100">
                              {formatINR(load.totalLandedCost, false)}
                            </div>
                            <div className="text-[11px] text-slate-500">
                              Exp: {formatINR(load.totalExpenses, false)}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono">
                            {linkedBill || realizedAmt > 0 ? (
                              <>
                                <div className="font-bold text-slate-900 dark:text-slate-100">
                                  {formatINR(realizedAmt, false)}
                                </div>
                                <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                                  Recd {formatINR(recdAmt, false)}
                                </div>
                              </>
                            ) : (
                              <span className="text-[11px] font-sans text-slate-400">
                                Pending Buyer Bill
                              </span>
                            )}
                          </td>
                          <td
                            className={`py-3 px-4 text-right font-mono font-black ${
                              linkedBill || realizedAmt > 0
                                ? pnlPos
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-red-700 dark:text-red-400'
                                : 'text-slate-400'
                            }`}
                          >
                            {linkedBill || realizedAmt > 0 ? (
                              <span className="inline-flex items-center gap-0.5">
                                {pnlPos ? (
                                  <TrendingUp className="w-3.5 h-3.5" />
                                ) : (
                                  <TrendingDown className="w-3.5 h-3.5" />
                                )}
                                {pnlVal < 0 ? '-' : ''}
                                {formatINR(Math.abs(pnlVal), false)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className="py-3 px-4 text-center">
                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px] font-bold">
                              {load.status}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {linkedBill ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewBuyerInvoice(linkedBill)}
                                  title={`Print Buyer Bill ${linkedBill.invoiceNumber}`}
                                  className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                                >
                                  <Printer className="w-4 h-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleOpenLoadInBuyerBill(load)}
                                  title="Create Export Bill in Buyer Bill"
                                  className="px-2 py-1 bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 text-amber-900 dark:text-amber-300 text-[11px] font-bold rounded-md cursor-pointer"
                                >
                                  Buyer Bill
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleLoadExportForEdit(load)}
                                title="Edit Own Vehicle Export Load"
                                className="p-1.5 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 rounded-md cursor-pointer"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteExportTarget(load)}
                                title="Delete Export Load"
                                className="p-1.5 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md cursor-pointer"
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
        </div>
      )}

      {/* =====================================================================
          MODAL: PRINTABLE MANDI PURCHASE BILL (PhysicalInvoiceModal)
         ===================================================================== */}
      {previewPurchase && (
        <PhysicalInvoiceModal
          billType="mandi_purchase"
          bills={[previewPurchase]}
          onClose={() => setPreviewPurchase(null)}
        />
      )}

      {/* =====================================================================
          MODAL: PRINTABLE EXPORT BUYER BILL (PhysicalInvoiceModal - Buyer Bill Only)
         ===================================================================== */}
      {previewBuyerInvoice && (
        <PhysicalInvoiceModal
          billType="buyer"
          bills={[previewBuyerInvoice]}
          onClose={() => setPreviewBuyerInvoice(null)}
        />
      )}

      {/* Delete Purchase Confirmation Modal */}
      {deletePurchaseTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Delete Mandi Purchase {deletePurchaseTarget.purchaseNumber}?</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will permanently remove the purchase voucher ({formatINR(deletePurchaseTarget.netPurchaseAmount)}) and automatically reverse its ledger entries on{' '}
              <strong>{deletePurchaseTarget.supplierName}</strong>&apos;s account.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeletePurchaseTarget(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteMandiPurchase(deletePurchaseTarget.id);
                  setBannerMsg(`Deleted Mandi Purchase ${deletePurchaseTarget.purchaseNumber} and reversed its ledger postings.`);
                  setDeletePurchaseTarget(null);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Yes, Delete Purchase
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Export Load Confirmation Modal */}
      {deleteExportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-red-700 font-bold text-sm">
              <AlertTriangle className="w-5 h-5" />
              <span>Delete Own Vehicle Export Load {deleteExportTarget.loadNumber}?</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This will delete the export manifest ({deleteExportTarget.vehicleNumber} → {deleteExportTarget.destinationMarket}), unlink pulled Mandi Purchases so they can be reloaded, and reverse any posted export buyer invoice.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteExportTarget(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-bold rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await deleteOwnVehicleExport(deleteExportTarget.id);
                  setBannerMsg(`Deleted Own Vehicle Export Load ${deleteExportTarget.loadNumber}.`);
                  setDeleteExportTarget(null);
                }}
                className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Yes, Delete Export Load
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
