import React, { useState, useMemo, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  Truck,
  Download,
  ShoppingBag,
  Globe,
  Package,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import {
  BuyerBill,
  BuyerBillItem,
  MandiPurchase,
  MandiPurchaseItem,
  OwnVehicleExport,
  PartnerRole,
} from '../types';
import {
  getTodayISO,
  formatINR,
  formatNumberIN,
  amountToIndianWords,
  isWastageVariety,
} from '../utils/formatters';
import { PhysicalInvoiceModal } from './PhysicalInvoiceModal';

interface EditableBuyerBillItem extends BuyerBillItem {
  tollId?: string;
  fromExportLoadId?: string;
  inwardGrossKg?: number;
  inwardTareKg?: number;
}

export interface BuyerBillingViewProps {
  initialMode?: 'sell' | 'buy_mandi';
  hideModeSwitch?: boolean;
}

export const BuyerBillingView: React.FC<BuyerBillingViewProps> = ({
  initialMode = 'sell',
  hideModeSwitch = false,
}) => {
  const {
    buyers,
    buyerBills,
    mandiPurchases,
    ownVehicleExports,
    transactions,
    tollEntries,
    selectedSeasonId,
    currentUser,
    varieties,
    addMangoVariety,
    saveBuyer,
    saveBuyerBill,
    saveMandiPurchase,
    tollEntriesForBuyerBill,
    setTollEntriesForBuyerBill,
    exportLoadForBuyerBill,
    setExportLoadForBuyerBill,
  } = useMandi();

  const [billingModeType, setBillingModeType] = useState<'sell' | 'buy_mandi'>(initialMode);
  const [sellPurpose, setSellPurpose] = useState<'mandi_dispatch' | 'export_sale'>('mandi_dispatch');
  const [selectedExportLoadId, setSelectedExportLoadId] = useState<string>('');
  const isMandiBuyMode = billingModeType === 'buy_mandi';
  const isExportSaleMode = !isMandiBuyMode && sellPurpose === 'export_sale';

  useEffect(() => {
    setBillingModeType(initialMode);
  }, [initialMode]);

  const [invoiceDate, setInvoiceDate] = useState<string>(getTodayISO());
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>('');
  const [buyerCode, setBuyerCode] = useState<string>('');
  const [buyerName, setBuyerName] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [mobile, setMobile] = useState<string>('');
  const [vehicleNumber, setVehicleNumber] = useState<string>('');
  const [driverName, setDriverName] = useState<string>('');
  const [driverMobile, setDriverMobile] = useState<string>('');
  const [gatePassNumber, setGatePassNumber] = useState<string>('');
  const [ewayBillNumber, setEwayBillNumber] = useState<string>('');

  // Buyer vs Mandi separation options
  const [includeNonMandiBuyers, setIncludeNonMandiBuyers] = useState<boolean>(false);
  const [newPartyHasMandi, setNewPartyHasMandi] = useState<boolean>(false);

  // Charges, APMC Cess & 2% RC Deduction (manually entered, never pre-filled)
  const [loadingCharge, setLoadingCharge] = useState<string>('');
  const [apmcCessAmount, setApmcCessAmount] = useState<string>('');
  const [otherCharges, setOtherCharges] = useState<string>('');
  const [rcApplicable, setRcApplicable] = useState<boolean>(false);
  const [cashPaid, setCashPaid] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'NEFT' | 'Credit'>('Credit');
  const [markGivenOnSave, setMarkGivenOnSave] = useState<boolean>(true);

  const [newVarietyInput, setNewVarietyInput] = useState<string>('');
  const [showAddVariety, setShowAddVariety] = useState<boolean>(false);

  const [items, setItems] = useState<EditableBuyerBillItem[]>([
    {
      id: 'B-ITEM-1',
      variety: varieties[0] || 'Totapuri',
      lotRef: '',
      billingMode: initialMode === 'buy_mandi' ? 'weight' : 'boxes',
      crateWeightMethod: 'fixed_per_crate',
      boxCount: 0,
      weightPerBoxKg: 0,
      totalWeightKg: 0,
      rate: 0,
      rateUnit: 'kg',
      enteredRate: 0,
      amount: 0,
    },
  ]);

  const [previewDoc, setPreviewDoc] = useState<BuyerBill | MandiPurchase | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [linkedTollIds, setLinkedTollIds] = useState<string[]>([]);

  // Live Net Ledger balance map for buyers / partner mandis (Debit - Credit)
  const buyerNetBalanceMap = useMemo(() => {
    const map = new Map<string, number>();
    buyers.forEach((b) => map.set(b.id, 0));
    transactions.forEach((tx) => {
      if (tx.partyType !== 'buyer') return;
      map.set(
        tx.partyId,
        Math.round(((map.get(tx.partyId) || 0) + (Number(tx.debit) || 0) - (Number(tx.credit) || 0)) * 100) /
          100
      );
    });
    return map;
  }, [buyers, transactions]);

  const mandiOnlyAccounts = useMemo(
    () =>
      buyers.filter(
        (b) => b.partnerRole === 'both' || b.partnerRole === 'mandi_supplier'
      ),
    [buyers]
  );

  const dropdownAccounts = useMemo(() => {
    if (!isMandiBuyMode) return buyers;
    if (includeNonMandiBuyers) return buyers;
    return mandiOnlyAccounts;
  }, [isMandiBuyMode, includeNonMandiBuyers, buyers, mandiOnlyAccounts]);

  const unbilledExportLoads = useMemo(
    () => ownVehicleExports.filter((ex) => !ex.linkedBuyerBillId),
    [ownVehicleExports]
  );

  const selectedExportLoad = useMemo(
    () =>
      selectedExportLoadId
        ? ownVehicleExports.find((ex) => ex.id === selectedExportLoadId)
        : undefined,
    [ownVehicleExports, selectedExportLoadId]
  );

  const loadedTollIdSet = useMemo(() => {
    const ids = new Set<string>(linkedTollIds);
    items.forEach((it) => {
      if (it.tollId) ids.add(it.tollId);
    });
    return ids;
  }, [linkedTollIds, items]);

  const allUnbilledMyMandiTolls = useMemo(() => {
    if (isMandiBuyMode) return [];
    return tollEntries.filter(
      (t) => !t.buyerBilled && t.quantityKg > 0 && !loadedTollIdSet.has(t.id)
    );
  }, [isMandiBuyMode, tollEntries, loadedTollIdSet]);

  const applyExportLoadToForm = (load: OwnVehicleExport) => {
    setBillingModeType('sell');
    setSellPurpose('export_sale');
    setSelectedExportLoadId(load.id);

    const tollIdsFromCargo = load.cargoItems
      .map((c) => c.sourceTollId)
      .filter((id): id is string => Boolean(id));

    if (load.dispatchDate) setInvoiceDate(load.dispatchDate);
    setVehicleNumber(load.vehicleNumber || '');
    setDriverName(load.driverName || '');
    setDriverMobile(load.driverMobile || '');
    if (load.destinationMarket) setLocation(load.destinationMarket);
    if (load.exportBuyerId) {
      const found = buyers.find((b) => b.id === load.exportBuyerId);
      if (found) {
        setSelectedBuyerId(found.id);
        setBuyerCode(found.buyerCode);
        setBuyerName(found.name);
        setMobile(found.mobile);
      }
    } else if (load.exportBuyerName) {
      setSelectedBuyerId('');
      setBuyerCode(load.exportBuyerCode || '');
      setBuyerName(load.exportBuyerName);
    }

    if (load.cargoItems.length > 0) {
      const newLoadRows: EditableBuyerBillItem[] = load.cargoItems.map((c, idx) => ({
        id: `B-EXP-${idx}-${Date.now()}`,
        tollId: c.sourceTollId,
        fromExportLoadId: load.id,
        variety: c.variety || varieties[0] || 'Totapuri',
        lotRef: c.sourceRef || load.loadNumber,
        billingMode: 'weight',
        crateWeightMethod: 'fixed_per_crate',
        boxCount: Number(c.boxCount) || 0,
        weightPerBoxKg: 0,
        totalWeightKg: Number(c.totalWeightKg) || 0,
        rate: 0,
        rateUnit: 'kg',
        enteredRate: 0,
        amount: 0,
      }));

      setItems((prev) => {
        // Keep any manually added or direct My Mandi toll rows; replace placeholder blank rows or prior load rows
        const retainedRows = prev.filter(
          (row) =>
            !row.fromExportLoadId &&
            (row.totalWeightKg > 0 ||
              row.boxCount > 0 ||
              Boolean(row.lotRef?.trim()) ||
              Boolean(row.tollId))
        );
        const retainedTollIds = new Set(
          retainedRows.map((r) => r.tollId).filter((id): id is string => Boolean(id))
        );
        const dedupedLoadRows = newLoadRows.filter(
          (r) => !r.tollId || !retainedTollIds.has(r.tollId)
        );
        return [...retainedRows, ...dedupedLoadRows];
      });

      setLinkedTollIds((prev) => {
        const previousLoadTollIds = new Set(
          items
            .filter((r) => r.fromExportLoadId && r.tollId)
            .map((r) => r.tollId as string)
        );
        const kept = prev.filter((id) => !previousLoadTollIds.has(id));
        return Array.from(new Set([...kept, ...tollIdsFromCargo]));
      });
    } else {
      setLinkedTollIds([]);
    }

    setBannerMsg(
      `Loaded Own Vehicle Export ${load.loadNumber} (${load.vehicleNumber} → ${load.destinationMarket}, Landed Cost ${formatINR(
        load.totalLandedCost,
        false
      )}) into Export Buyer Bill. Enter Export Buyer & Rate/KG to generate the Buyer Invoice.`
    );
  };

  const handlePullSingleTollToExportBill = (tollId: string) => {
    const t = tollEntries.find((entry) => entry.id === tollId);
    if (!t) return;
    const newRow: EditableBuyerBillItem = {
      id: `B-EXP-TOLL-${t.id}-${Date.now()}`,
      tollId: t.id,
      variety: t.variety,
      lotRef: `Lot #${t.lotNumber} (${t.farmerName})`,
      billingMode: 'weight',
      boxCount: t.boxCount || 0,
      weightPerBoxKg: 0,
      totalWeightKg: t.quantityKg,
      rate: t.referenceRatePerKg,
      amount: Math.round(t.quantityKg * t.referenceRatePerKg),
    };
    setItems((prev) => {
      const meaningful = prev.filter(
        (row) =>
          row.totalWeightKg > 0 ||
          row.boxCount > 0 ||
          Boolean(row.lotRef?.trim()) ||
          Boolean(row.tollId)
      );
      return [...meaningful, newRow];
    });
    setLinkedTollIds((prev) => (prev.includes(t.id) ? prev : [...prev, t.id]));
    if (!vehicleNumber.trim() && t.vehicleNumber && t.vehicleNumber !== 'N/A') {
      setVehicleNumber(t.vehicleNumber);
    }
    setBannerMsg(
      `Added My Mandi Farmer Lot #${t.lotNumber} (${t.farmerName} · ${t.variety}, ${formatNumberIN(
        t.quantityKg,
        1
      )} KG) to Export Buyer Bill.`
    );
  };

  const switchSellPurpose = (purpose: 'mandi_dispatch' | 'export_sale') => {
    if (purpose === sellPurpose) return;
    setSellPurpose(purpose);
    setBannerMsg('');
    setErrorMsg('');
    if (purpose === 'mandi_dispatch') {
      setSelectedExportLoadId('');
    }
  };

  const derivedWeighedDispatchDate = useMemo(() => {
    if (isMandiBuyMode || isExportSaleMode) return '';
    const activeIds = new Set<string>(linkedTollIds);
    items.forEach((item) => {
      if (item.tollId) activeIds.add(item.tollId);
    });
    if (activeIds.size === 0) return '';
    const dates = tollEntries
      .filter((t) => activeIds.has(t.id) && Boolean(t.date))
      .map((t) => t.date)
      .sort();
    return dates.length > 0 ? dates[dates.length - 1] : '';
  }, [isMandiBuyMode, linkedTollIds, items, tollEntries]);

  useEffect(() => {
    if (derivedWeighedDispatchDate && invoiceDate !== derivedWeighedDispatchDate) {
      setInvoiceDate(derivedWeighedDispatchDate);
    }
  }, [derivedWeighedDispatchDate, invoiceDate]);

  // Handle incoming conversion from Toll Section view (My Mandi Dispatch only)
  useEffect(() => {
    if (tollEntriesForBuyerBill && tollEntriesForBuyerBill.length > 0) {
      const first = tollEntriesForBuyerBill[0];
      const weighedDates = tollEntriesForBuyerBill
        .map((t) => t.date)
        .filter(Boolean)
        .sort();
      setBillingModeType('sell');
      setSellPurpose('mandi_dispatch');
      setSelectedExportLoadId('');
      setInvoiceDate(weighedDates[weighedDates.length - 1] || first.date);
      setSelectedBuyerId(first.buyerId);
      setBuyerCode(first.buyerCode);
      setBuyerName(first.buyerName);
      setLocation(first.buyerLocation || 'Bengaluru');
      const matchedBuyer = buyers.find((b) => b.id === first.buyerId);
      if (matchedBuyer) {
        setMobile(matchedBuyer.mobile);
      }
      setVehicleNumber(first.vehicleNumber || matchedBuyer?.vehicleNumber || '');

      setLinkedTollIds(tollEntriesForBuyerBill.map((t) => t.id));
      setItems(
        tollEntriesForBuyerBill.map((t, idx) => ({
          id: `B-TOLL-${idx}-${Date.now()}`,
          tollId: t.id,
          variety: t.variety,
          lotRef: `Lot #${t.lotNumber} (${t.farmerName})`,
          billingMode: 'weight',
          boxCount: t.boxCount || 0,
          weightPerBoxKg: 0,
          totalWeightKg: t.quantityKg,
          rate: t.referenceRatePerKg,
          amount: Math.round(t.quantityKg * t.referenceRatePerKg),
        }))
      );

      setBannerMsg(
        `Loaded ${tollEntriesForBuyerBill.length} Farmer Mango Load(s) from Toll Section for Buyer ${first.buyerName}${
          first.vehicleNumber ? ` (Vehicle: ${first.vehicleNumber})` : ''
        } with Reference Rates!`
      );
      setTollEntriesForBuyerBill([]);
    }
  }, [tollEntriesForBuyerBill, buyers, setTollEntriesForBuyerBill]);

  // Handle incoming conversion from Own Vehicle & Export Loads ("Exporting bill must be in Buyer Bill only")
  useEffect(() => {
    if (exportLoadForBuyerBill && !isMandiBuyMode) {
      applyExportLoadToForm(exportLoadForBuyerBill);
      setExportLoadForBuyerBill(null);
    }
  }, [exportLoadForBuyerBill, isMandiBuyMode, setExportLoadForBuyerBill]);

  const unbilledBuyerTolls = useMemo(() => {
    if (isMandiBuyMode || !buyerName.trim()) return [];
    return tollEntries.filter(
      (t) =>
        !t.buyerBilled &&
        t.quantityKg > 0 &&
        !loadedTollIdSet.has(t.id) &&
        (t.buyerId === selectedBuyerId ||
          t.buyerName.toLowerCase() === buyerName.trim().toLowerCase())
    );
  }, [isMandiBuyMode, tollEntries, selectedBuyerId, buyerName, loadedTollIdSet]);

  const handleImportBuyerTollEntries = () => {
    if (unbilledBuyerTolls.length === 0) return;
    const newTollRows: EditableBuyerBillItem[] = unbilledBuyerTolls.map((t, idx) => ({
      id: `B-IMP-TOLL-${idx}-${Date.now()}`,
      tollId: t.id,
      variety: t.variety,
      lotRef: `Lot #${t.lotNumber} (${t.farmerName})`,
      billingMode: 'weight',
      boxCount: t.boxCount || 0,
      weightPerBoxKg: 0,
      totalWeightKg: t.quantityKg,
      rate: t.referenceRatePerKg,
      amount: Math.round(t.quantityKg * t.referenceRatePerKg),
    }));

    if (isExportSaleMode) {
      if (!vehicleNumber.trim() && unbilledBuyerTolls[0].vehicleNumber) {
        setVehicleNumber(unbilledBuyerTolls[0].vehicleNumber);
      }
      setLinkedTollIds((prev) =>
        Array.from(new Set([...prev, ...unbilledBuyerTolls.map((t) => t.id)]))
      );
      setItems((prev) => {
        const meaningful = prev.filter(
          (row) =>
            row.totalWeightKg > 0 ||
            row.boxCount > 0 ||
            Boolean(row.lotRef?.trim()) ||
            Boolean(row.tollId)
        );
        return [...meaningful, ...newTollRows];
      });
      setBannerMsg(
        `Added ${unbilledBuyerTolls.length} My Mandi Farmer Lot(s) for ${buyerName} into this Export Buyer Bill.`
      );
      return;
    }

    const weighedDates = unbilledBuyerTolls
      .map((t) => t.date)
      .filter(Boolean)
      .sort();
    setInvoiceDate(weighedDates[weighedDates.length - 1] || unbilledBuyerTolls[0].date);
    if (unbilledBuyerTolls[0].vehicleNumber) {
      setVehicleNumber(unbilledBuyerTolls[0].vehicleNumber);
    }
    setLinkedTollIds(unbilledBuyerTolls.map((t) => t.id));
    setItems(newTollRows);
  };

  const nextAutoBuyerCode = useMemo(() => {
    let maxCode = 0;
    buyers.forEach((b) => {
      const parsed = parseInt(b.buyerCode.replace(/\D/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed > maxCode) {
        maxCode = parsed;
      }
    });
    return `B-${String(maxCode + 1).padStart(2, '0')}`;
  }, [buyers]);

  const handleSelectBuyer = (bId: string) => {
    setSelectedBuyerId(bId);
    const found = buyers.find((b) => b.id === bId);
    if (found) {
      setBuyerCode(found.buyerCode);
      setBuyerName(found.name);
      setLocation(found.location);
      setMobile(found.mobile);
      setVehicleNumber(found.vehicleNumber);
    } else {
      setBuyerCode('');
      setBuyerName('');
      setLocation('');
      setMobile('');
      setVehicleNumber('');
    }
  };

  const handleBuyerNameChange = (val: string) => {
    setBuyerName(val);
    const matched = dropdownAccounts.find(
      (b) => b.name.trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      setSelectedBuyerId(matched.id);
      setBuyerCode(matched.buyerCode);
      setLocation(matched.location);
      setMobile(matched.mobile);
      setVehicleNumber(matched.vehicleNumber);
    } else if (selectedBuyerId) {
      setSelectedBuyerId('');
      setBuyerCode('');
    }
  };

  // Outward Buyer Invoice supports:
  // 1) Crates Mode: Fixed Wt/Crate OR Gross Scale - Empty Crate Tare
  // 2) Weight Mode: Loose Weight with Rate per KG or Rate per Ton
  // Inward Mandi Purchase Mode: strictly Loose Bulk Weight (Gross - Tare/Wastage optional helper) * Rate/KG
  const updateLineItem = (idx: number, patch: Partial<EditableBuyerBillItem>) => {
    const next = [...items];
    const merged: EditableBuyerBillItem = { ...next[idx], ...patch };

    if (isMandiBuyMode) {
      merged.billingMode = 'weight';
      merged.boxCount = 0;
      merged.weightPerBoxKg = 0;
      if ('inwardGrossKg' in patch || 'inwardTareKg' in patch) {
        const g = Math.max(0, Number(merged.inwardGrossKg) || 0);
        const t = Math.max(0, Number(merged.inwardTareKg) || 0);
        merged.totalWeightKg = Math.round(Math.max(0, g - t) * 100) / 100;
      }
      const totalKg = Math.max(0, Number(merged.totalWeightKg) || 0);
      const rPerKg = Math.max(0, Number(merged.rate) || 0);
      merged.rateUnit = 'kg';
      merged.enteredRate = rPerKg;
      merged.amount = Math.round(totalKg * rPerKg);
    } else {
      if (merged.billingMode === 'boxes') {
        const boxes = Math.max(0, Number(merged.boxCount) || 0);
        const crateMethod = merged.crateWeightMethod || 'fixed_per_crate';
        if (crateMethod === 'gross_minus_tare') {
          const grossScale = Math.max(0, Number(merged.grossScaleKg) || 0);
          const tarePerCrate = Math.max(0, Number(merged.tarePerCrateKg) || 0);
          const netKg = Math.round(Math.max(0, grossScale - boxes * tarePerCrate) * 100) / 100;
          merged.totalWeightKg = netKg;
          merged.weightPerBoxKg = boxes > 0 ? Math.round((netKg / boxes) * 100) / 100 : 0;
        } else {
          const wtPerBox = Math.max(0, Number(merged.weightPerBoxKg) || 0);
          merged.totalWeightKg = Math.round(boxes * wtPerBox * 100) / 100;
        }
      }

      const totalKg = Math.max(0, Number(merged.totalWeightKg) || 0);
      const unit = merged.rateUnit || 'kg';
      const entered =
        'enteredRate' in patch
          ? Math.max(0, Number(merged.enteredRate) || 0)
          : 'rate' in patch
          ? Math.max(0, Number(merged.rate) || 0)
          : merged.enteredRate !== undefined
          ? Math.max(0, Number(merged.enteredRate) || 0)
          : Math.max(0, Number(merged.rate) || 0);

      merged.enteredRate = entered;
      if (unit === 'ton') {
        merged.rate = Math.round((entered / 1000) * 10000) / 10000;
        merged.amount = Math.round((totalKg / 1000) * entered);
      } else {
        merged.rate = entered;
        merged.amount = Math.round(totalKg * entered);
      }
    }

    next[idx] = merged;
    setItems(next);
  };

  const totalBoxes = useMemo(
    () => (isMandiBuyMode ? 0 : items.reduce((s, i) => s + (i.billingMode === 'boxes' ? Number(i.boxCount) || 0 : 0), 0)),
    [items, isMandiBuyMode]
  );
  const totalWeightKg = useMemo(
    () => items.reduce((s, i) => s + (Number(i.totalWeightKg) || 0), 0),
    [items]
  );
  const subTotal = useMemo(
    () => items.reduce((s, i) => s + (Number(i.amount) || 0), 0),
    [items]
  );

  const loadNum = Math.max(0, parseFloat(loadingCharge) || 0);
  const cessNum = isMandiBuyMode ? 0 : Math.max(0, parseFloat(apmcCessAmount) || 0);
  const otherNum = Math.max(0, parseFloat(otherCharges) || 0);
  // 2% RC Deduction Toggle: automatically deducts 2% of Total Gross Amount
  const rcNum = rcApplicable ? Math.round(subTotal * 0.02) : 0;

  // Total Net Amount = Gross Amount + Loading Charges + APMC Cess + Other Charges - (2% RC Deduction if enabled)
  const netAmount = Math.max(0, Math.round(subTotal + loadNum + cessNum + otherNum - rcNum));
  const paidNum = Math.max(0, parseFloat(cashPaid) || 0);
  const balanceDue = Math.max(0, netAmount - paidNum);

  const nextInvoiceNumber = useMemo(() => {
    let maxNum = 2600;
    buyerBills.forEach((b) => {
      const parsed = parseInt(b.invoiceNumber.replace(/\D/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    });
    return `MST-INV-${maxNum + 1}`;
  }, [buyerBills]);

  const nextPurchaseNumber = useMemo(() => {
    let maxNum = 2600;
    mandiPurchases.forEach((p) => {
      const m = p.purchaseNumber.match(/^MST-MP-(\d+)$/);
      if (m) {
        const parsed = parseInt(m[1], 10);
        if (!Number.isNaN(parsed) && parsed > maxNum) {
          maxNum = parsed;
        }
      }
    });
    return `MST-MP-${maxNum + 1}`;
  }, [mandiPurchases]);

  const activeDocNumber = isMandiBuyMode ? nextPurchaseNumber : nextInvoiceNumber;

  const selectedPartyCurrentNet = selectedBuyerId
    ? buyerNetBalanceMap.get(selectedBuyerId) || 0
    : 0;
  const projectedPartyNetAfterSave = isMandiBuyMode
    ? selectedPartyCurrentNet - netAmount + paidNum
    : selectedPartyCurrentNet + netAmount - paidNum;

  const handleAddCustomVariety = () => {
    if (!newVarietyInput.trim()) return;
    addMangoVariety(newVarietyInput.trim());
    setNewVarietyInput('');
    setShowAddVariety(false);
  };

  const resetFormAfterSave = () => {
    setLoadingCharge('');
    setApmcCessAmount('');
    setOtherCharges('');
    setDriverName('');
    setDriverMobile('');
    setGatePassNumber('');
    setEwayBillNumber('');
    setRcApplicable(false);
    setCashPaid('');
    setPaymentMode('Credit');
    setNewPartyHasMandi(false);
    setSelectedExportLoadId('');
    setItems([
      {
        id: `B-ITEM-${Date.now()}`,
        variety: varieties[0] || 'Totapuri',
        lotRef: '',
        billingMode: isMandiBuyMode ? 'weight' : 'boxes',
        crateWeightMethod: 'fixed_per_crate',
        boxCount: 0,
        weightPerBoxKg: 0,
        totalWeightKg: 0,
        rate: 0,
        rateUnit: 'kg',
        enteredRate: 0,
        amount: 0,
      },
    ]);
  };

  const handleSaveBill = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!buyerName.trim()) {
      setErrorMsg(
        isMandiBuyMode
          ? 'Please enter the Mandi / Supplier Name.'
          : 'Please enter the Buyer / Trader Name.'
      );
      return;
    }
    if (totalWeightKg <= 0) {
      setErrorMsg('Please enter weight or crate quantities greater than 0.');
      return;
    }

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      let finalBuyerId = selectedBuyerId;
      const cleanCode = buyerCode.trim() || nextAutoBuyerCode;

      if (!finalBuyerId) {
        finalBuyerId = `BUYER-${Date.now()}`;
        const resolvedRole: PartnerRole = isMandiBuyMode
          ? 'mandi_supplier'
          : newPartyHasMandi
          ? 'both'
          : 'buyer';
        await saveBuyer({
          id: finalBuyerId,
          buyerCode: cleanCode,
          name: buyerName.trim(),
          partnerRole: resolvedRole,
          location: location.trim() || 'APMC Market',
          mobile: mobile.trim() || 'N/A',
          vehicleNumber: vehicleNumber.trim() || 'N/A',
          openingDeposit: 0,
          seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      } else if (isMandiBuyMode) {
        // If an existing regular buyer was explicitly chosen via "include regular buyers", upgrade to 'both'
        const existingAccount = buyers.find((b) => b.id === finalBuyerId);
        if (
          existingAccount &&
          existingAccount.partnerRole !== 'both' &&
          existingAccount.partnerRole !== 'mandi_supplier'
        ) {
          await saveBuyer(
            {
              ...existingAccount,
              partnerRole: 'both',
              updatedAt: nowIso,
            },
            true
          );
        }
      }

      const paymentStatus: BuyerBill['paymentStatus'] =
        paidNum >= netAmount && netAmount > 0
          ? 'Paid'
          : paidNum > 0
          ? 'Partial'
          : 'Unpaid';

      const staffName = currentUser?.name || 'MST';

      if (isMandiBuyMode) {
        const purchaseItems: MandiPurchaseItem[] = items
          .filter((it) => (Number(it.totalWeightKg) || 0) > 0)
          .map(({ tollId: _tollId, fromExportLoadId: _fromExp, inwardGrossKg: _ig, inwardTareKg: _it, rate, ...rest }) => ({
            ...rest,
            billingMode: 'weight',
            boxCount: 0,
            weightPerBoxKg: 0,
            ratePerKg: Number(rate) || 0,
          }));

        const newPurchase: MandiPurchase = {
          id: `MP-${Date.now()}`,
          purchaseNumber: nextPurchaseNumber,
          date: invoiceDate,
          supplierBuyerId: finalBuyerId,
          supplierCode: cleanCode,
          supplierName: buyerName.trim(),
          supplierLocation: location.trim() || 'APMC Market',
          supplierMobile: mobile.trim() || 'N/A',
          vehicleNumber: vehicleNumber.trim() || 'N/A',
          items: purchaseItems,
          totalBoxes: 0,
          totalWeightKg,
          subTotal,
          mandiCommission: 0,
          loadingAndPacking: loadNum,
          transportToYard: 0,
          otherCharges: otherNum,
          rcApplicable,
          rcDeduction: rcNum,
          netPurchaseAmount: netAmount,
          paidAmount: paidNum,
          balancePayable: balanceDue,
          paymentStatus,
          paymentMode,
          isGiven: markGivenOnSave,
          ...(markGivenOnSave ? { givenAt: nowIso, givenBy: staffName } : {}),
          printCount: 0,
          seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
          createdBy: staffName,
          createdAt: nowIso,
        };

        await saveMandiPurchase(newPurchase, false);
        setPreviewDoc(newPurchase);
        setBannerMsg(
          `Saved Mandi Purchase Bill ${newPurchase.purchaseNumber} from ${newPurchase.supplierName} & netted on ledger!`
        );
        resetFormAfterSave();
      } else {
        const finalInvoiceDate = derivedWeighedDispatchDate || invoiceDate;
        const sanitizedItems: BuyerBillItem[] = items.map(
          ({ tollId: _tollId, fromExportLoadId: _fromExportLoadId, inwardGrossKg: _ig, inwardTareKg: _it, ...rest }) => rest
        );

        const newInvoice: BuyerBill = {
          id: `BB-${Date.now()}`,
          invoiceNumber: nextInvoiceNumber,
          date: finalInvoiceDate,
          buyerId: finalBuyerId,
          buyerCode: cleanCode,
          buyerName: buyerName.trim(),
          location: location.trim() || 'APMC Market',
          mobile: mobile.trim() || 'N/A',
          vehicleNumber: vehicleNumber.trim() || 'N/A',
          ...(driverName.trim() ? { driverName: driverName.trim() } : {}),
          ...(driverMobile.trim() ? { driverMobile: driverMobile.trim() } : {}),
          ...(gatePassNumber.trim() ? { gatePassNumber: gatePassNumber.trim() } : {}),
          ...(ewayBillNumber.trim() ? { ewayBillNumber: ewayBillNumber.trim() } : {}),
          items: sanitizedItems,
          totalBoxes,
          totalWeightKg,
          subTotal,
          loadingCharge: loadNum,
          tattiCharge: 0,
          ...(cessNum > 0 ? { apmcCessAmount: cessNum } : {}),
          commissionRate: 0,
          commissionAmount: 0,
          rcApplicable,
          rcDeduction: rcNum,
          otherCharges: otherNum,
          netAmount,
          cashPaid: paidNum,
          balanceDue,
          paymentStatus,
          paymentMode,
          isGiven: markGivenOnSave,
          ...(markGivenOnSave ? { givenAt: nowIso, givenBy: staffName } : {}),
          printCount: 0,
          billCategory: isExportSaleMode ? 'export_sale' : 'mandi_dispatch',
          ...(isExportSaleMode && selectedExportLoad
            ? {
                linkedExportLoadId: selectedExportLoad.id,
                linkedExportLoadNumber: selectedExportLoad.loadNumber,
              }
            : {}),
          seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
          createdBy: staffName,
          createdAt: nowIso,
        };

        await saveBuyerBill(newInvoice, linkedTollIds);
        setLinkedTollIds([]);
        setPreviewDoc(newInvoice);
        setBannerMsg(
          isExportSaleMode
            ? `Saved Export Buyer Invoice ${newInvoice.invoiceNumber}${
                selectedExportLoad ? ` (Linked to ${selectedExportLoad.loadNumber})` : ''
              } & posted to Buyer Ledger!`
            : `Saved Buyer Dispatch Invoice ${newInvoice.invoiceNumber} & posted to Buyer Ledger!`
        );
        resetFormAfterSave();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Failed to save bill: ${err.message}`
          : 'Failed to save bill.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Buyer Bill Purpose Switcher (My Mandi Buyers vs Own Vehicle Export Bill) */}
      {!hideModeSwitch && !isMandiBuyMode && (
        <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 p-1 bg-slate-100 dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => switchSellPurpose('mandi_dispatch')}
                className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  sellPurpose === 'mandi_dispatch'
                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Truck className="w-4 h-4" />
                <span>My Mandi Dispatch (Buyers Buy My Mandi Mangoes)</span>
              </button>

              <button
                type="button"
                onClick={() => switchSellPurpose('export_sale')}
                className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  sellPurpose === 'export_sale'
                    ? 'bg-[#102b24] text-amber-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>
                  Export Buyer Bill (My Mandi + Other Mandis)
                  {unbilledExportLoads.length > 0 ? ` · ${unbilledExportLoads.length} Load Ready` : ''}
                </span>
              </button>
            </div>

            <div className="text-[11px] text-slate-500 dark:text-slate-400 font-medium">
              {isExportSaleMode
                ? 'Export both My Mandi’s farmers’ mangoes and Other Mandis’ purchases together on one official Buyer Bill'
                : 'Local Buyers purchase only my mandi’s farmers’ mangoes (to buy from other mandis for export, use Mandi Purchase & Export)'}
            </div>
          </div>

          {isExportSaleMode && (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/70 grid grid-cols-1 lg:grid-cols-2 gap-3 items-center">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950 dark:text-emerald-200">
                  <Package className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>Own Vehicle Load (My Mandi + Other Mandis):</span>
                </div>
                <select
                  value={selectedExportLoadId}
                  onChange={(e) => {
                    const id = e.target.value;
                    if (!id) {
                      setSelectedExportLoadId('');
                      return;
                    }
                    const found = ownVehicleExports.find((ex) => ex.id === id);
                    if (found) applyExportLoadToForm(found);
                  }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 flex-1 min-w-[220px] cursor-pointer"
                >
                  <option value="">-- Direct Export (Or Pick Export Load) --</option>
                  {unbilledExportLoads.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.loadNumber} · {ex.vehicleNumber} → {ex.destinationMarket} ({formatNumberIN(ex.totalWeightKg, 0)} KG · Cost {formatINR(ex.totalLandedCost, false)})
                    </option>
                  ))}
                </select>
                {selectedExportLoad && (
                  <span className="text-[11px] font-mono font-bold px-2 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300">
                    Cost: {formatINR(selectedExportLoad.totalLandedCost, false)}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-950 dark:text-emerald-200">
                  <Download className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>+ Add My Mandi Farmer Lot:</span>
                </div>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) handlePullSingleTollToExportBill(e.target.value);
                  }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 flex-1 min-w-[220px] cursor-pointer"
                >
                  <option value="">
                    {allUnbilledMyMandiTolls.length > 0
                      ? `-- Pull Farmer Toll Weighment (${allUnbilledMyMandiTolls.length} Ready) --`
                      : '-- No Unbilled My Mandi Farmer Tolls Waiting --'}
                  </option>
                  {allUnbilledMyMandiTolls.map((t) => (
                    <option key={t.id} value={t.id}>
                      Lot #{t.lotNumber} · {t.farmerName} · {t.variety} ({formatNumberIN(t.quantityKg, 0)} KG @ ₹{t.referenceRatePerKg})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>
      )}

      {bannerMsg && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{bannerMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setBannerMsg('')}
            className="text-emerald-700 dark:text-emerald-300 hover:underline font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="px-4 py-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800/80 rounded-xl text-xs text-red-900 dark:text-red-200 flex items-center justify-between">
          <span className="font-semibold">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-red-700 dark:text-red-300 hover:underline font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <form onSubmit={handleSaveBill} className="space-y-6">
        {/* Buyer / Mandi Header Card */}
        <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-700/80">
            <div className="flex items-center gap-2.5">
              {isMandiBuyMode ? (
                <ShoppingBag className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              ) : isExportSaleMode ? (
                <Globe className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              ) : (
                <Truck className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              )}
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  {isMandiBuyMode
                    ? 'Other Mandi Purchase Bill — For Export Only (ಇತರ ಮಂಡಿಯಿಂದ ರಫ್ತಿಗಾಗಿ ಖರೀದಿ ಬಿಲ್)'
                    : isExportSaleMode
                    ? 'Export Buyer Invoice (ರಫ್ತು ಖರೀದಿದಾರರ ಬಿಲ್)'
                    : 'Buyer Cash & Credit Dispatch Invoice (ಖರೀದಿದಾರರ ಬಿಲ್)'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isMandiBuyMode ? 'Purchase Bill No:' : 'Invoice No:'}{' '}
                  <strong className="font-mono text-slate-800 dark:text-amber-300">
                    {activeDocNumber}
                  </strong>{' '}
                  {isMandiBuyMode
                    ? '· Strictly Loose Bulk Weight (KG)'
                    : isExportSaleMode && selectedExportLoad
                    ? `· Billing Own Vehicle Export ${selectedExportLoad.loadNumber}`
                    : '· Supports Crates Mode (Fixed Wt/Crate or Gross − Tare) & Loose Weight (₹/KG or ₹/Ton)'}
                </p>
              </div>
            </div>

            {unbilledBuyerTolls.length > 0 && (
              <button
                type="button"
                onClick={handleImportBuyerTollEntries}
                className="px-3.5 py-2 bg-emerald-100 dark:bg-emerald-950/70 hover:bg-emerald-200 dark:hover:bg-emerald-900/80 text-emerald-950 dark:text-emerald-200 border border-transparent dark:border-emerald-800 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>
                  Import {unbilledBuyerTolls.length} Toll Section Entry(s) + Ref Rate for {buyerName}
                </span>
              </button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-6 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isMandiBuyMode ? 'Select Registered Mandi' : 'Select Registered Buyer'}
              </label>
              <select
                value={selectedBuyerId}
                onChange={(e) => handleSelectBuyer(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">
                  {isMandiBuyMode
                    ? '-- New Mandi (Enter Details) --'
                    : '-- New Buyer (Enter Details) --'}
                </option>
                {dropdownAccounts.map((b) => {
                  const hasMandi =
                    b.partnerRole === 'both' || b.partnerRole === 'mandi_supplier';
                  const mandiLabel = b.mandiName
                    ? ` — ${b.mandiName}`
                    : b.partnerRole === 'both'
                    ? ' [Buyer+Mandi]'
                    : b.partnerRole === 'mandi_supplier'
                    ? ' [Mandi]'
                    : '';
                  const contactPart = b.mandiMobile
                    ? ` | 📞 ${b.mandiMobile}`
                    : b.mobile && b.mobile !== 'N/A'
                    ? ` | ${b.mobile}`
                    : '';
                  return (
                    <option key={b.id} value={b.id}>
                      {b.buyerCode} · {b.name} ({b.location}){hasMandi ? mandiLabel : ''}{contactPart}
                    </option>
                  );
                })}
              </select>

              {isMandiBuyMode ? (
                <label className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeNonMandiBuyers}
                    onChange={(e) => setIncludeNonMandiBuyers(e.target.checked)}
                    className="w-3.5 h-3.5 accent-emerald-600"
                  />
                  <span>Also show regular buyers without Mandi</span>
                </label>
              ) : (
                !selectedBuyerId && (
                  <label className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newPartyHasMandi}
                      onChange={(e) => setNewPartyHasMandi(e.target.checked)}
                      className="w-3.5 h-3.5 accent-emerald-600"
                    />
                    <span>This buyer also has a Mandi (can buy from them too)</span>
                  </label>
                )
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isMandiBuyMode ? 'Mandi ID' : 'Buyer ID'}
              </label>
              <input
                type="text"
                value={buyerCode}
                onChange={(e) => setBuyerCode(e.target.value)}
                placeholder="Auto / B-01"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isMandiBuyMode ? 'Mandi / Supplier Name *' : 'Buyer / Trader Name *'}
              </label>
              <input
                type="text"
                required
                value={buyerName}
                onChange={(e) => handleBuyerNameChange(e.target.value)}
                placeholder={isMandiBuyMode ? 'Enter Mandi Name' : 'Enter Buyer Name'}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isMandiBuyMode ? 'Purchase Date' : 'Bill Date (Weighed & Sent)'}
              </label>
              <input
                type="date"
                value={derivedWeighedDispatchDate || invoiceDate}
                readOnly={Boolean(derivedWeighedDispatchDate)}
                onChange={(e) => {
                  if (!derivedWeighedDispatchDate) {
                    setInvoiceDate(e.target.value);
                  }
                }}
                className={`w-full px-3 py-2 border rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 ${
                  derivedWeighedDispatchDate
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 cursor-not-allowed'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {derivedWeighedDispatchDate && (
                <p className="mt-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Auto-synced to Weighment &amp; Dispatch Date ({derivedWeighedDispatchDate})
                </p>
              )}
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {isMandiBuyMode ? 'Mandi Market / Location' : 'Destination Market / Location'}
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder={isMandiBuyMode ? 'Enter Mandi Market Location' : 'Enter Destination Market'}
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Mobile Number
              </label>
              <input
                type="text"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit Mobile"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Lorry / Vehicle Number
              </label>
              <input
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                placeholder="Optional Vehicle No."
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase text-slate-900 dark:text-slate-100"
              />
            </div>

            {!isMandiBuyMode && (
              <>
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Driver Name &amp; Mobile
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={driverName}
                      onChange={(e) => setDriverName(e.target.value)}
                      placeholder="Driver Name"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                    />
                    <input
                      type="text"
                      value={driverMobile}
                      onChange={(e) => setDriverMobile(e.target.value)}
                      placeholder="Driver Mob"
                      className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    APMC Exit Gate Pass No.
                  </label>
                  <input
                    type="text"
                    value={gatePassNumber}
                    onChange={(e) => setGatePassNumber(e.target.value)}
                    placeholder="Gate Pass # (Opt.)"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    E-Way Bill No.
                  </label>
                  <input
                    type="text"
                    value={ewayBillNumber}
                    onChange={(e) => setEwayBillNumber(e.target.value)}
                    placeholder="E-Way Bill # (Opt.)"
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase text-slate-900 dark:text-slate-100"
                  />
                </div>
              </>
            )}
          </div>
        </div>

        {/* Line Items (Loose Bulk for Mandi Purchase; Crates or Weight for Buyer Dispatch/Export) */}
        <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-700/80">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                {isMandiBuyMode
                  ? 'Inward Loose Bulk Purchase Items (No Crates — KG Only)'
                  : 'Dispatch Line Items (Crates Mode vs Loose Weight Mode)'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isMandiBuyMode
                  ? 'All inward stock is loose bulk weight: Net KG (or Gross KG − Tare/Wastage KG) × Rate/KG'
                  : 'Crates Mode: Fixed Wt/Crate OR Gross Scale − Empty Crate Tare · Weight Mode: Loose KG × (₹/KG or ₹/Ton)'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {showAddVariety ? (
                <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-300 dark:border-slate-700">
                  <input
                    type="text"
                    value={newVarietyInput}
                    onChange={(e) => setNewVarietyInput(e.target.value)}
                    placeholder="New Variety Name"
                    className="px-2 py-1 bg-white border border-slate-300 dark:border-slate-700 rounded text-xs w-36 text-slate-900 dark:text-slate-100"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomVariety}
                    className="px-2.5 py-1 bg-emerald-600 text-white text-xs font-bold rounded cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddVariety(false)}
                    className="px-2 py-1 text-slate-600 dark:text-slate-300 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowAddVariety(true)}
                  className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-semibold rounded-lg cursor-pointer"
                >
                  + New Mango Variety
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setItems([
                    ...items,
                    {
                      id: `B-ITEM-${Date.now()}`,
                      variety: varieties[1] || varieties[0] || 'Totapuri',
                      lotRef: '',
                      billingMode: isMandiBuyMode ? 'weight' : 'boxes',
                      crateWeightMethod: 'fixed_per_crate',
                      boxCount: 0,
                      weightPerBoxKg: 0,
                      totalWeightKg: 0,
                      rate: 0,
                      rateUnit: 'kg',
                      enteredRate: 0,
                      amount: 0,
                    },
                  ])
                }
                className="px-3.5 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-400 dark:text-white" />
                <span>{isMandiBuyMode ? 'Add Purchase Item' : 'Add Dispatch Item'}</span>
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            {isMandiBuyMode ? (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase bg-slate-50 dark:bg-slate-900/60">
                    <th className="py-2.5 px-3">Variety / ಮಾವಿನ ತಳಿ</th>
                    <th className="py-2.5 px-3">Lot Ref</th>
                    <th className="py-2.5 px-3 text-right">Gross (KG) Opt.</th>
                    <th className="py-2.5 px-3 text-right">Tare / Wast. (KG)</th>
                    <th className="py-2.5 px-3 text-right">Loose Net (KG)</th>
                    <th className="py-2.5 px-3 text-right">Rate / KG (₹)</th>
                    <th className="py-2.5 px-3 text-right">Gross Amount</th>
                    <th className="py-2.5 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                  {items.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="py-2.5 px-3">
                        <select
                          value={item.variety}
                          onChange={(e) =>
                            updateLineItem(idx, {
                              variety: e.target.value,
                            })
                          }
                          className="w-48 px-2 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded font-semibold text-xs text-slate-900 dark:text-slate-100 cursor-pointer"
                        >
                          {varieties.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={item.lotRef || ''}
                          onChange={(e) => updateLineItem(idx, { lotRef: e.target.value })}
                          placeholder="Lot #1"
                          className="w-20 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-xs text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="Gross"
                          value={item.inwardGrossKg || ''}
                          onChange={(e) =>
                            updateLineItem(idx, {
                              inwardGrossKg: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-20 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-right text-xs text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="Tare"
                          value={item.inwardTareKg || ''}
                          onChange={(e) =>
                            updateLineItem(idx, {
                              inwardTareKg: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-20 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-right text-xs text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="Net KG"
                          value={item.totalWeightKg === 0 ? '' : item.totalWeightKg}
                          onChange={(e) =>
                            updateLineItem(idx, {
                              totalWeightKg: parseFloat(e.target.value) || 0,
                            })
                          }
                          className="w-24 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono font-bold text-right text-xs text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required={!isWastageVariety(item.variety)}
                          placeholder={isWastageVariety(item.variety) ? '0 (Wastage)' : 'Enter Rate ₹'}
                          value={item.rate === 0 ? '' : item.rate}
                          onChange={(e) =>
                            updateLineItem(idx, { rate: parseFloat(e.target.value) || 0 })
                          }
                          className="w-28 px-2 py-1.5 border border-amber-400 dark:border-amber-600 bg-amber-50/40 dark:bg-amber-950/30 rounded font-mono font-bold text-right text-xs text-slate-900 dark:text-amber-300 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatINR(item.amount, false)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {items.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setItems(items.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase bg-slate-50 dark:bg-slate-900/60">
                    <th className="py-2.5 px-3">Variety / ಮಾವಿನ ತಳಿ</th>
                    <th className="py-2.5 px-3">Lot Ref</th>
                    <th className="py-2.5 px-3">Billing Mode</th>
                    <th className="py-2.5 px-3 text-right">Crates</th>
                    <th className="py-2.5 px-3 text-right">Wt/Crate or Gross − Tare</th>
                    <th className="py-2.5 px-3 text-right">Total Net KG</th>
                    <th className="py-2.5 px-3 text-right">Rate &amp; Unit</th>
                    <th className="py-2.5 px-3 text-right">Gross Amount</th>
                    <th className="py-2.5 px-2"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                  {items.map((item, idx) => {
                    const crateMethod = item.crateWeightMethod || 'fixed_per_crate';
                    const rateUnit = item.rateUnit || 'kg';
                    const displayRate =
                      item.enteredRate !== undefined ? item.enteredRate : item.rate;
                    return (
                      <tr key={item.id}>
                        <td className="py-2.5 px-3">
                          <select
                            value={item.variety}
                            onChange={(e) =>
                              updateLineItem(idx, {
                                variety: e.target.value,
                              })
                            }
                            className="w-44 px-2 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded font-semibold text-xs text-slate-900 dark:text-slate-100 cursor-pointer"
                          >
                            {varieties.map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="text"
                            value={item.lotRef || ''}
                            onChange={(e) => updateLineItem(idx, { lotRef: e.target.value })}
                            placeholder="Lot #1"
                            className="w-20 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-xs text-slate-900 dark:text-slate-100"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="space-y-1">
                            <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700">
                              <button
                                type="button"
                                onClick={() =>
                                  updateLineItem(idx, {
                                    billingMode: 'boxes',
                                    crateWeightMethod: crateMethod,
                                  })
                                }
                                className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                                  item.billingMode === 'boxes'
                                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                                    : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Crates
                              </button>
                              <button
                                type="button"
                                onClick={() => updateLineItem(idx, { billingMode: 'weight' })}
                                className={`px-2 py-1 text-[11px] font-semibold rounded-md cursor-pointer whitespace-nowrap ${
                                  item.billingMode === 'weight'
                                    ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950'
                                    : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                Loose Wt
                              </button>
                            </div>
                            {item.billingMode === 'boxes' && (
                              <div className="inline-flex p-0.5 bg-slate-100 dark:bg-slate-800 rounded-md border border-slate-200 dark:border-slate-700 text-[10px]">
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLineItem(idx, { crateWeightMethod: 'fixed_per_crate' })
                                  }
                                  className={`px-1.5 py-0.5 rounded font-semibold cursor-pointer ${
                                    crateMethod === 'fixed_per_crate'
                                      ? 'bg-amber-600 text-white'
                                      : 'text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  Fixed Wt
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateLineItem(idx, { crateWeightMethod: 'gross_minus_tare' })
                                  }
                                  className={`px-1.5 py-0.5 rounded font-semibold cursor-pointer ${
                                    crateMethod === 'gross_minus_tare'
                                      ? 'bg-amber-600 text-white'
                                      : 'text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  Gross−Tare
                                </button>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min="0"
                            placeholder="Crates"
                            disabled={item.billingMode === 'weight'}
                            value={item.boxCount === 0 ? '' : item.boxCount}
                            onChange={(e) =>
                              updateLineItem(idx, { boxCount: parseInt(e.target.value, 10) || 0 })
                            }
                            className="w-16 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-right text-xs text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-900/50"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          {item.billingMode === 'weight' ? (
                            <span className="text-[11px] font-mono text-slate-400">Loose KG</span>
                          ) : crateMethod === 'gross_minus_tare' ? (
                            <div className="flex items-center justify-end gap-1">
                              <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="Gross"
                                value={item.grossScaleKg ? item.grossScaleKg : ''}
                                onChange={(e) =>
                                  updateLineItem(idx, {
                                    grossScaleKg: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 px-1.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-right text-xs text-slate-900 dark:text-slate-100"
                              />
                              <span className="text-slate-400 font-bold">−</span>
                              <input
                                type="number"
                                min="0"
                                step="any"
                                placeholder="Tare/Cr"
                                value={item.tarePerCrateKg ? item.tarePerCrateKg : ''}
                                onChange={(e) =>
                                  updateLineItem(idx, {
                                    tarePerCrateKg: parseFloat(e.target.value) || 0,
                                  })
                                }
                                className="w-16 px-1.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-right text-xs text-slate-900 dark:text-slate-100"
                              />
                            </div>
                          ) : (
                            <input
                              type="number"
                              min="0"
                              step="any"
                              placeholder="Wt/Crate"
                              value={item.weightPerBoxKg === 0 ? '' : item.weightPerBoxKg}
                              onChange={(e) =>
                                updateLineItem(idx, {
                                  weightPerBoxKg: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-20 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono text-right text-xs text-slate-900 dark:text-slate-100"
                            />
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <input
                            type="number"
                            min="0"
                            step="any"
                            placeholder="Total KG"
                            disabled={item.billingMode === 'boxes'}
                            value={item.totalWeightKg === 0 ? '' : item.totalWeightKg}
                            onChange={(e) =>
                              updateLineItem(idx, {
                                totalWeightKg: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="w-24 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono font-bold text-right text-xs text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-900/50"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <input
                              type="number"
                              min="0"
                              step="any"
                              required={!isWastageVariety(item.variety)}
                              placeholder={
                                isWastageVariety(item.variety)
                                  ? '0 (Wast)'
                                  : rateUnit === 'ton'
                                  ? '₹ / Ton'
                                  : '₹ / KG'
                              }
                              value={displayRate === 0 ? '' : displayRate}
                              onChange={(e) =>
                                updateLineItem(idx, {
                                  enteredRate: parseFloat(e.target.value) || 0,
                                })
                              }
                              className="w-24 px-2 py-1.5 border border-amber-400 dark:border-amber-600 bg-amber-50/40 dark:bg-amber-950/30 rounded font-mono font-bold text-right text-xs text-slate-900 dark:text-amber-300 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
                            />
                            <select
                              value={rateUnit}
                              onChange={(e) =>
                                updateLineItem(idx, {
                                  rateUnit: e.target.value as 'kg' | 'ton',
                                })
                              }
                              className="px-1.5 py-1.5 bg-slate-100 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded text-[11px] font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
                            >
                              <option value="kg">/KG</option>
                              <option value="ton">/Ton</option>
                            </select>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                          {formatINR(item.amount, false)}
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          {items.length > 1 && (
                            <button
                              type="button"
                              onClick={() => {
                                const removed = items[idx];
                                setItems(items.filter((_, i) => i !== idx));
                                if (removed?.tollId) {
                                  setLinkedTollIds((prev) =>
                                    prev.filter((id) => id !== removed.tollId)
                                  );
                                }
                              }}
                              className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>

        {/* Charges, APMC Cess, 2% RC Deduction & Payment Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white pb-3 border-b border-slate-200 dark:border-slate-700/80">
              {isMandiBuyMode
                ? 'Loading, Other Charges & 2% RC Deduction'
                : 'Loading, APMC Market Cess, Other Charges & 2% RC Deduction'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Loading / Packing Charges (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Enter Loading Charges ₹"
                  value={loadingCharge}
                  onChange={(e) => setLoadingCharge(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              {!isMandiBuyMode && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    APMC Market Cess / ಮಾರುಕಟ್ಟೆ ಶುಲ್ಕ (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Enter APMC Cess ₹"
                    value={apmcCessAmount}
                    onChange={(e) => setApmcCessAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Other Charges / ಇತರೆ ಖರ್ಚು (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="Enter Other Charges ₹"
                  value={otherCharges}
                  onChange={(e) => setOtherCharges(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 dark:border-slate-700/80 flex items-center justify-between">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rcApplicable}
                    onChange={(e) => setRcApplicable(e.target.checked)}
                    className="w-4 h-4 accent-amber-600"
                  />
                  <span>Deduct 2% RC on Total Gross</span>
                </label>
                <span className="font-mono font-bold text-xs text-amber-800 dark:text-amber-300">
                  - {formatINR(rcNum, false)}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Cash Paid (₹)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Enter Cash Paid ₹"
                    value={cashPaid}
                    onChange={(e) => setCashPaid(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setCashPaid(String(netAmount));
                      setPaymentMode('Cash');
                    }}
                    className="px-2.5 py-2 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    Full
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Payment Mode:
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(e.target.value as 'Cash' | 'UPI' | 'NEFT' | 'Credit')
                  }
                  className="px-3 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 min-w-[230px] cursor-pointer"
                >
                  <option value="Credit">
                    {isMandiBuyMode
                      ? 'Credit Purchase (Net on Mandi Ledger)'
                      : 'Credit Dispatch (Buyer Ledger)'}
                  </option>
                  <option value="Cash">Cash Paid</option>
                  <option value="UPI">UPI Transfer</option>
                  <option value="NEFT">NEFT / RTGS</option>
                </select>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markGivenOnSave}
                  onChange={(e) => setMarkGivenOnSave(e.target.checked)}
                  className="w-4 h-4 accent-emerald-600"
                />
                <span>
                  {isMandiBuyMode
                    ? 'Mark Bill as ✓ Given (ನೀಡಲಾಗಿದೆ)'
                    : 'Mark Invoice as ✓ Given (ನೀಡಲಾಗಿದೆ)'}
                </span>
              </label>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-6 flex flex-col justify-between">
            <div className="space-y-2 text-xs font-mono">
              <div className="flex justify-between text-slate-400">
                <span>{isMandiBuyMode ? 'Total Loose Weight:' : 'Total Crates / Weight:'}</span>
                <strong className="text-white">
                  {isMandiBuyMode
                    ? `${formatNumberIN(totalWeightKg, 1)} KG (Loose Bulk)`
                    : `${totalBoxes} Crates · ${formatNumberIN(totalWeightKg, 1)} KG`}
                </strong>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Total Gross Amount:</span>
                <strong className="text-white">{formatINR(subTotal, false)}</strong>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Loading / Packing Charges:</span>
                <span>+ {formatINR(loadNum, false)}</span>
              </div>
              {!isMandiBuyMode && cessNum > 0 && (
                <div className="flex justify-between text-slate-300">
                  <span>APMC Market Cess:</span>
                  <span>+ {formatINR(cessNum, false)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-300">
                <span>Other Charges:</span>
                <span>+ {formatINR(otherNum, false)}</span>
              </div>
              {rcApplicable && (
                <div className="flex justify-between text-amber-400">
                  <span>2% RC Deduction:</span>
                  <span>- {formatINR(rcNum, false)}</span>
                </div>
              )}

              <div className="pt-3 border-t border-slate-700 flex justify-between items-baseline">
                <span className="text-sm font-sans font-bold text-amber-400">
                  {isMandiBuyMode ? 'TOTAL NET PURCHASE:' : 'TOTAL NET AMOUNT:'}
                </span>
                <span className="text-2xl font-black text-white">
                  {formatINR(netAmount, false)}
                </span>
              </div>

              <p className="text-[11px] font-sans text-slate-400 italic pt-1">
                {amountToIndianWords(netAmount)}
              </p>

              {isMandiBuyMode && selectedBuyerId && (
                <div className="mt-2 pt-2 border-t border-slate-800 flex justify-between text-[11px] text-emerald-300">
                  <span>Projected Net Mandi Balance:</span>
                  <strong>
                    {Math.abs(projectedPartyNetAfterSave) < 0.01
                      ? '₹0 Settled'
                      : projectedPartyNetAfterSave > 0
                      ? `They Owe MST ${formatINR(projectedPartyNetAfterSave, false)}`
                      : `MST Owes ${formatINR(Math.abs(projectedPartyNetAfterSave), false)}`}
                  </strong>
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
              <div className="text-xs font-mono">
                <span className="text-slate-400">
                  {isMandiBuyMode ? 'Balance Payable: ' : 'Remaining Balance: '}
                </span>
                <strong className="text-red-400">{formatINR(balanceDue, false)}</strong>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'Saving...'
                    : isMandiBuyMode
                    ? 'Save & Print Mandi Purchase'
                    : 'Save & Print Buyer Invoice'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {previewDoc && (
        <PhysicalInvoiceModal
          billType={'purchaseNumber' in previewDoc ? 'mandi_purchase' : 'buyer'}
          bills={[previewDoc]}
          autoPrint={true}
          onClose={() => setPreviewDoc(null)}
        />
      )}
    </div>
  );
};
