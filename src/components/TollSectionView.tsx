import React, { useState, useMemo } from 'react';
import {
  Scale,
  ArrowRight,
  Plus,
  Search,
  Edit3,
  Trash2,
  FileSpreadsheet,
  Truck,
  CheckCircle2,
  Tag,
  X,
  AlertTriangle,
  Filter,
  Layers,
  Clock,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useMandi } from '../context/MandiContext';
import { ActiveModule, TollEntry } from '../types';
import {
  getTodayISO,
  getCurrentTimeFormatted,
  formatINR,
  formatNumberIN,
} from '../utils/formatters';

interface TollSectionViewProps {
  onNavigate: (mod: ActiveModule) => void;
}

interface FarmerVehicleLoadRow {
  rowId: string;
  gateLotId: string;
  lotNumber: string;
  farmerId: string;
  farmerName: string;
  farmerAccountNumber: string;
  farmerVillage: string;
  variety: string;
  boxCount: string;
  weighmentMode: 'vehicle' | 'basket20';
  basket20Count: string; // Count of 20 KG baskets (multiplies by 20 KG)
  oddQuantityKg: string; // Remaining loose/odd KG
  initialVehicleWeightKg: string;
  finalVehicleWeightKg: string;
  manualNetKg: string; // fallback if weighed without vehicle
  referenceRatePerKg: string;
  rateReferenceNote: string;
}

