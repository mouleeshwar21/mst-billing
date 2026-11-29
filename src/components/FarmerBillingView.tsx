import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Trash2,
  Printer,
  CheckCircle2,
  Download,
  Calculator,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { FarmerBill, FarmerBillItem } from '../types';
import {
  getTodayISO,
  formatINR,
  formatNumberIN,
  amountToIndianWords,
  isWastageVariety,
} from '../utils/formatters';
import { PhysicalInvoiceModal } from './PhysicalInvoiceModal';

interface EditableFarmerLine {
  id: string;
  lotId?: string;
  tollId?: string;
  lotNumber: string;
  barcode?: string;
  variety: string;
  boxCount: number;
  quantityKg: number;
  ratePerKg: string;
  unloadingApplicable: boolean;
  customUnloadedKg?: string;
}

type UnloadingMode = 'all' | 'item' | 'custom' | 'none';

export const FarmerBillingView: React.FC = () => {
  const {
    farmers,
    inwardLots,
    tollEntries,
    farmerBills,
    selectedSeasonId,
    currentUser,
    varieties,
    addMangoVariety,
    operationalRates,
    saveFarmer,
    saveFarmerBill,
    lotToConvert,
    setLotToConvert,
    tollEntriesForFarmerBill,
    setTollEntriesForFarmerBill,
  } = useMandi();

  const [billDate, setBillDate] = useState<string>(getTodayISO());
  const [selectedFarmerId, setSelectedFarmerId] = useState<string>('');
  const [farmerName, setFarmerName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('0');
  const [village, setVillage] = useState<string>('');
  const [mobile, setMobile] = useState<string>('');

  // Unloading Mode & Rate Config (Default ₹300 per 1000 KG)
  const [unloadingMode, setUnloadingMode] = useState<UnloadingMode>('all');
  const [unloadingRatePerKg, setUnloadingRatePerKg] = useState<number>(
    operationalRates.farmerUnloadingRatePerKg || 300
  );
  const [customTotalUnloadedKg, setCustomTotalUnloadedKg] = useState<string>('');

  useEffect(() => {
    if (operationalRates.farmerUnloadingRatePerKg) {
      setUnloadingRatePerKg(operationalRates.farmerUnloadingRatePerKg);
    }
  }, [operationalRates.farmerUnloadingRatePerKg]);

  // Vehicle Rent & Optional Deductions
  const [deductRent, setDeductRent] = useState<boolean>(false);
  const [vehicleRentDeduction, setVehicleRentDeduction] = useState<string>('');
  const [advanceDeduction, setAdvanceDeduction] = useState<string>('');
  const [otherExpenditure, setOtherExpenditure] = useState<string>('');
  const [paidAmount, setPaidAmount] = useState<string>('');
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'NEFT' | 'Credit'>('Cash');
  const [markGivenOnSave, setMarkGivenOnSave] = useState<boolean>(true);

  // Add custom variety inline
  const [newVarietyInput, setNewVarietyInput] = useState<string>('');
  const [showAddVariety, setShowAddVariety] = useState<boolean>(false);

  const [lines, setLines] = useState<EditableFarmerLine[]>([
    {
      id: 'LINE-1',
      lotNumber: '1',
      variety: varieties[0] || 'Totapuri',
      boxCount: 0,
      quantityKg: 0,
      ratePerKg: '',
      unloadingApplicable: true,
    },
  ]);

  const [previewBill, setPreviewBill] = useState<FarmerBill | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const resolveArrivalDateForLotOrToll = useMemo(() => {
    return (params: {
      lotId?: string;
      tollId?: string;
      lotNumber?: string;
      farmerId?: string;
      farmerName?: string;
    }): string | undefined => {
      if (params.lotId) {
        const directLot = inwardLots.find((l) => l.id === params.lotId);
        if (directLot?.date) return directLot.date;
      }
      if (params.tollId) {
        const toll = tollEntries.find((t) => t.id === params.tollId);
        if (toll) {
          if (toll.lotId) {
            const linkedLot = inwardLots.find((l) => l.id === toll.lotId);
            if (linkedLot?.date) return linkedLot.date;
          }
          const byNum = inwardLots.find(
            (l) =>
              l.lotNumber === toll.lotNumber &&
              ((toll.farmerId && l.farmerId === toll.farmerId) ||
                l.farmerName.trim().toLowerCase() === toll.farmerName.trim().toLowerCase())
          );
          if (byNum?.date) return byNum.date;
        }
      }
      if (params.lotNumber && (params.farmerId || params.farmerName)) {
        const byNum = inwardLots.find(
          (l) =>
            l.lotNumber === params.lotNumber &&
            ((params.farmerId && l.farmerId === params.farmerId) ||
              (params.farmerName &&
                l.farmerName.trim().toLowerCase() === params.farmerName.trim().toLowerCase()))
        );
        if (byNum?.date) return byNum.date;
      }
      return undefined;
    };
  }, [inwardLots, tollEntries]);

  const derivedArrivalDate = useMemo(() => {
    const dates = lines
      .map((line) =>
        resolveArrivalDateForLotOrToll({
          lotId: line.lotId,
          tollId: line.tollId,
          lotNumber: line.lotNumber,
          farmerId: selectedFarmerId,
          farmerName,
        })
      )
      .filter((d): d is string => Boolean(d));
    if (dates.length === 0) return '';
    return [...dates].sort()[0];
  }, [lines, resolveArrivalDateForLotOrToll, selectedFarmerId, farmerName]);

  useEffect(() => {
    if (derivedArrivalDate && billDate !== derivedArrivalDate) {
      setBillDate(derivedArrivalDate);
    }
  }, [derivedArrivalDate, billDate]);

  // Handle incoming conversion from Inward Lots view
  useEffect(() => {
    if (lotToConvert) {
      setBillDate(lotToConvert.date);
      setSelectedFarmerId(lotToConvert.farmerId);
      setFarmerName(lotToConvert.farmerName);
      setAccountNumber(lotToConvert.accountNumber || '0');
      setVillage(lotToConvert.village);
      setMobile(lotToConvert.mobile);

      const sameFarmerArrivedLots = inwardLots.filter(
        (l) =>
          l.status === 'Arrived' &&
          ((lotToConvert.farmerId && l.farmerId === lotToConvert.farmerId) ||
            l.farmerName.trim().toLowerCase() === lotToConvert.farmerName.trim().toLowerCase()) &&
          l.date === lotToConvert.date
      );

      const targetLots =
        sameFarmerArrivedLots.length > 0 ? sameFarmerArrivedLots : [lotToConvert];

      const totalRent = targetLots.reduce((s, l) => s + (l.transportRent || 0), 0);
      if (totalRent > 0) {
        setDeductRent(true);
        setVehicleRentDeduction(String(totalRent));
      } else {
        setDeductRent(false);
        setVehicleRentDeduction('');
      }

      setLines(
        targetLots.map((l, idx) => ({
          id: `CONV-${idx}-${Date.now()}`,
          lotId: l.id,
          lotNumber: l.lotNumber,
          barcode: l.barcode,
          variety: l.variety,
          boxCount: l.boxCount,
          quantityKg: l.totalWeightKg,
          ratePerKg: '',
          unloadingApplicable: true,
        }))
      );

      setBannerMsg(
        `Loaded ${targetLots.length} Arrived Lot(s) for ${lotToConvert.farmerName} (${targetLots
          .map((l) => `#${l.lotNumber}`)
          .join(', ')})`
      );
      setLotToConvert(null);
    }
  }, [lotToConvert, inwardLots, setLotToConvert]);

  // Handle incoming conversion from Toll Section view
  useEffect(() => {
    if (tollEntriesForFarmerBill && tollEntriesForFarmerBill.length > 0) {
      const first = tollEntriesForFarmerBill[0];
      const arrivalDates = tollEntriesForFarmerBill
        .map((t) =>
          resolveArrivalDateForLotOrToll({
            lotId: t.lotId,
            tollId: t.id,
            lotNumber: t.lotNumber,
            farmerId: t.farmerId,
            farmerName: t.farmerName,
          })
        )
        .filter((d): d is string => Boolean(d));
      setBillDate(arrivalDates[0] || first.date);
      setSelectedFarmerId(first.farmerId);
      setFarmerName(first.farmerName);
      setAccountNumber(first.farmerAccountNumber || '0');
      setVillage(first.farmerVillage || 'Srinivasapur');
      const matchedFarmer = farmers.find((f) => f.id === first.farmerId);
      if (matchedFarmer) {
        setMobile(matchedFarmer.mobile);
      }

      setLines(
        tollEntriesForFarmerBill.map((t, idx) => ({
          id: `TOLL-CONV-${idx}-${Date.now()}`,
          tollId: t.id,
          ...(t.lotId ? { lotId: t.lotId } : {}),
          lotNumber: t.lotNumber || String(idx + 1),
          variety: t.variety,
          boxCount: t.boxCount,
          quantityKg: t.quantityKg,
          ratePerKg: String(t.referenceRatePerKg),
          unloadingApplicable: true,
        }))
      );

      setBannerMsg(
        `Loaded ${tollEntriesForFarmerBill.length} Toll Section Entry(s) for ${first.farmerName} with Reference Rates (${tollEntriesForFarmerBill
          .map((t) => `${t.variety}: ${t.quantityKg}kg @ ₹${t.referenceRatePerKg}/kg`)
          .join(', ')})`
      );
      setTollEntriesForFarmerBill([]);
    }
  }, [tollEntriesForFarmerBill, farmers, setTollEntriesForFarmerBill, resolveArrivalDateForLotOrToll]);

  const handleSelectFarmer = (fId: string) => {
    setSelectedFarmerId(fId);
    const f = farmers.find((item) => item.id === fId);
    if (f) {
      setFarmerName(f.name);
      setAccountNumber(f.accountNumber || '0');
      setVillage(f.village);
      setMobile(f.mobile);
    } else {
      setFarmerName('');
      setAccountNumber('0');
      setVillage('');
      setMobile('');
    }
  };

  const handleFarmerNameChange = (val: string) => {
    setFarmerName(val);
    const matched = farmers.find(
      (f) => f.name.trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      setSelectedFarmerId(matched.id);
      setAccountNumber(matched.accountNumber || '0');
      setVillage(matched.village);
      setMobile(matched.mobile);
    } else {
      if (selectedFarmerId) {
        setSelectedFarmerId('');
      }
      setAccountNumber('0');
    }
  };

  const unbilledFarmerLots = useMemo(() => {
    if (!farmerName.trim()) return [];
    return inwardLots.filter(
      (l) =>
        l.status === 'Arrived' &&
        (l.farmerId === selectedFarmerId ||
          l.farmerName.toLowerCase() === farmerName.trim().toLowerCase())
    );
  }, [inwardLots, selectedFarmerId, farmerName]);

  const unbilledFarmerTolls = useMemo(() => {
    if (!farmerName.trim()) return [];
    return tollEntries.filter(
      (t) =>
        !t.farmerBilled &&
        (t.farmerId === selectedFarmerId ||
          t.farmerName.toLowerCase() === farmerName.trim().toLowerCase())
    );
  }, [tollEntries, selectedFarmerId, farmerName]);

  const handleImportFarmerArrivedLots = () => {
    if (unbilledFarmerLots.length === 0) return;
    setBillDate(unbilledFarmerLots[0].date);
    const totalRent = unbilledFarmerLots.reduce((s, l) => s + (l.transportRent || 0), 0);
    if (totalRent > 0) {
      setDeductRent(true);
      setVehicleRentDeduction(String(totalRent));
    }
    setLines(
      unbilledFarmerLots.map((l, idx) => ({
        id: `IMP-${idx}-${Date.now()}`,
        lotId: l.id,
        lotNumber: l.lotNumber,
        barcode: l.barcode,
        variety: l.variety,
        boxCount: l.boxCount,
        quantityKg: l.totalWeightKg,
        ratePerKg: '',
        unloadingApplicable: true,
      }))
    );
  };

  const handleImportFarmerTollEntries = () => {
    if (unbilledFarmerTolls.length === 0) return;
    const arrivalDates = unbilledFarmerTolls
      .map((t) =>
        resolveArrivalDateForLotOrToll({
          lotId: t.lotId,
          tollId: t.id,
          lotNumber: t.lotNumber,
          farmerId: t.farmerId,
          farmerName: t.farmerName,
        })
      )
      .filter((d): d is string => Boolean(d));
    setBillDate(arrivalDates[0] || unbilledFarmerTolls[0].date);
    setLines(
      unbilledFarmerTolls.map((t, idx) => ({
        id: `IMP-TOLL-${idx}-${Date.now()}`,
        tollId: t.id,
        ...(t.lotId ? { lotId: t.lotId } : {}),
        lotNumber: t.lotNumber || String(idx + 1),
        variety: t.variety,
        boxCount: t.boxCount,
        quantityKg: t.quantityKg,
        ratePerKg: String(t.referenceRatePerKg),
        unloadingApplicable: true,
      }))
    );
  };

  // Compute Line Item & Bill Totals
  // Rule: Effective Rate = Rate * 0.90; Line Gross Amount = Math.ceil(Quantity KG * Effective Rate)
  const computedItems: FarmerBillItem[] = useMemo(() => {
    return lines.map((line) => {
      const qty = Math.max(0, Number(line.quantityKg) || 0);
      const enteredRate = Math.max(0, Number(line.ratePerKg) || 0);
      const effectiveRatePerKg = Math.round(enteredRate * 0.9 * 100) / 100;
      const gross = Math.ceil(qty * effectiveRatePerKg);

      let unloadedKg = 0;
      if (unloadingMode === 'all') {
        unloadedKg = qty;
      } else if (unloadingMode === 'item') {
        unloadedKg = line.unloadingApplicable ? qty : 0;
      } else if (unloadingMode === 'none') {
        unloadedKg = 0;
      }

      const unloadingChargeItem =
        unloadingMode === 'custom'
          ? 0
          : Math.ceil((unloadedKg * (Number(unloadingRatePerKg) || 0)) / 1000);

      return {
        id: line.id,
        lotNumber: line.lotNumber || '1',
        ...(line.barcode ? { barcode: line.barcode } : {}),
        variety: line.variety,
        boxCount: 0,
        quantityKg: qty,
        ratePerKg: enteredRate,
        effectiveRatePerKg,
        unloadingApplicable: unloadingMode === 'none' ? false : line.unloadingApplicable,
        unloadingChargeItem,
        grossAmount: gross,
      };
    });
  }, [lines, unloadingMode, unloadingRatePerKg]);

  const totalWeightKg = computedItems.reduce((s, i) => s + i.quantityKg, 0);
  const grossAmount = computedItems.reduce((s, i) => s + i.grossAmount, 0);

  // Unloading Deduction based on 4 selectable modes (Rate per 1000 KG, default ₹300 / 1000 KG):
  // 1. All Weight ('all'): Math.ceil((totalWeightKg * unloadingRatePerKg) / 1000)
  // 2. Item-wise ('item'): Math.ceil((sum of checked item KGs * unloadingRatePerKg) / 1000)
  // 3. Custom Unloaded KG ('custom'): Math.ceil((customTotalUnloadedKg * unloadingRatePerKg) / 1000)
  // 4. None ('none'): 0
  const unloadingDeduction = useMemo(() => {
    const rate = Math.max(0, Number(unloadingRatePerKg) || 0);
    if (unloadingMode === 'none') return 0;
    if (unloadingMode === 'all') {
      return Math.ceil((totalWeightKg * rate) / 1000);
    }
    if (unloadingMode === 'custom') {
      const customKg = Math.max(0, parseFloat(customTotalUnloadedKg) || 0);
      return Math.ceil((customKg * rate) / 1000);
    }
    // item-wise
    const itemLoadedKg = computedItems.reduce(
      (sum, item) => sum + (item.unloadingApplicable ? item.quantityKg : 0),
      0
    );
    return Math.ceil((itemLoadedKg * rate) / 1000);
  }, [unloadingMode, totalWeightKg, customTotalUnloadedKg, computedItems, unloadingRatePerKg]);

  const rentNum = deductRent ? Math.max(0, parseFloat(vehicleRentDeduction) || 0) : 0;
  const advNum = Math.max(0, parseFloat(advanceDeduction) || 0);
  const otherNum = Math.max(0, parseFloat(otherExpenditure) || 0);
  const totalDeductions = unloadingDeduction + rentNum + advNum + otherNum;
  const netPayable = Math.max(0, Math.round(grossAmount - totalDeductions));
  const paidNum = Math.max(0, parseFloat(paidAmount) || 0);
  const balanceAmount = Math.max(0, netPayable - paidNum);

  const matchedFarmerRecord = useMemo(
    () =>
      farmers.find(
        (f) =>
          f.id === selectedFarmerId ||
          (farmerName.trim() !== '' &&
            f.name.trim().toLowerCase() === farmerName.trim().toLowerCase())
      ),
    [farmers, selectedFarmerId, farmerName]
  );

  const nextBillNumber = useMemo(() => {
    let maxNum = 2600;
    farmerBills.forEach((b) => {
      const parsed = parseInt(b.billNumber.replace(/\D/g, ''), 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    });
    return `MST-FB-${maxNum + 1}`;
  }, [farmerBills]);

  const handleAddCustomVariety = () => {
    if (!newVarietyInput.trim()) return;
    addMangoVariety(newVarietyInput.trim());
    setNewVarietyInput('');
    setShowAddVariety(false);
  };

  const handleSavePatti = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!farmerName.trim()) {
      setErrorMsg('Please enter the Farmer Name.');
      return;
    }
    if (totalWeightKg <= 0) {
      setErrorMsg('Please enter Quantity (KG) greater than 0.');
      return;
    }
    const missingRate = computedItems.some(
      (item) => !isWastageVariety(item.variety) && item.quantityKg > 0 && item.ratePerKg <= 0
    );
    if (missingRate) {
      setErrorMsg('Please enter Rate / KG (₹) for all mango variety lines.');
      return;
    }

    setIsSaving(true);
    try {
      let finalFarmerId = selectedFarmerId;
      // New farmer without an account automatically has A/C No. set to '0'
      const cleanAcc = accountNumber.trim() || '0';

      if (!finalFarmerId) {
        finalFarmerId = `FARMER-${Date.now()}`;
        await saveFarmer({
          id: finalFarmerId,
          accountNumber: cleanAcc,
          name: farmerName.trim(),
          village: village.trim() || 'Srinivasapur',
          mobile: mobile.trim() || 'N/A',
          oldBalance: 0,
          advanceGiven: 0,
          seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }

      const paymentStatus: FarmerBill['paymentStatus'] =
        paidNum >= netPayable && netPayable > 0
          ? 'Paid'
          : paidNum > 0
          ? 'Partial'
          : 'Unpaid';

      const nowIso = new Date().toISOString();
      const staffName = currentUser?.name || 'MST';

      const finalBillDate = derivedArrivalDate || billDate;

      const newBill: FarmerBill = {
        id: `FB-${Date.now()}`,
        billNumber: nextBillNumber,
        date: finalBillDate,
        farmerId: finalFarmerId,
        farmerName: farmerName.trim(),
        accountNumber: cleanAcc,
        village: village.trim() || 'Srinivasapur',
        mobile: mobile.trim() || 'N/A',
        items: computedItems,
        totalWeightKg,
        grossAmount,
        unloadingRatePerKg: Number(unloadingRatePerKg) || 0,
        unloadingDeduction,
        vehicleRentDeduction: rentNum,
        advanceDeduction: advNum,
        otherExpenditure: otherNum,
        totalDeductions,
        netPayable,
        paidAmount: paidNum,
        balanceAmount,
        paymentStatus,
        paymentMode,
        isGiven: markGivenOnSave,
        ...(markGivenOnSave ? { givenAt: nowIso, givenBy: staffName } : {}),
        printCount: 0,
        seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
        createdBy: staffName,
        createdAt: nowIso,
      };

      const linkedLotIds = lines.map((l) => l.lotId).filter((id): id is string => Boolean(id));
      const linkedTollIds = lines.map((l) => l.tollId).filter((id): id is string => Boolean(id));
      await saveFarmerBill(newBill, linkedLotIds, linkedTollIds);
      setPreviewBill(newBill);
      setBannerMsg(`Saved Farmer Harvest Patti ${newBill.billNumber} & synced with Farmer Ledger!`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? `Failed to save patti: ${err.message}` : 'Failed to save Farmer Patti.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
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

      <form onSubmit={handleSavePatti} className="space-y-6">
        {/* Farmer Header Card */}
        <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-700/80">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Farmer Harvest Billing (Patti / ರೈತರ ಪಟ್ಟಿ)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bill Number: <strong className="font-mono text-slate-800 dark:text-amber-300">{nextBillNumber}</strong> ·
                Multi-variety patti with 90% effective rate, unloading & rent deductions
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unbilledFarmerTolls.length > 0 && (
                <button
                  type="button"
                  onClick={handleImportFarmerTollEntries}
                  className="px-3.5 py-2 bg-emerald-100 dark:bg-emerald-950/70 hover:bg-emerald-200 dark:hover:bg-emerald-900/80 text-emerald-950 dark:text-emerald-200 border border-transparent dark:border-emerald-800 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Import {unbilledFarmerTolls.length} Toll Section Entry(s) + Ref Rate
                  </span>
                </button>
              )}

              {unbilledFarmerLots.length > 0 && (
                <button
                  type="button"
                  onClick={handleImportFarmerArrivedLots}
                  className="px-3.5 py-2 bg-amber-100 dark:bg-amber-950/70 hover:bg-amber-200 dark:hover:bg-amber-900/80 text-amber-950 dark:text-amber-200 border border-transparent dark:border-amber-800 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    Import {unbilledFarmerLots.length} Arrived Gate Lot(s) for {farmerName}
                  </span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-6 gap-4">
            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Registered Farmer
              </label>
              <select
                value={selectedFarmerId}
                onChange={(e) => handleSelectFarmer(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">-- New Farmer (Enter Details) --</option>
                {farmers.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.accountNumber} · {f.name} ({f.village})
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Farmer Name / ರೈತರ ಹೆಸರು *
              </label>
              <input
                type="text"
                required
                value={farmerName}
                onChange={(e) => handleFarmerNameChange(e.target.value)}
                placeholder="Enter Farmer Name"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">A/C No.</label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Bill Date (Arrival Date)
              </label>
              <input
                type="date"
                value={derivedArrivalDate || billDate}
                readOnly={Boolean(derivedArrivalDate)}
                onChange={(e) => {
                  if (!derivedArrivalDate) {
                    setBillDate(e.target.value);
                  }
                }}
                className={`w-full px-3 py-2 border rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 ${
                  derivedArrivalDate
                    ? 'bg-emerald-50/70 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700 cursor-not-allowed'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              />
              {derivedArrivalDate && (
                <p className="mt-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                  Auto-synced to Mango Arrival Date ({derivedArrivalDate})
                </p>
              )}
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Village / ಊರು</label>
              <input
                type="text"
                value={village}
                onChange={(e) => setVillage(e.target.value)}
                placeholder="Enter Village"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Mobile Number</label>
              <input
                type="text"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="10-digit Mobile"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Multi-Variety Line Items */}
        <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-700/80">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Mango Harvest Varieties & Lot Line Items
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Effective Bill Rate = Entered Rate × 0.90 · Line Gross = Math.ceil(Qty KG × Effective Rate)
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
                  setLines([
                    ...lines,
                    {
                      id: `LINE-${Date.now()}`,
                      lotNumber: `${lines.length + 1}`,
                      variety: varieties[1] || varieties[0] || 'Totapuri',
                      boxCount: 0,
                      quantityKg: 0,
                      ratePerKg: '',
                      unloadingApplicable: true,
                    },
                  ])
                }
                className="px-3.5 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-amber-400 dark:text-white" />
                <span>Add Variety Line</span>
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase bg-slate-50 dark:bg-slate-900/60">
                  <th className="py-2.5 px-3">Lot #</th>
                  <th className="py-2.5 px-3">Mango Variety / ತಳಿ</th>
                  <th className="py-2.5 px-3 text-right">Loose Net (KG)</th>
                  <th className="py-2.5 px-3 text-right">Enter Rate / KG</th>
                  <th className="py-2.5 px-3 text-right">Bill Rate / KG (90%)</th>
                  {unloadingMode === 'item' && (
                    <th className="py-2.5 px-3 text-center">Unload This Row?</th>
                  )}
                  <th className="py-2.5 px-3 text-right">Gross Amount</th>
                  <th className="py-2.5 px-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
                {lines.map((line, index) => {
                  const computed = computedItems[index];
                  return (
                    <tr key={line.id}>
                      <td className="py-2.5 px-3">
                        <input
                          type="text"
                          value={line.lotNumber}
                          onChange={(e) => {
                            const next = [...lines];
                            next[index].lotNumber = e.target.value;
                            setLines(next);
                          }}
                          placeholder="1 / 1.1"
                          className="w-16 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono font-bold text-xs text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={line.variety}
                          onChange={(e) => {
                            const next = [...lines];
                            next[index].variety = e.target.value;
                            setLines(next);
                          }}
                          className="w-48 px-2 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded font-semibold text-xs text-slate-900 dark:text-slate-100 cursor-pointer"
                        >
                          {varieties.map((v) => (
                            <option key={v} value={v}>
                              {v}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          placeholder="Weight KG"
                          value={line.quantityKg === 0 ? '' : line.quantityKg}
                          onChange={(e) => {
                            const next = [...lines];
                            next[index].quantityKg = parseFloat(e.target.value) || 0;
                            setLines(next);
                          }}
                          className="w-28 px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded font-mono font-bold text-right text-xs text-slate-900 dark:text-slate-100"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required={!isWastageVariety(line.variety)}
                          placeholder={isWastageVariety(line.variety) ? '0 (Wastage)' : 'Enter Rate ₹'}
                          value={line.ratePerKg}
                          onChange={(e) => {
                            const next = [...lines];
                            next[index].ratePerKg = e.target.value;
                            setLines(next);
                          }}
                          className="w-28 px-2 py-1.5 border border-amber-400 dark:border-amber-600 bg-amber-50/40 dark:bg-amber-950/30 rounded font-mono font-bold text-right text-xs text-slate-900 dark:text-amber-300 placeholder:font-sans placeholder:font-normal placeholder:text-slate-400 focus:outline-none focus:border-amber-600"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">
                        ₹{computed?.effectiveRatePerKg || 0}
                      </td>
                      {unloadingMode === 'item' && (
                        <td className="py-2.5 px-3 text-center">
                          <input
                            type="checkbox"
                            checked={line.unloadingApplicable}
                            onChange={(e) => {
                              const next = [...lines];
                              next[index].unloadingApplicable = e.target.checked;
                              setLines(next);
                            }}
                            className="w-4 h-4 accent-amber-600 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                        {formatINR(computed?.grossAmount || 0, false)}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setLines(lines.filter((_, i) => i !== index))}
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
          </div>
        </div>

        {/* Deductions & Net Payable Summary */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div className="lg:col-span-7 bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700/80">
              <div className="flex items-center gap-2">
                <Calculator className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  Unloading & Vehicle Rent Deductions
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-600 dark:text-slate-300 font-semibold">Unloading Rate / 1000 KG (₹):</span>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={unloadingRatePerKg}
                  onChange={(e) => setUnloadingRatePerKg(parseFloat(e.target.value) || 0)}
                  className="w-20 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded font-mono font-bold text-right text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            {/* 4 Unloading Deduction Modes */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Unloading Deduction Mode (ಇಳಿಸುವ ಕೂಲಿ — ₹{unloadingRatePerKg} / 1000 KG):
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(
                  [
                    { id: 'all', label: 'All Weight', sub: `${formatNumberIN(totalWeightKg, 1)} KG` },
                    { id: 'item', label: 'Item-wise', sub: 'Checkbox per row' },
                    { id: 'custom', label: 'Custom KG', sub: 'Manual unloaded KG' },
                    { id: 'none', label: 'None (₹0)', sub: 'No unloading charge' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setUnloadingMode(mode.id)}
                    className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      unloadingMode === mode.id
                        ? 'bg-slate-900 dark:bg-amber-500 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                        : 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="text-xs font-bold">{mode.label}</div>
                    <div
                      className={`text-[10px] ${
                        unloadingMode === mode.id ? 'text-amber-300 dark:text-slate-900 font-semibold' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {mode.sub}
                    </div>
                  </button>
                ))}
              </div>

              {unloadingMode === 'custom' && (
                <div className="mt-3 flex items-center gap-3 bg-amber-50/70 dark:bg-amber-950/40 p-3 rounded-lg border border-amber-200 dark:border-amber-800/80">
                  <label className="text-xs font-semibold text-slate-800 dark:text-amber-200">
                    Enter Custom Unloaded Weight (KG):
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={customTotalUnloadedKg}
                    onChange={(e) => setCustomTotalUnloadedKg(e.target.value)}
                    placeholder="Enter Unloaded KG"
                    className="w-36 px-3 py-1.5 bg-white border border-amber-400 dark:border-amber-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                  />
                  <span className="text-xs font-mono text-slate-600 dark:text-amber-300">
                    = {formatINR(unloadingDeduction, false)}
                  </span>
                </div>
              )}
            </div>

            {/* Vehicle Rent Deduction & Optional Expenditures */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-slate-200 dark:border-slate-700/80">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Vehicle Rent / ಬಾಡಿಗೆ (₹)
                  </label>
                  <label className="flex items-center gap-1 text-[11px] font-semibold text-amber-800 dark:text-amber-400 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deductRent}
                      onChange={(e) => setDeductRent(e.target.checked)}
                      className="accent-amber-600"
                    />
                    <span>Deduct Rent</span>
                  </label>
                </div>
                <input
                  type="number"
                  min="0"
                  step="any"
                  disabled={!deductRent}
                  placeholder="Enter Rent ₹"
                  value={vehicleRentDeduction}
                  onChange={(e) => setVehicleRentDeduction(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 disabled:bg-slate-100 dark:disabled:bg-slate-900/50"
                />
              </div>

              <div>
                <div className="flex items-center justify-between gap-1 mb-1">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Advance Deduction (₹)
                  </label>
                  {matchedFarmerRecord && matchedFarmerRecord.advanceGiven > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setAdvanceDeduction(String(matchedFarmerRecord.advanceGiven))
                      }
                      className="text-[10px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/70 px-1.5 py-0.5 rounded cursor-pointer"
                    >
                      Apply ₹{formatNumberIN(matchedFarmerRecord.advanceGiven, 0)} Adv
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={advanceDeduction}
                  onChange={(e) => setAdvanceDeduction(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
                {matchedFarmerRecord &&
                  (matchedFarmerRecord.advanceGiven > 0 || matchedFarmerRecord.oldBalance > 0) && (
                    <p className="mt-1 text-[10px] text-slate-500 dark:text-slate-400 font-mono">
                      Ledger: Adv {formatINR(matchedFarmerRecord.advanceGiven, false)} · Old Bal{' '}
                      {formatINR(matchedFarmerRecord.oldBalance, false)}
                    </p>
                  )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Weighment Fee / Other Exp. (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                  value={otherExpenditure}
                  onChange={(e) => setOtherExpenditure(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-700/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Counter Payout Now (₹)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="Enter Paid ₹"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-emerald-700 dark:text-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={() => setPaidAmount(String(netPayable))}
                    className="px-2.5 py-2 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    Full Pay
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Payment Mode
                </label>
                <select
                  value={paymentMode}
                  onChange={(e) =>
                    setPaymentMode(e.target.value as 'Cash' | 'UPI' | 'NEFT' | 'Credit')
                  }
                  className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                >
                  <option value="Cash">Cash at Counter</option>
                  <option value="UPI">UPI / PhonePe / GPay</option>
                  <option value="NEFT">NEFT / RTGS Bank Transfer</option>
                  <option value="Credit">Keep in Farmer Ledger Credit</option>
                </select>
              </div>

              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={markGivenOnSave}
                    onChange={(e) => setMarkGivenOnSave(e.target.checked)}
                    className="w-4 h-4 accent-emerald-600"
                  />
                  <span>Mark Bill as ✓ Given (ನೀಡಲಾಗಿದೆ)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Live Patti Calculation Summary */}
          <div className="lg:col-span-5 bg-slate-900 text-white rounded-xl p-6 flex flex-col justify-between">
            <div className="space-y-2.5 text-xs font-mono">
              <div className="flex justify-between text-slate-400">
                <span>Total Harvest Weight:</span>
                <strong className="text-white">{formatNumberIN(totalWeightKg, 1)} KG</strong>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Gross Crop Amount:</span>
                <strong className="text-white">{formatINR(grossAmount, false)}</strong>
              </div>
              <div className="flex justify-between text-amber-400/90">
                <span>
                  Unloading Deduction ({unloadingMode.toUpperCase()} @ ₹{unloadingRatePerKg}/1000kg):
                </span>
                <span>- {formatINR(unloadingDeduction, false)}</span>
              </div>
              <div className="flex justify-between text-amber-400/90">
                <span>Vehicle Rent / ಬಾಡಿಗೆ:</span>
                <span>- {formatINR(rentNum, false)}</span>
              </div>
              {(advNum > 0 || otherNum > 0) && (
                <div className="flex justify-between text-amber-400/90">
                  <span>Advance + Other Exp:</span>
                  <span>- {formatINR(advNum + otherNum, false)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-300 pt-1 border-t border-slate-800">
                <span>Total Expenditures:</span>
                <strong>- {formatINR(totalDeductions, false)}</strong>
              </div>

              <div className="pt-3 border-t border-slate-700 flex justify-between items-baseline">
                <span className="text-sm font-sans font-bold text-amber-400">
                  NET PAYABLE (ನಿವ್ವಳ ಮೊತ್ತ):
                </span>
                <span className="text-2xl font-black text-white">
                  {formatINR(netPayable, false)}
                </span>
              </div>

              <p className="text-[11px] font-sans text-slate-400 italic pt-1">
                {amountToIndianWords(netPayable)}
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-800 flex items-center justify-between gap-3">
              <div className="text-xs font-mono">
                <span className="text-slate-400">Balance to Ledger: </span>
                <strong className="text-emerald-400">{formatINR(balanceAmount, false)}</strong>
              </div>

              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-slate-950 font-bold text-xs rounded-lg flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-4 h-4" />
                <span>{isSaving ? 'Saving Patti...' : 'Save & Print Farmer Patti'}</span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {previewBill && (
        <PhysicalInvoiceModal
          billType="farmer"
          bills={[previewBill]}
          autoPrint={true}
          onClose={() => setPreviewBill(null)}
        />
      )}
    </div>
  );
};
