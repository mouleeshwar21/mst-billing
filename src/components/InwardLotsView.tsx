import React, { useState, useMemo } from 'react';
import {
  QrCode,
  Plus,
  Split,
  Printer,
  FileSpreadsheet,
  Search,
  CheckCircle2,
  Clock,
  Trash2,
  X,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { InwardLot, ActiveModule } from '../types';
import {
  generateLotBarcode,
  getTodayISO,
  getCurrentTimeFormatted,
  formatINR,
  formatNumberIN,
} from '../utils/formatters';
import { PrintableLotLabelsModal } from './PrintableLotLabelsModal';

interface InwardLotsViewProps {
  onNavigate: (module: ActiveModule) => void;
}

export const InwardLotsView: React.FC<InwardLotsViewProps> = ({ onNavigate }) => {
  const {
    inwardLots,
    farmers,
    varieties,
    selectedSeasonId,
    saveInwardLot,
    splitInwardLot,
    deleteInwardLot,
    saveFarmer,
    setLotToConvert,
  } = useMandi();

  const [dateFilter, setDateFilter] = useState<string>(getTodayISO());
  const [statusFilter, setStatusFilter] = useState<'All' | 'Arrived' | 'Billed'>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [barcodeInput, setBarcodeInput] = useState<string>('');
  const [scannerFeedback, setScannerFeedback] = useState<string>('');

  // New Arrival Form State
  const [selectedFarmerId, setSelectedFarmerId] = useState<string>('');
  const [farmerName, setFarmerName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('0');
  const [village, setVillage] = useState<string>('');
  const [mobile, setMobile] = useState<string>('');
  const [variety, setVariety] = useState<string>(varieties[0] || 'Totapuri');
  const [grossWeightKg, setGrossWeightKg] = useState<string>('');
  const [tareWeightKg, setTareWeightKg] = useState<string>('');
  const [totalWeightKg, setTotalWeightKg] = useState<string>('');
  const [extraVarieties, setExtraVarieties] = useState<
    { variety: string; grossWeightKg: string; tareWeightKg: string; totalWeightKg: string }[]
  >([]);
  const [transportRent, setTransportRent] = useState<string>('');
  const [vehicleNumber, setVehicleNumber] = useState<string>('');
  const [arrivalDate, setArrivalDate] = useState<string>(getTodayISO());

  // Modals
  const [labelsModalLots, setLabelsModalLots] = useState<InwardLot[]>([]);
  const [splittingLot, setSplittingLot] = useState<InwardLot | null>(null);
  const [subLotRows, setSubLotRows] = useState<
    { variety: string; totalWeightKg: number; transportRent: number }[]
  >([]);

  // Compute next sequential daily Lot Number (1, 2, 3...) for the chosen arrivalDate
  const nextDailyLotNumber = useMemo(() => {
    const lotsForDay = inwardLots.filter((l) => l.date === arrivalDate);
    let maxBase = 0;
    lotsForDay.forEach((l) => {
      const baseInt = parseInt(l.lotNumber.split('.')[0], 10);
      if (!Number.isNaN(baseInt) && baseInt > maxBase) {
        maxBase = baseInt;
      }
    });
    return String(maxBase + 1);
  }, [inwardLots, arrivalDate]);

  const handleSelectFarmerPreset = (fId: string) => {
    setSelectedFarmerId(fId);
    const found = farmers.find((f) => f.id === fId);
    if (found) {
      setFarmerName(found.name);
      setAccountNumber(found.accountNumber || '0');
      setVillage(found.village);
      setMobile(found.mobile);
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

  const handleAddArrival = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!farmerName.trim()) return;

    let finalFarmerId = selectedFarmerId;
    const cleanAcc = accountNumber.trim() || '0';

    if (!finalFarmerId) {
      const existingByIdentity = farmers.find(
        (f) =>
          f.name.trim().toLowerCase() === farmerName.trim().toLowerCase() ||
          (cleanAcc !== '0' &&
            f.accountNumber.trim().toLowerCase() === cleanAcc.toLowerCase())
      );
      if (existingByIdentity) {
        finalFarmerId = existingByIdentity.id;
      } else {
        finalFarmerId = `FARMER-${Date.now()}`;
        await saveFarmer({
          id: finalFarmerId,
          accountNumber: cleanAcc,
          name: farmerName.trim(),
          village: village.trim() || 'Srinivasapur',
          mobile: mobile.trim() || '0',
          oldBalance: 0,
          advanceGiven: 0,
          seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }

    const baseTime = Date.now();
    const cleanVillage = village.trim() || 'Srinivasapur';
    const cleanMobile = mobile.trim() || '0';
    const cleanVehicle = vehicleNumber.trim() || '';
    const parsedRent = Math.max(0, parseFloat(transportRent) || 0);
    const activeSeason = selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId;

    if (extraVarieties.length === 0) {
      const lotNo = nextDailyLotNumber;
      const barcode = generateLotBarcode(arrivalDate, lotNo);
      const newLot: InwardLot = {
        id: `${barcode}-${String(baseTime).slice(-3)}`,
        lotNumber: lotNo,
        barcode,
        date: arrivalDate,
        arrivalTime: getCurrentTimeFormatted(),
        farmerId: finalFarmerId,
        farmerName: farmerName.trim(),
        accountNumber: cleanAcc,
        village: cleanVillage,
        mobile: cleanMobile,
        variety,
        boxCount: 0,
        totalWeightKg: Math.max(0, parseFloat(totalWeightKg) || 0),
        transportRent: parsedRent,
        vehicleNumber: cleanVehicle,
        status: 'Arrived',
        seasonId: activeSeason,
        createdAt: new Date(baseTime).toISOString(),
      };

      await saveInwardLot(newLot);
    } else {
      const allEntries = [
        { variety, totalWeightKg },
        ...extraVarieties,
      ];
      for (let idx = 0; idx < allEntries.length; idx++) {
        const entry = allEntries[idx];
        const subLotNo = `${nextDailyLotNumber}.${idx + 1}`;
        const subBarcode = generateLotBarcode(arrivalDate, subLotNo);
        const subLot: InwardLot = {
          id: `${subBarcode}-${String(baseTime).slice(-3)}-${idx}`,
          lotNumber: subLotNo,
          barcode: subBarcode,
          date: arrivalDate,
          arrivalTime: getCurrentTimeFormatted(),
          farmerId: finalFarmerId,
          farmerName: farmerName.trim(),
          accountNumber: cleanAcc,
          village: cleanVillage,
          mobile: cleanMobile,
          variety: entry.variety,
          boxCount: 0,
          totalWeightKg: Math.max(0, parseFloat(entry.totalWeightKg) || 0),
          transportRent: idx === 0 ? parsedRent : 0,
          vehicleNumber: cleanVehicle,
          status: 'Arrived',
          seasonId: activeSeason,
          createdAt: new Date(baseTime + idx).toISOString(),
        };
        await saveInwardLot(subLot);
      }
    }

    setFarmerName('');
    setAccountNumber('0');
    setVillage('');
    setMobile('');
    setSelectedFarmerId('');
    setGrossWeightKg('');
    setTareWeightKg('');
    setTotalWeightKg('');
    setExtraVarieties([]);
    setTransportRent('');
    setVehicleNumber('');
  };

  const handleAddExtraVariety = () => {
    const used = new Set([variety, ...extraVarieties.map((v) => v.variety)]);
    const nextSuggested =
      varieties.find((v) => !used.has(v)) || varieties[1] || varieties[0] || 'Badami';
    setExtraVarieties((prev) => [
      ...prev,
      { variety: nextSuggested, grossWeightKg: '', tareWeightKg: '', totalWeightKg: '' },
    ]);
  };

  // Live Barcode Scanner handler
  const handleBarcodeScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const code = barcodeInput.trim().toUpperCase();
    if (!code) return;

    const matched = inwardLots.find(
      (l) => l.barcode.toUpperCase() === code || l.lotNumber === code.replace('#', '')
    );
    if (matched) {
      setSearchQuery(matched.barcode);
      setDateFilter('');
      setScannerFeedback(
        `Matched Lot #${matched.lotNumber} (${matched.barcode}) — ${matched.farmerName}, ${matched.totalWeightKg} KG ${matched.variety} [${matched.status}]`
      );
    } else {
      setScannerFeedback(`No lot found matching barcode "${code}"`);
    }
  };

  const openSplitModal = (lot: InwardLot) => {
    const baseLotNo = lot.lotNumber.split('.')[0];
    setSplittingLot(lot);
    const halfWeight = Math.round(lot.totalWeightKg / 2);
    setSubLotRows([
      {
        variety: lot.variety,
        totalWeightKg: halfWeight,
        transportRent: lot.transportRent,
      },
      {
        variety: varieties[1] || varieties[0] || 'Badami',
        totalWeightKg: lot.totalWeightKg - halfWeight,
        transportRent: 0,
      },
    ]);
    void baseLotNo;
  };

  const handleConfirmSplit = async () => {
    if (!splittingLot || subLotRows.length < 2) return;
    const baseNo = splittingLot.lotNumber.split('.')[0];
    const generatedSubLots: InwardLot[] = subLotRows.map((row, idx) => {
      const subNo = `${baseNo}.${idx + 1}`;
      const subBarcode = generateLotBarcode(splittingLot.date, subNo);
      return {
        ...splittingLot,
        id: `${subBarcode}-${Date.now().toString().slice(-3)}-${idx}`,
        lotNumber: subNo,
        barcode: subBarcode,
        variety: row.variety,
        boxCount: 0,
        totalWeightKg: Number(row.totalWeightKg) || 0,
        transportRent: Number(row.transportRent) || 0,
      };
    });

    await splitInwardLot(splittingLot, generatedSubLots);
    setSplittingLot(null);
  };

  const handleConvertLotToBill = (lot: InwardLot) => {
    setLotToConvert(lot);
    onNavigate('farmer_billing');
  };

  const filteredLots = useMemo(() => {
    return inwardLots.filter((lot) => {
      if (dateFilter && lot.date !== dateFilter) return false;
      if (statusFilter !== 'All' && lot.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          lot.farmerName.toLowerCase().includes(q) ||
          lot.accountNumber.toLowerCase().includes(q) ||
          lot.village.toLowerCase().includes(q) ||
          lot.variety.toLowerCase().includes(q) ||
          lot.barcode.toLowerCase().includes(q) ||
          lot.lotNumber.toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [inwardLots, dateFilter, statusFilter, searchQuery]);

  const totalArrivedWeight = filteredLots.reduce((s, l) => s + l.totalWeightKg, 0);

  return (
    <div className="space-y-6">
      {/* Live Barcode Scanner Bar */}
      <div className="bg-slate-900 text-white rounded-xl p-4 border border-slate-800 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-amber-500/20 text-amber-400">
            <QrCode className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">Live Barcode Lot Scanner</h3>
            <p className="text-xs text-slate-400">
              Scan USB/Wireless 1D Barcode (`LOT-YYYYMMDD-001`) or enter Lot Number to locate or bill
            </p>
          </div>
        </div>

        <form onSubmit={handleBarcodeScanSubmit} className="flex items-center gap-2 flex-1 max-w-lg">
          <input
            type="text"
            value={barcodeInput}
            onChange={(e) => setBarcodeInput(e.target.value)}
            placeholder="Scan or type e.g. LOT-20260515-002S1..."
            className="flex-1 px-3.5 py-2 bg-slate-950! border border-slate-700 rounded-lg text-xs font-mono text-amber-300 placeholder-slate-500 focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs rounded-lg cursor-pointer whitespace-nowrap"
          >
            Locate Lot
          </button>
          {searchQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setBarcodeInput('');
                setScannerFeedback('');
              }}
              className="px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs rounded-lg cursor-pointer"
            >
              Reset
            </button>
          )}
        </form>
      </div>

      {scannerFeedback && (
        <div className="px-4 py-2.5 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 rounded-lg text-xs text-amber-900 dark:text-amber-200 flex items-center justify-between">
          <span className="font-medium">{scannerFeedback}</span>
          <button
            type="button"
            onClick={() => setScannerFeedback('')}
            className="text-amber-700 dark:text-amber-300 hover:text-amber-950 dark:hover:text-white font-bold cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Gate Arrival Registration Form */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Record Gate Arrival (Inward Mango Lot)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Auto-assigns next sequential daily Lot #{nextDailyLotNumber} & Barcode{' '}
              <span className="font-mono font-semibold text-slate-700 dark:text-amber-300">
                {generateLotBarcode(arrivalDate, nextDailyLotNumber)}
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLabelsModalLots(filteredLots)}
              disabled={filteredLots.length === 0}
              className="px-3.5 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-400 dark:text-white" />
              <span>Print All Filtered Labels ({filteredLots.length})</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleAddArrival} className="mt-4 grid grid-cols-1 md:grid-cols-6 gap-4">
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Select Registered Farmer
            </label>
            <select
              value={selectedFarmerId}
              onChange={(e) => handleSelectFarmerPreset(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600 cursor-pointer"
            >
              <option value="">-- New / Walk-in Farmer (Enter Name) --</option>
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
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              A/C No.
            </label>
            <input
              type="text"
              value={accountNumber}
              onChange={(e) => setAccountNumber(e.target.value)}
              placeholder="0"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Arrival Date
            </label>
            <input
              type="date"
              value={arrivalDate}
              onChange={(e) => setArrivalDate(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Village / ಊರು
            </label>
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder="e.g. Srinivasapur"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Mobile Number
            </label>
            <input
              type="text"
              value={mobile}
              onChange={(e) => setMobile(e.target.value)}
              placeholder="10-digit Mobile"
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <div className="flex items-center justify-between gap-1 mb-1">
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                {extraVarieties.length > 0
                  ? `Variety #${nextDailyLotNumber}.1 / ತಳಿ *`
                  : 'Mango Variety / ತಳಿ *'}
              </label>
              <button
                type="button"
                onClick={handleAddExtraVariety}
                title="Add another mango variety for this arrival"
                className="text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline flex items-center gap-0.5 cursor-pointer whitespace-nowrap"
              >
                <Plus className="w-3 h-3" />
                <span>Add Variety</span>
              </button>
            </div>
            <select
              value={variety}
              onChange={(e) => setVariety(e.target.value)}
              className="w-full px-3 py-2 bg-white border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600 cursor-pointer"
            >
              {varieties.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Gross Scale (KG) <span className="text-[10px] text-slate-400 font-normal">Opt.</span>
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="Gross KG"
              value={grossWeightKg}
              onChange={(e) => {
                const gStr = e.target.value;
                setGrossWeightKg(gStr);
                const g = parseFloat(gStr);
                const t = parseFloat(tareWeightKg) || 0;
                if (!Number.isNaN(g)) {
                  setTotalWeightKg(String(Math.max(0, Math.round((g - t) * 100) / 100)));
                }
              }}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Tare / Wastage (KG) <span className="text-[10px] text-slate-400 font-normal">Opt.</span>
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="Tare KG"
              value={tareWeightKg}
              onChange={(e) => {
                const tStr = e.target.value;
                setTareWeightKg(tStr);
                const g = parseFloat(grossWeightKg);
                const t = parseFloat(tStr) || 0;
                if (!Number.isNaN(g)) {
                  setTotalWeightKg(String(Math.max(0, Math.round((g - t) * 100) / 100)));
                }
              }}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {extraVarieties.length > 0
                ? `Loose Net KG (#${nextDailyLotNumber}.1)`
                : 'Loose Net Weight (KG)'}
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              placeholder="Net KG"
              value={totalWeightKg}
              onChange={(e) => setTotalWeightKg(e.target.value)}
              className="w-full px-3 py-2 border border-amber-400 dark:border-amber-600 bg-amber-50/30 dark:bg-amber-950/20 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          {extraVarieties.length > 0 && (
            <div className="md:col-span-6 rounded-xl border border-amber-200 dark:border-amber-800/70 bg-amber-50/50 dark:bg-amber-950/20 p-3.5 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-amber-900 dark:text-amber-300">
                  Additional Varieties in This Loose Arrival ({1 + extraVarieties.length} varieties · Sub-Lots #{nextDailyLotNumber}.1 to #{nextDailyLotNumber}.{1 + extraVarieties.length})
                </span>
                <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300">
                  Total Loose Net:{' '}
                  {formatNumberIN(
                    (parseFloat(totalWeightKg) || 0) +
                      extraVarieties.reduce((s, r) => s + (parseFloat(r.totalWeightKg) || 0), 0),
                    1
                  )}{' '}
                  KG
                </span>
              </div>

              <div className="space-y-2">
                {extraVarieties.map((row, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-1 md:grid-cols-6 gap-3 items-end bg-white dark:bg-slate-900/75 p-2.5 rounded-lg border border-slate-200 dark:border-slate-700/80"
                  >
                    <div className="flex items-center h-full">
                      <span className="font-mono text-xs font-bold text-slate-700 dark:text-amber-300">
                        Sub-Lot #{nextDailyLotNumber}.{idx + 2}
                      </span>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Mango Variety / ತಳಿ *
                      </label>
                      <select
                        value={row.variety}
                        onChange={(e) => {
                          const next = [...extraVarieties];
                          next[idx] = { ...next[idx], variety: e.target.value };
                          setExtraVarieties(next);
                        }}
                        className="w-full px-3 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600 cursor-pointer"
                      >
                        {varieties.map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Gross − Tare (Opt.)
                      </label>
                      <div className="grid grid-cols-2 gap-1">
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          placeholder="Gross"
                          value={row.grossWeightKg}
                          onChange={(e) => {
                            const gStr = e.target.value;
                            const next = [...extraVarieties];
                            const g = parseFloat(gStr);
                            const t = parseFloat(next[idx].tareWeightKg) || 0;
                            next[idx] = {
                              ...next[idx],
                              grossWeightKg: gStr,
                              ...(Number.isNaN(g) ? {} : { totalWeightKg: String(Math.max(0, Math.round((g - t) * 100) / 100)) }),
                            };
                            setExtraVarieties(next);
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-[11px] font-mono text-slate-900 dark:text-slate-100"
                        />
                        <input
                          type="number"
                          min="0"
                          step="0.5"
                          placeholder="Tare"
                          value={row.tareWeightKg}
                          onChange={(e) => {
                            const tStr = e.target.value;
                            const next = [...extraVarieties];
                            const g = parseFloat(next[idx].grossWeightKg);
                            const t = parseFloat(tStr) || 0;
                            next[idx] = {
                              ...next[idx],
                              tareWeightKg: tStr,
                              ...(Number.isNaN(g) ? {} : { totalWeightKg: String(Math.max(0, Math.round((g - t) * 100) / 100)) }),
                            };
                            setExtraVarieties(next);
                          }}
                          className="w-full px-2 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-[11px] font-mono text-slate-900 dark:text-slate-100"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
                        Loose Net Weight (KG)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        placeholder="Net KG"
                        value={row.totalWeightKg}
                        onChange={(e) => {
                          const next = [...extraVarieties];
                          next[idx] = { ...next[idx], totalWeightKg: e.target.value };
                          setExtraVarieties(next);
                        }}
                        className="w-full px-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
                      />
                    </div>

                    <div className="flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() =>
                          setExtraVarieties((prev) => prev.filter((_, i) => i !== idx))
                        }
                        title="Remove this variety"
                        className="px-2.5 py-1.5 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg flex items-center gap-1 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Remove</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={handleAddExtraVariety}
                className="px-3 py-1.5 text-xs font-bold text-amber-800 dark:text-amber-300 hover:bg-amber-100/70 dark:hover:bg-amber-900/40 rounded-lg inline-flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Variety (#{nextDailyLotNumber}.{extraVarieties.length + 2})</span>
              </button>
            </div>
          )}

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Transport Rent (₹)
            </label>
            <input
              type="number"
              min="0"
              placeholder="0"
              value={transportRent}
              onChange={(e) => setTransportRent(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Vehicle / Tractor No.
            </label>
            <input
              type="text"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
              placeholder="Optional Vehicle No."
              className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono uppercase text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
            />
          </div>

          <div className="md:col-span-2 flex items-end justify-end">
            <button
              type="submit"
              className="px-5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>
                {extraVarieties.length > 0
                  ? `Record Loose Arrival (${1 + extraVarieties.length} Varieties · Lots #${nextDailyLotNumber}.1–.${1 + extraVarieties.length})`
                  : `Record Loose Arrival (Lot #${nextDailyLotNumber})`}
              </span>
            </button>
          </div>
        </form>
      </div>

      {/* Lots Filter & Table */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search farmer, lot #, variety, barcode..."
                className="pl-9 pr-8 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs w-64 text-slate-900 dark:text-slate-100 focus:outline-none focus:border-amber-600"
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

            <div className="flex items-center gap-1.5">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Date:</label>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
              />
              {dateFilter && (
                <button
                  type="button"
                  onClick={() => setDateFilter('')}
                  className="text-xs text-amber-700 dark:text-amber-400 hover:underline font-medium cursor-pointer"
                >
                  All Dates
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg">
              {(['All', 'Arrived', 'Billed'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600 dark:text-slate-400 font-mono">
            <span>
              Lots: <strong className="text-slate-900 dark:text-white">{filteredLots.length}</strong>
            </span>
            <span>·</span>
            <span>
              Loose Net:{' '}
              <strong className="text-slate-900 dark:text-white">
                {formatNumberIN(totalArrivedWeight, 1)} KG
              </strong>
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                <th className="py-3 px-4">Lot # / Barcode</th>
                <th className="py-3 px-4">Date & Arrival</th>
                <th className="py-3 px-4">Farmer & Village</th>
                <th className="py-3 px-4">Mango Variety</th>
                <th className="py-3 px-4 text-right">Loose Weight (KG)</th>
                <th className="py-3 px-4 text-right">Rent Given</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
              {filteredLots.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No gate arrival lots match the current filter. Record a new arrival above or click "All Dates".
                  </td>
                </tr>
              ) : (
                filteredLots.map((lot) => (
                  <tr key={lot.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-black text-slate-900 dark:text-white">
                          #{lot.lotNumber}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {lot.barcode}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      <div>{lot.date}</div>
                      <div className="text-[11px] text-slate-400">{lot.arrivalTime}</div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-slate-100">
                        {lot.farmerName}{' '}
                        <span className="font-mono text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          ({lot.accountNumber})
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lot.village} · {lot.mobile}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-800 dark:text-slate-200">{lot.variety}</td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-900 dark:text-white">
                      {formatNumberIN(lot.totalWeightKg, 1)} KG
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-700 dark:text-slate-300">
                      {formatINR(lot.transportRent, false)}
                    </td>
                    <td className="py-3 px-4">
                      {lot.status === 'Billed' ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Billed</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400 font-semibold">
                          <Clock className="w-3.5 h-3.5" />
                          <span>Arrived</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setLabelsModalLots([lot])}
                          title="Print Barcode Label"
                          className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md cursor-pointer"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {lot.status === 'Arrived' && !lot.lotNumber.includes('.') && (
                          <button
                            type="button"
                            onClick={() => openSplitModal(lot)}
                            title="Split into Sub-Lots (1.1, 1.2...)"
                            className="px-2 py-1 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Split className="w-3.5 h-3.5" />
                            <span>Split</span>
                          </button>
                        )}

                        {lot.status === 'Arrived' && (
                          <button
                            type="button"
                            onClick={() => handleConvertLotToBill(lot)}
                            className="px-2.5 py-1 text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-md flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            <span>Convert to Bill</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => deleteInwardLot(lot.id)}
                          title="Delete Lot"
                          className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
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

      {/* Sub-Lot Split Modal (1 -> 1.1, 1.2, 1.3) */}
      {splittingLot && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 max-w-2xl w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700/80">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Split Multi-Variety Load — Lot #{splittingLot.lotNumber} ({splittingLot.farmerName})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Original Lot: {splittingLot.totalWeightKg} KG (Loose Bulk) ·
                  Sub-lots will be numbered #{splittingLot.lotNumber}.1, #{splittingLot.lotNumber}.2...
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSplittingLot(null)}
                aria-label="Close modal"
                className="px-3 py-1.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
              >
                <X className="w-4 h-4" />
                <span>Close</span>
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {subLotRows.map((row, idx) => (
                <div
                  key={idx}
                  className="grid grid-cols-12 gap-2 items-center bg-slate-50 dark:bg-slate-900/55 p-3 rounded-lg border border-slate-200 dark:border-slate-700/80"
                >
                  <div className="col-span-3 font-mono text-xs font-bold text-slate-900 dark:text-white">
                    Sub-Lot #{splittingLot.lotNumber}.{idx + 1}
                  </div>
                  <div className="col-span-4">
                    <select
                      value={row.variety}
                      onChange={(e) => {
                        const next = [...subLotRows];
                        next[idx].variety = e.target.value;
                        setSubLotRows(next);
                      }}
                      className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                    >
                      {varieties.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-span-3">
                    <input
                      type="number"
                      placeholder="Weight KG"
                      value={row.totalWeightKg}
                      onChange={(e) => {
                        const next = [...subLotRows];
                        next[idx].totalWeightKg = parseFloat(e.target.value) || 0;
                        setSubLotRows(next);
                      }}
                      className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-xs font-mono font-bold text-slate-900 dark:text-white"
                    />
                  </div>
                  <div className="col-span-2 flex items-center gap-1">
                    <input
                      type="number"
                      placeholder="Rent ₹"
                      value={row.transportRent}
                      onChange={(e) => {
                        const next = [...subLotRows];
                        next[idx].transportRent = parseFloat(e.target.value) || 0;
                        setSubLotRows(next);
                      }}
                      className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded text-xs font-mono text-slate-900 dark:text-white"
                    />
                    {subLotRows.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setSubLotRows(subLotRows.filter((_, i) => i !== idx))}
                        className="p-1 text-slate-400 hover:text-red-600"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}

              <button
                type="button"
                onClick={() =>
                  setSubLotRows([
                    ...subLotRows,
                    {
                      variety: varieties[2] || varieties[0] || 'Neelam',
                      totalWeightKg: 300,
                      transportRent: 0,
                    },
                  ])
                }
                className="px-3 py-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/50 rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Another Sub-Lot (#{splittingLot.lotNumber}.{subLotRows.length + 1})</span>
              </button>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSplittingLot(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmSplit}
                className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-lg cursor-pointer"
              >
                Confirm Sub-Lot Split
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Printable Barcode Labels Modal */}
      {labelsModalLots.length > 0 && (
        <PrintableLotLabelsModal
          lots={labelsModalLots}
          onClose={() => setLabelsModalLots([])}
        />
      )}
    </div>
  );
};