export const TollSectionView: React.FC<TollSectionViewProps> = ({ onNavigate }) => {
  const {
    farmers,
    buyers,
    inwardLots,
    tollEntries,
    varieties,
    addMangoVariety,
    selectedSeasonId,
    currentUser,
    operationalRates,
    saveFarmer,
    saveBuyer,
    saveTollEntry,
    saveTollBatch,
    deleteTollEntry,
    setTollEntriesForFarmerBill,
    setTollEntriesForBuyerBill,
  } = useMandi();

  // ============================================================================
  // 1. BUYER & VEHICLE HEADER STATE (One Buyer buying many Farmers' mangoes)
  // ============================================================================
  const [tollDate, setTollDate] = useState<string>(getTodayISO());
  const [selectedBuyerId, setSelectedBuyerId] = useState<string>('');
  const [buyerName, setBuyerName] = useState<string>('');
  const [buyerCode, setBuyerCode] = useState<string>('');
  const [buyerLocation, setBuyerLocation] = useState<string>('Bengaluru');
  const [vehicleNumber, setVehicleNumber] = useState<string>('');

  // Inline custom variety state
  const [showAddVariety, setShowAddVariety] = useState<boolean>(false);
  const [newVarietyInput, setNewVarietyInput] = useState<string>('');

  // ============================================================================
  // 2. SEQUENTIAL MULTI-FARMER VEHICLE WEIGHMENT ROWS
  //    Each row has Initial Vehicle Weight -> Final Vehicle Weight -> Net Mango KG
  //    Adding the next Farmer automatically chains the previous Final Weight as Initial Weight!
  // ============================================================================
  const [farmerRows, setFarmerRows] = useState<FarmerVehicleLoadRow[]>([
    {
      rowId: `ROW-1`,
      gateLotId: '',
      lotNumber: '1',
      farmerId: '',
      farmerName: '',
      farmerAccountNumber: '0',
      farmerVillage: 'Srinivasapur',
      variety: varieties[0] || 'Totapuri',
      boxCount: '',
      weighmentMode: 'vehicle',
      basket20Count: '',
      oddQuantityKg: '',
      initialVehicleWeightKg: '',
      finalVehicleWeightKg: '',
      manualNetKg: '',
      referenceRatePerKg: '',
      rateReferenceNote: '',
    },
  ]);

  // View & Filter State for Recorded Toll Register
  const [registerViewMode, setRegisterViewMode] = useState<'grouped' | 'table'>('grouped');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [dateFilter, setDateFilter] = useState<string>('ALL');
  const [farmerFilter, setFarmerFilter] = useState<string>('ALL');
  const [buyerFilter, setBuyerFilter] = useState<string>('ALL');

  // Edit / Complete Final Weight Modal State for a Single Saved Toll Entry
  const [editingSingleEntry, setEditingSingleEntry] = useState<TollEntry | null>(null);
  const [editWeighmentMode, setEditWeighmentMode] = useState<'vehicle' | 'basket20'>('vehicle');
  const [editBasket20Count, setEditBasket20Count] = useState<string>('');
  const [editOddKg, setEditOddKg] = useState<string>('');
  const [editInitialWt, setEditInitialWt] = useState<string>('');
  const [editFinalWt, setEditFinalWt] = useState<string>('');
  const [editNetKg, setEditNetKg] = useState<string>('');
  const [editRefRate, setEditRefRate] = useState<string>('');
  const [editRefNote, setEditRefNote] = useState<string>('');
  const [editVariety, setEditVariety] = useState<string>('');

  // Feedback & Delete Confirmation State
  const [bannerMsg, setBannerMsg] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [deleteTarget, setDeleteTarget] = useState<TollEntry | null>(null);

  // Check if the selected Buyer/Vehicle already has previous weighment steps on this date
  const existingVehicleEntriesToday = useMemo(() => {
    if (!buyerName.trim() && !vehicleNumber.trim()) return [];
    return tollEntries
      .filter(
        (t) =>
          t.date === tollDate &&
          ((buyerName.trim() &&
            t.buyerName.toLowerCase() === buyerName.trim().toLowerCase()) ||
            (vehicleNumber.trim() &&
              (t.vehicleNumber || '').toLowerCase() ===
                vehicleNumber.trim().toLowerCase()))
      )
      .sort((a, b) => (a.loadSequence || 0) - (b.loadSequence || 0));
  }, [tollEntries, tollDate, buyerName, vehicleNumber]);

  const lastRecordedFinalVehicleWeight = useMemo(() => {
    for (let i = existingVehicleEntriesToday.length - 1; i >= 0; i--) {
      const fw = existingVehicleEntriesToday[i].finalVehicleWeightKg;
      if (fw && fw > 0) return fw;
    }
    return 0;
  }, [existingVehicleEntriesToday]);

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

  // Buyer Selection Handlers
  const handleSelectBuyer = (bId: string) => {
    setSelectedBuyerId(bId);
    const b = buyers.find((item) => item.id === bId);
    if (b) {
      setBuyerName(b.name);
      setBuyerCode(b.buyerCode);
      setBuyerLocation(b.location || 'Bengaluru');
      if (b.vehicleNumber && b.vehicleNumber !== 'N/A') {
        setVehicleNumber(b.vehicleNumber);
      }
    } else {
      setBuyerName('');
      setBuyerCode(nextAutoBuyerCode);
      setBuyerLocation('Bengaluru');
    }
  };

  const handleBuyerNameInput = (val: string) => {
    setBuyerName(val);
    const matched = buyers.find(
      (b) => b.name.trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      setSelectedBuyerId(matched.id);
      setBuyerCode(matched.buyerCode);
      setBuyerLocation(matched.location);
      if (matched.vehicleNumber && matched.vehicleNumber !== 'N/A') {
        setVehicleNumber(matched.vehicleNumber);
      }
    } else {
      setSelectedBuyerId('');
      if (!buyerCode.trim()) {
        setBuyerCode(nextAutoBuyerCode);
      }
    }
  };

  // Update a specific Farmer row and automatically chain Final Weight -> Next Row's Initial Weight!
  const updateFarmerRow = (
    idx: number,
    patch: Partial<FarmerVehicleLoadRow>
  ) => {
    setFarmerRows((prev) => {
      const next = [...prev];
      const updatedRow = { ...next[idx], ...patch };

      // When in 20 KG Basket mode, if basket20Count or oddQuantityKg or initialVehicleWeightKg changes:
      // chain effective vehicle weight (keep Crates/boxCount completely separate from 20 KG weighing baskets!)
      if (updatedRow.weighmentMode === 'basket20') {
        const bCount = Math.max(0, parseInt(updatedRow.basket20Count, 10) || 0);
        const oddWt = Math.max(0, parseFloat(updatedRow.oddQuantityKg) || 0);
        const basketNetKg = Math.round((bCount * 20 + oddWt) * 100) / 100;
        const initW = Math.max(0, parseFloat(updatedRow.initialVehicleWeightKg) || 0);
        if (initW > 0 && basketNetKg > 0) {
          const effFinal = Math.round((initW + basketNetKg) * 100) / 100;
          updatedRow.finalVehicleWeightKg = String(effFinal);
        } else if (basketNetKg === 0) {
          updatedRow.finalVehicleWeightKg = '';
        }
      }

      next[idx] = updatedRow;

      // Chain effective Final Weight into subsequent rows in the Vehicle Weight Progression Chain
      for (let k = idx; k < next.length - 1; k++) {
        const curr = next[k];
        if (curr.finalVehicleWeightKg !== '') {
          next[k + 1] = {
            ...next[k + 1],
            initialVehicleWeightKg: curr.finalVehicleWeightKg,
          };
          if (next[k + 1].weighmentMode === 'basket20') {
            const nbCount = Math.max(0, parseInt(next[k + 1].basket20Count, 10) || 0);
            const noddWt = Math.max(0, parseFloat(next[k + 1].oddQuantityKg) || 0);
            const nNetKg = Math.round((nbCount * 20 + noddWt) * 100) / 100;
            const nInit = Math.max(0, parseFloat(next[k + 1].initialVehicleWeightKg) || 0);
            if (nInit > 0 && nNetKg > 0) {
              next[k + 1] = {
                ...next[k + 1],
                finalVehicleWeightKg: String(Math.round((nInit + nNetKg) * 100) / 100),
              };
            }
          }
        }
      }
      return next;
    });
  };

  // Select a Registered Farmer for row `idx`
  const handleSelectRowFarmer = (idx: number, fId: string) => {
    const f = farmers.find((item) => item.id === fId);
    if (f) {
      updateFarmerRow(idx, {
        farmerId: f.id,
        farmerName: f.name,
        farmerAccountNumber: f.accountNumber || '0',
        farmerVillage: f.village || 'Srinivasapur',
      });
    } else {
      updateFarmerRow(idx, {
        farmerId: '',
        farmerName: '',
        farmerAccountNumber: '0',
        farmerVillage: 'Srinivasapur',
      });
    }
  };

  // Type Farmer Name on row `idx`
  const handleRowFarmerNameInput = (idx: number, val: string) => {
    const matched = farmers.find(
      (f) => f.name.trim().toLowerCase() === val.trim().toLowerCase()
    );
    if (matched) {
      updateFarmerRow(idx, {
        farmerId: matched.id,
        farmerName: val,
        farmerAccountNumber: matched.accountNumber || '0',
        farmerVillage: matched.village || 'Srinivasapur',
      });
    } else {
      updateFarmerRow(idx, {
        farmerId: '',
        farmerName: val,
        farmerAccountNumber: '0',
      });
    }
  };

  // Link an Arrived Gate Lot to row `idx`
  const handleSelectRowGateLot = (idx: number, lotId: string) => {
    const lot = inwardLots.find((l) => l.id === lotId);
    if (lot) {
      updateFarmerRow(idx, {
        gateLotId: lot.id,
        lotNumber: lot.lotNumber,
        farmerId: lot.farmerId,
        farmerName: lot.farmerName,
        farmerAccountNumber: lot.accountNumber || '0',
        farmerVillage: lot.village || 'Srinivasapur',
        variety: lot.variety,
        boxCount: lot.boxCount > 0 ? String(lot.boxCount) : '',
        ...(lot.totalWeightKg > 0 &&
        !farmerRows[idx].initialVehicleWeightKg &&
        !farmerRows[idx].finalVehicleWeightKg
          ? { manualNetKg: String(lot.totalWeightKg) }
          : {}),
      });
    } else {
      updateFarmerRow(idx, { gateLotId: '' });
    }
  };

  // Add Next Farmer's Mango Load row — automatically chains previous row's Final Weight as new row's Initial Weight!
  const handleAddNextFarmerRow = (mode: 'vehicle' | 'basket20' = 'vehicle') => {
    setFarmerRows((prev) => {
      const lastRow = prev[prev.length - 1];
      let chainedInitialWt = '';
      if (lastRow) {
        if (lastRow.finalVehicleWeightKg) {
          chainedInitialWt = lastRow.finalVehicleWeightKg;
        } else if (lastRow.weighmentMode === 'basket20') {
          const bCount = Math.max(0, parseInt(lastRow.basket20Count, 10) || 0);
          const oddWt = Math.max(0, parseFloat(lastRow.oddQuantityKg) || 0);
          const lastInit = Math.max(0, parseFloat(lastRow.initialVehicleWeightKg) || 0);
          const bNet = Math.round((bCount * 20 + oddWt) * 100) / 100;
          if (lastInit > 0 && bNet > 0) {
            chainedInitialWt = String(Math.round((lastInit + bNet) * 100) / 100);
          }
        }
      }
      if (!chainedInitialWt && lastRecordedFinalVehicleWeight > 0) {
        chainedInitialWt = String(lastRecordedFinalVehicleWeight);
      }

      return [
        ...prev,
        {
          rowId: `ROW-${Date.now()}-${prev.length + 1}`,
          gateLotId: '',
          lotNumber: String(prev.length + 1),
          farmerId: '',
          farmerName: '',
          farmerAccountNumber: '0',
          farmerVillage: 'Srinivasapur',
          variety: lastRow?.variety || varieties[0] || 'Totapuri',
          boxCount: '',
          weighmentMode: mode,
          basket20Count: '',
          oddQuantityKg: '',
          initialVehicleWeightKg: chainedInitialWt,
          finalVehicleWeightKg: '',
          manualNetKg: '',
          referenceRatePerKg: lastRow?.referenceRatePerKg || '',
          rateReferenceNote: '',
        },
      ];
    });
  };

  // Compute Net Mango KG and Reference Amounts for each row
  const computedRows = useMemo(() => {
    return farmerRows.map((row, idx) => {
      const initWt = Math.max(0, parseFloat(row.initialVehicleWeightKg) || 0);
      let finalWt = Math.max(0, parseFloat(row.finalVehicleWeightKg) || 0);
      const basketCount = Math.max(0, parseInt(row.basket20Count, 10) || 0);
      const basketMultipliedKg = basketCount * 20;
      const oddKg = Math.max(0, parseFloat(row.oddQuantityKg) || 0);

      let netMangoKg = 0;
      let isPendingFinalWt = false;

      if (row.weighmentMode === 'basket20') {
        netMangoKg = Math.round((basketMultipliedKg + oddKg) * 100) / 100;
        isPendingFinalWt = false;
        if (initWt > 0 && netMangoKg > 0) {
          finalWt = Math.round((initWt + netMangoKg) * 100) / 100;
        }
      } else {
        const hasVehicleWeights =
          row.initialVehicleWeightKg.trim() !== '' ||
          row.finalVehicleWeightKg.trim() !== '';

        if (hasVehicleWeights) {
          if (initWt > 0 && row.finalVehicleWeightKg.trim() === '') {
            // Vehicle initial weight entered, waiting for final weight after loading
            netMangoKg = 0;
            isPendingFinalWt = true;
          } else if (finalWt >= initWt && finalWt > 0) {
            netMangoKg = Math.round((finalWt - initWt) * 100) / 100;
          }
        } else {
          netMangoKg = Math.max(0, parseFloat(row.manualNetKg) || 0);
        }
      }

      const refRate = Math.max(0, parseFloat(row.referenceRatePerKg) || 0);
      const effFarmerRate90 = Math.round(refRate * 0.9 * 100) / 100;
      const estBuyerAmt = Math.round(netMangoKg * refRate);
      const estFarmerAmt = Math.ceil(netMangoKg * effFarmerRate90);

      return {
        ...row,
        stepNumber: existingVehicleEntriesToday.length + idx + 1,
        initWt,
        finalWt,
        basketCount,
        basketMultipliedKg,
        oddKg,
        netMangoKg,
        isPendingFinalWt,
        refRate,
        effFarmerRate90,
        estBuyerAmt,
        estFarmerAmt,
      };
    });
  }, [farmerRows, existingVehicleEntriesToday.length]);

  const totalSessionNetMangoKg = useMemo(
    () => computedRows.reduce((s, r) => s + r.netMangoKg, 0),
    [computedRows]
  );
  const totalSessionBuyerGross = useMemo(
    () => computedRows.reduce((s, r) => s + r.estBuyerAmt, 0),
    [computedRows]
  );
  const totalSessionFarmerGross = useMemo(
    () => computedRows.reduce((s, r) => s + r.estFarmerAmt, 0),
    [computedRows]
  );
  const unloadingRatePerTon = operationalRates.farmerUnloadingRatePerKg || 300;
  const totalSessionUnloading = Math.ceil(
    (totalSessionNetMangoKg * unloadingRatePerTon) / 1000
  );

  const handleAddVarietyInline = () => {
    if (!newVarietyInput.trim()) return;
    addMangoVariety(newVarietyInput.trim());
    setNewVarietyInput('');
    setShowAddVariety(false);
  };

  // Save All Multi-Farmer Vehicle Weighment Rows for This Buyer
  const handleSaveVehicleTollSheet = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!buyerName.trim()) {
      setErrorMsg('Please select or enter the Buyer Name who is purchasing the mangoes.');
      return;
    }

    for (let i = 0; i < computedRows.length; i++) {
      const r = computedRows[i];
      if (!r.farmerName.trim()) {
        setErrorMsg(`Step #${i + 1}: Please select or enter the Farmer Name.`);
        return;
      }
        if (r.weighmentMode === 'basket20' && r.netMangoKg <= 0) {
          setErrorMsg(
            `Step #${i + 1} (${r.farmerName}): Please enter 20 KG Basket Count or Remaining Odd Quantity (KG).`
          );
          return;
        }
        if (
          r.weighmentMode === 'vehicle' &&
          r.initWt > 0 &&
          r.finalVehicleWeightKg.trim() !== '' &&
          r.finalWt < r.initWt
        ) {
          setErrorMsg(
            `Step #${i + 1} (${r.farmerName}): Final Vehicle Weight (${r.finalWt} KG) cannot be less than Initial Vehicle Weight (${r.initWt} KG).`
          );
          return;
        }
        if (
          r.weighmentMode === 'vehicle' &&
          !r.isPendingFinalWt &&
          r.netMangoKg <= 0 &&
          r.initWt <= 0
        ) {
          setErrorMsg(
            `Step #${i + 1} (${r.farmerName}): Please enter Vehicle Initial/Final Weight (KG) or switch to 20 KG Basket Mode.`
          );
          return;
        }
      }

    setIsSaving(true);
    try {
      const nowIso = new Date().toISOString();
      const activeSeason =
        selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId;
      const cleanVehicle = vehicleNumber.trim().toUpperCase();

      // 1. Ensure Buyer exists
      let finalBuyerId = selectedBuyerId;
      const cleanBuyerCode = buyerCode.trim() || nextAutoBuyerCode;
      if (!finalBuyerId) {
        finalBuyerId = `BUYER-${Date.now()}`;
        await saveBuyer({
          id: finalBuyerId,
          buyerCode: cleanBuyerCode,
          name: buyerName.trim(),
          location: buyerLocation.trim() || 'Bengaluru',
          mobile: 'N/A',
          vehicleNumber: cleanVehicle || 'N/A',
          openingDeposit: 0,
          seasonId: activeSeason,
          createdAt: nowIso,
          updatedAt: nowIso,
        });
      }

      // Compute highest existing Toll number to prevent collisions after deletions
      let maxTollNum = 0;
      tollEntries.forEach((t) => {
        const parsed = parseInt(t.tollNumber.replace(/\D/g, ''), 10);
        if (!Number.isNaN(parsed) && parsed > maxTollNum) {
          maxTollNum = parsed;
        }
      });

      // 2. Build TollEntry docs for each Farmer row
      const entriesToSave: TollEntry[] = [];
      for (let i = 0; i < computedRows.length; i++) {
        const r = computedRows[i];
        let rowFarmerId = r.farmerId;
        const cleanFarmerAcc = r.farmerAccountNumber.trim() || '0';

        if (!rowFarmerId) {
          rowFarmerId = `FARMER-${Date.now()}-${i}`;
          await saveFarmer({
            id: rowFarmerId,
            accountNumber: cleanFarmerAcc,
            name: r.farmerName.trim(),
            village: r.farmerVillage.trim() || 'Srinivasapur',
            mobile: 'N/A',
            oldBalance: 0,
            advanceGiven: 0,
            seasonId: activeSeason,
            createdAt: nowIso,
            updatedAt: nowIso,
          });
        }

        const tollNum = `TL-${String(maxTollNum + i + 1).padStart(3, '0')}`;

        const entryDoc: TollEntry = {
          id: `TOLL-${Date.now()}-${i}`,
          tollNumber: tollNum,
          date: tollDate,
          time: getCurrentTimeFormatted(),
          ...(r.gateLotId ? { lotId: r.gateLotId } : {}),
          lotNumber: r.lotNumber.trim() || String(i + 1),
          farmerId: rowFarmerId,
          farmerName: r.farmerName.trim(),
          farmerAccountNumber: cleanFarmerAcc,
          farmerVillage: r.farmerVillage.trim() || 'Srinivasapur',
          buyerId: finalBuyerId,
          buyerName: buyerName.trim(),
          buyerCode: cleanBuyerCode,
          buyerLocation: buyerLocation.trim() || 'Bengaluru',
          ...(cleanVehicle ? { vehicleNumber: cleanVehicle } : {}),
          loadSequence: r.stepNumber,
          weighmentMode: r.weighmentMode,
          ...(r.weighmentMode === 'basket20' && r.basketCount > 0
            ? { basket20Count: r.basketCount }
            : {}),
          ...(r.weighmentMode === 'basket20' && r.oddKg > 0
            ? { oddQuantityKg: r.oddKg }
            : {}),
          ...(r.initWt > 0 ? { initialVehicleWeightKg: r.initWt } : {}),
          ...(r.finalWt > 0 ? { finalVehicleWeightKg: r.finalWt } : {}),
          weighmentStatus: r.isPendingFinalWt ? 'Pending Final Weight' : 'Completed',
          variety: r.variety,
          boxCount: 0,
          quantityKg: r.netMangoKg,
          referenceRatePerKg: r.refRate,
          ...(r.rateReferenceNote.trim()
            ? { rateReferenceNote: r.rateReferenceNote.trim() }
            : {}),
          farmerBilled: false,
          buyerBilled: false,
          seasonId: activeSeason,
          createdBy: currentUser?.name || 'MST',
          createdAt: new Date(Date.now() + i * 10).toISOString(),
        };
        entriesToSave.push(entryDoc);
      }

      await saveTollBatch(entriesToSave);

      // Reset farmer rows, chaining the last Final Vehicle Weight so the clerk can continue if another farmer arrives later!
      const lastSaved = entriesToSave[entriesToSave.length - 1];
      const nextInitWt =
        lastSaved.finalVehicleWeightKg && lastSaved.finalVehicleWeightKg > 0
          ? String(lastSaved.finalVehicleWeightKg)
          : '';

      setFarmerRows([
        {
          rowId: `ROW-${Date.now()}`,
          gateLotId: '',
          lotNumber: String(existingVehicleEntriesToday.length + entriesToSave.length + 1),
          farmerId: '',
          farmerName: '',
          farmerAccountNumber: '0',
          farmerVillage: 'Srinivasapur',
          variety: varieties[0] || 'Totapuri',
          boxCount: '',
          weighmentMode: 'vehicle',
          basket20Count: '',
          oddQuantityKg: '',
          initialVehicleWeightKg: nextInitWt,
          finalVehicleWeightKg: '',
          manualNetKg: '',
          referenceRatePerKg: '',
          rateReferenceNote: '',
        },
      ]);

      setBannerMsg(
        `Saved ${entriesToSave.length} Farmer Vehicle Weighment(s) for Buyer ${buyerName.trim()} (${
          cleanVehicle ? `Vehicle: ${cleanVehicle} · ` : ''
        }Net Mango Loaded: ${formatNumberIN(totalSessionNetMangoKg, 1)} KG)!`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Failed to save Toll Section vehicle entries.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  // Open Modal to Enter Final Weight or Edit an Existing Toll Entry
  const openEditSingleModal = (entry: TollEntry) => {
    setEditingSingleEntry(entry);
    setEditWeighmentMode(entry.weighmentMode || (entry.basket20Count ? 'basket20' : 'vehicle'));
    setEditBasket20Count(
      entry.basket20Count !== undefined && entry.basket20Count > 0
        ? String(entry.basket20Count)
        : ''
    );
    setEditOddKg(
      entry.oddQuantityKg !== undefined && entry.oddQuantityKg > 0
        ? String(entry.oddQuantityKg)
        : ''
    );
    setEditInitialWt(
      entry.initialVehicleWeightKg !== undefined
        ? String(entry.initialVehicleWeightKg)
        : ''
    );
    setEditFinalWt(
      entry.finalVehicleWeightKg !== undefined
        ? String(entry.finalVehicleWeightKg)
        : ''
    );
    setEditNetKg(entry.quantityKg > 0 ? String(entry.quantityKg) : '');
    setEditRefRate(
      entry.referenceRatePerKg > 0 ? String(entry.referenceRatePerKg) : ''
    );
    setEditRefNote(entry.rateReferenceNote || '');
    setEditVariety(entry.variety);
  };

  const handleSaveSingleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSingleEntry) return;

    const initW = Math.max(0, parseFloat(editInitialWt) || 0);
    let finalW = Math.max(0, parseFloat(editFinalWt) || 0);
    const bCount = Math.max(0, parseInt(editBasket20Count, 10) || 0);
    const oddW = Math.max(0, parseFloat(editOddKg) || 0);
    let computedNet = Math.max(0, parseFloat(editNetKg) || 0);
    let status: TollEntry['weighmentStatus'] = 'Completed';

    if (editWeighmentMode === 'basket20') {
      computedNet = Math.round((bCount * 20 + oddW) * 100) / 100;
      if (computedNet <= 0) {
        setErrorMsg('Please enter 20 KG Basket Count or Remaining Odd Quantity (KG).');
        return;
      }
      if (initW > 0) {
        finalW = Math.round((initW + computedNet) * 100) / 100;
      }
      status = 'Completed';
    } else {
      if (initW > 0 && editFinalWt.trim() === '') {
        computedNet = 0;
        status = 'Pending Final Weight';
      } else if (finalW > 0 && initW > 0) {
        if (finalW < initW) {
          setErrorMsg(
            `Final Vehicle Weight (${finalW} KG) cannot be less than Initial Vehicle Weight (${initW} KG).`
          );
          return;
        }
        computedNet = Math.round((finalW - initW) * 100) / 100;
        status = 'Completed';
      }
    }

    const { basket20Count: _oldB, oddQuantityKg: _oldOdd, ...restEntry } = editingSingleEntry;
    const updatedEntry: TollEntry = {
      ...restEntry,
      weighmentMode: editWeighmentMode,
      ...(editWeighmentMode === 'basket20' && bCount > 0
        ? { basket20Count: bCount }
        : {}),
      ...(editWeighmentMode === 'basket20' && oddW > 0
        ? { oddQuantityKg: oddW }
        : {}),
      ...(initW > 0 ? { initialVehicleWeightKg: initW } : {}),
      ...(finalW > 0 ? { finalVehicleWeightKg: finalW } : {}),
      weighmentStatus: status,
      variety: editVariety,
      boxCount: 0,
      quantityKg: computedNet,
      referenceRatePerKg: Math.max(0, parseFloat(editRefRate) || 0),
      ...(editRefNote.trim() ? { rateReferenceNote: editRefNote.trim() } : {}),
    };

    await saveTollEntry(updatedEntry, true);
    setBannerMsg(
      `Updated Toll Entry ${updatedEntry.tollNumber} (${updatedEntry.farmerName} → ${updatedEntry.buyerName}: Net ${updatedEntry.quantityKg} KG @ ₹${updatedEntry.referenceRatePerKg}/kg)`
    );
    setEditingSingleEntry(null);
  };

  // Filtered Toll Entries
  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tollEntries.filter((entry) => {
      if (dateFilter !== 'ALL' && entry.date !== dateFilter) return false;
      if (farmerFilter !== 'ALL' && entry.farmerId !== farmerFilter) return false;
      if (buyerFilter !== 'ALL' && entry.buyerId !== buyerFilter) return false;
      if (!q) return true;
      return (
        entry.tollNumber.toLowerCase().includes(q) ||
        entry.farmerName.toLowerCase().includes(q) ||
        entry.farmerAccountNumber.toLowerCase().includes(q) ||
        entry.buyerName.toLowerCase().includes(q) ||
        entry.buyerCode.toLowerCase().includes(q) ||
        (entry.vehicleNumber && entry.vehicleNumber.toLowerCase().includes(q)) ||
        entry.variety.toLowerCase().includes(q) ||
        entry.lotNumber.toLowerCase().includes(q) ||
        (entry.rateReferenceNote && entry.rateReferenceNote.toLowerCase().includes(q))
      );
    });
  }, [tollEntries, searchQuery, dateFilter, farmerFilter, buyerFilter]);

  // Group filtered entries by Buyer + Vehicle + Date so the user can see 1 Buyer buying multiple Farmers' mangoes on a single vehicle
  const buyerVehicleGroups = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        date: string;
        buyerId: string;
        buyerName: string;
        buyerCode: string;
        buyerLocation: string;
        vehicleNumber: string;
        entries: TollEntry[];
      }
    >();

    // Sort chronologically / by loadSequence ascending inside each group
    const chronological = [...filteredEntries].sort((a, b) => {
      if (a.date !== b.date) return b.date.localeCompare(a.date);
      return (a.loadSequence || 0) - (b.loadSequence || 0);
    });

    chronological.forEach((entry) => {
      const key = `${entry.date}__${entry.buyerId || entry.buyerName}__${
        entry.vehicleNumber || 'NO-VEHICLE'
      }`;
      const existing = map.get(key);
      if (existing) {
        existing.entries.push(entry);
      } else {
        map.set(key, {
          key,
          date: entry.date,
          buyerId: entry.buyerId,
          buyerName: entry.buyerName,
          buyerCode: entry.buyerCode,
          buyerLocation: entry.buyerLocation,
          vehicleNumber: entry.vehicleNumber || '',
          entries: [entry],
        });
      }
    });

    return Array.from(map.values());
  }, [filteredEntries]);

  // Unique dates in tollEntries
  const availableDates = useMemo(() => {
    return Array.from(new Set(tollEntries.map((t) => t.date))).sort((a, b) =>
      b.localeCompare(a)
    );
  }, [tollEntries]);

  // Summary metrics
  const totalWeighedKg = useMemo(
    () => filteredEntries.reduce((s, t) => s + t.quantityKg, 0),
    [filteredEntries]
  );
  const pendingWeighmentsCount = useMemo(
    () =>
      filteredEntries.filter((t) => t.weighmentStatus === 'Pending Final Weight')
        .length,
    [filteredEntries]
  );
  const totalRefBuyerValue = useMemo(
    () =>
      filteredEntries.reduce(
        (s, t) => s + Math.round(t.quantityKg * t.referenceRatePerKg),
        0
      ),
    [filteredEntries]
  );
  const totalRefFarmerValue = useMemo(
    () =>
      filteredEntries.reduce((s, t) => {
        const eff = Math.round(t.referenceRatePerKg * 0.9 * 100) / 100;
        return s + Math.ceil(t.quantityKg * eff);
      }, 0),
    [filteredEntries]
  );

  // Convert Farmer's Toll Entries into Farmer Patti
  const handleSendToFarmerPatti = (entry: TollEntry) => {
    const sameFarmerUnbilled = tollEntries.filter(
      (t) =>
        !t.farmerBilled &&
        t.quantityKg > 0 &&
        (t.farmerId === entry.farmerId ||
          t.farmerName.toLowerCase() === entry.farmerName.toLowerCase()) &&
        t.date === entry.date
    );
    const batch = sameFarmerUnbilled.length > 0 ? sameFarmerUnbilled : [entry];
    setTollEntriesForFarmerBill(batch);
    onNavigate('farmer_billing');
  };

  // Convert Buyer's Toll Entries (all farmers bought by that buyer!) into Buyer Invoice
  const handleSendBuyerGroupToInvoice = (entries: TollEntry[]) => {
    const readyEntries = entries.filter((e) => e.quantityKg > 0);
    if (readyEntries.length === 0) {
      setErrorMsg(
        'Please enter the Final Vehicle Weight (so Net Mango KG > 0) before generating the Buyer Invoice.'
      );
      return;
    }
    setTollEntriesForBuyerBill(readyEntries);
    onNavigate('buyer_billing');
  };

  // Continue adding more Farmer loads to an existing Buyer + Vehicle session
  const handleContinueLoadingVehicle = (group: {
    date: string;
    buyerId: string;
    buyerName: string;
    buyerCode: string;
    buyerLocation: string;
    vehicleNumber: string;
    entries: TollEntry[];
  }) => {
    setTollDate(group.date);
    setSelectedBuyerId(group.buyerId);
    setBuyerName(group.buyerName);
    setBuyerCode(group.buyerCode);
    setBuyerLocation(group.buyerLocation);
    setVehicleNumber(group.vehicleNumber);

    const lastEntry = group.entries[group.entries.length - 1];
    const chainedInit =
      lastEntry?.finalVehicleWeightKg && lastEntry.finalVehicleWeightKg > 0
        ? String(lastEntry.finalVehicleWeightKg)
        : '';

    setFarmerRows([
      {
        rowId: `ROW-CONT-${Date.now()}`,
        gateLotId: '',
        lotNumber: String(group.entries.length + 1),
        farmerId: '',
        farmerName: '',
        farmerAccountNumber: '0',
        farmerVillage: 'Srinivasapur',
        variety: lastEntry?.variety || varieties[0] || 'Totapuri',
        boxCount: '',
        weighmentMode: 'vehicle',
        basket20Count: '',
        oddQuantityKg: '',
        initialVehicleWeightKg: chainedInit,
        finalVehicleWeightKg: '',
        manualNetKg: '',
        referenceRatePerKg:
          lastEntry?.referenceRatePerKg > 0
            ? String(lastEntry.referenceRatePerKg)
            : '',
        rateReferenceNote: '',
      },
    ]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="space-y-6">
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

      {errorMsg && (
        <div className="px-4 py-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-800 rounded-xl text-xs text-red-900 dark:text-red-200 flex items-center justify-between">
          <span className="font-semibold">{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg('')}
            className="text-red-700 dark:text-red-300 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Top KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Buyer Vehicle Loads</span>
            <Truck className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
            {buyerVehicleGroups.length} Vehicles
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {filteredEntries.length} Farmer Loads ·{' '}
            {pendingWeighmentsCount > 0 ? (
              <strong className="text-amber-700 dark:text-amber-400">
                {pendingWeighmentsCount} Pending Final Wt
              </strong>
            ) : (
              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">All Weighed</span>
            )}
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Total Net Mango Weighed</span>
            <Scale className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
            {formatNumberIN(totalWeighedKg, 1)} KG
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Sum of (Final Vehicle Wt − Initial Vehicle Wt)
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Ref. Buyer Value (100% Rate)</span>
            <Tag className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="text-2xl font-black font-mono text-slate-900 dark:text-slate-100 mt-1">
            {formatINR(totalRefBuyerValue, false)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Across all farmers loaded onto buyer vehicles
          </p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold">Ref. Farmer Value (90% Rate)</span>
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
          </div>
          <p className="text-2xl font-black font-mono text-emerald-700 dark:text-emerald-400 mt-1">
            {formatINR(totalRefFarmerValue, false)}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Individual Farmer Pattis @ 90% Effective Rate
          </p>
        </div>
      </div>

      {/* ======================================================================
          MAIN VEHICLE WEIGHMENT & MULTI-FARMER TOLL FORM
         ====================================================================== */}
      <form
        onSubmit={handleSaveVehicleTollSheet}
        className="bg-white rounded-xl border border-slate-200 p-6 space-y-6"
      >
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-amber-400">
              <Scale className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Vehicle Weighment & Multi-Farmer Mango Toll Sheet (ವಾಹನ ತೂಕ ಮತ್ತು ಟೋಲ್ ವಿಭಾಗ)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                One Buyer vehicle loads multiple Farmers&apos; mangoes: Initial Vehicle Weight → Final Weight after loading → Repeats for every Farmer
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {showAddVariety ? (
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg border border-slate-300 dark:border-slate-700">
                <input
                  type="text"
                  value={newVarietyInput}
                  onChange={(e) => setNewVarietyInput(e.target.value)}
                  placeholder="New Variety Name"
                  className="px-2.5 py-1 bg-white border border-slate-300 dark:border-slate-600 rounded text-xs w-36 dark:text-slate-100"
                />
                <button
                  type="button"
                  onClick={handleAddVarietyInline}
                  className="px-2.5 py-1 bg-slate-900 dark:bg-emerald-700 text-white text-xs font-bold rounded cursor-pointer"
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
                + Add Mango Variety
              </button>
            )}
          </div>
        </div>

        {/* STEP 1: BUYER & VEHICLE HEADER (One Buyer + Lorry/Vehicle) */}
        <div className="p-4 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Truck className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span className="text-xs font-extrabold uppercase tracking-wider text-emerald-950 dark:text-emerald-200">
                Step 1: Select Buyer & Loading Vehicle (ಖರೀದಿದಾರರು ಮತ್ತು ಲಾರಿ ವಿವರ)
              </span>
            </div>

            {existingVehicleEntriesToday.length > 0 && (
              <div className="flex items-center gap-2 bg-white dark:bg-slate-900/80 px-3 py-1 rounded-lg border border-emerald-300 dark:border-emerald-700 text-xs">
                <span className="text-slate-600 dark:text-slate-300">
                  Already loaded today:{' '}
                  <strong className="text-slate-900 dark:text-slate-100">
                    {existingVehicleEntriesToday.length} Farmer(s)
                  </strong>
                </span>
                {lastRecordedFinalVehicleWeight > 0 && (
                  <>
                    <span className="text-slate-300 dark:text-slate-600">|</span>
                    <span className="font-mono font-bold text-emerald-800 dark:text-emerald-400">
                      Last Vehicle Wt: {formatNumberIN(lastRecordedFinalVehicleWeight, 0)} KG
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateFarmerRow(0, {
                          initialVehicleWeightKg: String(lastRecordedFinalVehicleWeight),
                        })
                      }
                      className="px-2 py-0.5 bg-emerald-600 text-white text-[11px] font-bold rounded cursor-pointer"
                    >
                      Use as Initial Wt
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Select Registered Buyer
              </label>
              <select
                value={selectedBuyerId}
                onChange={(e) => handleSelectBuyer(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
              >
                <option value="">-- New / Walk-in Buyer --</option>
                {buyers.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.buyerCode} · {b.name}
                    {b.mandiName ? ` — ${b.mandiName}` : ''}
                    {b.mandiMobile ? ` | 📞 ${b.mandiMobile}` : b.mobile && b.mobile !== 'N/A' ? ` | ${b.mobile}` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Buyer Name / ಖರೀದಿದಾರರು *
              </label>
              <input
                type="text"
                required
                value={buyerName}
                onChange={(e) => handleBuyerNameInput(e.target.value)}
                placeholder="Enter Buyer Name"
                className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Buyer Code
              </label>
              <input
                type="text"
                value={buyerCode}
                onChange={(e) => setBuyerCode(e.target.value)}
                placeholder="B-01"
                className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Vehicle / Lorry No. (ವಾಹನ ಸಂಖ್ಯೆ)
              </label>
              <input
                type="text"
                value={vehicleNumber}
                onChange={(e) => setVehicleNumber(e.target.value)}
                placeholder="e.g. KA-07-A-4590"
                className="w-full px-3 py-2 bg-white border border-emerald-400 dark:border-emerald-600 rounded-lg text-xs font-mono font-bold uppercase text-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Toll Date
              </label>
              <input
                type="date"
                value={tollDate}
                onChange={(e) => setTollDate(e.target.value)}
                className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* STEP 2: SEQUENTIAL FARMER MANGO LOADS ON THIS VEHICLE */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                Step 2: Sequential Farmer Mango Weighments on Vehicle ({farmerRows.length}{' '}
                {farmerRows.length === 1 ? 'Farmer Load' : 'Farmer Loads'})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Use <strong>Vehicle Weighbridge (Initial → Final KG)</strong> for lorry weighments, or switch any farmer to{' '}
                <strong className="text-amber-800 dark:text-amber-400">20 KG Basket + Odd KG</strong> for smaller lots (10–1,000 KG) without sending the lorry back to weighbridge.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddNextFarmerRow('basket20')}
                className="px-3 py-2 bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 border border-amber-300 dark:border-amber-700 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Add a Farmer row in 20 KG Basket + Odd KG mode"
              >
                <Plus className="w-3.5 h-3.5 text-amber-800 dark:text-amber-300" />
                <span>+ Small Lot (20 KG Basket)</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddNextFarmerRow('vehicle')}
                className="px-3.5 py-2 bg-slate-900 dark:bg-slate-800 hover:bg-slate-800 dark:hover:bg-slate-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4 text-amber-400" />
                <span>+ Add Next Farmer (Chain Vehicle Wt)</span>
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {computedRows.map((row, idx) => (
              <div
                key={row.rowId}
                className={`p-4 rounded-xl border space-y-3 transition-colors ${
                  row.weighmentMode === 'basket20'
                    ? 'bg-amber-50/35 dark:bg-amber-950/25 border-amber-300/80 dark:border-amber-700/70'
                    : 'bg-slate-50 dark:bg-slate-900/55 border-slate-200 dark:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/90 dark:border-slate-700">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-800 text-amber-400 font-mono text-xs font-black">
                      Load Step #{row.stepNumber}
                    </span>
                    <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                      Farmer #{idx + 1} Mango Weighment
                    </span>

                    {/* Clean Segmented Toggle: Lorry Weighbridge vs 20 KG Basket + Odd KG */}
                    <div className="inline-flex items-center p-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 shadow-2xs">
                      <button
                        type="button"
                        onClick={() =>
                          updateFarmerRow(idx, { weighmentMode: 'vehicle' })
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          row.weighmentMode === 'vehicle'
                            ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        🚛 Lorry Weighbridge
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          updateFarmerRow(idx, { weighmentMode: 'basket20' })
                        }
                        className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap ${
                          row.weighmentMode === 'basket20'
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        🧺 20 KG Basket + Odd KG
                      </button>
                    </div>

                    {idx > 0 && row.initialVehicleWeightKg && (
                      <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/70 text-emerald-950 dark:text-emerald-200 font-mono text-[11px] font-semibold border border-emerald-200 dark:border-emerald-700">
                        Chained Vehicle Wt: {formatNumberIN(row.initWt, 0)} KG
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={row.gateLotId}
                      onChange={(e) => handleSelectRowGateLot(idx, e.target.value)}
                      className="px-2.5 py-1 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-[11px] font-semibold text-slate-700 dark:text-slate-200 min-w-[230px] cursor-pointer"
                    >
                      <option value="">-- Optional: Fill from Gate Arrival Lot --</option>
                      {inwardLots.map((lot) => (
                        <option key={lot.id} value={lot.id}>
                          Lot #{lot.lotNumber} — {lot.farmerName} ({lot.variety})
                        </option>
                      ))}
                    </select>

                    {farmerRows.length > 1 ? (
                      <button
                        type="button"
                        onClick={() =>
                          setFarmerRows((prev) => prev.filter((_, i) => i !== idx))
                        }
                        className="px-2.5 py-1 bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        title="Close / Remove this Farmer row"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Close</span>
                      </button>
                    ) : (
                      (row.farmerName ||
                        row.initialVehicleWeightKg ||
                        row.finalVehicleWeightKg ||
                        row.basket20Count ||
                        row.oddQuantityKg ||
                        row.manualNetKg ||
                        row.referenceRatePerKg) && (
                        <button
                          type="button"
                          onClick={() =>
                            updateFarmerRow(0, {
                              gateLotId: '',
                              farmerId: '',
                              farmerName: '',
                              farmerAccountNumber: '0',
                              basket20Count: '',
                              oddQuantityKg: '',
                              initialVehicleWeightKg: '',
                              finalVehicleWeightKg: '',
                              manualNetKg: '',
                              referenceRatePerKg: '',
                              rateReferenceNote: '',
                            })
                          }
                          className="px-2.5 py-1 bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          title="Clear row"
                        >
                          <X className="w-3.5 h-3.5" />
                          <span>Close / Clear</span>
                        </button>
                      )
                    )}
                  </div>
                </div>

                {/* Row Fields: Farmer + Variety + Weighment Inputs (Vehicle OR 20KG Basket) + Net Mango Wt */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
                  {/* Registered Farmer */}
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Registered Farmer
                    </label>
                    <select
                      value={row.farmerId}
                      onChange={(e) => handleSelectRowFarmer(idx, e.target.value)}
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      <option value="">-- New Farmer --</option>
                      {farmers.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.accountNumber} · {f.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Farmer Name Input */}
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Farmer Name / ರೈತರು * (A/C: {row.farmerAccountNumber})
                    </label>
                    <input
                      type="text"
                      required
                      value={row.farmerName}
                      onChange={(e) => handleRowFarmerNameInput(idx, e.target.value)}
                      placeholder="Farmer Name"
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  {/* Mango Variety */}
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mango Variety / ತಳಿ
                    </label>
                    <select
                      value={row.variety}
                      onChange={(e) =>
                        updateFarmerRow(idx, { variety: e.target.value })
                      }
                      className="w-full px-2.5 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      {varieties.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  {row.weighmentMode === 'basket20' ? (
                    <>
                      {/* 1. 20 KG Baskets Count (Multiplies by 20 KG) */}
                      <div className="lg:col-span-2">
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-bold text-amber-950 dark:text-amber-200">
                            1. 20 KG Baskets (× 20)
                          </label>
                          <span className="px-1.5 py-0.2 rounded bg-amber-200/80 dark:bg-amber-900/80 text-amber-950 dark:text-amber-200 font-mono text-[10px] font-extrabold">
                            = {formatNumberIN(row.basketMultipliedKg, 0)} KG
                          </span>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          value={row.basket20Count}
                          onChange={(e) =>
                            updateFarmerRow(idx, {
                              basket20Count: e.target.value,
                            })
                          }
                          placeholder="Basket Count (e.g. 12)"
                          className="w-full px-2.5 py-2 bg-white border border-amber-500 rounded-lg text-xs font-mono font-bold text-right text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {/* 2. Remaining Odd Quantity (KG) */}
                      <div className="lg:col-span-2">
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-bold text-emerald-900 dark:text-emerald-300">
                            2. Remaining Odd (KG)
                          </label>
                          <span className="text-[10px] font-mono text-emerald-800 dark:text-emerald-400 font-semibold">
                            + Loose KG
                          </span>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.oddQuantityKg}
                          onChange={(e) =>
                            updateFarmerRow(idx, {
                              oddQuantityKg: e.target.value,
                            })
                          }
                          placeholder="Odd KG (e.g. 8.5)"
                          className="w-full px-2.5 py-2 bg-emerald-50/60 dark:bg-emerald-950/40! border border-emerald-500 rounded-lg text-xs font-mono font-bold text-right text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {/* 3. Net Mango Quantity (KG) = (Baskets × 20) + Odd KG */}
                      <div className="lg:col-span-2">
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                            Net Mango (KG)
                          </label>
                          <span className="text-[10px] font-mono text-amber-900 dark:text-amber-300 font-bold">
                            {row.basketCount}×20 + {row.oddKg}
                          </span>
                        </div>
                        <div className="w-full px-3 py-2 rounded-lg border bg-slate-900 border-slate-900 dark:border-slate-700 text-amber-300 font-mono text-xs font-black text-right flex items-center justify-between">
                          <span className="text-[10px] font-normal text-slate-300">
                            🧺 Basket
                          </span>
                          <span>{formatNumberIN(row.netMangoKg, 1)} KG</span>
                        </div>
                      </div>
                    </>
                  ) : (
                    <>
                      {/* Vehicle Initial Weight (KG) */}
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-800 dark:text-slate-200 mb-1">
                          1. Vehicle Initial Wt (KG)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.initialVehicleWeightKg}
                          onChange={(e) =>
                            updateFarmerRow(idx, {
                              initialVehicleWeightKg: e.target.value,
                            })
                          }
                          placeholder="Before loading (KG)"
                          className="w-full px-2.5 py-2 bg-white border border-slate-400 dark:border-slate-600 rounded-lg text-xs font-mono font-bold text-right text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {/* Vehicle Final Weight (KG) */}
                      <div className="lg:col-span-2">
                        <label className="block text-[11px] font-bold text-emerald-900 dark:text-emerald-300 mb-1">
                          2. Vehicle Final Wt (KG)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={row.finalVehicleWeightKg}
                          onChange={(e) =>
                            updateFarmerRow(idx, {
                              finalVehicleWeightKg: e.target.value,
                            })
                          }
                          placeholder="After loading (KG)"
                          className="w-full px-2.5 py-2 bg-emerald-50/60 dark:bg-emerald-950/40! border border-emerald-500 rounded-lg text-xs font-mono font-bold text-right text-slate-900 dark:text-slate-100"
                        />
                      </div>

                      {/* Net Mango Quantity (KG) = Final - Initial */}
                      <div className="lg:col-span-2">
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-extrabold text-amber-900 dark:text-amber-300">
                            Net Mango (KG)
                          </label>
                          <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                            Final − Initial
                          </span>
                        </div>
                        {row.initialVehicleWeightKg !== '' ||
                        row.finalVehicleWeightKg !== '' ? (
                          <div
                            className={`w-full px-3 py-2 rounded-lg border font-mono text-xs font-black text-right ${
                              row.isPendingFinalWt
                                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                                : 'bg-slate-900 border-slate-900 dark:border-slate-700 text-amber-300'
                            }`}
                          >
                            {row.isPendingFinalWt
                              ? '⏳ Pending Final Wt'
                              : `${formatNumberIN(row.netMangoKg, 1)} KG`}
                          </div>
                        ) : (
                          <input
                            type="number"
                            min="0"
                            step="any"
                            value={row.manualNetKg}
                            onChange={(e) =>
                              updateFarmerRow(idx, { manualNetKg: e.target.value })
                            }
                            placeholder="Or Direct Net KG"
                            className="w-full px-2.5 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-right text-slate-900 dark:text-slate-100"
                          />
                        )}
                      </div>
                    </>
                  )}
                </div>

                {/* Second sub-row: Lot #, Boxes, Reference Rate / KG & Rate Reference Note + Live Row Values */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-center pt-2 border-t border-slate-200/80 dark:border-slate-700">
                  <div className="lg:col-span-2">
                    <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                      Lot #
                    </label>
                    <input
                      type="text"
                      value={row.lotNumber}
                      onChange={(e) =>
                        updateFarmerRow(idx, { lotNumber: e.target.value })
                      }
                      className="w-full px-2 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label className="block text-[10px] font-bold text-amber-900 dark:text-amber-300 mb-0.5">
                      Reference Rate / KG (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={row.referenceRatePerKg}
                      onChange={(e) =>
                        updateFarmerRow(idx, {
                          referenceRatePerKg: e.target.value,
                        })
                      }
                      placeholder="Rate ₹/KG"
                      className="w-full px-2.5 py-1.5 bg-amber-50/60 dark:bg-amber-950/40! border border-amber-400 dark:border-amber-600 rounded text-xs font-mono font-bold text-right text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="lg:col-span-4">
                    <label className="block text-[10px] font-semibold text-slate-500 dark:text-slate-400 mb-0.5">
                      Rate Reference Note / Remarks
                    </label>
                    <input
                      type="text"
                      value={row.rateReferenceNote}
                      onChange={(e) =>
                        updateFarmerRow(idx, {
                          rateReferenceNote: e.target.value,
                        })
                      }
                      placeholder="e.g. Auction slip #12, Small basket lot, etc."
                      className="w-full px-2.5 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded text-xs text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <div className="lg:col-span-4 flex flex-wrap items-center justify-end gap-3 text-xs font-mono">
                    <span className="text-slate-600 dark:text-slate-400">
                      90% Farmer Rate:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        ₹{row.effFarmerRate90}/kg
                      </strong>
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">|</span>
                    <span className="text-slate-700 dark:text-slate-300">
                      Est. Farmer:{' '}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {formatINR(row.estFarmerAmt, false)}
                      </strong>
                    </span>
                    <span className="text-slate-300 dark:text-slate-600">|</span>
                    <span className="text-slate-900 dark:text-slate-100">
                      Est. Buyer:{' '}
                      <strong className="text-slate-950 dark:text-white">
                        {formatINR(row.estBuyerAmt, false)}
                      </strong>
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* STEP 3: PROFESSIONAL VEHICLE WEIGHT PROGRESSION CHAIN & SAVE BAR */}
        <div className="p-5 rounded-xl bg-slate-900 text-white space-y-4 border border-slate-800 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="px-2.5 py-1 rounded-md bg-amber-400 text-slate-950 font-mono text-xs font-black uppercase">
                {vehicleNumber || 'BUYER VEHICLE'}
              </div>
              <div>
                <h4 className="text-xs font-extrabold text-amber-300 uppercase tracking-wider">
                  Vehicle Weight Progression Chain (ವಾಹನ ಮತ್ತು ಬುಟ್ಟಿ ತೂಕದ ಸರಣಿ)
                </h4>
                <p className="text-[11px] text-slate-400">
                  Combines Lorry Weighbridge steps &amp; 20 KG Basket + Odd KG farmer lots into a continuous vehicle loading chain
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => handleAddNextFarmerRow('basket20')}
                className="px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-400/40 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ 20 KG Basket Farmer</span>
              </button>

              <button
                type="button"
                onClick={() => handleAddNextFarmerRow('vehicle')}
                className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white border border-slate-700 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400" />
                <span>+ Lorry Weighbridge Farmer</span>
              </button>
            </div>
          </div>

          {/* Structured Progression Chain Steps */}
          <div className="flex flex-wrap items-center gap-2 pt-1 font-mono text-xs">
            {computedRows[0]?.initWt > 0 && (
              <div className="px-3 py-2 rounded-lg bg-slate-800/90 border border-slate-700 text-slate-200 flex flex-col">
                <span className="text-[10px] uppercase text-slate-400 font-sans font-bold">
                  Start Vehicle Tare
                </span>
                <strong className="text-sm text-white">
                  {formatNumberIN(computedRows[0].initWt, 0)} KG
                </strong>
              </div>
            )}

            {computedRows.map((r, i) => (
              <React.Fragment key={r.rowId}>
                {(i > 0 || computedRows[0]?.initWt > 0) && (
                  <ArrowRight className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <div
                  className={`px-3 py-2 rounded-lg border flex flex-col min-w-[175px] ${
                    r.weighmentMode === 'basket20'
                      ? 'bg-amber-950/40 border-amber-500/50 text-white'
                      : 'bg-slate-800/90 border-slate-700 text-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-sans font-bold text-slate-300 truncate max-w-[120px]">
                      #{r.stepNumber} {r.farmerName || 'Farmer'}
                    </span>
                    <span
                      className={`px-1.5 py-0.2 rounded text-[9px] font-sans font-extrabold ${
                        r.weighmentMode === 'basket20'
                          ? 'bg-amber-400 text-slate-950'
                          : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                      }`}
                    >
                      {r.weighmentMode === 'basket20' ? '20KG BASKET' : 'LORRY WT'}
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 mt-1">
                    <strong className="text-sm font-black text-amber-300">
                      +{formatNumberIN(r.netMangoKg, 1)} KG
                    </strong>
                    {r.weighmentMode === 'basket20' ? (
                      <span className="text-[10px] text-amber-200/90">
                        ({r.basketCount}×20 + {r.oddKg}kg)
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400">
                        {r.finalWt > 0
                          ? `→ ${formatNumberIN(r.finalWt, 0)} KG`
                          : 'Pending Final'}
                      </span>
                    )}
                  </div>
                </div>
              </React.Fragment>
            ))}
          </div>

          <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-5 text-xs font-mono">
              <div>
                <span className="text-slate-400">Total Net Mango Loaded: </span>
                <strong className="text-base text-amber-300">
                  {formatNumberIN(totalSessionNetMangoKg, 1)} KG
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Est. Buyer Total (100%): </span>
                <strong className="text-white">
                  {formatINR(totalSessionBuyerGross, false)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Est. Farmers Total (90%): </span>
                <strong className="text-emerald-300">
                  {formatINR(totalSessionFarmerGross, false)}
                </strong>
              </div>
              <div>
                <span className="text-slate-400">
                  Est. Unloading (₹{unloadingRatePerTon}/1000kg):{' '}
                </span>
                <span className="text-amber-300">
                  {formatINR(totalSessionUnloading, false)}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="submit"
                disabled={isSaving}
                className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black rounded-lg flex items-center gap-2 cursor-pointer shadow-md"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isSaving
                    ? 'Saving Sequential Weighments...'
                    : `Save ${farmerRows.length} Farmer Weighment(s)`}
                </span>
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* ======================================================================
          RECORDED TOLL REGISTER (Grouped by Buyer Vehicle OR Full Table)
         ====================================================================== */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Recorded Vehicle Weighments & Buyer-Farmer Toll Register
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                View each Buyer vehicle&apos;s step-by-step Farmer mango loads or switch to flat table view
              </p>
            </div>

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200 dark:border-slate-700">
              <button
                type="button"
                onClick={() => setRegisterViewMode('grouped')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  registerViewMode === 'grouped'
                    ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>By Buyer Vehicle ({buyerVehicleGroups.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setRegisterViewMode('table')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  registerViewMode === 'table'
                    ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>All Weighment Rows ({filteredEntries.length})</span>
              </button>
            </div>
          </div>

          {/* Search & Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search buyer, vehicle, farmer..."
                className="pl-9 pr-3 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs w-56 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 min-w-[130px] cursor-pointer"
              >
                <option value="ALL">All Dates</option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <select
              value={buyerFilter}
              onChange={(e) => setBuyerFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 min-w-[165px] cursor-pointer"
            >
              <option value="ALL">All Buyers</option>
              {buyers.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.buyerCode} — {b.name}
                  {b.mandiName ? ` — ${b.mandiName}` : ''}
                  {b.mandiMobile ? ` | 📞 ${b.mandiMobile}` : b.mobile && b.mobile !== 'N/A' ? ` | ${b.mobile}` : ''}
                </option>
              ))}
            </select>

            <select
              value={farmerFilter}
              onChange={(e) => setFarmerFilter(e.target.value)}
              className="px-2.5 py-1.5 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 min-w-[165px] cursor-pointer"
            >
              <option value="ALL">All Farmers</option>
              {farmers.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.accountNumber} — {f.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* MODE 1: GROUPED BY BUYER + VEHICLE (Shows 1 Buyer buying multiple Farmers' mangoes with Vehicle Weight Chain) */}
        {registerViewMode === 'grouped' ? (
          buyerVehicleGroups.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              No Buyer Vehicle weighment records found. Use the form above to record a Buyer&apos;s vehicle loading mangoes from one or more Farmers.
            </div>
          ) : (
            <div className="space-y-4">
              {buyerVehicleGroups.map((group) => {
                const groupNetKg = group.entries.reduce(
                  (s, e) => s + e.quantityKg,
                  0
                );
                const groupBuyerAmt = group.entries.reduce(
                  (s, e) => s + Math.round(e.quantityKg * e.referenceRatePerKg),
                  0
                );
                const startInitialWt = group.entries[0]?.initialVehicleWeightKg;
                const lastFinalWt =
                  group.entries[group.entries.length - 1]?.finalVehicleWeightKg;

                return (
                  <div
                    key={group.key}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-white shadow-xs"
                  >
                    {/* Group Header: Buyer + Vehicle + Summary + Combined Actions */}
                    <div className="px-5 py-3.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="px-2.5 py-1 rounded-lg bg-emerald-500 text-slate-950 font-mono text-xs font-black flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5" />
                          <span>{group.vehicleNumber || 'DIRECT LOAD'}</span>
                        </div>
                        <div>
                          <div className="text-sm font-bold flex items-center gap-2">
                            <span>
                              Buyer: {group.buyerName} ({group.buyerCode})
                            </span>
                            <span className="text-xs font-normal text-slate-400">
                              · {group.buyerLocation} · {group.date}
                            </span>
                          </div>
                          <div className="text-[11px] font-mono text-amber-300 mt-0.5">
                            {group.entries.length} Farmer Load(s) ·{' '}
                            {startInitialWt !== undefined
                              ? `Vehicle Start: ${formatNumberIN(startInitialWt, 0)} KG → Final: ${
                                  lastFinalWt
                                    ? `${formatNumberIN(lastFinalWt, 0)} KG`
                                    : 'Pending'
                                } · `
                              : ''}
                            Total Net Mango: {formatNumberIN(groupNetKg, 1)} KG · Est. Buyer Gross:{' '}
                            {formatINR(groupBuyerAmt, false)}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleContinueLoadingVehicle(group)}
                          className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>+ Load Next Farmer on Vehicle</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleSendBuyerGroupToInvoice(group.entries)
                          }
                          className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          <span>
                            → Generate Buyer Invoice ({group.entries.length} Farmer Loads)
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* Group Table: Step-by-Step Farmer Weighments on This Buyer Vehicle */}
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse bg-transparent text-xs">
                        <thead>
                          <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                            <th className="py-2.5 px-4">Step / Toll #</th>
                            <th className="py-2.5 px-4">Farmer (Seller / ರೈತರು)</th>
                            <th className="py-2.5 px-4">Mango Variety</th>
                            <th className="py-2.5 px-4 text-right">
                              Vehicle Initial Wt
                            </th>
                            <th className="py-2.5 px-4 text-right">
                              Vehicle Final Wt
                            </th>
                            <th className="py-2.5 px-4 text-right">
                              Net Mango (KG)
                            </th>
                            <th className="py-2.5 px-4 text-right">
                              Ref. Rate / KG
                            </th>
                            <th className="py-2.5 px-4 text-right">
                              Est. Buyer / Farmer
                            </th>
                            <th className="py-2.5 px-4">Rate Ref Note</th>
                            <th className="py-2.5 px-4 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                          {group.entries.map((entry, idx) => {
                            const eff90 =
                              Math.round(entry.referenceRatePerKg * 0.9 * 100) /
                              100;
                            const buyerAmt = Math.round(
                              entry.quantityKg * entry.referenceRatePerKg
                            );
                            const farmerAmt = Math.ceil(entry.quantityKg * eff90);
                            const isPending =
                              entry.weighmentStatus === 'Pending Final Weight';

                            return (
                              <tr
                                key={entry.id}
                                className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors"
                              >
                                <td className="py-2.5 px-4 font-mono whitespace-nowrap">
                                  <span className="px-2 py-0.5 rounded bg-slate-900 dark:bg-slate-800 text-amber-400 font-bold text-[11px]">
                                    Step #{entry.loadSequence || idx + 1}
                                  </span>{' '}
                                  <span className="font-bold text-slate-700 dark:text-slate-300">
                                    {entry.tollNumber}
                                  </span>
                                </td>

                                <td className="py-2.5 px-4">
                                  <div className="font-bold text-slate-900 dark:text-slate-100">
                                    {entry.farmerName}
                                  </div>
                                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                    A/C: {entry.farmerAccountNumber} ·{' '}
                                    {entry.farmerVillage}
                                  </div>
                                </td>

                                <td className="py-2.5 px-4 font-semibold text-slate-900 dark:text-slate-100">
                                  {entry.variety}
                                </td>

                                <td className="py-2.5 px-4 text-right font-mono text-slate-700 dark:text-slate-300">
                                  {entry.initialVehicleWeightKg !== undefined
                                    ? `${formatNumberIN(
                                        entry.initialVehicleWeightKg,
                                        0
                                      )} KG`
                                    : '—'}
                                </td>

                                <td className="py-2.5 px-4 text-right font-mono">
                                  {isPending ? (
                                    <button
                                      type="button"
                                      onClick={() => openEditSingleModal(entry)}
                                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-sans font-bold text-[11px] rounded-md inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Clock className="w-3 h-3" />
                                      <span>Enter Final Wt</span>
                                    </button>
                                  ) : entry.finalVehicleWeightKg !== undefined ? (
                                    <strong className="text-emerald-800 dark:text-emerald-400">
                                      {formatNumberIN(
                                        entry.finalVehicleWeightKg,
                                        0
                                      )}{' '}
                                      KG
                                    </strong>
                                  ) : (
                                    <span className="text-slate-500 dark:text-slate-400">—</span>
                                  )}
                                </td>

                                <td className="py-2.5 px-4 text-right font-mono font-black text-slate-900 dark:text-slate-100">
                                  {isPending ? (
                                    <span className="text-amber-700 dark:text-amber-400 text-[11px]">
                                      Loading...
                                    </span>
                                  ) : (
                                    <div>
                                      <div>{formatNumberIN(entry.quantityKg, 1)} KG</div>
                                      {(entry.weighmentMode === 'basket20' ||
                                        (entry.basket20Count && entry.basket20Count > 0)) && (
                                        <div className="text-[10px] font-bold text-amber-800 dark:text-amber-400">
                                          🧺 {entry.basket20Count || 0}×20kg
                                          {entry.oddQuantityKg
                                            ? ` + ${entry.oddQuantityKg}kg`
                                            : ''}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </td>

                                <td className="py-2.5 px-4 text-right font-mono">
                                  <div className="font-bold text-amber-800 dark:text-amber-400">
                                    ₹{entry.referenceRatePerKg}/kg
                                  </div>
                                  <div className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                                    90%: ₹{eff90}/kg
                                  </div>
                                </td>

                                <td className="py-2.5 px-4 text-right font-mono">
                                  <div className="font-bold text-slate-900 dark:text-slate-100">
                                    B: {formatINR(buyerAmt, false)}
                                  </div>
                                  <div className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                                    F: {formatINR(farmerAmt, false)}
                                  </div>
                                </td>

                                <td className="py-2.5 px-4 text-slate-600 dark:text-slate-400 max-w-[150px] truncate">
                                  {entry.rateReferenceNote || '—'}
                                </td>

                                <td className="py-2.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      disabled={isPending}
                                      onClick={() =>
                                        handleSendToFarmerPatti(entry)
                                      }
                                      className={`px-2.5 py-1 rounded-md text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 ${
                                        entry.farmerBilled
                                          ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700'
                                          : 'bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200'
                                      }`}
                                    >
                                      <FileSpreadsheet className="w-3 h-3" />
                                      <span>
                                        {entry.farmerBilled
                                          ? '✓ Patti'
                                          : '→ Farmer Patti'}
                                      </span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => openEditSingleModal(entry)}
                                      className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded-md cursor-pointer"
                                      title="Edit Weights or Rate"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => setDeleteTarget(entry)}
                                      className="p-1.5 bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 rounded-md cursor-pointer"
                                      title="Delete Entry"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* MODE 2: FLAT ALL-ENTRIES TABLE */
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-700 rounded-xl">
            <table className="w-full text-left border-collapse bg-transparent">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase">
                  <th className="py-3 px-3">Toll # / Step</th>
                  <th className="py-3 px-3">Buyer & Vehicle</th>
                  <th className="py-3 px-3">Farmer (Seller)</th>
                  <th className="py-3 px-3">Variety</th>
                  <th className="py-3 px-3 text-right">Initial Wt</th>
                  <th className="py-3 px-3 text-right">Final Wt</th>
                  <th className="py-3 px-3 text-right">Net Mango (KG)</th>
                  <th className="py-3 px-3 text-right">Ref. Rate / KG</th>
                  <th className="py-3 px-3">Ref. Note</th>
                  <th className="py-3 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="py-10 text-center text-slate-500 dark:text-slate-400">
                      No Toll entries recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => {
                    const isPending =
                      entry.weighmentStatus === 'Pending Final Weight';
                    return (
                      <tr key={entry.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="py-3 px-3 font-mono whitespace-nowrap">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {entry.tollNumber}{' '}
                            {entry.loadSequence ? (
                              <span className="text-amber-700 dark:text-amber-400">
                                (Step #{entry.loadSequence})
                              </span>
                            ) : null}
                          </div>
                          <div className="text-[10px] text-slate-500 dark:text-slate-400">
                            {entry.date} · {entry.time}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-emerald-900 dark:text-emerald-400">
                            {entry.buyerName} ({entry.buyerCode})
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            Vehicle: {entry.vehicleNumber || 'N/A'}
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900 dark:text-slate-100">
                            {entry.farmerName}
                          </div>
                          <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                            {entry.farmerAccountNumber} · {entry.farmerVillage}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-semibold text-slate-900 dark:text-slate-100">{entry.variety}</td>
                        <td className="py-3 px-3 text-right font-mono text-slate-700 dark:text-slate-300">
                          {entry.initialVehicleWeightKg !== undefined
                            ? `${formatNumberIN(entry.initialVehicleWeightKg, 0)} KG`
                            : '—'}
                        </td>
                        <td className="py-3 px-3 text-right font-mono text-slate-800 dark:text-slate-200">
                          {isPending ? (
                            <button
                              type="button"
                              onClick={() => openEditSingleModal(entry)}
                              className="px-2 py-1 bg-amber-500 text-slate-950 font-sans font-bold text-[11px] rounded cursor-pointer"
                            >
                              Enter Final Wt
                            </button>
                          ) : entry.finalVehicleWeightKg !== undefined ? (
                            <strong>
                              {formatNumberIN(entry.finalVehicleWeightKg, 0)} KG
                            </strong>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-black text-slate-900 dark:text-slate-100">
                          {formatNumberIN(entry.quantityKg, 1)} KG
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-amber-800 dark:text-amber-400">
                          ₹{entry.referenceRatePerKg}/kg
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-400 max-w-[140px] truncate">
                          {entry.rateReferenceNote || '—'}
                        </td>
                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={() => handleSendToFarmerPatti(entry)}
                              className="px-2 py-1 bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/70 text-amber-950 dark:text-amber-200 rounded text-[11px] font-bold cursor-pointer disabled:opacity-40"
                            >
                              → Patti
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditSingleModal(entry)}
                              className="p-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(entry)}
                              className="p-1.5 bg-red-50 dark:bg-red-950/60 hover:bg-red-100 dark:hover:bg-red-900/60 text-red-600 dark:text-red-400 rounded cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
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
        )}
      </div>

      {/* ======================================================================
          MODAL: ENTER FINAL VEHICLE WEIGHT / EDIT SINGLE TOLL ENTRY
         ====================================================================== */}
      <AnimatePresence>
        {editingSingleEntry && (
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
                  <Scale className="w-5 h-5 text-amber-400" />
                  <div>
                    <h3 className="text-sm font-bold">
                      Update Vehicle Weighment & Rate ({editingSingleEntry.tollNumber})
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Farmer: {editingSingleEntry.farmerName} → Buyer:{' '}
                      {editingSingleEntry.buyerName} (
                      {editingSingleEntry.vehicleNumber || 'Vehicle'})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingSingleEntry(null)}
                  aria-label="Close modal"
                  className="px-3 py-1.5 bg-slate-800 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>

              <form onSubmit={handleSaveSingleEdit} className="p-6 space-y-4">
                {/* Weighment Mode Toggle inside Edit Modal */}
                <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                  <span className="text-xs font-bold text-slate-700 dark:text-slate-300 pl-1">
                    Weighment Method:
                  </span>
                  <div className="inline-flex items-center p-0.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setEditWeighmentMode('vehicle')}
                      className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                        editWeighmentMode === 'vehicle'
                          ? 'bg-slate-900 dark:bg-emerald-700 text-white'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      🚛 Lorry Weighbridge
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditWeighmentMode('basket20')}
                      className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                        editWeighmentMode === 'basket20'
                          ? 'bg-amber-500 text-slate-950'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      🧺 20 KG Basket + Odd KG
                    </button>
                  </div>
                </div>

                {editWeighmentMode === 'basket20' ? (
                  <div className="space-y-3 p-3.5 rounded-xl bg-amber-50/60 dark:bg-amber-950/35 border border-amber-300 dark:border-amber-700">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-xs font-bold text-amber-950 dark:text-amber-200">
                            1. 20 KG Baskets (× 20)
                          </label>
                          <span className="text-[11px] font-mono font-extrabold text-amber-900 dark:text-amber-300">
                            = {(Math.max(0, parseInt(editBasket20Count, 10) || 0) * 20)} KG
                          </span>
                        </div>
                        <input
                          type="number"
                          min="0"
                          step="1"
                          autoFocus
                          value={editBasket20Count}
                          onChange={(e) => setEditBasket20Count(e.target.value)}
                          placeholder="Enter 20 KG Basket Count"
                          className="w-full px-3 py-2 bg-white border border-amber-500 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-emerald-900 dark:text-emerald-300 mb-1">
                          2. Remaining Odd Quantity (KG)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={editOddKg}
                          onChange={(e) => setEditOddKg(e.target.value)}
                          placeholder="Odd / Loose KG (e.g. 8.5)"
                          className="w-full px-3 py-2 bg-white border border-emerald-500 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-slate-900 text-white flex items-center justify-between text-xs font-mono">
                      <span>
                        Net Mango Weight ({Math.max(0, parseInt(editBasket20Count, 10) || 0)} × 20 +{' '}
                        {Math.max(0, parseFloat(editOddKg) || 0)} KG):
                      </span>
                      <strong className="text-sm text-amber-300">
                        {formatNumberIN(
                          Math.max(0, parseInt(editBasket20Count, 10) || 0) * 20 +
                            Math.max(0, parseFloat(editOddKg) || 0),
                          1
                        )}{' '}
                        KG
                      </strong>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          1. Vehicle Initial Weight (KG)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={editInitialWt}
                          onChange={(e) => setEditInitialWt(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-emerald-800 dark:text-emerald-300 mb-1">
                          2. Vehicle Final Weight After Loading (KG) *
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          autoFocus
                          value={editFinalWt}
                          onChange={(e) => setEditFinalWt(e.target.value)}
                          placeholder="Enter Final Vehicle Weight KG"
                          className="w-full px-3 py-2 bg-emerald-50/50 dark:bg-emerald-950/40! border border-emerald-500 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    {/* Live Computed Net Mango Weight Preview */}
                    {parseFloat(editFinalWt) > 0 && parseFloat(editInitialWt) > 0 ? (
                      <div className="p-3 rounded-xl bg-slate-900 text-white flex items-center justify-between text-xs font-mono">
                        <span>Net Mango Weight (Final − Initial):</span>
                        <strong className="text-sm text-amber-300">
                          {formatNumberIN(
                            Math.max(
                              0,
                              (parseFloat(editFinalWt) || 0) -
                                (parseFloat(editInitialWt) || 0)
                            ),
                            1
                          )}{' '}
                          KG
                        </strong>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          Direct Net Mango Weight (KG)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          value={editNetKg}
                          onChange={(e) => setEditNetKg(e.target.value)}
                          className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    )}
                  </>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Mango Variety
                    </label>
                    <select
                      value={editVariety}
                      onChange={(e) => setEditVariety(e.target.value)}
                      className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
                    >
                      {varieties.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-amber-900 dark:text-amber-300 mb-1">
                      Reference Rate / KG (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={editRefRate}
                      onChange={(e) => setEditRefRate(e.target.value)}
                      className="w-full px-3 py-2 bg-amber-50/50 dark:bg-amber-950/40! border border-amber-400 dark:border-amber-600 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Rate Reference Note
                  </label>
                  <input
                    type="text"
                    value={editRefNote}
                    onChange={(e) => setEditRefNote(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="pt-3 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2.5">
                  <button
                    type="button"
                    onClick={() => setEditingSingleEntry(null)}
                    className="px-4 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Save Final Weight & Rate
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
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
                    Delete Toll Entry ({deleteTarget.tollNumber})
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
                  Are you sure you want to delete Toll Entry{' '}
                  <strong className="font-mono text-slate-950 dark:text-white">
                    {deleteTarget.tollNumber}
                  </strong>{' '}
                  where Buyer <strong>{deleteTarget.buyerName}</strong> bought{' '}
                  <strong className="font-mono">{deleteTarget.quantityKg} KG</strong>{' '}
                  of <strong>{deleteTarget.variety}</strong> from Farmer{' '}
                  <strong>{deleteTarget.farmerName}</strong>?
                </p>

                {(deleteTarget.farmerBilled || deleteTarget.buyerBilled) && (
                  <div className="p-3 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 rounded-lg text-[11px] font-semibold text-amber-900 dark:text-amber-200">
                    Notice: This Toll Entry is already linked to{' '}
                    {[
                      deleteTarget.farmerBilled ? 'a Farmer Patti' : '',
                      deleteTarget.buyerBilled ? 'a Buyer Invoice' : '',
                    ]
                      .filter(Boolean)
                      .join(' & ')}
                    . Deleting it will automatically unlink the Toll reference from those bill(s).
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
                    onClick={async () => {
                      await deleteTollEntry(deleteTarget.id);
                      setBannerMsg(`Deleted Toll Entry ${deleteTarget.tollNumber}`);
                      setDeleteTarget(null);
                    }}
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white text-xs font-bold rounded-lg cursor-pointer"
                  >
                    Yes, Delete Entry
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
