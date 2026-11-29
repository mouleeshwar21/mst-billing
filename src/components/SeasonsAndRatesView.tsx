import React, { useState } from 'react';
import { Calendar, Plus, Archive, CheckCircle2, Settings, Tag, Flag, Lock } from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { getTodayISO } from '../utils/formatters';

export const SeasonsAndRatesView: React.FC = () => {
  const {
    isSuperAdmin,
    seasons,
    selectedSeasonId,
    setSelectedSeasonId,
    saveSeason,
    endSeason,
    toggleArchiveSeason,
    varieties,
    addMangoVariety,
    operationalRates,
    updateOperationalRates,
  } = useMandi();

  const [seasonName, setSeasonName] = useState<string>('');
  const [seasonYear, setSeasonYear] = useState<string>(String(new Date().getFullYear()));
  const [startDate, setStartDate] = useState<string>(getTodayISO());
  const [endDate, setEndDate] = useState<string>('');
  const [confirmEndSeasonId, setConfirmEndSeasonId] = useState<string | null>(null);
  const [customEndDate, setCustomEndDate] = useState<string>(getTodayISO());
  const [newVarietyName, setNewVarietyName] = useState<string>('');
  const [banner, setBanner] = useState<string>('');

  const handleCreateSeason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !seasonName.trim()) return;
    const yr = parseInt(seasonYear, 10) || new Date().getFullYear();
    const id = `SEASON-${yr}-${Date.now().toString().slice(-3)}`;
    await saveSeason({
      id,
      name: seasonName.trim(),
      year: yr,
      startDate,
      endDate: endDate.trim(),
      isActive: true,
      isArchived: false,
      createdAt: new Date().toISOString(),
    });
    setSelectedSeasonId(id);
    setSeasonName('');
    setEndDate('');
    setBanner(`Created and activated season "${seasonName.trim()}"`);
  };

  const handleConfirmEndSeason = async (seasonId: string, name: string) => {
    if (!isSuperAdmin) return;
    const finalDate = customEndDate || getTodayISO();
    await endSeason(seasonId, finalDate);
    setConfirmEndSeasonId(null);
    setBanner(`Ended Harvest Season "${name}" on ${finalDate}.`);
  };

  const handleAddVariety = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newVarietyName.trim()) return;
    addMangoVariety(newVarietyName.trim());
    setBanner(`Added Mango Variety "${newVarietyName.trim()}" to dropdowns`);
    setNewVarietyName('');
  };

  return (
    <div className="space-y-6">
      {!isSuperAdmin && (
        <div className="px-4 py-3 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 rounded-xl text-xs text-amber-950 dark:text-amber-200 flex items-center gap-2.5">
          <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
          <span>
            <strong>Senior Governance Active:</strong> Creating, ending, or archiving Harvest Seasons and changing Default Operational Rates can only be done by <strong>Senior Admin (mstraders2011)</strong>. You can still switch the active viewing season or add mango varieties.
          </span>
        </div>
      )}
      {banner && (
        <div className="px-4 py-3 bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 rounded-xl text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>{banner}</span>
          </div>
          <button
            type="button"
            onClick={() => setBanner('')}
            className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Default Operational Rates & 12 Addable Mango Varieties */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200 dark:border-slate-700/70">
            <Settings className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Default Operational Rates (Editable)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Configure standard APMC unloading & loading labour rates
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Unloading Rate per 1000 KG (₹ / Ton)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                disabled={!isSuperAdmin}
                value={operationalRates.unloadingRatePerTon}
                onChange={(e) =>
                  updateOperationalRates({
                    unloadingRatePerTon: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Loading Rate per 1000 KG (₹ / Ton)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                disabled={!isSuperAdmin}
                value={operationalRates.loadingRatePerTon}
                onChange={(e) =>
                  updateOperationalRates({
                    loadingRatePerTon: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Farmer Patti Unloading Rate per 1000 KG (₹ / 1000 KG)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                disabled={!isSuperAdmin}
                value={operationalRates.farmerUnloadingRatePerKg}
                onChange={(e) =>
                  updateOperationalRates({
                    farmerUnloadingRatePerKg: parseFloat(e.target.value) || 0,
                  })
                }
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono font-bold text-slate-900 dark:text-slate-100 disabled:opacity-60 disabled:cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* 12 Default Mango Varieties + Add Custom Variety */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/70">
            <div className="flex items-center gap-2.5">
              <Tag className="w-5 h-5 text-amber-600 dark:text-amber-400" />
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">
                  Mango Varieties ({varieties.length})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  13 standard APMC mango varieties (incl. Keel Wastage) + add new varieties anytime
                </p>
              </div>
            </div>

            <form onSubmit={handleAddVariety} className="flex items-center gap-2">
              <input
                type="text"
                value={newVarietyName}
                onChange={(e) => setNewVarietyName(e.target.value)}
                placeholder="Add new mango variety..."
                className="px-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100 w-48"
              />
              <button
                type="submit"
                className="px-3 py-1.5 bg-slate-900 dark:bg-amber-400 hover:bg-slate-800 dark:hover:bg-amber-300 text-white dark:text-slate-950 text-xs font-bold rounded-lg flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5 text-amber-400 dark:text-slate-950" />
                <span>Add Variety</span>
              </button>
            </form>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            {varieties.map((v, idx) => (
              <div
                key={v}
                className="px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] text-amber-700 dark:text-amber-300 font-bold shrink-0">
                    #{idx + 1}
                  </span>
                  <span className="truncate">{v}</span>
                </div>
                {(v.toLowerCase().includes('keel') || v.toLowerCase().includes('wastage')) && (
                  <span className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold shrink-0">
                    Wastage
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Harvest Season Card */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6">
          <div className="flex items-center gap-2.5 pb-4 border-b border-slate-200 dark:border-slate-700/70">
            <Calendar className="w-5 h-5 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
                Create New Harvest Season
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Organize and filter lots, bills, and party ledgers by harvest season
              </p>
            </div>
          </div>

          <form onSubmit={handleCreateSeason} className="mt-4 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Season Title *
              </label>
              <input
                type="text"
                required
                value={seasonName}
                onChange={(e) => setSeasonName(e.target.value)}
                placeholder="Enter Season Name (e.g., 2026 Mango Harvest Season)"
                className="w-full px-3 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Year</label>
                <input
                  type="number"
                  value={seasonYear}
                  onChange={(e) => setSeasonYear(e.target.value)}
                  className="w-full px-2.5 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">Start Date *</label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full px-2 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  End Date (Optional)
                </label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  placeholder="Unknown / Ongoing"
                  className="w-full px-2 py-2 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-mono text-slate-900 dark:text-slate-100"
                />
                <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
                  Leave blank if end date is unknown — end anytime later.
                </p>
              </div>
            </div>

            <button
              type="submit"
              disabled={!isSuperAdmin}
              className="w-full py-2.5 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {isSuperAdmin ? <Plus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
              <span>{isSuperAdmin ? 'Create Harvest Season' : 'Senior Admin (mstraders2011) Only'}</span>
            </button>
          </form>
        </div>

        {/* Registered Seasons List */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 space-y-4">
          <div className="pb-4 border-b border-slate-200 dark:border-slate-700/70">
            <h3 className="text-base font-bold text-slate-900 dark:text-slate-100">Registered Harvest Seasons</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Switch the active workspace season or archive completed seasons
            </p>
          </div>

          <div className="space-y-2.5">
            {seasons.map((s) => {
              const isSelected = selectedSeasonId === s.id;
              const isOngoing = !s.isArchived && s.isActive;
              const isConfirmingEnd = confirmEndSeasonId === s.id;

              return (
                <div
                  key={s.id}
                  className={`p-4 rounded-xl border space-y-3 ${
                    isSelected
                      ? 'mst-hero-card text-white'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold flex flex-wrap items-center gap-2">
                        <span>{s.name}</span>
                        {isSelected && (
                          <span className="text-[10px] font-mono text-amber-400">
                            · Active Workspace Season
                          </span>
                        )}
                        {isOngoing ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                            Ongoing
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-slate-500/20 opacity-85">
                            Ended {s.isArchived ? '· Archived' : ''}
                          </span>
                        )}
                      </div>
                      <div
                        className={`text-[11px] font-mono mt-0.5 ${
                          isSelected ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {s.endDate
                          ? `${s.startDate} to ${s.endDate}`
                          : `${s.startDate} — Ongoing (End date unknown)`}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {!isSelected && (
                        <button
                          type="button"
                          onClick={() => setSelectedSeasonId(s.id)}
                          className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold rounded-lg cursor-pointer"
                        >
                          Switch Active
                        </button>
                      )}
                      {isSuperAdmin && isOngoing && (
                        <button
                          type="button"
                          onClick={() => {
                            setCustomEndDate(getTodayISO());
                            setConfirmEndSeasonId(isConfirmingEnd ? null : s.id);
                          }}
                          className="px-3 py-1.5 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer shadow-xs"
                        >
                          <Flag className="w-3.5 h-3.5" />
                          <span>End Season</span>
                        </button>
                      )}
                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => toggleArchiveSeason(s.id)}
                          title={s.isArchived ? 'Reopen / Restore Season' : 'Archive Season'}
                          className={`p-2 rounded-lg cursor-pointer ${
                            isSelected
                              ? 'text-slate-300 hover:bg-white/10'
                              : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                          }`}
                        >
                          <Archive className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  {isConfirmingEnd && (
                    <div
                      className={`p-3 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                        isSelected
                          ? 'bg-slate-950/60 border-rose-400/50 text-white'
                          : 'bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800 text-rose-950 dark:text-rose-100'
                      }`}
                    >
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-bold">Set Actual End Date:</span>
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="px-2.5 py-1 rounded-lg border border-rose-300 dark:border-rose-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-mono text-xs"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setConfirmEndSeasonId(null)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-black/10 dark:hover:bg-white/10 cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleConfirmEndSeason(s.id, s.name)}
                          className="px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-extrabold cursor-pointer"
                        >
                          Confirm End Season
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
