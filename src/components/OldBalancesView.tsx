import React, { useState } from 'react';
import { History, Save, CheckCircle2, Plus, Search, RefreshCw } from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { formatINR } from '../utils/formatters';

export const OldBalancesView: React.FC = () => {
  const { farmers, selectedSeasonId, updateFarmerOldBalances, batchUpdateFarmerOldBalances, saveFarmer } = useMandi();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [edits, setEdits] = useState<
    Record<string, { oldBalance: string; advanceGiven: string; notes: string }>
  >({});
  const [savedBanner, setSavedBanner] = useState<string>('');
  const [isSyncingAll, setIsSyncingAll] = useState<boolean>(false);

  // Quick add farmer state
  const [newAcc, setNewAcc] = useState<string>('0');
  const [newName, setNewName] = useState<string>('');
  const [newVillage, setNewVillage] = useState<string>('');
  const [newMobile, setNewMobile] = useState<string>('');
  const [newOldBal, setNewOldBal] = useState<string>('0');
  const [newAdvance, setNewAdvance] = useState<string>('0');

  const getEditValues = (fId: string, defaultOld: number, defaultAdv: number, defaultNotes = '') => {
    if (edits[fId]) return edits[fId];
    return {
      oldBalance: String(defaultOld),
      advanceGiven: String(defaultAdv),
      notes: defaultNotes,
    };
  };

  const handleSaveRow = async (fId: string, name: string) => {
    const f = farmers.find((item) => item.id === fId);
    if (!f) return;
    const val = getEditValues(fId, f.oldBalance, f.advanceGiven, f.notes);
    await updateFarmerOldBalances(
      fId,
      Math.max(0, parseFloat(val.oldBalance) || 0),
      Math.max(0, parseFloat(val.advanceGiven) || 0),
      val.notes
    );
    setSavedBanner(`Updated Old Balance & Harvest Advance for ${name} and synced to Ledger!`);
  };

  const handleSyncAll = async () => {
    if (filteredFarmers.length === 0) return;
    setIsSyncingAll(true);
    try {
      const updates = filteredFarmers.map((f) => {
        const val = getEditValues(f.id, f.oldBalance, f.advanceGiven, f.notes || '');
        return {
          farmerId: f.id,
          oldBalance: Math.max(0, parseFloat(val.oldBalance) || 0),
          advanceGiven: Math.max(0, parseFloat(val.advanceGiven) || 0),
          notes: val.notes,
        };
      });

      await batchUpdateFarmerOldBalances(updates);
      setEdits({});
      setSavedBanner(
        `Successfully synchronized all ${updates.length} farmer old balances & harvest advances with Party Ledgers!`
      );
    } catch (err) {
      console.error('Failed to sync all farmer balances:', err);
    } finally {
      setIsSyncingAll(false);
    }
  };

  const handleAddNewFarmerWithBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const id = `FARMER-${Date.now()}`;
    const acc = newAcc.trim() || '0';
    const oldVal = Math.max(0, parseFloat(newOldBal) || 0);
    const advVal = Math.max(0, parseFloat(newAdvance) || 0);

    await saveFarmer({
      id,
      accountNumber: acc,
      name: newName.trim(),
      village: newVillage.trim() || 'Srinivasapur',
      mobile: newMobile.trim() || '0',
      oldBalance: oldVal,
      advanceGiven: advVal,
      notes: 'Added via Old Balances & Advances register',
      seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
    setNewAcc('0');
    setNewName('');
    setNewVillage('');
    setNewMobile('');
    setNewOldBal('0');
    setNewAdvance('0');
    setSavedBanner(`Registered ${newName} (${acc}) with carried-over balances!`);
  };

  const filteredFarmers = farmers.filter((f) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      f.name.toLowerCase().includes(q) ||
      f.accountNumber.toLowerCase().includes(q) ||
      f.village.toLowerCase().includes(q)
    );
  });

  const totalOldBalances = farmers.reduce((s, f) => s + (f.oldBalance || 0), 0);
  const totalAdvances = farmers.reduce((s, f) => s + (f.advanceGiven || 0), 0);

  return (
    <div className="space-y-6">
      {savedBanner && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{savedBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setSavedBanner('')}
            className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Banner */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 flex flex-wrap items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/70">
            <History className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Carried-Over Old Season Balances & Initial Harvest Advances
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage previous season dues (`oldBalance`) and pre-harvest advances (`advanceGiven`) for farmers
            </p>
          </div>
        </div>

        <div className="flex items-center gap-6 font-mono text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Total Old Season Balances</span>
            <strong className="text-base text-slate-900 dark:text-white">{formatINR(totalOldBalances)}</strong>
          </div>
          <div className="h-8 w-px bg-slate-200 dark:bg-slate-700" />
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Total Harvest Advances</span>
            <strong className="text-base text-amber-700 dark:text-amber-400">{formatINR(totalAdvances)}</strong>
          </div>
        </div>
      </div>

      {/* Quick Register Farmer with Old Balance */}
      <form
        onSubmit={handleAddNewFarmerWithBalance}
        className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 p-5 grid grid-cols-1 md:grid-cols-7 gap-3 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">A/C No.</label>
          <input
            type="text"
            value={newAcc}
            onChange={(e) => setNewAcc(e.target.value)}
            placeholder="F-105"
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Farmer Name *</label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Farmer Full Name"
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Village</label>
          <input
            type="text"
            value={newVillage}
            onChange={(e) => setNewVillage(e.target.value)}
            placeholder="Srinivasapur"
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Old Balance (₹)</label>
          <input
            type="number"
            min="0"
            value={newOldBal}
            onChange={(e) => setNewOldBal(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Advance (₹)</label>
          <input
            type="number"
            min="0"
            value={newAdvance}
            onChange={(e) => setNewAdvance(e.target.value)}
            className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <button
            type="submit"
            className="w-full py-2 px-3 bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4 text-amber-400 dark:text-slate-950" />
            <span>Add Farmer</span>
          </button>
        </div>
      </form>

      {/* Editable Farmers Old Balance Table */}
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search farmer name, A/C, village..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
              Showing {filteredFarmers.length} of {farmers.length} Farmers
            </span>

            {Object.keys(edits).length > 0 && (
              <span className="px-2.5 py-1 bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 rounded-lg text-xs font-semibold text-amber-800 dark:text-amber-300">
                {Object.keys(edits).length} unsaved edits
              </span>
            )}

            <button
              type="button"
              disabled={isSyncingAll}
              onClick={handleSyncAll}
              className="px-4 py-2 bg-slate-900 dark:bg-emerald-600 hover:bg-slate-800 dark:hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold rounded-lg inline-flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
              title="Synchronize all farmer old balances and harvest advances with Party Ledgers"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-amber-400 dark:text-white ${isSyncingAll ? 'animate-spin' : ''}`} />
              <span>{isSyncingAll ? 'Syncing All...' : 'Sync All to Ledger'}</span>
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-700/80 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase">
                <th className="py-3 px-4">A/C No</th>
                <th className="py-3 px-4">Farmer Name & Village</th>
                <th className="py-3 px-4">Previous Season Old Balance (₹)</th>
                <th className="py-3 px-4">Initial Harvest Advance (₹)</th>
                <th className="py-3 px-4">Orchard / Ledger Notes</th>
                <th className="py-3 px-4 text-right">
                  <div className="inline-flex items-center justify-end gap-2">
                    <span>Sync Ledger</span>
                    <button
                      type="button"
                      disabled={isSyncingAll}
                      onClick={handleSyncAll}
                      className="px-2 py-0.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-[10px] font-bold rounded cursor-pointer transition-colors"
                      title="Sync all farmer balances to ledger"
                    >
                      {isSyncingAll ? 'Syncing...' : 'Sync All'}
                    </button>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
              {filteredFarmers.map((f) => {
                const rowEdit = getEditValues(f.id, f.oldBalance, f.advanceGiven, f.notes || '');
                return (
                  <tr key={f.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900 dark:text-slate-100">
                      {f.accountNumber}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 dark:text-slate-100">{f.name}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {f.village} · {f.mobile}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        value={rowEdit.oldBalance}
                        onChange={(e) =>
                          setEdits({
                            ...edits,
                            [f.id]: { ...rowEdit, oldBalance: e.target.value },
                          })
                        }
                        className="w-36 px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-mono font-bold text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="number"
                        min="0"
                        value={rowEdit.advanceGiven}
                        onChange={(e) =>
                          setEdits({
                            ...edits,
                            [f.id]: { ...rowEdit, advanceGiven: e.target.value },
                          })
                        }
                        className="w-36 px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg font-mono font-bold text-amber-800 dark:text-amber-300"
                      />
                    </td>
                    <td className="py-3 px-4">
                      <input
                        type="text"
                        value={rowEdit.notes}
                        onChange={(e) =>
                          setEdits({
                            ...edits,
                            [f.id]: { ...rowEdit, notes: e.target.value },
                          })
                        }
                        placeholder="Notes..."
                        className="w-full px-2.5 py-1.5 border border-slate-300 dark:border-slate-700 rounded-lg text-xs text-slate-900 dark:text-slate-100"
                      />
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => handleSaveRow(f.id, f.name)}
                        className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-lg inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save & Sync</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
