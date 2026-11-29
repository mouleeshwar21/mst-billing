import React, { useState } from 'react';
import {
  Palette,
  Check,
  RotateCcw,
  Sun,
  Moon,
  Sparkles,
  Layers,
  LayoutGrid,
  Sliders,
  UserCheck,
  Image as ImageIcon,
  Calendar,
  Lock,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { ActiveModule } from '../types';
import {
  MST_THEMES,
  getThemeDefinition,
  MstThemeDefinition,
} from '../utils/themes';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  onNavigate: (mod: ActiveModule) => void;
  onOpenProfile: () => void;
  onOpenLogo: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  onNavigate,
  onOpenProfile,
  onOpenLogo,
}) => {
  const {
    themeId,
    setThemeId,
    defaultThemeId,
    setDefaultThemeId,
    glassMode,
    setGlassMode,
    densityMode,
    setDensityMode,
    resetAppearance,
    operationalRates,
    updateOperationalRates,
    currentUser,
    isSuperAdmin,
  } = useMandi();

  const [savedToast, setSavedToast] = useState<string>('');
  const activeTheme = getThemeDefinition(themeId);
  const defaultTheme = getThemeDefinition(defaultThemeId);

  const handleSelectTheme = (theme: MstThemeDefinition) => {
    setThemeId(theme.id);
    setSavedToast(`Applied "${theme.name}" theme across the workspace.`);
  };

  const handleSetDefaultTheme = (theme: MstThemeDefinition) => {
    if (!isSuperAdmin) return;
    setDefaultThemeId(theme.id);
    setSavedToast(
      `"${theme.name}" is now saved as your permanent default theme across logins and devices.`
    );
  };

  const handleReset = () => {
    resetAppearance();
    setSavedToast(`Restored your default "${defaultTheme.name}" theme settings.`);
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-11 h-11 rounded-2xl mst-hero-card border text-amber-300 flex items-center justify-center shrink-0 shadow-sm">
            <Palette className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-slate-100">
              Software Settings &amp; Workspace Themes
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Active Theme: <strong className="text-slate-800 dark:text-slate-200">{activeTheme.name}</strong> ·{' '}
              Default Theme: <strong className="text-amber-700 dark:text-amber-300">{defaultTheme.name}</strong> ·{' '}
              <span className="font-kannada">{activeTheme.kannadaName}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <PWAInstallButton variant="settings" />
          {isSuperAdmin && themeId !== defaultThemeId && (
            <button
              type="button"
              onClick={() => handleSetDefaultTheme(activeTheme)}
              className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Set &quot;{activeTheme.name}&quot; as Default</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset to Default</span>
          </button>
        </div>
      </div>

      {savedToast && (
        <div className="px-4 py-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-700/60 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-semibold">
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{savedToast}</span>
          </div>
          <button
            type="button"
            onClick={() => setSavedToast('')}
            className="text-emerald-700 dark:text-emerald-300 font-bold hover:underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Theme Gallery */}
      <div className="bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-700/70">
          <div>
            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-slate-100">
              Choose Workspace Color Theme ({MST_THEMES.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Select a theme suited for early-morning yard daylight, counter billing, or night ledger work. Printed invoices always remain crisp white paper.
            </p>
          </div>
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Click any theme to apply immediately
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {MST_THEMES.map((theme) => {
            const isSelected = theme.id === themeId;
            const isDefault = theme.id === defaultThemeId;
            return (
              <div
                key={theme.id}
                role="button"
                tabIndex={0}
                onClick={() => handleSelectTheme(theme)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleSelectTheme(theme);
                  }
                }}
                className={`group text-left rounded-2xl border p-4 transition-all cursor-pointer flex flex-col justify-between gap-4 ${
                  isSelected
                    ? 'border-amber-500 ring-2 ring-amber-500/35 bg-amber-50/40 dark:bg-amber-950/20 shadow-md'
                    : 'border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-slate-800/40 hover:border-slate-400 dark:hover:border-slate-500'
                }`}
              >
                {/* Live Mini Workspace UI Thumbnail */}
                <div
                  className="w-full h-28 rounded-xl overflow-hidden border p-2 flex flex-col gap-1.5 shadow-inner"
                  style={{
                    backgroundColor: theme.preview.canvas,
                    borderColor: theme.isDark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.12)',
                  }}
                >
                  {/* Mini Top Bar */}
                  <div
                    className="h-5 rounded-md px-2 flex items-center justify-between"
                    style={{ backgroundColor: theme.preview.shell }}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: theme.preview.accent }}
                      />
                      <span className="w-12 h-1.5 rounded-full bg-white/75" />
                    </div>
                    <span className="w-6 h-2 rounded bg-white/25" />
                  </div>

                  {/* Mini Body: Rail + Cards */}
                  <div className="flex-1 flex gap-1.5 min-h-0">
                    <div
                      className="w-4 rounded-md py-1 flex flex-col items-center gap-1"
                      style={{ backgroundColor: theme.preview.shell }}
                    >
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: theme.preview.accent }}
                      />
                      <span className="w-1.5 h-1.5 rounded-full bg-white/35" />
                      <span className="w-1.5 h-1.5 rounded-full bg-white/35" />
                    </div>
                    <div className="flex-1 grid grid-cols-2 gap-1.5">
                      <div
                        className="rounded-md p-1.5 flex flex-col justify-between border"
                        style={{
                          backgroundColor: theme.preview.card,
                          borderColor: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                        }}
                      >
                        <span
                          className="w-10 h-1.5 rounded"
                          style={{ backgroundColor: theme.preview.mutedText, opacity: 0.45 }}
                        />
                        <span
                          className="w-14 h-2.5 rounded"
                          style={{ backgroundColor: theme.preview.text, opacity: 0.85 }}
                        />
                      </div>
                      <div
                        className="rounded-md p-1.5 flex flex-col justify-between border"
                        style={{
                          backgroundColor: theme.preview.card,
                          borderColor: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                        }}
                      >
                        <span
                          className="w-8 h-1.5 rounded"
                          style={{ backgroundColor: theme.preview.mutedText, opacity: 0.45 }}
                        />
                        <span
                          className="w-11 h-2.5 rounded"
                          style={{ backgroundColor: theme.preview.accent }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Theme Info */}
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-extrabold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        <span className="truncate">{theme.name}</span>
                      </div>
                      <div className="text-[11px] font-kannada font-semibold text-amber-800 dark:text-amber-300 mt-0.5">
                        {theme.kannadaName} · {theme.isDark ? 'Dark' : 'Light'}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {theme.isDark ? (
                        <Moon className="w-3.5 h-3.5 text-amber-400" />
                      ) : (
                        <Sun className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                      )}
                      {isDefault && (
                        <span className="text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                          Default
                        </span>
                      )}
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700 dark:text-emerald-300">
                          <Check className="w-3.5 h-3.5" />
                          <span>Active</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    {theme.description}
                  </p>

                  {/* Color Swatch Strip & Set Default Action */}
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {theme.swatches.map((hex) => (
                        <span
                          key={hex}
                          title={hex}
                          className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 shadow-2xs"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                    <div className="flex items-center gap-2">
                      {isDefault ? (
                        <span className="text-[11px] font-extrabold text-amber-700 dark:text-amber-300">
                          Default Theme
                        </span>
                      ) : isSuperAdmin ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSetDefaultTheme(theme);
                          }}
                          className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:border-amber-500 hover:text-amber-700 dark:hover:text-amber-300 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                        >
                          Set as Default
                        </button>
                      ) : null}
                      <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 group-hover:text-slate-900 dark:group-hover:text-white transition-colors">
                        {isSelected ? 'Selected' : 'Apply'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Surface Glass & Density + Quick Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Surface & Layout Controls */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-200 dark:border-slate-700/70">
            <Layers className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                Surface Finish &amp; Table Density
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tune glass transparency and row spacing for your counter screen
              </p>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Card &amp; Panel Surface Finish
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setGlassMode('frosted');
                    setSavedToast('Switched to Frosted Liquid Glass surfaces.');
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    glassMode === 'frosted'
                      ? 'bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Frosted Glass</span>
                  </div>
                  <div
                    className={`text-[11px] mt-1 ${
                      glassMode === 'frosted'
                        ? 'text-slate-300 dark:text-slate-900'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Translucent blur over ambient canvas
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setGlassMode('solid');
                    setSavedToast('Switched to Solid Crisp surfaces.');
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    glassMode === 'solid'
                      ? 'bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-extrabold">
                    <LayoutGrid className="w-3.5 h-3.5" />
                    <span>Solid Crisp</span>
                  </div>
                  <div
                    className={`text-[11px] mt-1 ${
                      glassMode === 'solid'
                        ? 'text-slate-300 dark:text-slate-900'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Opaque cards, maximum speed &amp; clarity
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 mb-2">
                Ledger &amp; Billing Table Row Spacing
              </label>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setDensityMode('comfortable');
                    setSavedToast('Table spacing set to Comfortable.');
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    densityMode === 'comfortable'
                      ? 'bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-extrabold">Comfortable</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      densityMode === 'comfortable'
                        ? 'text-slate-300 dark:text-slate-900'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Spacious touch &amp; desktop reading
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setDensityMode('compact');
                    setSavedToast('Table spacing set to Compact Counter.');
                  }}
                  className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                    densityMode === 'compact'
                      ? 'bg-slate-900 dark:bg-amber-400 text-white dark:text-slate-950 border-slate-900 dark:border-amber-400'
                      : 'bg-slate-50 dark:bg-slate-800/70 text-slate-800 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <div className="text-xs font-extrabold">Compact Counter</div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      densityMode === 'compact'
                        ? 'text-slate-300 dark:text-slate-900'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    Fits more rows on 13–14&quot; laptops
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Operational Rates & Governance Shortcuts */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900/90 rounded-2xl border border-slate-200 dark:border-slate-700/80 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-700/70">
            <div className="flex items-center gap-2.5">
              <Sliders className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-slate-100">
                  Default Mandi Rates &amp; Account Settings
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Quick access to labour defaults, branding seal, and operator governance
                </p>
              </div>
            </div>
            {!isSuperAdmin && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-[10px] font-bold text-amber-800 dark:text-amber-300 shrink-0">
                <Lock className="w-3 h-3" />
                <span>Senior Only</span>
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Unloading (₹ / Ton)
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
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Loading (₹ / Ton)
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
              <label className="block text-[11px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                Farmer Patti (₹ / Ton)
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

          <div className="pt-2 border-t border-slate-200 dark:border-slate-700/70 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={onOpenProfile}
              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                <UserCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Operators &amp; Photo</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                {currentUser?.name || 'Active Operator'}
              </div>
            </button>

            <button
              type="button"
              onClick={onOpenLogo}
              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                <ImageIcon className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                <span>APMC Business Seal</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Header &amp; bill logo
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('rates_seasons')}
              className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-left cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-900 dark:text-slate-100">
                <Calendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                <span>Harvest Seasons</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                Seasons &amp; varieties
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
