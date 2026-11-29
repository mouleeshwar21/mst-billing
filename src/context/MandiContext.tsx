import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  db,
  collection,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  onSnapshot,
  writeBatch,
  getDocs,
  testFirestoreConnection,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import {
  ActiveSessionUser,
  UserRole,
  Season,
  MangoVarietyInfo,
  Farmer,
  Buyer,
  InwardLot,
  TollEntry,
  FarmerBill,
  BuyerBill,
  LedgerTransaction,
  ActivityLog,
  UserProfileDoc,
  OperatorAccount,
  MandiPurchase,
  OwnVehicleExport,
} from '../types';
import {
  INITIAL_SEASONS,
  INITIAL_RATES,
  INITIAL_FARMERS,
  INITIAL_BUYERS,
  INITIAL_INWARD_LOTS,
  INITIAL_FARMER_BILLS,
  INITIAL_BUYER_BILLS,
  INITIAL_TRANSACTIONS,
  INITIAL_ACTIVITY_LOGS,
} from '../data/seedData';
import { MANGO_VARIETIES } from '../utils/formatters';
import { roundCurrency } from '../utils/mandiAnalytics';
import {
  MstThemeId,
  MstGlassMode,
  MstDensityMode,
  DEFAULT_THEME_ID,
  DEFAULT_GLASS_MODE,
  DEFAULT_DENSITY_MODE,
  STORAGE_THEME_KEY,
  STORAGE_DEFAULT_THEME_KEY,
  STORAGE_GLASS_KEY,
  STORAGE_DENSITY_KEY,
  isValidThemeId,
  getStoredDefaultThemeId,
  getStoredThemeId,
  getStoredGlassMode,
  getStoredDensityMode,
  applyThemeToDocument,
} from '../utils/themes';

export interface OperationalRates {
  unloadingRatePerTon: number; // Default ₹300 / 1000 KG
  loadingRatePerTon: number; // Default ₹300 / 1000 KG
  farmerUnloadingRatePerKg: number; // Default ₹300 / 1000 KG
}

interface MandiContextValue {
  // Auth, Operators & Branding
  currentUser: ActiveSessionUser | null;
  operators: OperatorAccount[];
  isSuperAdmin: boolean;
  addOperator: (
    name: string,
    password: string,
    role?: UserRole,
    designation?: string,
    birthday?: string,
    birthdayLabel?: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateOperatorPassword: (
    operatorId: string,
    newPassword: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateOperatorBirthday: (
    operatorId: string,
    birthday: string,
    birthdayLabel: string
  ) => Promise<{ success: boolean; error?: string }>;
  deleteOperator: (operatorId: string) => Promise<{ success: boolean; error?: string }>;
  login: (
    username: string,
    password: string,
    operatorName?: string
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  businessLogo: string;
  updateBusinessLogo: (dataUrl: string) => Promise<void>;
  updateUserProfilePhoto: (dataUrl: string, newName?: string) => Promise<void>;

  // Operational Rates & Addable Varieties
  varieties: string[];
  addMangoVariety: (newVariety: string) => void;
  operationalRates: OperationalRates;
  updateOperationalRates: (rates: Partial<OperationalRates>) => void;

  // Software Theme & Appearance Settings
  themeId: MstThemeId;
  setThemeId: (id: MstThemeId) => void;
  defaultThemeId: MstThemeId;
  setDefaultThemeId: (id: MstThemeId) => void;
  glassMode: MstGlassMode;
  setGlassMode: (mode: MstGlassMode) => void;
  densityMode: MstDensityMode;
  setDensityMode: (mode: MstDensityMode) => void;
  resetAppearance: () => void;

  // Data Collections (Filtered by selected Season where applicable)
  seasons: Season[];
  selectedSeasonId: string;
  setSelectedSeasonId: (id: string) => void;
  rates: MangoVarietyInfo[];
  farmers: Farmer[];
  buyers: Buyer[];
  inwardLots: InwardLot[];
  tollEntries: TollEntry[];
  farmerBills: FarmerBill[];
  buyerBills: BuyerBill[];
  mandiPurchases: MandiPurchase[];
  ownVehicleExports: OwnVehicleExport[];
  transactions: LedgerTransaction[];
  allInwardLots: InwardLot[];
  allTollEntries: TollEntry[];
  allFarmerBills: FarmerBill[];
  allBuyerBills: BuyerBill[];
  allMandiPurchases: MandiPurchase[];
  allOwnVehicleExports: OwnVehicleExport[];
  allTransactions: LedgerTransaction[];
  activityLogs: ActivityLog[];
  isLoading: boolean;

  // Actions
  logActivity: (
    action: ActivityLog['action'],
    module: ActivityLog['module'],
    summary: string,
    beforeDetails?: string,
    afterDetails?: string
  ) => Promise<void>;
  saveFarmer: (farmer: Farmer, isEdit?: boolean) => Promise<void>;
  deleteFarmer: (id: string) => Promise<void>;
  saveBuyer: (buyer: Buyer, isEdit?: boolean) => Promise<void>;
  deleteBuyer: (id: string) => Promise<void>;
  saveInwardLot: (lot: InwardLot, isEdit?: boolean) => Promise<void>;
  splitInwardLot: (parentLot: InwardLot, subLots: InwardLot[]) => Promise<void>;
  deleteInwardLot: (id: string) => Promise<void>;
  saveTollEntry: (entry: TollEntry, isEdit?: boolean) => Promise<void>;
  saveTollBatch: (entries: TollEntry[]) => Promise<void>;
  deleteTollEntry: (id: string) => Promise<void>;
  markTollEntriesBilled: (tollIds: string[], side: 'farmer' | 'buyer', billId?: string) => Promise<void>;
  saveFarmerBill: (bill: FarmerBill, linkedLotIds?: string[], linkedTollIds?: string[]) => Promise<void>;
  saveBuyerBill: (bill: BuyerBill, linkedTollIds?: string[]) => Promise<void>;
  deleteFarmerBill: (billId: string) => Promise<void>;
  deleteBuyerBill: (billId: string) => Promise<void>;
  saveMandiPurchase: (purchase: MandiPurchase, isEdit?: boolean) => Promise<void>;
  deleteMandiPurchase: (purchaseId: string) => Promise<void>;
  saveOwnVehicleExport: (load: OwnVehicleExport, isEdit?: boolean) => Promise<void>;
  deleteOwnVehicleExport: (loadId: string) => Promise<void>;
  toggleBillHandover: (billType: 'farmer' | 'buyer' | 'mandi_purchase', billId: string, nextState?: boolean) => Promise<void>;
  batchToggleHandover: (billType: 'farmer' | 'buyer' | 'mandi_purchase', billIds: string[], targetState: boolean) => Promise<void>;
  incrementBillPrintCount: (billType: 'farmer' | 'buyer' | 'mandi_purchase', billIds: string[]) => Promise<void>;
  batchSettleBills: (
    billType: 'farmer' | 'buyer' | 'mandi_purchase',
    billIds: string[],
    paymentMode: 'Cash' | 'UPI' | 'NEFT',
    notes?: string
  ) => Promise<void>;
  recordLedgerTransaction: (tx: LedgerTransaction) => Promise<void>;
  matchMutualPartyBills: (params: {
    partyId: string;
    buyerBillId: string;
    mandiPurchaseId: string;
    amount: number;
    notes?: string;
  }) => Promise<void>;
  deleteLedgerTransaction: (txId: string) => Promise<void>;
  updateFarmerOldBalances: (farmerId: string, oldBalance: number, advanceGiven: number, notes?: string) => Promise<void>;
  batchUpdateFarmerOldBalances: (
    updates: { farmerId: string; oldBalance: number; advanceGiven: number; notes?: string }[]
  ) => Promise<void>;
  saveSeason: (season: Season) => Promise<void>;
  endSeason: (seasonId: string, endDate?: string) => Promise<void>;
  toggleArchiveSeason: (seasonId: string) => Promise<void>;
  saveRate: (rate: MangoVarietyInfo) => Promise<void>;
  reconcileAndRepairLedger: () => Promise<{ repairedCount: number; summary: string }>;

  // Cross-module navigation state (e.g. Convert Lot / Toll -> Farmer / Buyer Bill)
  lotToConvert: InwardLot | null;
  setLotToConvert: (lot: InwardLot | null) => void;
  tollEntriesForFarmerBill: TollEntry[];
  setTollEntriesForFarmerBill: (entries: TollEntry[]) => void;
  tollEntriesForBuyerBill: TollEntry[];
  setTollEntriesForBuyerBill: (entries: TollEntry[]) => void;
  exportLoadForBuyerBill: OwnVehicleExport | null;
  setExportLoadForBuyerBill: (load: OwnVehicleExport | null) => void;
}

const MandiContext = createContext<MandiContextValue | undefined>(undefined);

const STORAGE_USER_KEY = 'mst_billing_session_user_v1';
const STORAGE_VARIETIES_KEY = 'mst_billing_custom_varieties_v1';
const STORAGE_OP_RATES_KEY = 'mst_billing_operational_rates_v2';

const CACHE_KEYS = {
  seasons: 'mst_cache_seasons_v1',
  rates: 'mst_cache_rates_v1',
  farmers: 'mst_cache_farmers_v1',
  buyers: 'mst_cache_buyers_v1',
  inwardLots: 'mst_cache_inward_lots_v1',
  tollEntries: 'mst_cache_toll_entries_v1',
  farmerBills: 'mst_cache_farmer_bills_v1',
  buyerBills: 'mst_cache_buyer_bills_v1',
  mandiPurchases: 'mst_cache_mandi_purchases_v1',
  ownVehicleExports: 'mst_cache_own_vehicle_exports_v1',
  transactions: 'mst_cache_transactions_v1',
  activityLogs: 'mst_cache_activity_logs_v1',
};

const DELETED_FARMERS_KEY = 'mst_deleted_farmer_ids_v1';
const STORAGE_OPERATORS_KEY = 'mst_operators_v2';
const DELETED_OPERATORS_KEY = 'mst_deleted_operator_ids_v1';

export const DEFAULT_OPERATORS: OperatorAccount[] = [
  {
    id: 'OP-SHIVANNA',
    name: 'Shivanna M',
    role: 'owner',
    designation: 'Proprietor',
    birthday: '06-11',
    birthdayLabel: '11 June',
    isSuperAdmin: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'OP-MOULEESHWAR',
    name: 'Mouleeshwar M S',
    role: 'owner',
    designation: 'Co Prop / Operator',
    birthday: '02-08',
    birthdayLabel: '08 Feb',
    isSuperAdmin: false,
    createdAt: '2026-01-01T00:00:01.000Z',
  },
  {
    id: 'OP-GOUTHAM',
    name: 'Goutham B M',
    role: 'office',
    designation: 'Office Operator',
    birthday: '11-19',
    birthdayLabel: '19 Nov',
    isSuperAdmin: false,
    createdAt: '2026-01-01T00:00:02.000Z',
  },
  {
    id: 'OP-ADIL',
    name: 'Adil',
    role: 'office',
    designation: 'Office Operator',
    isSuperAdmin: false,
    createdAt: '2026-01-01T00:00:03.000Z',
  },
];

function getDeletedOperatorIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_OPERATORS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed);
    }
  } catch {
    // ignore
  }
  return new Set();
}

function markOperatorIdDeleted(id: string): void {
  try {
    const current = getDeletedOperatorIds();
    current.add(id);
    localStorage.setItem(DELETED_OPERATORS_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // ignore
  }
}

function unmarkOperatorIdDeleted(id: string): void {
  try {
    const current = getDeletedOperatorIds();
    if (current.has(id)) {
      current.delete(id);
      localStorage.setItem(DELETED_OPERATORS_KEY, JSON.stringify(Array.from(current)));
    }
  } catch {
    // ignore
  }
}

function getDeletedFarmerIds(): Set<string> {
  try {
    const raw = localStorage.getItem(DELETED_FARMERS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return new Set(parsed);
    }
  } catch {
    // ignore
  }
  return new Set();
}

function markFarmerIdDeleted(id: string): void {
  try {
    const current = getDeletedFarmerIds();
    current.add(id);
    localStorage.setItem(DELETED_FARMERS_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // ignore
  }
}

function loadCachedCollection<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // ignore storage read errors
  }
  return fallback;
}

function saveCachedCollection<T>(key: string, data: T[]): void {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

// Official uploaded seal for Sri Manjunathaswamy Traders (MST)
export const DEFAULT_MST_LOGO = '/assets/aistudio/LOGO_updtd_334af7a0.jpeg';

function stripUndefined<T>(obj: T): T {
  if (Array.isArray(obj)) {
    return obj.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (obj !== null && typeof obj === 'object') {
    const cleaned: Record<string, unknown> = {};
    Object.entries(obj as Record<string, unknown>).forEach(([key, val]) => {
      if (val !== undefined) {
        cleaned[key] = stripUndefined(val);
      }
    });
    return cleaned as T;
  }
  return obj;
}

export const MandiProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<ActiveSessionUser | null>(() => {
    try {
      localStorage.removeItem(STORAGE_USER_KEY);
    } catch {
      // ignore
    }
    return null;
  });

  const isSuperAdmin = Boolean(currentUser?.loginAccountId === 'mstraders2011');

  const [operators, setOperators] = useState<OperatorAccount[]>(() => {
    const deletedOps = getDeletedOperatorIds();
    const baseDefaults = DEFAULT_OPERATORS.filter(
      (op) => op.id === 'OP-SHIVANNA' || !deletedOps.has(op.id)
    );
    try {
      const saved = localStorage.getItem(STORAGE_OPERATORS_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as OperatorAccount[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          const map = new Map<string, OperatorAccount>();
          baseDefaults.forEach((d) => map.set(d.id, d));
          parsed.forEach((op) => {
            if (!deletedOps.has(op.id) || op.id === 'OP-SHIVANNA') {
              const coreMatch = DEFAULT_OPERATORS.find((d) => d.id === op.id);
              if (coreMatch) {
                map.set(op.id, {
                  ...coreMatch,
                  ...(op.passwordSalt ? { passwordSalt: op.passwordSalt } : {}),
                  ...(op.passwordHash ? { passwordHash: op.passwordHash } : {}),
                  birthday: op.birthday || coreMatch.birthday,
                  birthdayLabel: op.birthdayLabel || coreMatch.birthdayLabel,
                });
              } else {
                map.set(op.id, {
                  id: op.id,
                  name: op.name,
                  role: op.role,
                  designation: op.designation,
                  ...(op.passwordSalt ? { passwordSalt: op.passwordSalt } : {}),
                  ...(op.passwordHash ? { passwordHash: op.passwordHash } : {}),
                  ...(op.password && !op.passwordHash ? { password: op.password } : {}),
                  ...(op.birthday ? { birthday: op.birthday } : {}),
                  ...(op.birthdayLabel ? { birthdayLabel: op.birthdayLabel } : {}),
                  isSuperAdmin: false,
                  createdAt: op.createdAt,
                });
              }
            }
          });
          return Array.from(map.values());
        }
      }
    } catch {
      // ignore
    }
    return baseDefaults;
  });

  const [varieties, setVarieties] = useState<string[]>(() => {
    const defaults = MANGO_VARIETIES.map((v) => v.name);
    try {
      const saved = localStorage.getItem(STORAGE_VARIETIES_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return Array.from(new Set([...defaults, ...parsed]));
        }
      }
    } catch {
      // ignore
    }
    return defaults;
  });

  const [operationalRates, setOperationalRates] = useState<OperationalRates>(() => {
    const defaultRates: OperationalRates = {
      unloadingRatePerTon: 300,
      loadingRatePerTon: 300,
      farmerUnloadingRatePerKg: 300,
    };
    try {
      const saved = localStorage.getItem(STORAGE_OP_RATES_KEY);
      if (saved) {
        return { ...defaultRates, ...JSON.parse(saved) };
      }
    } catch {
      // ignore
    }
    return defaultRates;
  });

  const addMangoVariety = (newVariety: string) => {
    const trimmed = newVariety.trim();
    if (!trimmed) return;
    let nextVarieties: string[] | null = null;
    setVarieties((prev) => {
      if (prev.some((v) => v.toLowerCase() === trimmed.toLowerCase())) return prev;
      const updated = [...prev, trimmed];
      nextVarieties = updated;
      try {
        localStorage.setItem(STORAGE_VARIETIES_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });

    const targetVarieties =
      nextVarieties ||
      (varieties.some((v) => v.toLowerCase() === trimmed.toLowerCase())
        ? varieties
        : [...varieties, trimmed]);

    // Sync varieties list to Firestore shared settings doc for all devices
    setDoc(
      doc(db, 'users', 'MST-APP-SETTINGS'),
      {
        id: 'MST-APP-SETTINGS',
        name: 'MST Shared Settings',
        role: 'owner',
        varieties: targetVarieties,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    ).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'users/MST-APP-SETTINGS'));

    // Also seed a Daily Rate entry in rates collection if missing so Seasons & Rates stays synced
    if (!rates.some((r) => r.variety.toLowerCase() === trimmed.toLowerCase())) {
      const rateId = `VAR-${trimmed.toUpperCase().replace(/[^A-Z0-9]+/g, '-')}`;
      const newRateDoc: MangoVarietyInfo = {
        id: rateId,
        variety: trimmed,
        kannadaName: trimmed,
        ratePerKg: 0,
        minRate: 0,
        maxRate: 0,
        updatedAt: new Date().toISOString(),
      };
      setDoc(doc(db, 'rates', rateId), newRateDoc).catch((err) =>
        handleFirestoreError(err, OperationType.WRITE, `rates/${rateId}`)
      );
    }
  };

  const updateOperationalRates = (patch: Partial<OperationalRates>) => {
    if (!isSuperAdmin) return;
    setOperationalRates((prev) => {
      const updated = { ...prev, ...patch };
      try {
        localStorage.setItem(STORAGE_OP_RATES_KEY, JSON.stringify(updated));
      } catch {
        // ignore
      }
      setDoc(
        doc(db, 'users', 'MST-APP-SETTINGS'),
        {
          id: 'MST-APP-SETTINGS',
          name: 'MST Shared Settings',
          role: 'owner',
          operationalRates: updated,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'users/MST-APP-SETTINGS'));
      return updated;
    });
  };

  const [defaultThemeId, setDefaultThemeIdState] = useState<MstThemeId>(() => getStoredDefaultThemeId());
  const [themeId, setThemeIdState] = useState<MstThemeId>(() => getStoredThemeId());
  const [glassMode, setGlassModeState] = useState<MstGlassMode>(() => getStoredGlassMode());
  const [densityMode, setDensityModeState] = useState<MstDensityMode>(() => getStoredDensityMode());
  const lastRemoteDefaultThemeRef = useRef<MstThemeId | null>(null);

  useEffect(() => {
    applyThemeToDocument(themeId, glassMode, densityMode);
  }, [themeId, glassMode, densityMode]);

  const setThemeId = useCallback((id: MstThemeId) => {
    setThemeIdState(id);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, id);
    } catch {
      // ignore
    }
  }, []);

  const setDefaultThemeId = useCallback(
    (id: MstThemeId) => {
      if (!isSuperAdmin) return;
      setDefaultThemeIdState(id);
      setThemeIdState(id);
      lastRemoteDefaultThemeRef.current = id;
      try {
        localStorage.setItem(STORAGE_DEFAULT_THEME_KEY, id);
        localStorage.setItem(STORAGE_THEME_KEY, id);
      } catch {
        // ignore
      }
      setDoc(
        doc(db, 'users', 'MST-APP-SETTINGS'),
        {
          id: 'MST-APP-SETTINGS',
          name: 'MST Shared Settings',
          role: 'owner',
          defaultThemeId: id,
          defaultGlassMode: glassMode,
          defaultDensityMode: densityMode,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      ).catch((err) => handleFirestoreError(err, OperationType.WRITE, 'users/MST-APP-SETTINGS'));
    },
    [isSuperAdmin, glassMode, densityMode]
  );

  const setGlassMode = useCallback((mode: MstGlassMode) => {
    setGlassModeState(mode);
    try {
      localStorage.setItem(STORAGE_GLASS_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const setDensityMode = useCallback((mode: MstDensityMode) => {
    setDensityModeState(mode);
    try {
      localStorage.setItem(STORAGE_DENSITY_KEY, mode);
    } catch {
      // ignore
    }
  }, []);

  const resetAppearance = useCallback(() => {
    setThemeId(defaultThemeId || DEFAULT_THEME_ID);
    setGlassMode(DEFAULT_GLASS_MODE);
    setDensityMode(DEFAULT_DENSITY_MODE);
  }, [defaultThemeId, setThemeId, setGlassMode, setDensityMode]);

  const [businessLogo, setBusinessLogo] = useState<string>(DEFAULT_MST_LOGO);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const isDefault = !businessLogo || businessLogo === DEFAULT_MST_LOGO;
    const iconHref = isDefault ? '/favicon.png' : businessLogo;
    const appleHref = isDefault ? '/apple-touch-icon.png' : businessLogo;

    const iconLinks = document.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"]'
    );
    iconLinks.forEach((link) => {
      link.href = iconHref;
    });

    const appleLink = document.querySelector<HTMLLinkElement>('link[rel="apple-touch-icon"]');
    if (appleLink) {
      appleLink.href = appleHref;
    }
  }, [businessLogo]);
  const [seasons, setSeasons] = useState<Season[]>(() =>
    loadCachedCollection(CACHE_KEYS.seasons, INITIAL_SEASONS)
  );
  const [selectedSeasonId, setSelectedSeasonId] = useState<string>('SEASON-2026');
  const [rates, setRates] = useState<MangoVarietyInfo[]>(() =>
    loadCachedCollection(CACHE_KEYS.rates, INITIAL_RATES)
  );
  const [allFarmers, setAllFarmers] = useState<Farmer[]>(() =>
    loadCachedCollection(CACHE_KEYS.farmers, INITIAL_FARMERS)
  );
  const [allBuyers, setAllBuyers] = useState<Buyer[]>(() =>
    loadCachedCollection(CACHE_KEYS.buyers, INITIAL_BUYERS)
  );
  const [allInwardLots, setAllInwardLots] = useState<InwardLot[]>(() =>
    loadCachedCollection(CACHE_KEYS.inwardLots, INITIAL_INWARD_LOTS)
  );
  const [allTollEntries, setAllTollEntries] = useState<TollEntry[]>(() =>
    loadCachedCollection(CACHE_KEYS.tollEntries, [])
  );
  const [allFarmerBills, setAllFarmerBills] = useState<FarmerBill[]>(() =>
    loadCachedCollection(CACHE_KEYS.farmerBills, INITIAL_FARMER_BILLS)
  );
  const [allBuyerBills, setAllBuyerBills] = useState<BuyerBill[]>(() =>
    loadCachedCollection(CACHE_KEYS.buyerBills, INITIAL_BUYER_BILLS)
  );
  const [allMandiPurchases, setAllMandiPurchases] = useState<MandiPurchase[]>(() =>
    loadCachedCollection(CACHE_KEYS.mandiPurchases, [])
  );
  const [allOwnVehicleExports, setAllOwnVehicleExports] = useState<OwnVehicleExport[]>(() =>
    loadCachedCollection(CACHE_KEYS.ownVehicleExports, [])
  );
  const [allTransactions, setAllTransactions] = useState<LedgerTransaction[]>(() =>
    loadCachedCollection(CACHE_KEYS.transactions, INITIAL_TRANSACTIONS)
  );
  const [allActivityLogs, setAllActivityLogs] = useState<ActivityLog[]>(() =>
    loadCachedCollection(CACHE_KEYS.activityLogs, INITIAL_ACTIVITY_LOGS)
  );
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [lotToConvert, setLotToConvert] = useState<InwardLot | null>(null);
  const [tollEntriesForFarmerBill, setTollEntriesForFarmerBill] = useState<TollEntry[]>([]);
  const [tollEntriesForBuyerBill, setTollEntriesForBuyerBill] = useState<TollEntry[]>([]);
  const [exportLoadForBuyerBill, setExportLoadForBuyerBill] = useState<OwnVehicleExport | null>(null);

  // Restore server-verified HttpOnly session across browser refreshes
  useEffect(() => {
    let active = true;
    fetch('/api/auth/session', {
      method: 'GET',
      credentials: 'include',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { authenticated?: boolean; user?: ActiveSessionUser } | null) => {
        if (!active || !data?.authenticated || !data.user) return;
        setCurrentUser((prev) =>
          prev
            ? prev
            : {
                ...data.user!,
                avatarDataUrl: DEFAULT_MST_LOGO,
              }
        );
      })
      .catch(() => {
        // ignore network restore failures
      });
    return () => {
      active = false;
    };
  }, []);

  const firestoreUnsubscribesRef = useRef<(() => void)[]>([]);

  // Non-destructive initialization & live listeners on mount
  useEffect(() => {
    let unsubscribes: (() => void)[] = [];
    let isMounted = true;
    setIsLoading(true);

    async function initFirestoreAndSubscribe() {
      await testFirestoreConnection();

      try {
        // 1. Ensure default Season exists without overwriting existing seasons
        const seasonsSnap = await getDocs(collection(db, 'seasons'));
        if (seasonsSnap.empty) {
          const seasonBatch = writeBatch(db);
          INITIAL_SEASONS.forEach((s) => seasonBatch.set(doc(db, 'seasons', s.id), s));
          await seasonBatch.commit();
        }

        // 2. Ensure Master 28 Farmers exist without overwriting any existing farmer records or re-adding deleted ones
        const farmersSnap = await getDocs(collection(db, 'farmers'));
        const existingFarmerIds = new Set(farmersSnap.docs.map((d) => d.id));
        const deletedFarmerIds = getDeletedFarmerIds();
        const missingFarmers = INITIAL_FARMERS.filter(
          (f) => !existingFarmerIds.has(f.id) && !deletedFarmerIds.has(f.id)
        );
        if (missingFarmers.length > 0) {
          const farmerBatch = writeBatch(db);
          missingFarmers.forEach((f) => {
            farmerBatch.set(doc(db, 'farmers', f.id), stripUndefined(f));
          });
          await farmerBatch.commit();
        }

        // 3. Ensure MST user accounts and default Operator profiles exist in Firestore (NEVER writing plaintext passwords)
        const usersSnap = await getDocs(collection(db, 'users'));
        const existingUsers = new Set(usersSnap.docs.map((d) => d.id));
        const deletedOpIds = getDeletedOperatorIds();
        const userBatch = writeBatch(db);
        let shouldCommitUsers = false;

        if (!existingUsers.has('MST-OWNERS')) {
          userBatch.set(
            doc(db, 'users', 'MST-OWNERS'),
            {
              id: 'MST-OWNERS',
              name: 'MST',
              role: 'owner',
              designation: 'Shivanna M & Mouleeshwar M S',
              avatarDataUrl: DEFAULT_MST_LOGO,
              businessLogoDataUrl: DEFAULT_MST_LOGO,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
          shouldCommitUsers = true;
        }
        if (!existingUsers.has('MST-OFFICE')) {
          userBatch.set(
            doc(db, 'users', 'MST-OFFICE'),
            {
              id: 'MST-OFFICE',
              name: 'MST',
              role: 'office',
              designation: 'Goutham B M & Adil',
              avatarDataUrl: DEFAULT_MST_LOGO,
              businessLogoDataUrl: DEFAULT_MST_LOGO,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
          shouldCommitUsers = true;
        }
        if (!existingUsers.has('MST-APP-SETTINGS')) {
          userBatch.set(
            doc(db, 'users', 'MST-APP-SETTINGS'),
            {
              id: 'MST-APP-SETTINGS',
              name: 'MST Shared Settings',
              role: 'owner',
              varieties,
              operationalRates,
              defaultThemeId: getStoredDefaultThemeId(),
              defaultGlassMode: DEFAULT_GLASS_MODE,
              defaultDensityMode: DEFAULT_DENSITY_MODE,
              updatedAt: new Date().toISOString(),
            },
            { merge: true }
          );
          shouldCommitUsers = true;
        }

        DEFAULT_OPERATORS.forEach((op) => {
          if (op.id === 'OP-SHIVANNA' || !deletedOpIds.has(op.id)) {
            if (!existingUsers.has(op.id)) {
              userBatch.set(
                doc(db, 'users', op.id),
                {
                  id: op.id,
                  name: op.name,
                  role: op.role,
                  designation: op.designation,
                  ...(op.birthday ? { birthday: op.birthday } : {}),
                  ...(op.birthdayLabel ? { birthdayLabel: op.birthdayLabel } : {}),
                  isOperatorAccount: true,
                  isSuperAdmin: false,
                  avatarDataUrl: DEFAULT_MST_LOGO,
                  updatedAt: new Date().toISOString(),
                },
                { merge: true }
              );
              shouldCommitUsers = true;
            } else {
              const existingDocData = usersSnap.docs.find((d) => d.id === op.id)?.data() as
                | UserProfileDoc
                | undefined;
              userBatch.set(
                doc(db, 'users', op.id),
                {
                  id: op.id,
                  name: op.name,
                  role: op.role,
                  designation: op.designation,
                  ...(existingDocData?.birthday || op.birthday
                    ? { birthday: existingDocData?.birthday || op.birthday }
                    : {}),
                  ...(existingDocData?.birthdayLabel || op.birthdayLabel
                    ? { birthdayLabel: existingDocData?.birthdayLabel || op.birthdayLabel }
                    : {}),
                  isOperatorAccount: true,
                  isSuperAdmin: false,
                },
                { merge: true }
              );
              shouldCommitUsers = true;
            }
          }
        });

        if (shouldCommitUsers) {
          await userBatch.commit();
        }
      } catch (err) {
        console.warn('Database initialization warning:', err);
      }

      if (!isMounted) return;

      const handleSnapshotError = (err: unknown, path: string) => {
        if (!isMounted) return;
        handleFirestoreError(err, OperationType.LIST, path);
      };

      const registerUnsub = (unsub: () => void) => {
        unsubscribes.push(unsub);
        firestoreUnsubscribesRef.current.push(unsub);
      };

      // Subscribe to collections and mirror to local cache so data is never lost
      registerUnsub(
        onSnapshot(
          collection(db, 'seasons'),
          (snap) => {
            if (!snap.empty) {
              const list = snap.docs
                .map((d) => {
                  const s = d.data() as Season;
                  if (
                    s.id === 'SEASON-2026' &&
                    s.isActive &&
                    !s.isArchived &&
                    !s.endedAt &&
                    s.endDate === '2026-08-31'
                  ) {
                    return { ...s, endDate: '' };
                  }
                  return s;
                })
                .sort((a, b) => b.year - a.year || b.createdAt.localeCompare(a.createdAt));
              setSeasons(list);
              saveCachedCollection(CACHE_KEYS.seasons, list);
            }
          },
          (err) => handleSnapshotError(err, 'seasons')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'rates'),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as MangoVarietyInfo);
            setRates(list);
            saveCachedCollection(CACHE_KEYS.rates, list);
          },
          (err) => handleSnapshotError(err, 'rates')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'farmers'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Farmer)
              .sort((a, b) => a.accountNumber.localeCompare(b.accountNumber));
            setAllFarmers(list);
            saveCachedCollection(CACHE_KEYS.farmers, list);
          },
          (err) => handleSnapshotError(err, 'farmers')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'buyers'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as Buyer)
              .sort((a, b) => a.buyerCode.localeCompare(b.buyerCode));
            setAllBuyers(list);
            saveCachedCollection(CACHE_KEYS.buyers, list);
          },
          (err) => handleSnapshotError(err, 'buyers')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'inward_lots'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as InwardLot)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAllInwardLots(list);
            saveCachedCollection(CACHE_KEYS.inwardLots, list);
          },
          (err) => handleSnapshotError(err, 'inward_lots')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'toll_entries'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as TollEntry)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAllTollEntries(list);
            saveCachedCollection(CACHE_KEYS.tollEntries, list);
          },
          (err) => handleSnapshotError(err, 'toll_entries')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'farmer_bills'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as FarmerBill)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAllFarmerBills(list);
            saveCachedCollection(CACHE_KEYS.farmerBills, list);
          },
          (err) => handleSnapshotError(err, 'farmer_bills')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'buyer_bills'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as BuyerBill)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAllBuyerBills(list);
            saveCachedCollection(CACHE_KEYS.buyerBills, list);
          },
          (err) => handleSnapshotError(err, 'buyer_bills')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'mandi_purchases'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as MandiPurchase)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAllMandiPurchases(list);
            saveCachedCollection(CACHE_KEYS.mandiPurchases, list);
          },
          (err) => handleSnapshotError(err, 'mandi_purchases')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'own_vehicle_exports'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as OwnVehicleExport)
              .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
            setAllOwnVehicleExports(list);
            saveCachedCollection(CACHE_KEYS.ownVehicleExports, list);
          },
          (err) => handleSnapshotError(err, 'own_vehicle_exports')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'transactions'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as LedgerTransaction)
              .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
            setAllTransactions(list);
            saveCachedCollection(CACHE_KEYS.transactions, list);
          },
          (err) => handleSnapshotError(err, 'transactions')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'activity_logs'),
          (snap) => {
            const list = snap.docs
              .map((d) => d.data() as ActivityLog)
              .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
            setAllActivityLogs(list);
            saveCachedCollection(CACHE_KEYS.activityLogs, list);
          },
          (err) => handleSnapshotError(err, 'activity_logs')
        )
      );

      registerUnsub(
        onSnapshot(
          collection(db, 'users'),
          (snap) => {
            const docs = snap.docs.map((d) => d.data() as UserProfileDoc);
            const ownerDoc = docs.find((u) => u.id === 'MST-OWNERS' || u.id === 'USER-OWNER');
            if (
              ownerDoc?.businessLogoDataUrl &&
              !ownerDoc.businessLogoDataUrl.startsWith('data:image/svg+xml')
            ) {
              setBusinessLogo(ownerDoc.businessLogoDataUrl);
            } else {
              setBusinessLogo(DEFAULT_MST_LOGO);
            }

            // Sync shared varieties & operational rates across devices
            const settingsDoc = docs.find((u) => u.id === 'MST-APP-SETTINGS');
            if (settingsDoc) {
              if (Array.isArray(settingsDoc.varieties) && settingsDoc.varieties.length > 0) {
                const defaults = MANGO_VARIETIES.map((v) => v.name);
                const mergedVars = Array.from(new Set([...defaults, ...settingsDoc.varieties]));
                setVarieties(mergedVars);
                try {
                  localStorage.setItem(STORAGE_VARIETIES_KEY, JSON.stringify(mergedVars));
                } catch {
                  // ignore
                }
              }
              if (settingsDoc.operationalRates) {
                const syncedRates: OperationalRates = {
                  unloadingRatePerTon:
                    Number(settingsDoc.operationalRates.unloadingRatePerTon) || 300,
                  loadingRatePerTon:
                    Number(settingsDoc.operationalRates.loadingRatePerTon) || 300,
                  farmerUnloadingRatePerKg:
                    Number(settingsDoc.operationalRates.farmerUnloadingRatePerKg) || 300,
                };
                setOperationalRates(syncedRates);
                try {
                  localStorage.setItem(STORAGE_OP_RATES_KEY, JSON.stringify(syncedRates));
                } catch {
                  // ignore
                }
              }
              if (isValidThemeId(settingsDoc.defaultThemeId)) {
                const remoteDefault = settingsDoc.defaultThemeId;
                setDefaultThemeIdState(remoteDefault);
                try {
                  localStorage.setItem(STORAGE_DEFAULT_THEME_KEY, remoteDefault);
                } catch {
                  // ignore
                }
                if (
                  lastRemoteDefaultThemeRef.current !== null &&
                  lastRemoteDefaultThemeRef.current !== remoteDefault
                ) {
                  setThemeId(remoteDefault);
                }
                lastRemoteDefaultThemeRef.current = remoteDefault;
              }
            }

            // Sync Operator accounts from Firestore + defaults (carrying passwordSalt/passwordHash, never default plaintext)
            const deletedOps = getDeletedOperatorIds();
            const opMap = new Map<string, OperatorAccount>();
            DEFAULT_OPERATORS.forEach((defOp) => {
              if (defOp.id === 'OP-SHIVANNA' || !deletedOps.has(defOp.id)) {
                opMap.set(defOp.id, defOp);
              }
            });
            docs.forEach((u) => {
              if (u.isOperatorAccount && (!deletedOps.has(u.id) || u.id === 'OP-SHIVANNA')) {
                const coreDef = DEFAULT_OPERATORS.find((d) => d.id === u.id);
                if (coreDef) {
                  opMap.set(u.id, {
                    ...coreDef,
                    ...(u.passwordSalt ? { passwordSalt: u.passwordSalt } : {}),
                    ...(u.passwordHash ? { passwordHash: u.passwordHash } : {}),
                    ...(u.password && !u.passwordHash ? { password: u.password } : {}),
                    birthday: u.birthday || coreDef.birthday,
                    birthdayLabel: u.birthdayLabel || coreDef.birthdayLabel,
                  });
                } else {
                  opMap.set(u.id, {
                    id: u.id,
                    name: u.name,
                    role: u.role,
                    designation: u.designation || 'MST Operator',
                    ...(u.passwordSalt ? { passwordSalt: u.passwordSalt } : {}),
                    ...(u.passwordHash ? { passwordHash: u.passwordHash } : {}),
                    ...(u.password && !u.passwordHash ? { password: u.password } : {}),
                    ...(u.birthday ? { birthday: u.birthday } : {}),
                    ...(u.birthdayLabel ? { birthdayLabel: u.birthdayLabel } : {}),
                    isSuperAdmin: false,
                    createdAt: u.updatedAt || new Date().toISOString(),
                  });
                }
              }
            });
            const mergedOps = Array.from(opMap.values());
            setOperators(mergedOps);
            saveCachedCollection(STORAGE_OPERATORS_KEY, mergedOps);

            setCurrentUser((prev) => {
              if (!prev) return prev;
              const matched = docs.find((u) => u.id === prev.id);
              if (matched) {
                const validAvatar =
                  matched.avatarDataUrl && !matched.avatarDataUrl.startsWith('data:image/svg+xml')
                    ? matched.avatarDataUrl
                    : DEFAULT_MST_LOGO;
                return {
                  ...prev,
                  avatarDataUrl: validAvatar,
                };
              }
              return prev;
            });
          },
          (err) => handleSnapshotError(err, 'users')
        )
      );

      setIsLoading(false);
    }

    initFirestoreAndSubscribe();

    return () => {
      isMounted = false;
      unsubscribes.forEach((u) => u());
      firestoreUnsubscribesRef.current = [];
    };
  }, []);

  const logActivity = useCallback(
    async (
      action: ActivityLog['action'],
      module: ActivityLog['module'],
      summary: string,
      beforeDetails?: string,
      afterDetails?: string
    ) => {
      const id = `LOG-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const logEntry: ActivityLog = {
        id,
        timestamp: new Date().toISOString(),
        action,
        module,
        summary: summary.slice(0, 290),
        userRole: currentUser?.role === 'owner' ? 'Owner' : 'Office',
        userName: currentUser?.name || 'MST',
        ...(beforeDetails ? { beforeDetails: beforeDetails.slice(0, 1900) } : {}),
        ...(afterDetails ? { afterDetails: afterDetails.slice(0, 1900) } : {}),
        seasonId: selectedSeasonId,
      };
      try {
        await setDoc(doc(db, 'activity_logs', id), logEntry);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `activity_logs/${id}`);
      }
    },
    [currentUser, selectedSeasonId]
  );

  const commitBatchChunked = async (
    ops: Array<(batch: ReturnType<typeof writeBatch>) => void>
  ) => {
    if (ops.length === 0) return;
    const CHUNK_SIZE = 400;
    for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
      const chunk = ops.slice(i, i + CHUNK_SIZE);
      const batch = writeBatch(db);
      chunk.forEach((op) => op(batch));
      await batch.commit();
    }
  };

  // Consolidated Operator Login (mst2011 verified server-side via scrypt) OR Executive P&L Login (mstraders2011)
  const login = async (
    username: string,
    password: string,
    operatorName = ''
  ): Promise<{ success: boolean; error?: string }> => {
    const cleanUser = username.trim().toLowerCase();
    const cleanPass = password.trim();
    const cleanName = operatorName.trim();

    if (cleanUser === 'mstraders2011') {
      if (!cleanPass) {
        return {
          success: false,
          error: 'Please enter your password.',
        };
      }
      try {
        const res = await fetch('/api/auth/executive-login', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Requested-With': 'MST-Client',
          },
          credentials: 'include',
          body: JSON.stringify({ username: cleanUser, password: cleanPass }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          success?: boolean;
          error?: string;
          user?: ActiveSessionUser;
        };
        if (!res.ok || !data.success || !data.user) {
          return {
            success: false,
            error: data.error || 'Incorrect password. Please try again.',
          };
        }
        const session: ActiveSessionUser = {
          ...data.user,
          avatarDataUrl: DEFAULT_MST_LOGO,
        };
        setCurrentUser(session);
        return { success: true };
      } catch {
        return {
          success: false,
          error: 'Unable to verify credentials right now. Please try again.',
        };
      }
    }

    if (cleanUser !== 'mst2011') {
      return {
        success: false,
        error: 'Invalid username. Please select a valid MST username.',
      };
    }

    if (!cleanName) {
      return {
        success: false,
        error: 'Please select your operator name from the dropdown list.',
      };
    }

    const matchedOperator = operators.find(
      (op) => op.name.trim().toLowerCase() === cleanName.toLowerCase()
    );

    if (!matchedOperator) {
      return {
        success: false,
        error: 'Selected operator is not registered. Please contact Senior Admin (mstraders2011).',
      };
    }

    try {
      const res = await fetch('/api/auth/operator-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MST-Client',
        },
        credentials: 'include',
        body: JSON.stringify({
          operatorId: matchedOperator.id,
          name: matchedOperator.name,
          role: matchedOperator.role,
          designation: matchedOperator.designation,
          isSuperAdmin: false,
          password: cleanPass,
          ...(matchedOperator.passwordSalt ? { passwordSalt: matchedOperator.passwordSalt } : {}),
          ...(matchedOperator.passwordHash ? { passwordHash: matchedOperator.passwordHash } : {}),
          ...(matchedOperator.password && !matchedOperator.passwordHash
            ? { legacyPassword: matchedOperator.password }
            : {}),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        success?: boolean;
        error?: string;
        user?: ActiveSessionUser;
      };
      if (!res.ok || !data.success || !data.user) {
        return {
          success: false,
          error:
            data.error ||
            `Incorrect password for ${matchedOperator.name}. For password assistance, please contact Senior Admin (mstraders2011).`,
        };
      }

      const session: ActiveSessionUser = {
        ...data.user,
        avatarDataUrl: DEFAULT_MST_LOGO,
      };
      setCurrentUser(session);
      logActivity(
        'LOGIN',
        'Authentication',
        `${matchedOperator.name} logged in (${matchedOperator.designation})`
      );
      return { success: true };
    } catch {
      return {
        success: false,
        error: 'Unable to verify credentials right now. Please try again.',
      };
    }
  };

  // Exclusive to mstraders2011 (Senior Admin): Add a new operator (hashed server-side via scrypt)
  const addOperator = async (
    name: string,
    password: string,
    role: UserRole = 'office',
    designation = 'Office Operator',
    birthday?: string,
    birthdayLabel?: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return {
        success: false,
        error: 'Access Denied: Only Senior Admin (mstraders2011) can add new operators.',
      };
    }
    const cleanName = name.trim();
    const cleanPass = password.trim();
    if (!cleanName) {
      return { success: false, error: 'Please enter the operator name.' };
    }
    if (!cleanPass) {
      return { success: false, error: 'Please assign a password for the operator.' };
    }
    if (operators.some((op) => op.name.trim().toLowerCase() === cleanName.toLowerCase())) {
      return { success: false, error: `Operator "${cleanName}" already exists.` };
    }

    let salt = '';
    let hash = '';
    try {
      const hashRes = await fetch('/api/auth/hash-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MST-Client',
        },
        credentials: 'include',
        body: JSON.stringify({ newPassword: cleanPass }),
      });
      const hashData = (await hashRes.json().catch(() => ({}))) as {
        success?: boolean;
        salt?: string;
        hash?: string;
        error?: string;
      };
      if (!hashRes.ok || !hashData.success || !hashData.salt || !hashData.hash) {
        return {
          success: false,
          error:
            hashData.error ||
            'Could not secure operator password. Please re-login with mstraders2011.',
        };
      }
      salt = hashData.salt;
      hash = hashData.hash;
    } catch {
      return {
        success: false,
        error: 'Server unavailable to hash operator password. Please try again.',
      };
    }

    const defaultMatch = DEFAULT_OPERATORS.find(
      (d) => d.name.toLowerCase() === cleanName.toLowerCase()
    );
    const id = defaultMatch
      ? defaultMatch.id
      : `OP-${Date.now()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

    unmarkOperatorIdDeleted(id);

    const cleanBday = birthday?.trim() || defaultMatch?.birthday;
    const cleanBdayLabel = birthdayLabel?.trim() || defaultMatch?.birthdayLabel;

    const newOp: OperatorAccount = {
      id,
      name: cleanName,
      passwordSalt: salt,
      passwordHash: hash,
      role,
      designation: designation.trim() || (role === 'owner' ? 'Proprietor' : 'Office Operator'),
      ...(cleanBday ? { birthday: cleanBday } : {}),
      ...(cleanBdayLabel ? { birthdayLabel: cleanBdayLabel } : {}),
      isSuperAdmin: false,
      createdAt: new Date().toISOString(),
    };

    const nextOps = [...operators, newOp];
    setOperators(nextOps);
    saveCachedCollection(STORAGE_OPERATORS_KEY, nextOps);

    try {
      await setDoc(
        doc(db, 'users', id),
        {
          id,
          name: newOp.name,
          role: newOp.role,
          designation: newOp.designation,
          passwordSalt: salt,
          passwordHash: hash,
          password: deleteField(),
          ...(cleanBday ? { birthday: cleanBday } : {}),
          ...(cleanBdayLabel ? { birthdayLabel: cleanBdayLabel } : {}),
          isOperatorAccount: true,
          isSuperAdmin: false,
          avatarDataUrl: DEFAULT_MST_LOGO,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      await logActivity(
        'CREATE',
        'Authentication',
        `Senior Admin (mstraders2011) added operator "${newOp.name}" (${newOp.designation})`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${id}`);
    }

    return { success: true };
  };

  // Exclusive to mstraders2011 (Senior Admin): Change operator password (hashed server-side via scrypt)
  const updateOperatorPassword = async (
    operatorId: string,
    newPassword: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return {
        success: false,
        error: 'Access Denied: Only Senior Admin (mstraders2011) has the right to change passwords.',
      };
    }
    const target = operators.find((op) => op.id === operatorId);
    if (!target) {
      return { success: false, error: 'Operator not found.' };
    }
    const cleanPass = newPassword.trim();
    if (!cleanPass) {
      return { success: false, error: 'Please enter a valid new password.' };
    }

    let salt = '';
    let hash = '';
    try {
      const hashRes = await fetch('/api/auth/hash-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'MST-Client',
        },
        credentials: 'include',
        body: JSON.stringify({ newPassword: cleanPass }),
      });
      const hashData = (await hashRes.json().catch(() => ({}))) as {
        success?: boolean;
        salt?: string;
        hash?: string;
        error?: string;
      };
      if (!hashRes.ok || !hashData.success || !hashData.salt || !hashData.hash) {
        return {
          success: false,
          error:
            hashData.error ||
            'Could not update operator password. Please re-login with mstraders2011.',
        };
      }
      salt = hashData.salt;
      hash = hashData.hash;
    } catch {
      return {
        success: false,
        error: 'Server unavailable to update operator password. Please try again.',
      };
    }

    const nextOps = operators.map((op) =>
      op.id === operatorId
        ? {
            id: op.id,
            name: op.name,
            role: op.role,
            designation: op.designation,
            passwordSalt: salt,
            passwordHash: hash,
            ...(op.birthday ? { birthday: op.birthday } : {}),
            ...(op.birthdayLabel ? { birthdayLabel: op.birthdayLabel } : {}),
            isSuperAdmin: false,
            createdAt: op.createdAt,
          }
        : op
    );
    setOperators(nextOps);
    saveCachedCollection(STORAGE_OPERATORS_KEY, nextOps);

    try {
      await setDoc(
        doc(db, 'users', operatorId),
        {
          id: target.id,
          name: target.name,
          role: target.role,
          designation: target.designation,
          passwordSalt: salt,
          passwordHash: hash,
          password: deleteField(),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      await logActivity(
        'UPDATE',
        'Authentication',
        `Senior Admin (mstraders2011) updated password for operator "${target.name}"`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${operatorId}`);
    }

    return { success: true };
  };

  // Exclusive to mstraders2011 (Senior Admin): Update operator birthday (DOB)
  const updateOperatorBirthday = async (
    operatorId: string,
    birthday: string,
    birthdayLabel: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return {
        success: false,
        error:
          'Access Denied: Only Senior Admin (mstraders2011) has the right to change operator Date of Birth.',
      };
    }
    const target = operators.find((op) => op.id === operatorId);
    if (!target) {
      return { success: false, error: 'Operator not found.' };
    }
    const cleanBday = birthday.trim();
    const cleanLabel = birthdayLabel.trim();

    const nextOps = operators.map((op) =>
      op.id === operatorId
        ? {
            ...op,
            ...(cleanBday ? { birthday: cleanBday } : {}),
            ...(cleanLabel ? { birthdayLabel: cleanLabel } : {}),
          }
        : op
    );
    setOperators(nextOps);
    saveCachedCollection(STORAGE_OPERATORS_KEY, nextOps);

    try {
      await setDoc(
        doc(db, 'users', operatorId),
        {
          id: target.id,
          name: target.name,
          role: target.role,
          designation: target.designation,
          ...(cleanBday ? { birthday: cleanBday } : {}),
          ...(cleanLabel ? { birthdayLabel: cleanLabel } : {}),
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      await logActivity(
        'UPDATE',
        'Authentication',
        `Senior Admin (mstraders2011) updated Date of Birth for operator "${target.name}" to ${cleanLabel}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${operatorId}`);
    }

    return { success: true };
  };

  // Exclusive to mstraders2011 (Senior Admin): Delete an operator
  const deleteOperator = async (
    operatorId: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!isSuperAdmin) {
      return {
        success: false,
        error: 'Access Denied: Only Senior Admin (mstraders2011) can delete operators.',
      };
    }
    const target = operators.find((op) => op.id === operatorId);
    if (!target) {
      return { success: false, error: 'Operator not found.' };
    }
    if (target.id === 'OP-SHIVANNA') {
      return {
        success: false,
        error: 'Founding Proprietor (Shivanna M) cannot be deleted.',
      };
    }

    markOperatorIdDeleted(operatorId);
    const nextOps = operators.filter((op) => op.id !== operatorId);
    setOperators(nextOps);
    saveCachedCollection(STORAGE_OPERATORS_KEY, nextOps);

    try {
      await deleteDoc(doc(db, 'users', operatorId));
      await logActivity(
        'DELETE',
        'Authentication',
        `Senior Admin (mstraders2011) deleted operator "${target.name}"`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${operatorId}`);
    }

    return { success: true };
  };

  const logout = () => {
    setCurrentUser(null);
    localStorage.removeItem(STORAGE_USER_KEY);
    fetch('/api/auth/logout', {
      method: 'POST',
      headers: { 'X-Requested-With': 'MST-Client' },
      credentials: 'include',
    }).catch(() => {
      // ignore network cleanup errors on logout
    });
  };

  const updateBusinessLogo = async (dataUrl: string) => {
    if (!isSuperAdmin) return;
    setBusinessLogo(dataUrl);
    try {
      await setDoc(
        doc(db, 'users', 'MST-OWNERS'),
        {
          id: 'MST-OWNERS',
          name: currentUser?.role === 'owner' ? currentUser.name : 'MST',
          role: 'owner',
          designation: 'Shivanna M & Mouleeshwar M S',
          businessLogoDataUrl: dataUrl,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      await logActivity('UPDATE', 'Authentication', 'Updated custom APMC Business Seal / Logo');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'users/MST-OWNERS');
    }
  };

  const updateUserProfilePhoto = async (dataUrl: string) => {
    if (!currentUser) return;
    const updatedUser: ActiveSessionUser = {
      ...currentUser,
      avatarDataUrl: dataUrl,
    };
    setCurrentUser(updatedUser);
    try {
      await setDoc(
        doc(db, 'users', currentUser.id),
        {
          id: currentUser.id,
          name: updatedUser.name,
          role: updatedUser.role,
          designation: updatedUser.designation,
          avatarDataUrl: dataUrl,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      await logActivity('UPDATE', 'Authentication', `Updated profile photo for ${updatedUser.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${currentUser.id}`);
    }
  };

  // Cross-section synced saveFarmer: updates farmer profile, syncs Old Balance & Harvest Advance ledger entries,
  // and propagates name/accountNumber/village/mobile edits across lots, toll entries, bills, and transactions
  const saveFarmer = async (farmer: Farmer, isEdit = false) => {
    const cleaned = stripUndefined(farmer);
    const seasonToUse = cleaned.seasonId || (selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId);
    const staffName = currentUser?.name || 'MST';
    const oldBalTxId = `TX-${cleaned.id.replace('FARMER-', 'F')}-1`;
    const advTxId = `TX-${cleaned.id.replace('FARMER-', 'F')}-2`;

    const oldBalTx: LedgerTransaction = {
      id: oldBalTxId,
      date: '2026-03-10',
      partyType: 'farmer',
      partyId: cleaned.id,
      partyName: cleaned.name,
      partyCode: cleaned.accountNumber,
      type: 'Old Balance',
      description: 'Carried-over Previous Season Balance Due',
      credit: 0,
      debit: Math.max(0, Number(cleaned.oldBalance) || 0),
      paymentMode: 'Opening',
      seasonId: seasonToUse,
      createdBy: staffName,
      createdAt: '2026-03-10T08:00:00.000Z',
    };

    const advTx: LedgerTransaction = {
      id: advTxId,
      date: '2026-04-01',
      partyType: 'farmer',
      partyId: cleaned.id,
      partyName: cleaned.name,
      partyCode: cleaned.accountNumber,
      type: 'Harvest Advance',
      description: 'Initial Season Harvest Advance',
      credit: 0,
      debit: Math.max(0, Number(cleaned.advanceGiven) || 0),
      paymentMode: 'Cash',
      seasonId: seasonToUse,
      createdBy: staffName,
      createdAt: '2026-04-01T09:00:00.000Z',
    };

    // Optimistic state updates across all linked sections
    setAllFarmers((prev) => {
      const next = [...prev.filter((f) => f.id !== cleaned.id), cleaned].sort((a, b) =>
        a.accountNumber.localeCompare(b.accountNumber)
      );
      saveCachedCollection(CACHE_KEYS.farmers, next);
      return next;
    });

    setAllTransactions((prev) => {
      let next = prev
        .filter((t) => t.id !== oldBalTxId && t.id !== advTxId)
        .map((t) =>
          t.partyType === 'farmer' && t.partyId === cleaned.id
            ? { ...t, partyName: cleaned.name, partyCode: cleaned.accountNumber }
            : t
        );
      if (oldBalTx.debit > 0) next.push(oldBalTx);
      if (advTx.debit > 0) next.push(advTx);
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    if (isEdit) {
      setAllInwardLots((prev) => {
        const next = prev.map((l) =>
          l.farmerId === cleaned.id
            ? {
                ...l,
                farmerName: cleaned.name,
                accountNumber: cleaned.accountNumber,
                village: cleaned.village,
                mobile: cleaned.mobile,
              }
            : l
        );
        saveCachedCollection(CACHE_KEYS.inwardLots, next);
        return next;
      });

      setAllTollEntries((prev) => {
        const next = prev.map((t) =>
          t.farmerId === cleaned.id
            ? {
                ...t,
                farmerName: cleaned.name,
                farmerAccountNumber: cleaned.accountNumber,
                farmerVillage: cleaned.village,
              }
            : t
        );
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });

      setAllFarmerBills((prev) => {
        const next = prev.map((b) =>
          b.farmerId === cleaned.id
            ? {
                ...b,
                farmerName: cleaned.name,
                accountNumber: cleaned.accountNumber,
                village: cleaned.village,
                mobile: cleaned.mobile,
              }
            : b
        );
        saveCachedCollection(CACHE_KEYS.farmerBills, next);
        return next;
      });
    }

    try {
      const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [
        (b) => b.set(doc(db, 'farmers', cleaned.id), cleaned),
        oldBalTx.debit > 0
          ? (b) => b.set(doc(db, 'transactions', oldBalTxId), oldBalTx)
          : (b) => b.delete(doc(db, 'transactions', oldBalTxId)),
        advTx.debit > 0
          ? (b) => b.set(doc(db, 'transactions', advTxId), advTx)
          : (b) => b.delete(doc(db, 'transactions', advTxId)),
      ];

      if (isEdit) {
        allInwardLots
          .filter((l) => l.farmerId === cleaned.id)
          .forEach((l) => {
            ops.push((b) =>
              b.update(doc(db, 'inward_lots', l.id), {
                farmerName: cleaned.name,
                accountNumber: cleaned.accountNumber,
                village: cleaned.village,
                mobile: cleaned.mobile,
              })
            );
          });

        allTollEntries
          .filter((t) => t.farmerId === cleaned.id)
          .forEach((t) => {
            ops.push((b) =>
              b.update(doc(db, 'toll_entries', t.id), {
                farmerName: cleaned.name,
                farmerAccountNumber: cleaned.accountNumber,
                farmerVillage: cleaned.village,
              })
            );
          });

        allFarmerBills
          .filter((b) => b.farmerId === cleaned.id)
          .forEach((bill) => {
            ops.push((b) =>
              b.update(doc(db, 'farmer_bills', bill.id), {
                farmerName: cleaned.name,
                accountNumber: cleaned.accountNumber,
                village: cleaned.village,
                mobile: cleaned.mobile,
              })
            );
          });

        allTransactions
          .filter(
            (t) =>
              t.partyType === 'farmer' &&
              t.partyId === cleaned.id &&
              t.id !== oldBalTxId &&
              t.id !== advTxId
          )
          .forEach((t) => {
            ops.push((b) =>
              b.update(doc(db, 'transactions', t.id), {
                partyName: cleaned.name,
                partyCode: cleaned.accountNumber,
              })
            );
          });
      }

      await commitBatchChunked(ops);
      await logActivity(
        isEdit ? 'UPDATE' : 'CREATE',
        'Contacts & CRM',
        `${isEdit ? 'Updated' : 'Registered'} Farmer ${cleaned.name} (${cleaned.accountNumber}) — ${cleaned.village}`,
        undefined,
        `Old Balance: ₹${cleaned.oldBalance} | Advance: ₹${cleaned.advanceGiven}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `farmers/${cleaned.id}`);
    }
  };

  // Cascading deleteFarmer: deletes farmer and all linked transactions, bills, lots, and toll entries
  const deleteFarmer = async (id: string) => {
    const target = allFarmers.find((f) => f.id === id);
    markFarmerIdDeleted(id);

    const linkedTxs = allTransactions.filter((t) => t.partyType === 'farmer' && t.partyId === id);
    const linkedBills = allFarmerBills.filter((b) => b.farmerId === id);
    const linkedLots = allInwardLots.filter((l) => l.farmerId === id);
    const linkedTolls = allTollEntries.filter((t) => t.farmerId === id);

    setAllFarmers((prev) => {
      const next = prev.filter((f) => f.id !== id);
      saveCachedCollection(CACHE_KEYS.farmers, next);
      return next;
    });
    setAllTransactions((prev) => {
      const next = prev.filter((t) => !(t.partyType === 'farmer' && t.partyId === id));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });
    setAllFarmerBills((prev) => {
      const next = prev.filter((b) => b.farmerId !== id);
      saveCachedCollection(CACHE_KEYS.farmerBills, next);
      return next;
    });
    setAllInwardLots((prev) => {
      const next = prev.filter((l) => l.farmerId !== id);
      saveCachedCollection(CACHE_KEYS.inwardLots, next);
      return next;
    });
    setAllTollEntries((prev) => {
      const next = prev.filter((t) => t.farmerId !== id);
      saveCachedCollection(CACHE_KEYS.tollEntries, next);
      return next;
    });

    try {
      const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [
        (b) => b.delete(doc(db, 'farmers', id)),
        ...linkedTxs.map((tx) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'transactions', tx.id))),
        ...linkedBills.map((bill) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'farmer_bills', bill.id))),
        ...linkedLots.map((l) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'inward_lots', l.id))),
        ...linkedTolls.map((t) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'toll_entries', t.id))),
      ];
      await commitBatchChunked(ops);

      if (target) {
        await logActivity(
          'DELETE',
          'Contacts & CRM',
          `Cascading Deleted Farmer ${target.name} (${target.accountNumber}) along with ${linkedBills.length} bill(s) and ${linkedTxs.length} ledger entry(s)`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `farmers/${id}`);
    }
  };

  // Cross-section synced saveBuyer: updates buyer profile, syncs Advance Deposit ledger entry,
  // and propagates name/buyerCode/location/mobile edits across toll entries, invoices, and transactions
  const saveBuyer = async (buyer: Buyer, isEdit = false) => {
    const cleaned = stripUndefined(buyer);
    const seasonToUse = cleaned.seasonId || (selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId);
    const staffName = currentUser?.name || 'MST';
    const openDepTxId = `TX-BOPEN-${cleaned.id}`;

    // Also identify any legacy opening deposit transactions for this buyer so we don't duplicate
    const legacyOpenTxIds = allTransactions
      .filter(
        (t) =>
          t.partyType === 'buyer' &&
          t.partyId === cleaned.id &&
          t.type === 'Advance Deposit' &&
          (t.id.startsWith('TX-BOPEN-') || t.id === 'TX-B1-1' || t.id === 'TX-B3-1')
      )
      .map((t) => t.id);

    const openDepTx: LedgerTransaction = {
      id: openDepTxId,
      date: cleaned.createdAt ? cleaned.createdAt.slice(0, 10) : '2026-04-01',
      partyType: 'buyer',
      partyId: cleaned.id,
      partyName: cleaned.name,
      partyCode: cleaned.buyerCode,
      type: 'Advance Deposit',
      description: 'Opening Advance Deposit on Buyer Account',
      credit: Math.max(0, Number(cleaned.openingDeposit) || 0),
      debit: 0,
      paymentMode: 'Cash',
      seasonId: seasonToUse,
      createdBy: staffName,
      createdAt: cleaned.createdAt || '2026-04-01T10:00:00.000Z',
    };

    setAllBuyers((prev) => {
      const next = [...prev.filter((b) => b.id !== cleaned.id), cleaned].sort((a, b) =>
        a.buyerCode.localeCompare(b.buyerCode)
      );
      saveCachedCollection(CACHE_KEYS.buyers, next);
      return next;
    });

    setAllTransactions((prev) => {
      const removeSet = new Set([openDepTxId, ...legacyOpenTxIds]);
      let next = prev
        .filter((t) => !removeSet.has(t.id))
        .map((t) =>
          t.partyType === 'buyer' && t.partyId === cleaned.id
            ? { ...t, partyName: cleaned.name, partyCode: cleaned.buyerCode }
            : t
        );
      if (openDepTx.credit > 0) {
        next.push(openDepTx);
      }
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    if (isEdit) {
      setAllTollEntries((prev) => {
        const next = prev.map((t) =>
          t.buyerId === cleaned.id
            ? {
                ...t,
                buyerName: cleaned.name,
                buyerCode: cleaned.buyerCode,
                buyerLocation: cleaned.location,
              }
            : t
        );
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });

      setAllBuyerBills((prev) => {
        const next = prev.map((b) =>
          b.buyerId === cleaned.id
            ? {
                ...b,
                buyerName: cleaned.name,
                buyerCode: cleaned.buyerCode,
                location: cleaned.location,
                mobile: cleaned.mobile,
              }
            : b
        );
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });

      setAllMandiPurchases((prev) => {
        const next = prev.map((mp) =>
          mp.supplierBuyerId === cleaned.id
            ? {
                ...mp,
                supplierName: cleaned.name,
                supplierCode: cleaned.buyerCode,
                supplierLocation: cleaned.location,
                supplierMobile: cleaned.mobile,
              }
            : mp
        );
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });

      setAllOwnVehicleExports((prev) => {
        const next = prev.map((ex) =>
          ex.exportBuyerId === cleaned.id
            ? {
                ...ex,
                exportBuyerName: cleaned.name,
                exportBuyerCode: cleaned.buyerCode,
              }
            : ex
        );
        saveCachedCollection(CACHE_KEYS.ownVehicleExports, next);
        return next;
      });
    }

    try {
      const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [
        (b) => b.set(doc(db, 'buyers', cleaned.id), cleaned),
      ];

      legacyOpenTxIds.forEach((oldId) => {
        if (oldId !== openDepTxId) {
          ops.push((b) => b.delete(doc(db, 'transactions', oldId)));
        }
      });

      if (openDepTx.credit > 0) {
        ops.push((b) => b.set(doc(db, 'transactions', openDepTxId), openDepTx));
      } else {
        ops.push((b) => b.delete(doc(db, 'transactions', openDepTxId)));
      }

      if (isEdit) {
        allTollEntries
          .filter((t) => t.buyerId === cleaned.id)
          .forEach((t) => {
            ops.push((b) =>
              b.update(doc(db, 'toll_entries', t.id), {
                buyerName: cleaned.name,
                buyerCode: cleaned.buyerCode,
                buyerLocation: cleaned.location,
              })
            );
          });

        allBuyerBills
          .filter((b) => b.buyerId === cleaned.id)
          .forEach((bill) => {
            ops.push((b) =>
              b.update(doc(db, 'buyer_bills', bill.id), {
                buyerName: cleaned.name,
                buyerCode: cleaned.buyerCode,
                location: cleaned.location,
                mobile: cleaned.mobile,
              })
            );
          });

        allMandiPurchases
          .filter((mp) => mp.supplierBuyerId === cleaned.id)
          .forEach((mp) => {
            ops.push((b) =>
              b.update(doc(db, 'mandi_purchases', mp.id), {
                supplierName: cleaned.name,
                supplierCode: cleaned.buyerCode,
                supplierLocation: cleaned.location,
                supplierMobile: cleaned.mobile,
              })
            );
          });

        allOwnVehicleExports
          .filter((ex) => ex.exportBuyerId === cleaned.id)
          .forEach((ex) => {
            ops.push((b) =>
              b.update(doc(db, 'own_vehicle_exports', ex.id), {
                exportBuyerName: cleaned.name,
                exportBuyerCode: cleaned.buyerCode,
              })
            );
          });

        allTransactions
          .filter(
            (t) =>
              t.partyType === 'buyer' &&
              t.partyId === cleaned.id &&
              t.id !== openDepTxId &&
              !legacyOpenTxIds.includes(t.id)
          )
          .forEach((t) => {
            ops.push((b) =>
              b.update(doc(db, 'transactions', t.id), {
                partyName: cleaned.name,
                partyCode: cleaned.buyerCode,
              })
            );
          });
      }

      await commitBatchChunked(ops);
      await logActivity(
        isEdit ? 'UPDATE' : 'CREATE',
        'Contacts & CRM',
        `${isEdit ? 'Updated' : 'Registered'} Buyer ${cleaned.name} (${cleaned.buyerCode}) — ${cleaned.location}`,
        undefined,
        `Opening Deposit: ₹${cleaned.openingDeposit}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `buyers/${cleaned.id}`);
    }
  };

  // Cascading deleteBuyer: deletes buyer and all linked transactions, invoices, mandi purchases, and toll entries
  const deleteBuyer = async (id: string) => {
    const target = allBuyers.find((b) => b.id === id);
    const linkedTxs = allTransactions.filter((t) => t.partyType === 'buyer' && t.partyId === id);
    const linkedBills = allBuyerBills.filter((b) => b.buyerId === id);
    const linkedTolls = allTollEntries.filter((t) => t.buyerId === id);
    const linkedPurchases = allMandiPurchases.filter((mp) => mp.supplierBuyerId === id);

    setAllBuyers((prev) => {
      const next = prev.filter((b) => b.id !== id);
      saveCachedCollection(CACHE_KEYS.buyers, next);
      return next;
    });
    setAllTransactions((prev) => {
      const next = prev.filter((t) => !(t.partyType === 'buyer' && t.partyId === id));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });
    setAllBuyerBills((prev) => {
      const next = prev.filter((b) => b.buyerId !== id);
      saveCachedCollection(CACHE_KEYS.buyerBills, next);
      return next;
    });
    setAllTollEntries((prev) => {
      const next = prev.filter((t) => t.buyerId !== id);
      saveCachedCollection(CACHE_KEYS.tollEntries, next);
      return next;
    });
    if (linkedPurchases.length > 0) {
      setAllMandiPurchases((prev) => {
        const next = prev.filter((mp) => mp.supplierBuyerId !== id);
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }

    try {
      const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [
        (b) => b.delete(doc(db, 'buyers', id)),
        ...linkedTxs.map((tx) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'transactions', tx.id))),
        ...linkedBills.map((bill) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'buyer_bills', bill.id))),
        ...linkedTolls.map((t) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'toll_entries', t.id))),
        ...linkedPurchases.map((mp) => (b: ReturnType<typeof writeBatch>) => b.delete(doc(db, 'mandi_purchases', mp.id))),
      ];
      await commitBatchChunked(ops);

      if (target) {
        await logActivity(
          'DELETE',
          'Contacts & CRM',
          `Cascading Deleted Buyer ${target.name} (${target.buyerCode}) along with ${linkedBills.length} invoice(s), ${linkedPurchases.length} mandi purchase(s), and ${linkedTxs.length} ledger entry(s)`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `buyers/${id}`);
    }
  };

  const saveInwardLot = async (lot: InwardLot, isEdit = false) => {
    const cleaned = stripUndefined(lot);
    setAllInwardLots((prev) => {
      const next = [cleaned, ...prev.filter((l) => l.id !== cleaned.id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.inwardLots, next);
      return next;
    });
    try {
      await setDoc(doc(db, 'inward_lots', cleaned.id), cleaned);
      await logActivity(
        isEdit ? 'UPDATE' : 'CREATE',
        'Inward Lots',
        `${isEdit ? 'Updated' : 'Recorded'} Gate Arrival Lot #${cleaned.lotNumber} (${cleaned.barcode}) — ${cleaned.farmerName}, ${cleaned.totalWeightKg} KG ${cleaned.variety}`,
        undefined,
        `Loose Weight: ${cleaned.totalWeightKg} KG | Rent: ₹${cleaned.transportRent}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `inward_lots/${lot.id}`);
    }
  };

  const splitInwardLot = async (parentLot: InwardLot, subLots: InwardLot[]) => {
    const cleanedSubs = subLots.map((s) => stripUndefined(s));
    const affectedTolls = allTollEntries.filter((t) => t.lotId === parentLot.id);
    const tollRelinkMap = new Map<string, { lotId: string; lotNumber: string }>();
    affectedTolls.forEach((t) => {
      const matchedSub =
        cleanedSubs.find((s) => s.variety.toLowerCase() === t.variety.toLowerCase()) ||
        cleanedSubs[0];
      if (matchedSub) {
        tollRelinkMap.set(t.id, { lotId: matchedSub.id, lotNumber: matchedSub.lotNumber });
      }
    });

    setAllInwardLots((prev) => {
      const next = [...cleanedSubs, ...prev.filter((l) => l.id !== parentLot.id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.inwardLots, next);
      return next;
    });
    if (tollRelinkMap.size > 0) {
      setAllTollEntries((prev) => {
        const next = prev.map((t) =>
          tollRelinkMap.has(t.id) ? { ...t, ...tollRelinkMap.get(t.id)! } : t
        );
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'inward_lots', parentLot.id));
      cleanedSubs.forEach((sub) => {
        batch.set(doc(db, 'inward_lots', sub.id), sub);
      });
      tollRelinkMap.forEach((patch, tollId) => {
        batch.update(doc(db, 'toll_entries', tollId), patch);
      });
      await batch.commit();
      await logActivity(
        'UPDATE',
        'Inward Lots',
        `Split Lot #${parentLot.lotNumber} (${parentLot.farmerName}) into ${subLots.length} variety sub-lots (${subLots.map((s) => s.lotNumber).join(', ')})`,
        `Lot #${parentLot.lotNumber}: ${parentLot.totalWeightKg} KG ${parentLot.variety}`,
        subLots.map((s) => `#${s.lotNumber}: ${s.totalWeightKg} KG ${s.variety}`).join(' | ')
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'inward_lots/split');
    }
  };

  const deleteInwardLot = async (id: string) => {
    const target = allInwardLots.find((l) => l.id === id);
    const linkedTolls = allTollEntries.filter((t) => t.lotId === id);

    setAllInwardLots((prev) => {
      const next = prev.filter((l) => l.id !== id);
      saveCachedCollection(CACHE_KEYS.inwardLots, next);
      return next;
    });
    if (linkedTolls.length > 0) {
      setAllTollEntries((prev) => {
        const next = prev.map((t) => (t.lotId === id ? { ...t, lotId: '' } : t));
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'inward_lots', id));
      linkedTolls.forEach((t) => {
        batch.update(doc(db, 'toll_entries', t.id), { lotId: '' });
      });
      await batch.commit();
      if (target) {
        await logActivity(
          'DELETE',
          'Inward Lots',
          `Deleted Inward Lot #${target.lotNumber} (${target.barcode}) — ${target.farmerName}`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `inward_lots/${id}`);
    }
  };

  const saveTollEntry = async (entry: TollEntry, isEdit = false) => {
    const cleaned = stripUndefined(entry);
    setAllTollEntries((prev) => {
      const next = [cleaned, ...prev.filter((t) => t.id !== cleaned.id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.tollEntries, next);
      return next;
    });

    // If linked to an InwardLot whose weight was 0, sync the sum of weighed TollEntries for that lot
    const linkedLot =
      cleaned.lotId && cleaned.quantityKg > 0
        ? allInwardLots.find((l) => l.id === cleaned.lotId)
        : undefined;
    const syncedLotWeight =
      linkedLot && linkedLot.totalWeightKg === 0
        ? roundCurrency(
            cleaned.quantityKg +
              allTollEntries
                .filter((t) => t.id !== cleaned.id && t.lotId === linkedLot.id)
                .reduce((s, t) => s + (Number(t.quantityKg) || 0), 0)
          )
        : 0;
    if (linkedLot && linkedLot.totalWeightKg === 0 && syncedLotWeight > 0) {
      setAllInwardLots((prev) => {
        const next = prev.map((l) =>
          l.id === linkedLot.id ? { ...l, totalWeightKg: syncedLotWeight } : l
        );
        saveCachedCollection(CACHE_KEYS.inwardLots, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'toll_entries', cleaned.id), cleaned);
      if (linkedLot && linkedLot.totalWeightKg === 0 && syncedLotWeight > 0) {
        batch.update(doc(db, 'inward_lots', linkedLot.id), {
          totalWeightKg: syncedLotWeight,
        });
      }
      await batch.commit();
      await logActivity(
        isEdit ? 'UPDATE' : 'CREATE',
        'Toll Section',
        `${isEdit ? 'Updated' : 'Recorded'} Toll #${cleaned.tollNumber}: Buyer ${cleaned.buyerName} (${cleaned.buyerCode}) bought ${cleaned.quantityKg} KG ${cleaned.variety} from Farmer ${cleaned.farmerName} @ Ref ₹${cleaned.referenceRatePerKg}/kg`,
        cleaned.initialVehicleWeightKg !== undefined
          ? `Vehicle ${cleaned.vehicleNumber || 'N/A'} Step #${cleaned.loadSequence || 1}: Initial Wt ${cleaned.initialVehicleWeightKg} KG`
          : undefined,
        `Final Wt: ${cleaned.finalVehicleWeightKg ?? 'Pending'} KG | Net Mango: ${cleaned.quantityKg} KG | Ref Rate: ₹${cleaned.referenceRatePerKg}/kg`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `toll_entries/${cleaned.id}`);
    }
  };

  const saveTollBatch = async (entries: TollEntry[]) => {
    if (entries.length === 0) return;
    const cleanedList = entries.map((e) => stripUndefined(e));
    const idSet = new Set(cleanedList.map((e) => e.id));
    setAllTollEntries((prev) => {
      const next = [...cleanedList, ...prev.filter((t) => !idSet.has(t.id))].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.tollEntries, next);
      return next;
    });

    // Sync summed weighed quantityKg back to any linked InwardLots that had 0 weight
    const lotWeightUpdates = new Map<string, number>();
    cleanedList.forEach((e) => {
      if (e.lotId && e.quantityKg > 0) {
        const lot = allInwardLots.find((l) => l.id === e.lotId);
        if (lot && lot.totalWeightKg === 0) {
          const priorForLot =
            lotWeightUpdates.get(lot.id) ??
            allTollEntries
              .filter((t) => !idSet.has(t.id) && t.lotId === lot.id)
              .reduce((s, t) => s + (Number(t.quantityKg) || 0), 0);
          lotWeightUpdates.set(lot.id, roundCurrency(priorForLot + e.quantityKg));
        }
      }
    });
    if (lotWeightUpdates.size > 0) {
      setAllInwardLots((prev) => {
        const next = prev.map((l) =>
          lotWeightUpdates.has(l.id) ? { ...l, totalWeightKg: lotWeightUpdates.get(l.id)! } : l
        );
        saveCachedCollection(CACHE_KEYS.inwardLots, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      cleanedList.forEach((entry) => {
        batch.set(doc(db, 'toll_entries', entry.id), entry);
      });
      lotWeightUpdates.forEach((wt, lotId) => {
        batch.update(doc(db, 'inward_lots', lotId), { totalWeightKg: wt });
      });
      await batch.commit();
      const first = cleanedList[0];
      const totalKg = cleanedList.reduce((s, e) => s + e.quantityKg, 0);
      await logActivity(
        'CREATE',
        'Toll Section',
        `Recorded ${cleanedList.length} Farmer Vehicle Weighment(s) for Buyer ${first.buyerName} (${first.buyerCode}, Vehicle: ${first.vehicleNumber || 'N/A'}) — Total Net Mango: ${totalKg} KG`,
        `Initial Vehicle Wt: ${first.initialVehicleWeightKg ?? 0} KG`,
        cleanedList
          .map(
            (e) =>
              `Step #${e.loadSequence || 1} (${e.farmerName}): ${e.initialVehicleWeightKg ?? 0}→${e.finalVehicleWeightKg ?? 'Pending'} = ${e.quantityKg} KG ${e.variety} @ ₹${e.referenceRatePerKg}/kg`
          )
          .join(' | ')
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'toll_entries/batch');
    }
  };

  const deleteTollEntry = async (id: string) => {
    const target = allTollEntries.find((t) => t.id === id);
    const affectedFarmerBills = allFarmerBills.filter((b) => b.linkedTollIds?.includes(id));
    const affectedBuyerBills = allBuyerBills.filter((b) => b.linkedTollIds?.includes(id));

    setAllTollEntries((prev) => {
      const next = prev.filter((t) => t.id !== id);
      saveCachedCollection(CACHE_KEYS.tollEntries, next);
      return next;
    });

    if (affectedFarmerBills.length > 0) {
      setAllFarmerBills((prev) => {
        const next = prev.map((b) =>
          b.linkedTollIds?.includes(id)
            ? { ...b, linkedTollIds: b.linkedTollIds.filter((tid) => tid !== id) }
            : b
        );
        saveCachedCollection(CACHE_KEYS.farmerBills, next);
        return next;
      });
    }
    if (affectedBuyerBills.length > 0) {
      setAllBuyerBills((prev) => {
        const next = prev.map((b) =>
          b.linkedTollIds?.includes(id)
            ? { ...b, linkedTollIds: b.linkedTollIds.filter((tid) => tid !== id) }
            : b
        );
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'toll_entries', id));
      affectedFarmerBills.forEach((b) => {
        batch.update(doc(db, 'farmer_bills', b.id), {
          linkedTollIds: (b.linkedTollIds || []).filter((tid) => tid !== id),
        });
      });
      affectedBuyerBills.forEach((b) => {
        batch.update(doc(db, 'buyer_bills', b.id), {
          linkedTollIds: (b.linkedTollIds || []).filter((tid) => tid !== id),
        });
      });
      await batch.commit();
      if (target) {
        await logActivity(
          'DELETE',
          'Toll Section',
          `Deleted Toll Entry #${target.tollNumber} (${target.farmerName} → ${target.buyerName}, ${target.quantityKg} KG ${target.variety})`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `toll_entries/${id}`);
    }
  };

  const markTollEntriesBilled = async (
    tollIds: string[],
    side: 'farmer' | 'buyer',
    billId?: string
  ) => {
    if (tollIds.length === 0) return;
    const field = side === 'farmer' ? 'farmerBilled' : 'buyerBilled';
    const billIdField = side === 'farmer' ? 'linkedFarmerBillId' : 'linkedBuyerBillId';
    const patch: Partial<TollEntry> = {
      [field]: true,
      ...(billId ? { [billIdField]: billId } : {}),
    };
    setAllTollEntries((prev) => {
      const next = prev.map((t) => (tollIds.includes(t.id) ? { ...t, ...patch } : t));
      saveCachedCollection(CACHE_KEYS.tollEntries, next);
      return next;
    });
    try {
      const batch = writeBatch(db);
      tollIds.forEach((id) => {
        batch.update(doc(db, 'toll_entries', id), patch);
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'toll_entries/mark-billed');
    }
  };

  // Cross-section synced saveFarmerBill: saves patti, marks lots & toll entries as billed,
  // posts ledger transactions, and syncs any advance deduction against farmer's advanceGiven
  const saveFarmerBill = async (
    bill: FarmerBill,
    linkedLotIds: string[] = [],
    linkedTollIds: string[] = []
  ) => {
    const farmer = allFarmers.find((f) => f.id === bill.farmerId);
    const existingAdvance = farmer ? Math.max(0, Number(farmer.advanceGiven) || 0) : 0;
    const recoveredFromOpeningAdvance =
      bill.advanceDeduction > 0 && existingAdvance > 0
        ? roundCurrency(Math.min(existingAdvance, bill.advanceDeduction))
        : 0;
    const updatedAdvanceGiven = roundCurrency(
      Math.max(0, existingAdvance - recoveredFromOpeningAdvance)
    );

    const cleanBill: FarmerBill = stripUndefined({
      ...bill,
      ...(linkedLotIds.length > 0 ? { linkedLotIds } : {}),
      ...(linkedTollIds.length > 0 ? { linkedTollIds } : {}),
      ...(recoveredFromOpeningAdvance > 0
        ? { recoveredOpeningAdvance: recoveredFromOpeningAdvance }
        : {}),
    });

    const creditTxId = `TX-FB-${cleanBill.id}`;
    const creditTx: LedgerTransaction = stripUndefined({
      id: creditTxId,
      date: cleanBill.date,
      partyType: 'farmer',
      partyId: cleanBill.farmerId,
      partyName: cleanBill.farmerName,
      partyCode: cleanBill.accountNumber,
      type: 'Crop Credit (Patti)',
      description: `Farmer Patti ${cleanBill.billNumber} (${cleanBill.totalWeightKg} KG — ${cleanBill.items.map((i) => i.variety).join(', ')})`,
      credit: cleanBill.netPayable,
      debit: 0,
      paymentMode: 'Bill',
      referenceId: cleanBill.id,
      seasonId: cleanBill.seasonId,
      createdBy: cleanBill.createdBy,
      createdAt: cleanBill.createdAt,
    });

    const payTxId = `TX-FBPAY-${cleanBill.id}`;
    const payTx: LedgerTransaction | null =
      cleanBill.paidAmount > 0
        ? stripUndefined({
            id: payTxId,
            date: cleanBill.date,
            partyType: 'farmer',
            partyId: cleanBill.farmerId,
            partyName: cleanBill.farmerName,
            partyCode: cleanBill.accountNumber,
            type: 'Farmer Payout',
            description: `Payout against Patti ${cleanBill.billNumber} via ${cleanBill.paymentMode}`,
            credit: 0,
            debit: cleanBill.paidAmount,
            paymentMode: cleanBill.paymentMode,
            referenceId: cleanBill.id,
            seasonId: cleanBill.seasonId,
            createdBy: cleanBill.createdBy,
            createdAt: new Date(Date.now() + 1000).toISOString(),
          })
        : null;

    const advTxId = `TX-${cleanBill.farmerId.replace('FARMER-', 'F')}-2`;
    const updatedAdvTx: LedgerTransaction | null =
      recoveredFromOpeningAdvance > 0 && farmer && updatedAdvanceGiven > 0
        ? stripUndefined({
            id: advTxId,
            date: '2026-04-01',
            partyType: 'farmer',
            partyId: farmer.id,
            partyName: farmer.name,
            partyCode: farmer.accountNumber,
            type: 'Harvest Advance',
            description: 'Initial Season Harvest Advance',
            credit: 0,
            debit: updatedAdvanceGiven,
            paymentMode: 'Cash',
            seasonId: farmer.seasonId || cleanBill.seasonId,
            createdBy: currentUser?.name || cleanBill.createdBy || 'MST',
            createdAt: '2026-04-01T09:00:00.000Z',
          })
        : null;

    // Immediate optimistic state & cache updates across all sections
    setAllFarmerBills((prev) => {
      const next = [cleanBill, ...prev.filter((b) => b.id !== cleanBill.id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.farmerBills, next);
      return next;
    });

    if (linkedLotIds.length > 0) {
      const lotSet = new Set(linkedLotIds);
      setAllInwardLots((prev) => {
        const next = prev.map((l) =>
          lotSet.has(l.id) ? { ...l, status: 'Billed' as const, linkedBillId: cleanBill.id } : l
        );
        saveCachedCollection(CACHE_KEYS.inwardLots, next);
        return next;
      });
    }

    if (linkedTollIds.length > 0) {
      const tollSet = new Set(linkedTollIds);
      setAllTollEntries((prev) => {
        const next = prev.map((t) =>
          tollSet.has(t.id) ? { ...t, farmerBilled: true, linkedFarmerBillId: cleanBill.id } : t
        );
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });
    }

    if (recoveredFromOpeningAdvance > 0 && farmer) {
      setAllFarmers((prev) => {
        const next = prev.map((f) =>
          f.id === farmer.id ? { ...f, advanceGiven: updatedAdvanceGiven } : f
        );
        saveCachedCollection(CACHE_KEYS.farmers, next);
        return next;
      });
    }

    setAllTransactions((prev) => {
      let next = prev.filter((t) => t.id !== creditTxId && t.id !== payTxId);
      if (recoveredFromOpeningAdvance > 0) {
        next = next.filter((t) => t.id !== advTxId);
        if (updatedAdvTx) {
          next.push(updatedAdvTx);
        }
      }
      next.push(creditTx);
      if (payTx) next.push(payTx);
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'farmer_bills', cleanBill.id), cleanBill);

      linkedLotIds.forEach((lotId) => {
        const lotExists = allInwardLots.find((l) => l.id === lotId);
        if (lotExists) {
          batch.update(doc(db, 'inward_lots', lotId), {
            status: 'Billed',
            linkedBillId: cleanBill.id,
          });
        }
      });

      linkedTollIds.forEach((tollId) => {
        const tollExists = allTollEntries.find((t) => t.id === tollId);
        if (tollExists) {
          batch.update(doc(db, 'toll_entries', tollId), {
            farmerBilled: true,
            linkedFarmerBillId: cleanBill.id,
          });
        }
      });

      if (recoveredFromOpeningAdvance > 0 && farmer) {
        batch.update(doc(db, 'farmers', farmer.id), {
          advanceGiven: updatedAdvanceGiven,
          updatedAt: new Date().toISOString(),
        });
        if (updatedAdvTx) {
          batch.set(doc(db, 'transactions', advTxId), updatedAdvTx);
        } else {
          batch.delete(doc(db, 'transactions', advTxId));
        }
      }

      batch.set(doc(db, 'transactions', creditTxId), creditTx);
      if (payTx) {
        batch.set(doc(db, 'transactions', payTxId), payTx);
      }

      await batch.commit();
      await logActivity(
        'CREATE',
        'Farmer Billing',
        `Generated Farmer Patti ${cleanBill.billNumber} for ${cleanBill.farmerName} — Net Payable: ₹${cleanBill.netPayable.toLocaleString('en-IN')}`,
        undefined,
        `Gross: ₹${cleanBill.grossAmount} | Deductions: ₹${cleanBill.totalDeductions} | Paid: ₹${cleanBill.paidAmount} (${cleanBill.paymentStatus})`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `farmer_bills/${bill.id}`);
    }
  };

  // Cascading Delete for Farmer Bill: deletes the bill, all linked ledger transactions,
  // restores any recovered opening advance, cleans FIFO allocations,
  // and resets linked Inward Lots ('Arrived' if unclaimed by another bill) & Toll Section entries
  const deleteFarmerBill = async (billId: string) => {
    const target = allFarmerBills.find((b) => b.id === billId);
    const remainingFarmerBills = allFarmerBills.filter((b) => b.id !== billId);

    const linkedTxs = allTransactions.filter(
      (tx) =>
        tx.referenceId === billId ||
        tx.id === `TX-FB-${billId}` ||
        tx.id === `TX-FBPAY-${billId}` ||
        (target &&
          tx.partyType === 'farmer' &&
          tx.partyId === target.farmerId &&
          tx.description.includes(target.billNumber))
    );
    const linkedTxIdSet = new Set(linkedTxs.map((tx) => tx.id));

    const fifoTxsToStrip = allTransactions.filter(
      (tx) => !linkedTxIdSet.has(tx.id) && tx.allocations?.some((a) => a.billId === billId)
    );
    const fifoStripMap = new Map<string, { billId: string; amount: number }[]>();
    fifoTxsToStrip.forEach((tx) => {
      fifoStripMap.set(
        tx.id,
        (tx.allocations || []).filter((a) => a.billId !== billId)
      );
    });

    const linkedLots = allInwardLots.filter(
      (l) => l.linkedBillId === billId || (target?.linkedLotIds && target.linkedLotIds.includes(l.id))
    );
    const lotReversionMap = new Map<string, { status: 'Arrived' | 'Billed'; linkedBillId: string }>();
    linkedLots.forEach((l) => {
      const otherClaimingBill = remainingFarmerBills.find((b) => b.linkedLotIds?.includes(l.id));
      if (otherClaimingBill) {
        lotReversionMap.set(l.id, { status: 'Billed', linkedBillId: otherClaimingBill.id });
      } else {
        lotReversionMap.set(l.id, { status: 'Arrived', linkedBillId: '' });
      }
    });

    const linkedTolls = allTollEntries.filter(
      (t) =>
        t.linkedFarmerBillId === billId ||
        (target?.linkedTollIds && target.linkedTollIds.includes(t.id))
    );
    const linkedTollIdSet = new Set(linkedTolls.map((t) => t.id));

    // Restore opening advance recovered on this bill back onto Farmer.advanceGiven + TX-...-2
    const targetFarmer =
      target && (target.recoveredOpeningAdvance || 0) > 0
        ? allFarmers.find((f) => f.id === target.farmerId)
        : undefined;
    const restoredAdvance =
      target && targetFarmer && (target.recoveredOpeningAdvance || 0) > 0
        ? roundCurrency(
            (Number(targetFarmer.advanceGiven) || 0) + Number(target.recoveredOpeningAdvance)
          )
        : null;
    const advTxId = targetFarmer ? `TX-${targetFarmer.id.replace('FARMER-', 'F')}-2` : '';
    const restoredAdvTx: LedgerTransaction | null =
      targetFarmer && restoredAdvance !== null && restoredAdvance > 0
        ? stripUndefined({
            id: advTxId,
            date: '2026-04-01',
            partyType: 'farmer',
            partyId: targetFarmer.id,
            partyName: targetFarmer.name,
            partyCode: targetFarmer.accountNumber,
            type: 'Harvest Advance',
            description: 'Initial Season Harvest Advance',
            credit: 0,
            debit: restoredAdvance,
            paymentMode: 'Cash',
            seasonId: targetFarmer.seasonId || (selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId),
            createdBy: currentUser?.name || 'MST',
            createdAt: '2026-04-01T09:00:00.000Z',
          })
        : null;

    // Immediate optimistic state & cache updates across all sections
    setAllFarmerBills(() => {
      saveCachedCollection(CACHE_KEYS.farmerBills, remainingFarmerBills);
      return remainingFarmerBills;
    });

    if (targetFarmer && restoredAdvance !== null) {
      setAllFarmers((prev) => {
        const next = prev.map((f) =>
          f.id === targetFarmer.id ? { ...f, advanceGiven: restoredAdvance } : f
        );
        saveCachedCollection(CACHE_KEYS.farmers, next);
        return next;
      });
    }

    setAllTransactions((prev) => {
      let next = prev
        .filter((tx) => !linkedTxIdSet.has(tx.id))
        .map((tx) =>
          fifoStripMap.has(tx.id) ? { ...tx, allocations: fifoStripMap.get(tx.id)! } : tx
        );
      if (restoredAdvTx) {
        next = [...next.filter((tx) => tx.id !== advTxId), restoredAdvTx].sort((a, b) =>
          a.createdAt.localeCompare(b.createdAt)
        );
      }
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    if (lotReversionMap.size > 0) {
      setAllInwardLots((prev) => {
        const next = prev.map((l) =>
          lotReversionMap.has(l.id) ? { ...l, ...lotReversionMap.get(l.id)! } : l
        );
        saveCachedCollection(CACHE_KEYS.inwardLots, next);
        return next;
      });
    }

    if (linkedTollIdSet.size > 0) {
      setAllTollEntries((prev) => {
        const next = prev.map((t) =>
          linkedTollIdSet.has(t.id)
            ? { ...t, farmerBilled: false, linkedFarmerBillId: '' }
            : t
        );
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'farmer_bills', billId));

      linkedTxs.forEach((tx) => {
        batch.delete(doc(db, 'transactions', tx.id));
      });

      fifoStripMap.forEach((allocs, txId) => {
        batch.update(doc(db, 'transactions', txId), { allocations: allocs });
      });

      if (targetFarmer && restoredAdvance !== null) {
        batch.update(doc(db, 'farmers', targetFarmer.id), {
          advanceGiven: restoredAdvance,
          updatedAt: new Date().toISOString(),
        });
        if (restoredAdvTx) {
          batch.set(doc(db, 'transactions', advTxId), restoredAdvTx);
        }
      }

      lotReversionMap.forEach((patch, lotId) => {
        batch.update(doc(db, 'inward_lots', lotId), patch);
      });

      linkedTolls.forEach((t) => {
        batch.update(doc(db, 'toll_entries', t.id), {
          farmerBilled: false,
          linkedFarmerBillId: '',
        });
      });

      await batch.commit();
      if (target) {
        await logActivity(
          'DELETE',
          'Farmer Billing',
          `Cascading Deleted Farmer Patti ${target.billNumber} (${target.farmerName}), removed ${linkedTxs.length} ledger entry(s), and unlocked ${linkedLots.length} lot(s) & ${linkedTolls.length} toll entry(s)`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `farmer_bills/${billId}`);
    }
  };

  // Cross-section synced saveBuyerBill: saves invoice, marks linked toll entries as buyerBilled,
  // syncs linked OwnVehicleExport realization/P&L when billing an export load, and posts Buyer Ledger entries
  const saveBuyerBill = async (bill: BuyerBill, linkedTollIds: string[] = []) => {
    const cleanBill: BuyerBill = stripUndefined({
      ...bill,
      ...(linkedTollIds.length > 0 ? { linkedTollIds } : {}),
    });

    const invTxId = `TX-BB-${cleanBill.id}`;
    const invTx: LedgerTransaction = stripUndefined({
      id: invTxId,
      date: cleanBill.date,
      partyType: 'buyer',
      partyId: cleanBill.buyerId,
      partyName: cleanBill.buyerName,
      partyCode: cleanBill.buyerCode,
      type: 'Dispatch Invoice',
      description: `${
        cleanBill.linkedExportLoadNumber
          ? `Export Buyer Invoice ${cleanBill.invoiceNumber} (${cleanBill.linkedExportLoadNumber})`
          : `Invoice ${cleanBill.invoiceNumber}`
      } (${cleanBill.totalBoxes} Boxes / ${cleanBill.totalWeightKg} KG | Lorry: ${cleanBill.vehicleNumber || 'N/A'})`,
      credit: 0,
      debit: cleanBill.netAmount,
      paymentMode: 'Invoice',
      referenceId: cleanBill.id,
      seasonId: cleanBill.seasonId,
      createdBy: cleanBill.createdBy,
      createdAt: cleanBill.createdAt,
    });

    const colTxId = `TX-BBCOL-${cleanBill.id}`;
    const colTx: LedgerTransaction | null =
      cleanBill.cashPaid > 0
        ? stripUndefined({
            id: colTxId,
            date: cleanBill.date,
            partyType: 'buyer',
            partyId: cleanBill.buyerId,
            partyName: cleanBill.buyerName,
            partyCode: cleanBill.buyerCode,
            type: 'Buyer Collection',
            description: `Counter payment received for Invoice ${cleanBill.invoiceNumber} (${cleanBill.paymentMode})`,
            credit: cleanBill.cashPaid,
            debit: 0,
            paymentMode: cleanBill.paymentMode,
            referenceId: cleanBill.id,
            seasonId: cleanBill.seasonId,
            createdBy: cleanBill.createdBy,
            createdAt: new Date(Date.now() + 1000).toISOString(),
          })
        : null;

    const linkedExportLoad = cleanBill.linkedExportLoadId
      ? allOwnVehicleExports.find((ex) => ex.id === cleanBill.linkedExportLoadId)
      : undefined;
    const exportPatch = linkedExportLoad
      ? stripUndefined({
          linkedBuyerBillId: cleanBill.id,
          linkedBuyerInvoiceNumber: cleanBill.invoiceNumber,
          exportBuyerId: cleanBill.buyerId,
          exportBuyerCode: cleanBill.buyerCode,
          exportBuyerName: cleanBill.buyerName,
          postToExportBuyerLedger: false,
          grossExportSale: roundCurrency(cleanBill.subTotal),
          destinationDeductions: roundCurrency(cleanBill.rcDeduction || 0),
          netExportRealization: roundCurrency(cleanBill.netAmount),
          receivedAmount: roundCurrency(cleanBill.cashPaid),
          balanceReceivable: roundCurrency(cleanBill.balanceDue),
          netProfitLoss: roundCurrency(cleanBill.netAmount - (linkedExportLoad.totalLandedCost || 0)),
          status: (cleanBill.balanceDue <= 0 ? 'Closed' : 'Sold / Realized') as OwnVehicleExport['status'],
          updatedAt: new Date().toISOString(),
        })
      : null;

    const legacyExpTxId = linkedExportLoad ? `TX-EXP-${linkedExportLoad.id}` : '';
    const legacyExpColTxId = linkedExportLoad ? `TX-EXPCOL-${linkedExportLoad.id}` : '';

    // Immediate optimistic state & cache updates across all sections
    setAllBuyerBills((prev) => {
      const next = [cleanBill, ...prev.filter((b) => b.id !== cleanBill.id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.buyerBills, next);
      return next;
    });

    if (linkedTollIds.length > 0) {
      const tollSet = new Set(linkedTollIds);
      setAllTollEntries((prev) => {
        const next = prev.map((t) =>
          tollSet.has(t.id) ? { ...t, buyerBilled: true, linkedBuyerBillId: cleanBill.id } : t
        );
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });
    }

    if (linkedExportLoad && exportPatch) {
      setAllOwnVehicleExports((prev) => {
        const next = prev.map((ex) =>
          ex.id === linkedExportLoad.id ? { ...ex, ...exportPatch } : ex
        );
        saveCachedCollection(CACHE_KEYS.ownVehicleExports, next);
        return next;
      });
    }

    setAllTransactions((prev) => {
      let next = prev.filter(
        (t) =>
          t.id !== invTxId &&
          t.id !== colTxId &&
          (!legacyExpTxId || t.id !== legacyExpTxId) &&
          (!legacyExpColTxId || t.id !== legacyExpColTxId)
      );
      next.push(invTx);
      if (colTx) next.push(colTx);
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'buyer_bills', cleanBill.id), cleanBill);

      linkedTollIds.forEach((tollId) => {
        const tollExists = allTollEntries.find((t) => t.id === tollId);
        if (tollExists) {
          batch.update(doc(db, 'toll_entries', tollId), {
            buyerBilled: true,
            linkedBuyerBillId: cleanBill.id,
          });
        }
      });

      if (linkedExportLoad && exportPatch) {
        batch.update(doc(db, 'own_vehicle_exports', linkedExportLoad.id), exportPatch);
        if (legacyExpTxId) batch.delete(doc(db, 'transactions', legacyExpTxId));
        if (legacyExpColTxId) batch.delete(doc(db, 'transactions', legacyExpColTxId));
      }

      batch.set(doc(db, 'transactions', invTxId), invTx);
      if (colTx) {
        batch.set(doc(db, 'transactions', colTxId), colTx);
      }

      await batch.commit();
      await logActivity(
        'CREATE',
        'Buyer Invoices',
        `Generated ${
          cleanBill.linkedExportLoadNumber ? 'Export ' : ''
        }Buyer Dispatch Invoice ${cleanBill.invoiceNumber} for ${cleanBill.buyerName} (${cleanBill.buyerCode}) — Net: ₹${cleanBill.netAmount.toLocaleString('en-IN')}`,
        undefined,
        `SubTotal: ₹${cleanBill.subTotal} | Net: ₹${cleanBill.netAmount} | Paid: ₹${cleanBill.cashPaid} | Due: ₹${cleanBill.balanceDue}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `buyer_bills/${bill.id}`);
    }
  };

  // Cascading Delete for Buyer Invoice: deletes the invoice, all linked ledger transactions,
  // strips deleted billId from any FIFO allocations, and resets linked Toll Section entries
  const deleteBuyerBill = async (billId: string) => {
    const target = allBuyerBills.find((b) => b.id === billId);

    const linkedTxs = allTransactions.filter(
      (tx) =>
        tx.referenceId === billId ||
        tx.id === `TX-BB-${billId}` ||
        tx.id === `TX-BBCOL-${billId}` ||
        (target &&
          tx.partyType === 'buyer' &&
          tx.partyId === target.buyerId &&
          tx.description.includes(target.invoiceNumber))
    );
    const linkedTxIdSet = new Set(linkedTxs.map((tx) => tx.id));

    const fifoTxsToStrip = allTransactions.filter(
      (tx) => !linkedTxIdSet.has(tx.id) && tx.allocations?.some((a) => a.billId === billId)
    );
    const fifoStripMap = new Map<string, { billId: string; amount: number }[]>();
    fifoTxsToStrip.forEach((tx) => {
      fifoStripMap.set(
        tx.id,
        (tx.allocations || []).filter((a) => a.billId !== billId)
      );
    });

    const linkedTolls = allTollEntries.filter(
      (t) =>
        t.linkedBuyerBillId === billId ||
        (target?.linkedTollIds && target.linkedTollIds.includes(t.id))
    );
    const linkedTollIdSet = new Set(linkedTolls.map((t) => t.id));

    const linkedExports = allOwnVehicleExports.filter(
      (ex) => ex.linkedBuyerBillId === billId || (target?.linkedExportLoadId && ex.id === target.linkedExportLoadId)
    );

    // Immediate optimistic state & cache updates across all sections
    setAllBuyerBills((prev) => {
      const next = prev.filter((b) => b.id !== billId);
      saveCachedCollection(CACHE_KEYS.buyerBills, next);
      return next;
    });

    if (linkedExports.length > 0) {
      setAllOwnVehicleExports((prev) => {
        const next = prev.map((ex) => {
          if (!linkedExports.some((le) => le.id === ex.id)) return ex;
          return {
            ...ex,
            linkedBuyerBillId: '',
            linkedBuyerInvoiceNumber: '',
            exportBuyerId: '',
            exportBuyerCode: '',
            exportBuyerName: '',
            postToExportBuyerLedger: false,
            grossExportSale: 0,
            destinationDeductions: 0,
            netExportRealization: 0,
            receivedAmount: 0,
            balanceReceivable: 0,
            netProfitLoss: roundCurrency(0 - (ex.totalLandedCost || 0)),
            status: 'In Transit' as const,
            updatedAt: new Date().toISOString(),
          };
        });
        saveCachedCollection(CACHE_KEYS.ownVehicleExports, next);
        return next;
      });
    }

    setAllTransactions((prev) => {
      const next = prev
        .filter((tx) => !linkedTxIdSet.has(tx.id))
        .map((tx) =>
          fifoStripMap.has(tx.id) ? { ...tx, allocations: fifoStripMap.get(tx.id)! } : tx
        );
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    if (linkedTollIdSet.size > 0) {
      setAllTollEntries((prev) => {
        const next = prev.map((t) =>
          linkedTollIdSet.has(t.id)
            ? { ...t, buyerBilled: false, linkedBuyerBillId: '' }
            : t
        );
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'buyer_bills', billId));

      linkedTxs.forEach((tx) => {
        batch.delete(doc(db, 'transactions', tx.id));
      });

      fifoStripMap.forEach((allocs, txId) => {
        batch.update(doc(db, 'transactions', txId), { allocations: allocs });
      });

      linkedTolls.forEach((t) => {
        batch.update(doc(db, 'toll_entries', t.id), {
          buyerBilled: false,
          linkedBuyerBillId: '',
        });
      });

      linkedExports.forEach((ex) => {
        batch.update(doc(db, 'own_vehicle_exports', ex.id), {
          linkedBuyerBillId: '',
          linkedBuyerInvoiceNumber: '',
          exportBuyerId: '',
          exportBuyerCode: '',
          exportBuyerName: '',
          postToExportBuyerLedger: false,
          grossExportSale: 0,
          destinationDeductions: 0,
          netExportRealization: 0,
          receivedAmount: 0,
          balanceReceivable: 0,
          netProfitLoss: roundCurrency(0 - (ex.totalLandedCost || 0)),
          status: 'In Transit',
          updatedAt: new Date().toISOString(),
        });
      });

      await batch.commit();
      if (target) {
        await logActivity(
          'DELETE',
          'Buyer Invoices',
          `Cascading Deleted Buyer Invoice ${target.invoiceNumber} (${target.buyerName}), removed ${linkedTxs.length} ledger entry(s), and unlocked ${linkedTolls.length} toll entry(s)`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `buyer_bills/${billId}`);
    }
  };

  // Two-way Mandi Purchase save: posts Credit ('Mandi Purchase') + optional Debit ('Mandi Purchase Payout')
  // directly onto the supplier's Buyer Ledger so outward sales & inward purchases automatically net out.
  const saveMandiPurchase = async (purchase: MandiPurchase, isEdit = false) => {
    const cleanPurchase = stripUndefined(purchase);
    const mpTxId = `TX-MP-${cleanPurchase.id}`;
    const mpPayTxId = `TX-MPPAY-${cleanPurchase.id}`;

    const mpTx: LedgerTransaction = stripUndefined({
      id: mpTxId,
      date: cleanPurchase.date,
      partyType: 'buyer',
      partyId: cleanPurchase.supplierBuyerId,
      partyName: cleanPurchase.supplierName,
      partyCode: cleanPurchase.supplierCode,
      type: 'Mandi Purchase',
      description: `Mandi Purchase ${cleanPurchase.purchaseNumber} (Loose Bulk ${cleanPurchase.totalWeightKg} KG — ${cleanPurchase.items.map((i) => i.variety).join(', ')})`,
      credit: roundCurrency(cleanPurchase.netPurchaseAmount),
      debit: 0,
      paymentMode: 'Purchase',
      referenceId: cleanPurchase.id,
      seasonId: cleanPurchase.seasonId,
      createdBy: cleanPurchase.createdBy,
      createdAt: cleanPurchase.createdAt,
    });

    const mpPayTx: LedgerTransaction | null =
      cleanPurchase.paidAmount > 0
        ? stripUndefined({
            id: mpPayTxId,
            date: cleanPurchase.date,
            partyType: 'buyer',
            partyId: cleanPurchase.supplierBuyerId,
            partyName: cleanPurchase.supplierName,
            partyCode: cleanPurchase.supplierCode,
            type: 'Mandi Purchase Payout',
            description: `Spot payout for Mandi Purchase ${cleanPurchase.purchaseNumber} (${cleanPurchase.paymentMode})`,
            credit: 0,
            debit: roundCurrency(cleanPurchase.paidAmount),
            paymentMode: cleanPurchase.paymentMode,
            referenceId: cleanPurchase.id,
            seasonId: cleanPurchase.seasonId,
            createdBy: cleanPurchase.createdBy,
            createdAt: new Date(Date.now() + 1000).toISOString(),
          })
        : null;

    // Upgrade Partner Mandi role automatically when buying from an existing buyer account
    const supplierBuyer = allBuyers.find((b) => b.id === cleanPurchase.supplierBuyerId);
    const shouldUpgradeRole = Boolean(
      supplierBuyer &&
        supplierBuyer.partnerRole !== 'both' &&
        (supplierBuyer.partnerRole === 'buyer' ||
          allBuyerBills.some((b) => b.buyerId === supplierBuyer.id) ||
          supplierBuyer.openingDeposit > 0)
    );

    setAllMandiPurchases((prev) => {
      const next = [cleanPurchase, ...prev.filter((p) => p.id !== cleanPurchase.id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
      return next;
    });

    if (shouldUpgradeRole && supplierBuyer) {
      setAllBuyers((prev) => {
        const next = prev.map((b) =>
          b.id === supplierBuyer.id
            ? { ...b, partnerRole: 'both' as const, updatedAt: new Date().toISOString() }
            : b
        );
        saveCachedCollection(CACHE_KEYS.buyers, next);
        return next;
      });
    }

    setAllTransactions((prev) => {
      let next = prev.filter((t) => t.id !== mpTxId && t.id !== mpPayTxId);
      next.push(mpTx);
      if (mpPayTx) next.push(mpPayTx);
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'mandi_purchases', cleanPurchase.id), cleanPurchase);
      batch.set(doc(db, 'transactions', mpTxId), mpTx);
      if (mpPayTx) {
        batch.set(doc(db, 'transactions', mpPayTxId), mpPayTx);
      } else {
        batch.delete(doc(db, 'transactions', mpPayTxId));
      }
      if (shouldUpgradeRole && supplierBuyer) {
        batch.update(doc(db, 'buyers', supplierBuyer.id), {
          partnerRole: 'both',
          updatedAt: new Date().toISOString(),
        });
      }

      // If linked directly to an existing OwnVehicleExport, attach/refresh cargo line on that load if needed
      await batch.commit();
      await logActivity(
        isEdit ? 'UPDATE' : 'CREATE',
        'Mandi Purchase & Export',
        `${isEdit ? 'Updated' : 'Recorded'} Mandi Purchase ${cleanPurchase.purchaseNumber} from ${cleanPurchase.supplierName} (${cleanPurchase.supplierCode}) — Net: ₹${cleanPurchase.netPurchaseAmount.toLocaleString('en-IN')}`,
        undefined,
        `Loose Bulk ${cleanPurchase.totalWeightKg} KG | Paid: ₹${cleanPurchase.paidAmount} (${cleanPurchase.paymentStatus})`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `mandi_purchases/${cleanPurchase.id}`);
    }
  };

  // Cascading Delete for Mandi Purchase: removes purchase, linked ledger transactions, FIFO refs, and unlinks any OwnVehicleExport cargo ref
  const deleteMandiPurchase = async (purchaseId: string) => {
    const target = allMandiPurchases.find((p) => p.id === purchaseId);
    const linkedTxs = allTransactions.filter(
      (tx) =>
        tx.referenceId === purchaseId ||
        tx.id === `TX-MP-${purchaseId}` ||
        tx.id === `TX-MPPAY-${purchaseId}`
    );
    const linkedTxIdSet = new Set(linkedTxs.map((tx) => tx.id));

    const fifoTxsToStrip = allTransactions.filter(
      (tx) => !linkedTxIdSet.has(tx.id) && tx.allocations?.some((a) => a.billId === purchaseId)
    );
    const fifoStripMap = new Map<string, { billId: string; amount: number }[]>();
    fifoTxsToStrip.forEach((tx) => {
      fifoStripMap.set(
        tx.id,
        (tx.allocations || []).filter((a) => a.billId !== purchaseId)
      );
    });

    setAllMandiPurchases((prev) => {
      const next = prev.filter((p) => p.id !== purchaseId);
      saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
      return next;
    });

    setAllTransactions((prev) => {
      const next = prev
        .filter((tx) => !linkedTxIdSet.has(tx.id))
        .map((tx) =>
          fifoStripMap.has(tx.id) ? { ...tx, allocations: fifoStripMap.get(tx.id)! } : tx
        );
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    const affectedExports = allOwnVehicleExports.filter((ex) =>
      ex.cargoItems.some((c) => c.sourcePurchaseId === purchaseId)
    );
    if (affectedExports.length > 0) {
      setAllOwnVehicleExports((prev) => {
        const next = prev.map((ex) =>
          ex.cargoItems.some((c) => c.sourcePurchaseId === purchaseId)
            ? {
                ...ex,
                cargoItems: ex.cargoItems.map((c) =>
                  c.sourcePurchaseId === purchaseId ? { ...c, sourcePurchaseId: '' } : c
                ),
              }
            : ex
        );
        saveCachedCollection(CACHE_KEYS.ownVehicleExports, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'mandi_purchases', purchaseId));
      linkedTxs.forEach((tx) => {
        batch.delete(doc(db, 'transactions', tx.id));
      });
      fifoStripMap.forEach((allocs, txId) => {
        batch.update(doc(db, 'transactions', txId), { allocations: allocs });
      });
      affectedExports.forEach((ex) => {
        batch.update(doc(db, 'own_vehicle_exports', ex.id), {
          cargoItems: ex.cargoItems.map((c) =>
            c.sourcePurchaseId === purchaseId ? { ...c, sourcePurchaseId: '' } : c
          ),
        });
      });

      await batch.commit();
      if (target) {
        await logActivity(
          'DELETE',
          'Mandi Purchase & Export',
          `Deleted Mandi Purchase ${target.purchaseNumber} (${target.supplierName}) and removed ${linkedTxs.length} ledger entry(s)`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `mandi_purchases/${purchaseId}`);
    }
  };

  // Save Own Vehicle & Export Load: links referenced MandiPurchase docs and optionally posts net sale to Export Buyer's Ledger
  const saveOwnVehicleExport = async (load: OwnVehicleExport, isEdit = false) => {
    const cleanLoad = stripUndefined(load);
    const referencedPurchaseIds = new Set(
      cleanLoad.cargoItems
        .filter((c) => c.sourceType === 'mandi_purchase' && c.sourcePurchaseId)
        .map((c) => c.sourcePurchaseId as string)
    );

    const previouslyLinkedIds = new Set(
      allMandiPurchases
        .filter((mp) => mp.linkedExportLoadId === cleanLoad.id)
        .map((mp) => mp.id)
    );

    const expInvTxId = `TX-EXP-${cleanLoad.id}`;
    const expColTxId = `TX-EXPCOL-${cleanLoad.id}`;

    const shouldPostToBuyerLedger = Boolean(
      cleanLoad.postToExportBuyerLedger &&
        cleanLoad.exportBuyerId &&
        cleanLoad.netExportRealization > 0
    );

    const expInvTx: LedgerTransaction | null = shouldPostToBuyerLedger
      ? stripUndefined({
          id: expInvTxId,
          date: cleanLoad.dispatchDate,
          partyType: 'buyer',
          partyId: cleanLoad.exportBuyerId as string,
          partyName: cleanLoad.exportBuyerName,
          partyCode: cleanLoad.exportBuyerCode || 'EXP',
          type: 'Dispatch Invoice',
          description: `Own Vehicle Export ${cleanLoad.loadNumber} (${cleanLoad.destinationMarket} | Vehicle ${cleanLoad.vehicleNumber} | ${cleanLoad.totalWeightKg} KG)`,
          credit: 0,
          debit: roundCurrency(cleanLoad.netExportRealization),
          paymentMode: 'Export Load',
          referenceId: cleanLoad.id,
          seasonId: cleanLoad.seasonId,
          createdBy: cleanLoad.createdBy,
          createdAt: cleanLoad.createdAt,
        })
      : null;

    const expColTx: LedgerTransaction | null =
      shouldPostToBuyerLedger && cleanLoad.receivedAmount > 0
        ? stripUndefined({
            id: expColTxId,
            date: cleanLoad.dispatchDate,
            partyType: 'buyer',
            partyId: cleanLoad.exportBuyerId as string,
            partyName: cleanLoad.exportBuyerName,
            partyCode: cleanLoad.exportBuyerCode || 'EXP',
            type: 'Buyer Collection',
            description: `Receipt against Own Vehicle Export ${cleanLoad.loadNumber}`,
            credit: roundCurrency(cleanLoad.receivedAmount),
            debit: 0,
            paymentMode: 'NEFT',
            referenceId: cleanLoad.id,
            seasonId: cleanLoad.seasonId,
            createdBy: cleanLoad.createdBy,
            createdAt: new Date(Date.now() + 1000).toISOString(),
          })
        : null;

    setAllOwnVehicleExports((prev) => {
      const next = [cleanLoad, ...prev.filter((ex) => ex.id !== cleanLoad.id)].sort((a, b) =>
        b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.ownVehicleExports, next);
      return next;
    });

    const purchaseUpdates = new Map<
      string,
      { linkedExportLoadId: string; linkedExportLoadNumber: string }
    >();
    referencedPurchaseIds.forEach((mpId) => {
      purchaseUpdates.set(mpId, {
        linkedExportLoadId: cleanLoad.id,
        linkedExportLoadNumber: cleanLoad.loadNumber,
      });
    });
    previouslyLinkedIds.forEach((mpId) => {
      if (!referencedPurchaseIds.has(mpId)) {
        purchaseUpdates.set(mpId, {
          linkedExportLoadId: '',
          linkedExportLoadNumber: '',
        });
      }
    });

    if (purchaseUpdates.size > 0) {
      setAllMandiPurchases((prev) => {
        const next = prev.map((mp) =>
          purchaseUpdates.has(mp.id) ? { ...mp, ...purchaseUpdates.get(mp.id)! } : mp
        );
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }

    setAllTransactions((prev) => {
      let next = prev.filter((t) => t.id !== expInvTxId && t.id !== expColTxId);
      if (expInvTx) next.push(expInvTx);
      if (expColTx) next.push(expColTx);
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'own_vehicle_exports', cleanLoad.id), cleanLoad);

      purchaseUpdates.forEach((patch, mpId) => {
        if (allMandiPurchases.some((mp) => mp.id === mpId)) {
          batch.update(doc(db, 'mandi_purchases', mpId), patch);
        }
      });

      if (expInvTx) {
        batch.set(doc(db, 'transactions', expInvTxId), expInvTx);
      } else {
        batch.delete(doc(db, 'transactions', expInvTxId));
      }

      if (expColTx) {
        batch.set(doc(db, 'transactions', expColTxId), expColTx);
      } else {
        batch.delete(doc(db, 'transactions', expColTxId));
      }

      await batch.commit();
      await logActivity(
        isEdit ? 'UPDATE' : 'CREATE',
        'Mandi Purchase & Export',
        `${isEdit ? 'Updated' : 'Created'} Own Vehicle Export ${cleanLoad.loadNumber} (${cleanLoad.vehicleNumber} → ${cleanLoad.destinationMarket}) — ${cleanLoad.totalWeightKg} KG | Landed Cost: ₹${cleanLoad.totalLandedCost.toLocaleString('en-IN')}`,
        undefined,
        `Status: ${cleanLoad.status} | Net Sale: ₹${cleanLoad.netExportRealization} | Net P&L: ₹${cleanLoad.netProfitLoss}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `own_vehicle_exports/${cleanLoad.id}`);
    }
  };

  const deleteOwnVehicleExport = async (loadId: string) => {
    const target = allOwnVehicleExports.find((ex) => ex.id === loadId);
    const linkedPurchases = allMandiPurchases.filter((mp) => mp.linkedExportLoadId === loadId);
    const linkedTxs = allTransactions.filter(
      (tx) =>
        tx.id === `TX-EXP-${loadId}` ||
        tx.id === `TX-EXPCOL-${loadId}` ||
        tx.referenceId === loadId
    );
    const linkedTxIds = new Set(linkedTxs.map((tx) => tx.id));

    setAllOwnVehicleExports((prev) => {
      const next = prev.filter((ex) => ex.id !== loadId);
      saveCachedCollection(CACHE_KEYS.ownVehicleExports, next);
      return next;
    });

    if (linkedPurchases.length > 0) {
      setAllMandiPurchases((prev) => {
        const next = prev.map((mp) =>
          mp.linkedExportLoadId === loadId
            ? { ...mp, linkedExportLoadId: '', linkedExportLoadNumber: '' }
            : mp
        );
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }

    const linkedBillsForExport = allBuyerBills.filter((bb) => bb.linkedExportLoadId === loadId);

    if (linkedBillsForExport.length > 0) {
      setAllBuyerBills((prev) => {
        const next = prev.map((bb) =>
          bb.linkedExportLoadId === loadId
            ? { ...bb, linkedExportLoadId: '', linkedExportLoadNumber: '' }
            : bb
        );
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });
    }

    if (linkedTxIds.size > 0) {
      setAllTransactions((prev) => {
        const next = prev.filter((tx) => !linkedTxIds.has(tx.id));
        saveCachedCollection(CACHE_KEYS.transactions, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'own_vehicle_exports', loadId));
      linkedPurchases.forEach((mp) => {
        batch.update(doc(db, 'mandi_purchases', mp.id), {
          linkedExportLoadId: '',
          linkedExportLoadNumber: '',
        });
      });
      linkedBillsForExport.forEach((bb) => {
        batch.update(doc(db, 'buyer_bills', bb.id), {
          linkedExportLoadId: '',
          linkedExportLoadNumber: '',
        });
      });
      linkedTxs.forEach((tx) => {
        batch.delete(doc(db, 'transactions', tx.id));
      });
      await batch.commit();

      if (target) {
        await logActivity(
          'DELETE',
          'Mandi Purchase & Export',
          `Deleted Own Vehicle Export Load ${target.loadNumber} (${target.vehicleNumber} → ${target.destinationMarket}) and unlinked ${linkedPurchases.length} mandi purchase(s)`
        );
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `own_vehicle_exports/${loadId}`);
    }
  };

  const toggleBillHandover = async (
    billType: 'farmer' | 'buyer' | 'mandi_purchase',
    billId: string,
    nextState?: boolean
  ) => {
    const colName =
      billType === 'farmer'
        ? 'farmer_bills'
        : billType === 'buyer'
        ? 'buyer_bills'
        : 'mandi_purchases';
    const target =
      billType === 'farmer'
        ? allFarmerBills.find((b) => b.id === billId)
        : billType === 'buyer'
        ? allBuyerBills.find((b) => b.id === billId)
        : allMandiPurchases.find((p) => p.id === billId);
    if (!target) return;

    const newGiven = nextState !== undefined ? nextState : !target.isGiven;
    const nowIso = new Date().toISOString();
    const staffName = currentUser?.name || 'MST';

    if (billType === 'farmer') {
      setAllFarmerBills((prev) => {
        const next = prev.map((b) =>
          b.id === billId
            ? { ...b, isGiven: newGiven, givenAt: newGiven ? nowIso : '', givenBy: newGiven ? staffName : '' }
            : b
        );
        saveCachedCollection(CACHE_KEYS.farmerBills, next);
        return next;
      });
    } else if (billType === 'buyer') {
      setAllBuyerBills((prev) => {
        const next = prev.map((b) =>
          b.id === billId
            ? { ...b, isGiven: newGiven, givenAt: newGiven ? nowIso : '', givenBy: newGiven ? staffName : '' }
            : b
        );
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });
    } else {
      setAllMandiPurchases((prev) => {
        const next = prev.map((p) =>
          p.id === billId
            ? { ...p, isGiven: newGiven, givenAt: newGiven ? nowIso : '', givenBy: newGiven ? staffName : '' }
            : p
        );
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }

    try {
      await updateDoc(doc(db, colName, billId), {
        isGiven: newGiven,
        givenAt: newGiven ? nowIso : '',
        givenBy: newGiven ? staffName : '',
      });
      const label =
        billType === 'farmer'
          ? (target as FarmerBill).billNumber
          : billType === 'buyer'
          ? (target as BuyerBill).invoiceNumber
          : (target as MandiPurchase).purchaseNumber;
      const party =
        billType === 'farmer'
          ? (target as FarmerBill).farmerName
          : billType === 'buyer'
          ? (target as BuyerBill).buyerName
          : (target as MandiPurchase).supplierName;
      await logActivity(
        'HANDOVER',
        billType === 'farmer'
          ? 'Farmer Billing'
          : billType === 'buyer'
          ? 'Buyer Invoices'
          : 'Mandi Purchase & Export',
        `Marked ${label} (${party}) as ${newGiven ? '✓ Given (ನೀಡಲಾಗಿದೆ)' : 'Not Given'}`,
        `isGiven: ${Boolean(target.isGiven)}`,
        `isGiven: ${newGiven} by ${staffName}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/${billId}`);
    }
  };

  const batchToggleHandover = async (
    billType: 'farmer' | 'buyer' | 'mandi_purchase',
    billIds: string[],
    targetState: boolean
  ) => {
    if (billIds.length === 0) return;
    const colName =
      billType === 'farmer'
        ? 'farmer_bills'
        : billType === 'buyer'
        ? 'buyer_bills'
        : 'mandi_purchases';
    const nowIso = new Date().toISOString();
    const staffName = currentUser?.name || 'MST';
    const idSet = new Set(billIds);

    if (billType === 'farmer') {
      setAllFarmerBills((prev) => {
        const next = prev.map((b) =>
          idSet.has(b.id)
            ? { ...b, isGiven: targetState, givenAt: targetState ? nowIso : '', givenBy: targetState ? staffName : '' }
            : b
        );
        saveCachedCollection(CACHE_KEYS.farmerBills, next);
        return next;
      });
    } else if (billType === 'buyer') {
      setAllBuyerBills((prev) => {
        const next = prev.map((b) =>
          idSet.has(b.id)
            ? { ...b, isGiven: targetState, givenAt: targetState ? nowIso : '', givenBy: targetState ? staffName : '' }
            : b
        );
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });
    } else {
      setAllMandiPurchases((prev) => {
        const next = prev.map((p) =>
          idSet.has(p.id)
            ? { ...p, isGiven: targetState, givenAt: targetState ? nowIso : '', givenBy: targetState ? staffName : '' }
            : p
        );
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      billIds.forEach((id) => {
        batch.update(doc(db, colName, id), {
          isGiven: targetState,
          givenAt: targetState ? nowIso : '',
          givenBy: targetState ? staffName : '',
        });
      });
      await batch.commit();
      await logActivity(
        'HANDOVER',
        billType === 'farmer'
          ? 'Farmer Billing'
          : billType === 'buyer'
          ? 'Buyer Invoices'
          : 'Mandi Purchase & Export',
        `Batch marked ${billIds.length} ${
          billType === 'farmer'
            ? 'Farmer Receipts'
            : billType === 'buyer'
            ? 'Buyer Invoices'
            : 'Mandi Purchase Bills'
        } as ${targetState ? '✓ Given (ನೀಡಲಾಗಿದೆ)' : 'Not Given'}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/batch-handover`);
    }
  };

  const incrementBillPrintCount = async (
    billType: 'farmer' | 'buyer' | 'mandi_purchase',
    billIds: string[]
  ) => {
    if (billIds.length === 0) return;
    const colName =
      billType === 'farmer'
        ? 'farmer_bills'
        : billType === 'buyer'
        ? 'buyer_bills'
        : 'mandi_purchases';
    const nowIso = new Date().toISOString();
    const idSet = new Set(billIds);

    if (billType === 'farmer') {
      setAllFarmerBills((prev) => {
        const next = prev.map((b) =>
          idSet.has(b.id) ? { ...b, printCount: (b.printCount || 0) + 1, lastPrintedAt: nowIso } : b
        );
        saveCachedCollection(CACHE_KEYS.farmerBills, next);
        return next;
      });
    } else if (billType === 'buyer') {
      setAllBuyerBills((prev) => {
        const next = prev.map((b) =>
          idSet.has(b.id) ? { ...b, printCount: (b.printCount || 0) + 1, lastPrintedAt: nowIso } : b
        );
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });
    } else {
      setAllMandiPurchases((prev) => {
        const next = prev.map((p) =>
          idSet.has(p.id) ? { ...p, printCount: (p.printCount || 0) + 1, lastPrintedAt: nowIso } : p
        );
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      billIds.forEach((id) => {
        const existing =
          billType === 'farmer'
            ? allFarmerBills.find((b) => b.id === id)
            : billType === 'buyer'
            ? allBuyerBills.find((b) => b.id === id)
            : allMandiPurchases.find((p) => p.id === id);
        if (existing) {
          batch.update(doc(db, colName, id), {
            printCount: (existing.printCount || 0) + 1,
            lastPrintedAt: nowIso,
          });
        }
      });
      await batch.commit();
      await logActivity(
        'PRINT',
        billType === 'farmer'
          ? 'Farmer Billing'
          : billType === 'buyer'
          ? 'Buyer Invoices'
          : 'Mandi Purchase & Export',
        `Printed ${billIds.length} ${
          billType === 'farmer'
            ? 'Farmer Patti Receipt(s)'
            : billType === 'buyer'
            ? 'Buyer Invoice(s)'
            : 'Mandi Purchase Bill(s)'
        }`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `${colName}/print-count`);
    }
  };

  const batchSettleBills = async (
    billType: 'farmer' | 'buyer' | 'mandi_purchase',
    billIds: string[],
    paymentMode: 'Cash' | 'UPI' | 'NEFT',
    notes?: string
  ) => {
    if (billIds.length === 0) return;
    const nowIso = new Date().toISOString();
    const todayStr = nowIso.slice(0, 10);
    const staffName = currentUser?.name || 'MST';
    const newTxs: LedgerTransaction[] = [];

    try {
      const batch = writeBatch(db);
      let totalSettledAmount = 0;

      if (billType === 'farmer') {
        const settledBillMap = new Map<string, Partial<FarmerBill>>();
        billIds.forEach((id, idx) => {
          const fb = allFarmerBills.find((b) => b.id === id);
          if (!fb) return;
          const unpaidAmount = Math.max(0, fb.netPayable - fb.paidAmount);
          if (unpaidAmount <= 0) return;
          totalSettledAmount += unpaidAmount;

          const patch: Partial<FarmerBill> = {
            paidAmount: fb.netPayable,
            balanceAmount: 0,
            paymentStatus: 'Paid',
            paymentMode,
          };
          settledBillMap.set(fb.id, patch);
          batch.update(doc(db, 'farmer_bills', fb.id), patch);

          const txId = `TX-BATCH-FB-${Date.now()}-${idx}`;
          const tx: LedgerTransaction = {
            id: txId,
            date: todayStr,
            partyType: 'farmer',
            partyId: fb.farmerId,
            partyName: fb.farmerName,
            partyCode: fb.accountNumber,
            type: 'Farmer Payout',
            description: `Batch Settlement for Patti ${fb.billNumber} via ${paymentMode}${notes ? ` (${notes})` : ''}`,
            credit: 0,
            debit: unpaidAmount,
            paymentMode,
            referenceId: fb.id,
            seasonId: fb.seasonId,
            createdBy: staffName,
            createdAt: new Date(Date.now() + idx).toISOString(),
          };
          newTxs.push(tx);
          batch.set(doc(db, 'transactions', txId), tx);
        });

        setAllFarmerBills((prev) => {
          const next = prev.map((b) =>
            settledBillMap.has(b.id) ? { ...b, ...settledBillMap.get(b.id)! } : b
          );
          saveCachedCollection(CACHE_KEYS.farmerBills, next);
          return next;
        });
      } else if (billType === 'buyer') {
        const settledBillMap = new Map<string, Partial<BuyerBill>>();
        billIds.forEach((id, idx) => {
          const bb = allBuyerBills.find((b) => b.id === id);
          if (!bb) return;
          const unpaidDue = Math.max(0, bb.balanceDue);
          if (unpaidDue <= 0) return;
          totalSettledAmount += unpaidDue;

          const patch: Partial<BuyerBill> = {
            cashPaid: bb.netAmount,
            balanceDue: 0,
            paymentStatus: 'Paid',
            paymentMode,
          };
          settledBillMap.set(bb.id, patch);
          batch.update(doc(db, 'buyer_bills', bb.id), patch);

          const txId = `TX-BATCH-BB-${Date.now()}-${idx}`;
          const tx: LedgerTransaction = {
            id: txId,
            date: todayStr,
            partyType: 'buyer',
            partyId: bb.buyerId,
            partyName: bb.buyerName,
            partyCode: bb.buyerCode,
            type: 'Buyer Collection',
            description: `Batch Collection for Invoice ${bb.invoiceNumber} via ${paymentMode}${notes ? ` (${notes})` : ''}`,
            credit: unpaidDue,
            debit: 0,
            paymentMode,
            referenceId: bb.id,
            seasonId: bb.seasonId,
            createdBy: staffName,
            createdAt: new Date(Date.now() + idx).toISOString(),
          };
          newTxs.push(tx);
          batch.set(doc(db, 'transactions', txId), tx);
        });

        setAllBuyerBills((prev) => {
          const next = prev.map((b) =>
            settledBillMap.has(b.id) ? { ...b, ...settledBillMap.get(b.id)! } : b
          );
          saveCachedCollection(CACHE_KEYS.buyerBills, next);
          return next;
        });
      } else {
        const settledPurchaseMap = new Map<string, Partial<MandiPurchase>>();
        billIds.forEach((id, idx) => {
          const mp = allMandiPurchases.find((p) => p.id === id);
          if (!mp) return;
          const unpaidPayable = Math.max(0, mp.balancePayable);
          if (unpaidPayable <= 0) return;
          totalSettledAmount += unpaidPayable;

          const patch: Partial<MandiPurchase> = {
            paidAmount: mp.netPurchaseAmount,
            balancePayable: 0,
            paymentStatus: 'Paid',
            paymentMode,
          };
          settledPurchaseMap.set(mp.id, patch);
          batch.update(doc(db, 'mandi_purchases', mp.id), patch);

          const txId = `TX-BATCH-MP-${Date.now()}-${idx}`;
          const tx: LedgerTransaction = {
            id: txId,
            date: todayStr,
            partyType: 'buyer',
            partyId: mp.supplierBuyerId,
            partyName: mp.supplierName,
            partyCode: mp.supplierCode,
            type: 'Mandi Purchase Payout',
            description: `Batch Payout for Mandi Purchase ${mp.purchaseNumber} via ${paymentMode}${notes ? ` (${notes})` : ''}`,
            credit: 0,
            debit: unpaidPayable,
            paymentMode,
            referenceId: mp.id,
            seasonId: mp.seasonId,
            createdBy: staffName,
            createdAt: new Date(Date.now() + idx).toISOString(),
          };
          newTxs.push(tx);
          batch.set(doc(db, 'transactions', txId), tx);
        });

        setAllMandiPurchases((prev) => {
          const next = prev.map((p) =>
            settledPurchaseMap.has(p.id) ? { ...p, ...settledPurchaseMap.get(p.id)! } : p
          );
          saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
          return next;
        });
      }

      if (newTxs.length > 0) {
        setAllTransactions((prev) => {
          const next = [...prev, ...newTxs].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          saveCachedCollection(CACHE_KEYS.transactions, next);
          return next;
        });
      }

      await batch.commit();
      await logActivity(
        'PAYMENT',
        billType === 'farmer'
          ? 'Farmer Billing'
          : billType === 'buyer'
          ? 'Buyer Invoices'
          : 'Mandi Purchase & Export',
        `Batch settled ${billIds.length} ${
          billType === 'farmer'
            ? 'Farmer Bills'
            : billType === 'buyer'
            ? 'Buyer Invoices'
            : 'Mandi Purchase Bills'
        } totaling ₹${totalSettledAmount.toLocaleString('en-IN')} via ${paymentMode}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'batch-settle');
    }
  };

  // Cross-section synced recordLedgerTransaction: posts transaction and automatically settles
  // unpaid/partial bills in Bills History (FIFO oldest-first) and records exact allocations for reversal
  const recordLedgerTransaction = async (tx: LedgerTransaction) => {
    const cleaned = stripUndefined(tx);
    const fifoAllocations: { billId: string; amount: number }[] = [];
    const farmerBillUpdates = new Map<string, Partial<FarmerBill>>();
    const buyerBillUpdates = new Map<string, Partial<BuyerBill>>();
    const mandiPurchaseUpdates = new Map<string, Partial<MandiPurchase>>();

    // If this is a general Farmer Payout without a specific bill referenceId, apply FIFO to unpaid FarmerBills
    if (
      cleaned.partyType === 'farmer' &&
      cleaned.type === 'Farmer Payout' &&
      cleaned.debit > 0 &&
      !cleaned.referenceId
    ) {
      let remaining = cleaned.debit;
      const unpaidFarmerBills = [...allFarmerBills]
        .filter((b) => b.farmerId === cleaned.partyId && b.balanceAmount > 0)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      unpaidFarmerBills.forEach((b) => {
        if (remaining <= 0) return;
        const allocate = roundCurrency(Math.min(remaining, b.balanceAmount));
        if (allocate <= 0) return;
        const newPaid = roundCurrency(b.paidAmount + allocate);
        const newBal = roundCurrency(Math.max(0, b.netPayable - newPaid));
        const newStatus: FarmerBill['paymentStatus'] =
          newBal === 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
        farmerBillUpdates.set(b.id, {
          paidAmount: newPaid,
          balanceAmount: newBal,
          paymentStatus: newStatus,
        });
        fifoAllocations.push({ billId: b.id, amount: allocate });
        remaining = roundCurrency(remaining - allocate);
      });
    }

    // If this is a general Buyer Collection without a specific invoice referenceId, apply FIFO to unpaid BuyerBills
    if (
      cleaned.partyType === 'buyer' &&
      cleaned.type === 'Buyer Collection' &&
      cleaned.credit > 0 &&
      !cleaned.referenceId
    ) {
      let remaining = cleaned.credit;
      const unpaidBuyerBills = [...allBuyerBills]
        .filter((b) => b.buyerId === cleaned.partyId && b.balanceDue > 0)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      unpaidBuyerBills.forEach((b) => {
        if (remaining <= 0) return;
        const allocate = roundCurrency(Math.min(remaining, b.balanceDue));
        if (allocate <= 0) return;
        const newPaid = roundCurrency(b.cashPaid + allocate);
        const newDue = roundCurrency(Math.max(0, b.netAmount - newPaid));
        const newStatus: BuyerBill['paymentStatus'] =
          newDue === 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
        buyerBillUpdates.set(b.id, {
          cashPaid: newPaid,
          balanceDue: newDue,
          paymentStatus: newStatus,
        });
        fifoAllocations.push({ billId: b.id, amount: allocate });
        remaining = roundCurrency(remaining - allocate);
      });
    }

    // If this is a general Mandi Purchase Payout without a specific purchase referenceId, apply FIFO to unpaid MandiPurchases
    if (
      cleaned.partyType === 'buyer' &&
      cleaned.type === 'Mandi Purchase Payout' &&
      cleaned.debit > 0 &&
      !cleaned.referenceId
    ) {
      let remaining = cleaned.debit;
      const unpaidPurchases = [...allMandiPurchases]
        .filter((p) => p.supplierBuyerId === cleaned.partyId && p.balancePayable > 0)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

      unpaidPurchases.forEach((p) => {
        if (remaining <= 0) return;
        const allocate = roundCurrency(Math.min(remaining, p.balancePayable));
        if (allocate <= 0) return;
        const newPaid = roundCurrency(p.paidAmount + allocate);
        const newBal = roundCurrency(Math.max(0, p.netPurchaseAmount - newPaid));
        const newStatus: MandiPurchase['paymentStatus'] =
          newBal === 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
        mandiPurchaseUpdates.set(p.id, {
          paidAmount: newPaid,
          balancePayable: newBal,
          paymentStatus: newStatus,
        });
        fifoAllocations.push({ billId: p.id, amount: allocate });
        remaining = roundCurrency(remaining - allocate);
      });
    }

    const finalTx: LedgerTransaction = stripUndefined({
      ...cleaned,
      ...(fifoAllocations.length > 0 ? { allocations: fifoAllocations } : {}),
    });

    setAllTransactions((prev) => {
      const next = [...prev.filter((t) => t.id !== finalTx.id), finalTx].sort((a, b) =>
        a.createdAt.localeCompare(b.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    if (farmerBillUpdates.size > 0) {
      setAllFarmerBills((prev) => {
        const next = prev.map((b) =>
          farmerBillUpdates.has(b.id) ? { ...b, ...farmerBillUpdates.get(b.id)! } : b
        );
        saveCachedCollection(CACHE_KEYS.farmerBills, next);
        return next;
      });
    }

    if (buyerBillUpdates.size > 0) {
      setAllBuyerBills((prev) => {
        const next = prev.map((b) =>
          buyerBillUpdates.has(b.id) ? { ...b, ...buyerBillUpdates.get(b.id)! } : b
        );
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });
    }

    if (mandiPurchaseUpdates.size > 0) {
      setAllMandiPurchases((prev) => {
        const next = prev.map((p) =>
          mandiPurchaseUpdates.has(p.id) ? { ...p, ...mandiPurchaseUpdates.get(p.id)! } : p
        );
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'transactions', finalTx.id), finalTx);
      farmerBillUpdates.forEach((patch, billId) => {
        batch.update(doc(db, 'farmer_bills', billId), patch);
      });
      buyerBillUpdates.forEach((patch, billId) => {
        batch.update(doc(db, 'buyer_bills', billId), patch);
      });
      mandiPurchaseUpdates.forEach((patch, purchaseId) => {
        batch.update(doc(db, 'mandi_purchases', purchaseId), patch);
      });

      await batch.commit();
      await logActivity(
        'PAYMENT',
        'Party Ledgers',
        `Recorded ${finalTx.type} for ${finalTx.partyName} (${finalTx.partyCode}) — ₹${Math.max(finalTx.credit, finalTx.debit).toLocaleString('en-IN')} via ${finalTx.paymentMode}`,
        undefined,
        finalTx.description
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `transactions/${tx.id}`);
    }
  };

  // Mutual Contra Offset: Match an unpaid Buyer Dispatch Invoice (receivable) against an unpaid
  // Partner Mandi Purchase (payable) on the same unified party account without altering net ledger balance.
  const matchMutualPartyBills = async (params: {
    partyId: string;
    buyerBillId: string;
    mandiPurchaseId: string;
    amount: number;
    notes?: string;
  }) => {
    const bb = allBuyerBills.find((b) => b.id === params.buyerBillId && b.buyerId === params.partyId);
    const mp = allMandiPurchases.find((p) => p.id === params.mandiPurchaseId && p.supplierBuyerId === params.partyId);
    if (!bb || !mp) return;

    const matchAmt = roundCurrency(Math.min(params.amount, bb.balanceDue, mp.balancePayable));
    if (matchAmt <= 0) return;

    const newBbPaid = roundCurrency(bb.cashPaid + matchAmt);
    const newBbDue = roundCurrency(Math.max(0, bb.netAmount - newBbPaid));
    const newBbStatus: BuyerBill['paymentStatus'] =
      newBbDue === 0 ? 'Paid' : newBbPaid > 0 ? 'Partial' : 'Unpaid';

    const newMpPaid = roundCurrency(mp.paidAmount + matchAmt);
    const newMpBal = roundCurrency(Math.max(0, mp.netPurchaseAmount - newMpPaid));
    const newMpStatus: MandiPurchase['paymentStatus'] =
      newMpBal === 0 ? 'Paid' : newMpPaid > 0 ? 'Partial' : 'Unpaid';

    const nowIso = new Date().toISOString();
    const contraTx: LedgerTransaction = stripUndefined({
      id: `TX-CONTRA-${Date.now()}`,
      date: nowIso.slice(0, 10),
      partyType: 'buyer',
      partyId: bb.buyerId,
      partyName: bb.buyerName,
      partyCode: bb.buyerCode,
      type: 'Adjustment',
      description:
        params.notes?.trim() ||
        `Contra Offset: Matched Invoice ${bb.invoiceNumber} against Mandi Purchase ${mp.purchaseNumber} (₹${matchAmt.toLocaleString('en-IN')})`,
      credit: matchAmt,
      debit: matchAmt,
      paymentMode: 'Contra',
      referenceId: `${bb.id}|${mp.id}`,
      allocations: [
        { billId: bb.id, amount: matchAmt },
        { billId: mp.id, amount: matchAmt },
      ],
      seasonId: bb.seasonId || mp.seasonId,
      createdBy: currentUser?.name || 'MST',
      createdAt: nowIso,
    });

    const bbPatch: Partial<BuyerBill> = {
      cashPaid: newBbPaid,
      balanceDue: newBbDue,
      paymentStatus: newBbStatus,
    };
    const mpPatch: Partial<MandiPurchase> = {
      paidAmount: newMpPaid,
      balancePayable: newMpBal,
      paymentStatus: newMpStatus,
    };

    setAllBuyerBills((prev) => {
      const next = prev.map((b) => (b.id === bb.id ? { ...b, ...bbPatch } : b));
      saveCachedCollection(CACHE_KEYS.buyerBills, next);
      return next;
    });
    setAllMandiPurchases((prev) => {
      const next = prev.map((p) => (p.id === mp.id ? { ...p, ...mpPatch } : p));
      saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
      return next;
    });
    setAllTransactions((prev) => {
      const next = [...prev, contraTx].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'transactions', contraTx.id), contraTx);
      batch.update(doc(db, 'buyer_bills', bb.id), bbPatch);
      batch.update(doc(db, 'mandi_purchases', mp.id), mpPatch);
      await batch.commit();
      await logActivity(
        'PAYMENT',
        'Party Ledgers',
        `Contra Matched ${bb.invoiceNumber} ↔ ${mp.purchaseNumber} for ${bb.buyerName} (${bb.buyerCode}) — ₹${matchAmt.toLocaleString('en-IN')}`,
        undefined,
        contraTx.description
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `transactions/${contraTx.id}`);
    }
  };

  // Bidirectional sync when deleting a Ledger Transaction from Party Ledgers
  const deleteLedgerTransaction = async (txId: string) => {
    const targetTx = allTransactions.find((t) => t.id === txId);
    if (!targetTx) return;

    // 1. If deleting a Farmer Patti credit transaction, cascade-delete the Farmer Bill
    if (targetTx.type === 'Crop Credit (Patti)') {
      const billId =
        targetTx.referenceId ||
        (targetTx.id.startsWith('TX-FB-') ? targetTx.id.replace('TX-FB-', '') : '');
      if (billId && allFarmerBills.some((b) => b.id === billId)) {
        await deleteFarmerBill(billId);
        return;
      }
    }

    // 2. If deleting a Buyer Dispatch Invoice debit transaction, cascade-delete the Buyer Invoice
    if (targetTx.type === 'Dispatch Invoice') {
      const billId =
        targetTx.referenceId ||
        (targetTx.id.startsWith('TX-BB-') ? targetTx.id.replace('TX-BB-', '') : '');
      if (billId && allBuyerBills.some((b) => b.id === billId)) {
        await deleteBuyerBill(billId);
        return;
      }
      const expId =
        targetTx.referenceId ||
        (targetTx.id.startsWith('TX-EXP-') ? targetTx.id.replace('TX-EXP-', '') : '');
      const linkedExport = expId ? allOwnVehicleExports.find((ex) => ex.id === expId) : undefined;
      if (linkedExport) {
        const colTxId = `TX-EXPCOL-${linkedExport.id}`;
        setAllTransactions((prev) => {
          const next = prev.filter((t) => t.id !== txId && t.id !== colTxId);
          saveCachedCollection(CACHE_KEYS.transactions, next);
          return next;
        });
        setAllOwnVehicleExports((prev) => {
          const next = prev.map((ex) =>
            ex.id === linkedExport.id ? { ...ex, postToExportBuyerLedger: false } : ex
          );
          saveCachedCollection(CACHE_KEYS.ownVehicleExports, next);
          return next;
        });
        try {
          const batch = writeBatch(db);
          batch.delete(doc(db, 'transactions', txId));
          batch.delete(doc(db, 'transactions', colTxId));
          batch.update(doc(db, 'own_vehicle_exports', linkedExport.id), {
            postToExportBuyerLedger: false,
          });
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `transactions/${txId}`);
        }
        return;
      }
    }

    // 2b. If deleting a Mandi Purchase credit transaction, cascade-delete the Mandi Purchase
    if (targetTx.type === 'Mandi Purchase') {
      const purchaseId =
        targetTx.referenceId ||
        (targetTx.id.startsWith('TX-MP-') ? targetTx.id.replace('TX-MP-', '') : '');
      if (purchaseId && allMandiPurchases.some((p) => p.id === purchaseId)) {
        await deleteMandiPurchase(purchaseId);
        return;
      }
    }

    // Remove the transaction optimistically
    setAllTransactions((prev) => {
      const next = prev.filter((t) => t.id !== txId);
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'transactions', txId));

      // 3. Revert direct or FIFO-allocated Farmer Payouts across affected Farmer Bills
      if (targetTx.type === 'Farmer Payout') {
        const reversalMap = new Map<string, number>();
        if (targetTx.referenceId) {
          reversalMap.set(targetTx.referenceId, targetTx.debit);
        }
        if (targetTx.allocations && targetTx.allocations.length > 0) {
          targetTx.allocations.forEach((a) => {
            reversalMap.set(a.billId, roundCurrency((reversalMap.get(a.billId) || 0) + a.amount));
          });
        }

        const fbRevertPatches = new Map<string, Partial<FarmerBill>>();
        reversalMap.forEach((revAmt, billId) => {
          const fb = allFarmerBills.find((b) => b.id === billId);
          if (!fb) return;
          const newPaid = roundCurrency(Math.max(0, fb.paidAmount - revAmt));
          const newBal = roundCurrency(Math.max(0, fb.netPayable - newPaid));
          const newStatus: FarmerBill['paymentStatus'] =
            newBal === 0 && fb.netPayable > 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
          const patch: Partial<FarmerBill> = {
            paidAmount: newPaid,
            balanceAmount: newBal,
            paymentStatus: newStatus,
          };
          fbRevertPatches.set(fb.id, patch);
          batch.update(doc(db, 'farmer_bills', fb.id), patch);
        });

        if (fbRevertPatches.size > 0) {
          setAllFarmerBills((prev) => {
            const next = prev.map((b) =>
              fbRevertPatches.has(b.id) ? { ...b, ...fbRevertPatches.get(b.id)! } : b
            );
            saveCachedCollection(CACHE_KEYS.farmerBills, next);
            return next;
          });
        }
      }

      // 4. Revert direct or FIFO-allocated Buyer Collections across affected Buyer Invoices
      if (targetTx.type === 'Buyer Collection') {
        const reversalMap = new Map<string, number>();
        if (targetTx.referenceId) {
          reversalMap.set(targetTx.referenceId, targetTx.credit);
        }
        if (targetTx.allocations && targetTx.allocations.length > 0) {
          targetTx.allocations.forEach((a) => {
            reversalMap.set(a.billId, roundCurrency((reversalMap.get(a.billId) || 0) + a.amount));
          });
        }

        const bbRevertPatches = new Map<string, Partial<BuyerBill>>();
        reversalMap.forEach((revAmt, billId) => {
          const bb = allBuyerBills.find((b) => b.id === billId);
          if (!bb) return;
          const newPaid = roundCurrency(Math.max(0, bb.cashPaid - revAmt));
          const newDue = roundCurrency(Math.max(0, bb.netAmount - newPaid));
          const newStatus: BuyerBill['paymentStatus'] =
            newDue === 0 && bb.netAmount > 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
          const patch: Partial<BuyerBill> = {
            cashPaid: newPaid,
            balanceDue: newDue,
            paymentStatus: newStatus,
          };
          bbRevertPatches.set(bb.id, patch);
          batch.update(doc(db, 'buyer_bills', bb.id), patch);
        });

        if (bbRevertPatches.size > 0) {
          setAllBuyerBills((prev) => {
            const next = prev.map((b) =>
              bbRevertPatches.has(b.id) ? { ...b, ...bbRevertPatches.get(b.id)! } : b
            );
            saveCachedCollection(CACHE_KEYS.buyerBills, next);
            return next;
          });
        }
      }

      // 4b. Revert direct or FIFO-allocated Mandi Purchase Payouts across affected Mandi Purchases
      if (targetTx.type === 'Mandi Purchase Payout') {
        const reversalMap = new Map<string, number>();
        if (targetTx.referenceId) {
          reversalMap.set(targetTx.referenceId, targetTx.debit);
        }
        if (targetTx.allocations && targetTx.allocations.length > 0) {
          targetTx.allocations.forEach((a) => {
            reversalMap.set(a.billId, roundCurrency((reversalMap.get(a.billId) || 0) + a.amount));
          });
        }

        const mpRevertPatches = new Map<string, Partial<MandiPurchase>>();
        reversalMap.forEach((revAmt, purchaseId) => {
          const mp = allMandiPurchases.find((p) => p.id === purchaseId);
          if (!mp) return;
          const newPaid = roundCurrency(Math.max(0, mp.paidAmount - revAmt));
          const newBal = roundCurrency(Math.max(0, mp.netPurchaseAmount - newPaid));
          const newStatus: MandiPurchase['paymentStatus'] =
            newBal === 0 && mp.netPurchaseAmount > 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
          const patch: Partial<MandiPurchase> = {
            paidAmount: newPaid,
            balancePayable: newBal,
            paymentStatus: newStatus,
          };
          mpRevertPatches.set(mp.id, patch);
          batch.update(doc(db, 'mandi_purchases', mp.id), patch);
        });

        if (mpRevertPatches.size > 0) {
          setAllMandiPurchases((prev) => {
            const next = prev.map((p) =>
              mpRevertPatches.has(p.id) ? { ...p, ...mpRevertPatches.get(p.id)! } : p
            );
            saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
            return next;
          });
        }
      }

      // 4c. Revert Contra Mutual Bill Offsets across matched Buyer Invoice & Mandi Purchase
      if (
        targetTx.partyType === 'buyer' &&
        targetTx.type === 'Adjustment' &&
        targetTx.paymentMode === 'Contra' &&
        targetTx.allocations &&
        targetTx.allocations.length > 0
      ) {
        const bbPatches = new Map<string, Partial<BuyerBill>>();
        const mpPatches = new Map<string, Partial<MandiPurchase>>();

        targetTx.allocations.forEach((alloc) => {
          const bb = allBuyerBills.find((b) => b.id === alloc.billId);
          if (bb) {
            const newPaid = roundCurrency(Math.max(0, bb.cashPaid - alloc.amount));
            const newDue = roundCurrency(Math.max(0, bb.netAmount - newPaid));
            const newStatus: BuyerBill['paymentStatus'] =
              newDue === 0 && bb.netAmount > 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
            const patch: Partial<BuyerBill> = {
              cashPaid: newPaid,
              balanceDue: newDue,
              paymentStatus: newStatus,
            };
            bbPatches.set(bb.id, patch);
            batch.update(doc(db, 'buyer_bills', bb.id), patch);
          }

          const mp = allMandiPurchases.find((p) => p.id === alloc.billId);
          if (mp) {
            const newPaid = roundCurrency(Math.max(0, mp.paidAmount - alloc.amount));
            const newBal = roundCurrency(Math.max(0, mp.netPurchaseAmount - newPaid));
            const newStatus: MandiPurchase['paymentStatus'] =
              newBal === 0 && mp.netPurchaseAmount > 0 ? 'Paid' : newPaid > 0 ? 'Partial' : 'Unpaid';
            const patch: Partial<MandiPurchase> = {
              paidAmount: newPaid,
              balancePayable: newBal,
              paymentStatus: newStatus,
            };
            mpPatches.set(mp.id, patch);
            batch.update(doc(db, 'mandi_purchases', mp.id), patch);
          }
        });

        if (bbPatches.size > 0) {
          setAllBuyerBills((prev) => {
            const next = prev.map((b) => (bbPatches.has(b.id) ? { ...b, ...bbPatches.get(b.id)! } : b));
            saveCachedCollection(CACHE_KEYS.buyerBills, next);
            return next;
          });
        }
        if (mpPatches.size > 0) {
          setAllMandiPurchases((prev) => {
            const next = prev.map((p) => (mpPatches.has(p.id) ? { ...p, ...mpPatches.get(p.id)! } : p));
            saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
            return next;
          });
        }
      }

      // 5. If deleting Old Balance or Harvest Advance, reset the field on the Farmer record
      if (targetTx.partyType === 'farmer' && targetTx.type === 'Old Balance') {
        batch.update(doc(db, 'farmers', targetTx.partyId), {
          oldBalance: 0,
          updatedAt: new Date().toISOString(),
        });
        setAllFarmers((prev) => {
          const next = prev.map((f) => (f.id === targetTx.partyId ? { ...f, oldBalance: 0 } : f));
          saveCachedCollection(CACHE_KEYS.farmers, next);
          return next;
        });
      }

      if (targetTx.partyType === 'farmer' && targetTx.type === 'Harvest Advance') {
        batch.update(doc(db, 'farmers', targetTx.partyId), {
          advanceGiven: 0,
          updatedAt: new Date().toISOString(),
        });
        setAllFarmers((prev) => {
          const next = prev.map((f) => (f.id === targetTx.partyId ? { ...f, advanceGiven: 0 } : f));
          saveCachedCollection(CACHE_KEYS.farmers, next);
          return next;
        });
      }

      // 6. If deleting Buyer Opening Advance Deposit, reset openingDeposit on the Buyer record
      if (
        targetTx.partyType === 'buyer' &&
        targetTx.type === 'Advance Deposit' &&
        (targetTx.id.startsWith('TX-BOPEN-') || targetTx.id === 'TX-B1-1' || targetTx.id === 'TX-B3-1')
      ) {
        batch.update(doc(db, 'buyers', targetTx.partyId), {
          openingDeposit: 0,
          updatedAt: new Date().toISOString(),
        });
        setAllBuyers((prev) => {
          const next = prev.map((b) =>
            b.id === targetTx.partyId ? { ...b, openingDeposit: 0 } : b
          );
          saveCachedCollection(CACHE_KEYS.buyers, next);
          return next;
        });
      }

      await batch.commit();
      await logActivity(
        'DELETE',
        'Party Ledgers',
        `Deleted Ledger Entry (${targetTx.type}) for ${targetTx.partyName} — ₹${Math.max(targetTx.credit, targetTx.debit).toLocaleString('en-IN')}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `transactions/${txId}`);
    }
  };

  const updateFarmerOldBalances = async (
    farmerId: string,
    oldBalance: number,
    advanceGiven: number,
    notes?: string
  ) => {
    const farmer = allFarmers.find((f) => f.id === farmerId);
    if (!farmer) return;

    const beforeStr = `Old Balance: ₹${farmer.oldBalance} | Advance: ₹${farmer.advanceGiven}`;
    const afterStr = `Old Balance: ₹${oldBalance} | Advance: ₹${advanceGiven}`;
    const oldBalTxId = `TX-${farmerId.replace('FARMER-', 'F')}-1`;
    const advTxId = `TX-${farmerId.replace('FARMER-', 'F')}-2`;

    const oldBalTx: LedgerTransaction = {
      id: oldBalTxId,
      date: '2026-03-10',
      partyType: 'farmer',
      partyId: farmer.id,
      partyName: farmer.name,
      partyCode: farmer.accountNumber,
      type: 'Old Balance',
      description: 'Carried-over Previous Season Balance Due',
      credit: 0,
      debit: Math.max(0, Number(oldBalance) || 0),
      paymentMode: 'Opening',
      seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
      createdBy: currentUser?.name || 'MST',
      createdAt: '2026-03-10T08:00:00.000Z',
    };

    const advTx: LedgerTransaction = {
      id: advTxId,
      date: '2026-04-01',
      partyType: 'farmer',
      partyId: farmer.id,
      partyName: farmer.name,
      partyCode: farmer.accountNumber,
      type: 'Harvest Advance',
      description: 'Initial Season Harvest Advance',
      credit: 0,
      debit: Math.max(0, Number(advanceGiven) || 0),
      paymentMode: 'Cash',
      seasonId: selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId,
      createdBy: currentUser?.name || 'MST',
      createdAt: '2026-04-01T09:00:00.000Z',
    };

    setAllFarmers((prev) => {
      const next = prev.map((f) =>
        f.id === farmerId
          ? {
              ...f,
              oldBalance,
              advanceGiven,
              ...(notes !== undefined ? { notes } : {}),
              updatedAt: new Date().toISOString(),
            }
          : f
      );
      saveCachedCollection(CACHE_KEYS.farmers, next);
      return next;
    });

    setAllTransactions((prev) => {
      let next = prev.filter((t) => t.id !== oldBalTxId && t.id !== advTxId);
      if (oldBalTx.debit > 0) next.push(oldBalTx);
      if (advTx.debit > 0) next.push(advTx);
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'farmers', farmerId), {
        oldBalance,
        advanceGiven,
        ...(notes !== undefined ? { notes } : {}),
        updatedAt: new Date().toISOString(),
      });

      if (oldBalTx.debit > 0) {
        batch.set(doc(db, 'transactions', oldBalTxId), oldBalTx);
      } else {
        batch.delete(doc(db, 'transactions', oldBalTxId));
      }

      if (advTx.debit > 0) {
        batch.set(doc(db, 'transactions', advTxId), advTx);
      } else {
        batch.delete(doc(db, 'transactions', advTxId));
      }

      await batch.commit();
      await logActivity(
        'UPDATE',
        'Old Balances',
        `Updated Old Balance & Harvest Advance for ${farmer.name} (${farmer.accountNumber})`,
        beforeStr,
        afterStr
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `farmers/${farmerId}`);
    }
  };

  const batchUpdateFarmerOldBalances = async (
    updates: { farmerId: string; oldBalance: number; advanceGiven: number; notes?: string }[]
  ) => {
    if (updates.length === 0) return;

    const seasonToUse = selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId;
    const staffName = currentUser?.name || 'MST';
    const nowIso = new Date().toISOString();

    const updateMap = new Map(updates.map((u) => [u.farmerId, u]));

    const updatedFarmers = allFarmers.map((f) => {
      const u = updateMap.get(f.id);
      if (!u) return f;
      return {
        ...f,
        oldBalance: u.oldBalance,
        advanceGiven: u.advanceGiven,
        ...(u.notes !== undefined ? { notes: u.notes } : {}),
        updatedAt: nowIso,
      };
    });

    const txMap = new Map<string, LedgerTransaction>();
    const deleteTxIds = new Set<string>();

    updates.forEach((u) => {
      const f = allFarmers.find((item) => item.id === u.farmerId);
      if (!f) return;
      const oldBalTxId = `TX-${u.farmerId.replace('FARMER-', 'F')}-1`;
      const advTxId = `TX-${u.farmerId.replace('FARMER-', 'F')}-2`;

      if (u.oldBalance > 0) {
        txMap.set(oldBalTxId, {
          id: oldBalTxId,
          date: '2026-03-10',
          partyType: 'farmer',
          partyId: f.id,
          partyName: f.name,
          partyCode: f.accountNumber,
          type: 'Old Balance',
          description: 'Carried-over Previous Season Balance Due',
          credit: 0,
          debit: u.oldBalance,
          paymentMode: 'Opening',
          seasonId: seasonToUse,
          createdBy: staffName,
          createdAt: '2026-03-10T08:00:00.000Z',
        });
      } else {
        deleteTxIds.add(oldBalTxId);
      }

      if (u.advanceGiven > 0) {
        txMap.set(advTxId, {
          id: advTxId,
          date: '2026-04-01',
          partyType: 'farmer',
          partyId: f.id,
          partyName: f.name,
          partyCode: f.accountNumber,
          type: 'Harvest Advance',
          description: 'Initial Season Harvest Advance',
          credit: 0,
          debit: u.advanceGiven,
          paymentMode: 'Cash',
          seasonId: seasonToUse,
          createdBy: staffName,
          createdAt: '2026-04-01T09:00:00.000Z',
        });
      } else {
        deleteTxIds.add(advTxId);
      }
    });

    setAllFarmers(updatedFarmers);
    saveCachedCollection(CACHE_KEYS.farmers, updatedFarmers);

    setAllTransactions((prev) => {
      let next = prev.filter((t) => !deleteTxIds.has(t.id) && !txMap.has(t.id));
      txMap.forEach((tx) => next.push(tx));
      next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      saveCachedCollection(CACHE_KEYS.transactions, next);
      return next;
    });

    try {
      const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];

      updates.forEach((u) => {
        ops.push((b) =>
          b.update(doc(db, 'farmers', u.farmerId), {
            oldBalance: u.oldBalance,
            advanceGiven: u.advanceGiven,
            ...(u.notes !== undefined ? { notes: u.notes } : {}),
            updatedAt: nowIso,
          })
        );
      });

      txMap.forEach((tx) => {
        ops.push((b) => b.set(doc(db, 'transactions', tx.id), tx));
      });

      deleteTxIds.forEach((id) => {
        ops.push((b) => b.delete(doc(db, 'transactions', id)));
      });

      const CHUNK_SIZE = 400;
      for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
        const chunk = ops.slice(i, i + CHUNK_SIZE);
        const batch = writeBatch(db);
        chunk.forEach((op) => op(batch));
        await batch.commit();
      }

      await logActivity(
        'UPDATE',
        'Old Balances',
        `Batch synchronized ${updates.length} farmer old balances & harvest advances with Party Ledgers`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'farmers/batch-old-balances');
    }
  };

  const saveSeason = async (season: Season) => {
    if (!isSuperAdmin) return;
    const cleanSeason: Season = stripUndefined({
      ...season,
      endDate: season.endDate || '',
    });
    setSeasons((prev) => {
      const next = [cleanSeason, ...prev.filter((s) => s.id !== cleanSeason.id)].sort(
        (a, b) => b.year - a.year || b.createdAt.localeCompare(a.createdAt)
      );
      saveCachedCollection(CACHE_KEYS.seasons, next);
      return next;
    });
    try {
      await setDoc(doc(db, 'seasons', cleanSeason.id), cleanSeason);
      await logActivity('CREATE', 'Seasons & Rates', `Created / Updated Harvest Season: ${cleanSeason.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `seasons/${cleanSeason.id}`);
    }
  };

  const endSeason = async (seasonId: string, customEndDate?: string) => {
    if (!isSuperAdmin) return;
    const target = seasons.find((s) => s.id === seasonId);
    if (!target) return;
    const endDateVal = customEndDate || new Date().toISOString().split('T')[0];
    const endedAtVal = new Date().toISOString();

    setSeasons((prev) => {
      const next = prev.map((s) =>
        s.id === seasonId
          ? { ...s, endDate: endDateVal, endedAt: endedAtVal, isActive: false, isArchived: true }
          : s
      );
      saveCachedCollection(CACHE_KEYS.seasons, next);
      return next;
    });

    try {
      await updateDoc(doc(db, 'seasons', seasonId), {
        endDate: endDateVal,
        endedAt: endedAtVal,
        isActive: false,
        isArchived: true,
      });
      await logActivity(
        'UPDATE',
        'Seasons & Rates',
        `Ended Harvest Season "${target.name}" on ${endDateVal}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `seasons/${seasonId}`);
    }
  };

  const toggleArchiveSeason = async (seasonId: string) => {
    if (!isSuperAdmin) return;
    const target = seasons.find((s) => s.id === seasonId);
    if (!target) return;
    const nextArchived = !target.isArchived;
    const nextActive = nextArchived ? false : true;
    const patch: Partial<Season> = nextArchived
      ? {
          isArchived: true,
          isActive: false,
          ...(!target.endDate ? { endDate: new Date().toISOString().split('T')[0] } : {}),
        }
      : {
          isArchived: false,
          isActive: true,
          endDate: '',
          endedAt: '',
        };

    setSeasons((prev) => {
      const next = prev.map((s) => (s.id === seasonId ? { ...s, ...patch } : s));
      saveCachedCollection(CACHE_KEYS.seasons, next);
      return next;
    });

    try {
      await updateDoc(doc(db, 'seasons', seasonId), patch);
      await logActivity(
        'UPDATE',
        'Seasons & Rates',
        `${nextArchived ? 'Archived' : 'Reopened'} Season: ${target.name}`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `seasons/${seasonId}`);
    }
  };

  const saveRate = async (rate: MangoVarietyInfo) => {
    try {
      await setDoc(doc(db, 'rates', rate.id), rate);
      await logActivity(
        'UPDATE',
        'Seasons & Rates',
        `Updated Mandi Rate for ${rate.variety} to ₹${rate.ratePerKg}/kg`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `rates/${rate.id}`);
    }
  };

  // Relational Integrity & Financial Ledger Reconciliation Engine
  const reconcileAndRepairLedger = async (): Promise<{
    repairedCount: number;
    summary: string;
  }> => {
    if (!isSuperAdmin) {
      return {
        repairedCount: 0,
        summary: 'Access Denied: Only Senior Admin (mstraders2011) can run ledger reconciliation.',
      };
    }
    const ops: Array<(b: ReturnType<typeof writeBatch>) => void> = [];
    let repairedCount = 0;
    const staffName = currentUser?.name || 'MST';
    const seasonFallback = selectedSeasonId === 'ALL' ? 'SEASON-2026' : selectedSeasonId;

    const farmerBillMap = new Map(allFarmerBills.map((b) => [b.id, b]));
    const buyerBillMap = new Map(allBuyerBills.map((b) => [b.id, b]));
    const farmerMap = new Map(allFarmers.map((f) => [f.id, f]));
    const buyerMap = new Map(allBuyers.map((b) => [b.id, b]));

    const txUpdates = new Map<string, LedgerTransaction>();
    const txDeletes = new Set<string>();
    const fbPatches = new Map<string, Partial<FarmerBill>>();
    const bbPatches = new Map<string, Partial<BuyerBill>>();
    const lotPatches = new Map<string, Partial<InwardLot>>();
    const tollPatches = new Map<string, Partial<TollEntry>>();

    // 1. Reconcile Farmer Bills <-> Ledger Crop Credit & Arithmetic Balance
    allFarmerBills.forEach((fb) => {
      const expectedBal = roundCurrency(Math.max(0, fb.netPayable - fb.paidAmount));
      const expectedStatus: FarmerBill['paymentStatus'] =
        expectedBal === 0 && fb.netPayable > 0
          ? 'Paid'
          : fb.paidAmount > 0
          ? 'Partial'
          : 'Unpaid';
      if (Math.abs(fb.balanceAmount - expectedBal) > 0.5 || fb.paymentStatus !== expectedStatus) {
        fbPatches.set(fb.id, {
          balanceAmount: expectedBal,
          paymentStatus: expectedStatus,
        });
      }

      const creditTxId = `TX-FB-${fb.id}`;
      const existingCreditTx = allTransactions.find(
        (t) =>
          t.id === creditTxId ||
          (t.partyType === 'farmer' && t.type === 'Crop Credit (Patti)' && t.referenceId === fb.id)
      );
      if (!existingCreditTx || Math.abs(existingCreditTx.credit - fb.netPayable) > 0.5) {
        const repairedTx: LedgerTransaction = stripUndefined({
          id: existingCreditTx?.id || creditTxId,
          date: fb.date,
          partyType: 'farmer',
          partyId: fb.farmerId,
          partyName: fb.farmerName,
          partyCode: fb.accountNumber,
          type: 'Crop Credit (Patti)',
          description: `Farmer Patti ${fb.billNumber} (${fb.totalWeightKg} KG — ${fb.items.map((i) => i.variety).join(', ')})`,
          credit: roundCurrency(fb.netPayable),
          debit: 0,
          paymentMode: 'Bill',
          referenceId: fb.id,
          seasonId: fb.seasonId || seasonFallback,
          createdBy: fb.createdBy || staffName,
          createdAt: fb.createdAt,
        });
        txUpdates.set(repairedTx.id, repairedTx);
        ops.push((b) => b.set(doc(db, 'transactions', repairedTx.id), repairedTx));
        repairedCount += 1;
      }
    });

    // 2. Reconcile Buyer Bills <-> Ledger Dispatch Invoice & Arithmetic Due
    allBuyerBills.forEach((bb) => {
      const expectedDue = roundCurrency(Math.max(0, bb.netAmount - bb.cashPaid));
      const expectedStatus: BuyerBill['paymentStatus'] =
        expectedDue === 0 && bb.netAmount > 0
          ? 'Paid'
          : bb.cashPaid > 0
          ? 'Partial'
          : 'Unpaid';
      if (Math.abs(bb.balanceDue - expectedDue) > 0.5 || bb.paymentStatus !== expectedStatus) {
        bbPatches.set(bb.id, {
          balanceDue: expectedDue,
          paymentStatus: expectedStatus,
        });
      }

      const invTxId = `TX-BB-${bb.id}`;
      const existingInvTx = allTransactions.find(
        (t) =>
          t.id === invTxId ||
          (t.partyType === 'buyer' && t.type === 'Dispatch Invoice' && t.referenceId === bb.id)
      );
      if (!existingInvTx || Math.abs(existingInvTx.debit - bb.netAmount) > 0.5) {
        const repairedTx: LedgerTransaction = stripUndefined({
          id: existingInvTx?.id || invTxId,
          date: bb.date,
          partyType: 'buyer',
          partyId: bb.buyerId,
          partyName: bb.buyerName,
          partyCode: bb.buyerCode,
          type: 'Dispatch Invoice',
          description: `Invoice ${bb.invoiceNumber} (${bb.totalBoxes} Boxes / ${bb.totalWeightKg} KG | Lorry: ${bb.vehicleNumber || 'N/A'})`,
          credit: 0,
          debit: roundCurrency(bb.netAmount),
          paymentMode: 'Invoice',
          referenceId: bb.id,
          seasonId: bb.seasonId || seasonFallback,
          createdBy: bb.createdBy || staffName,
          createdAt: bb.createdAt,
        });
        txUpdates.set(repairedTx.id, repairedTx);
        ops.push((b) => b.set(doc(db, 'transactions', repairedTx.id), repairedTx));
        repairedCount += 1;
      }
    });

    // 3. Reconcile Farmer Opening Old Balance & Harvest Advance
    allFarmers.forEach((f) => {
      const oldBalTxId = `TX-${f.id.replace('FARMER-', 'F')}-1`;
      const advTxId = `TX-${f.id.replace('FARMER-', 'F')}-2`;

      if (f.oldBalance > 0) {
        const hasOldBal = allTransactions.some(
          (t) =>
            t.partyType === 'farmer' &&
            t.partyId === f.id &&
            t.type === 'Old Balance' &&
            Math.abs(t.debit - f.oldBalance) <= 0.5
        );
        if (!hasOldBal) {
          const tx: LedgerTransaction = {
            id: oldBalTxId,
            date: '2026-03-10',
            partyType: 'farmer',
            partyId: f.id,
            partyName: f.name,
            partyCode: f.accountNumber,
            type: 'Old Balance',
            description: 'Carried-over Previous Season Balance Due',
            credit: 0,
            debit: roundCurrency(f.oldBalance),
            paymentMode: 'Opening',
            seasonId: f.seasonId || seasonFallback,
            createdBy: staffName,
            createdAt: '2026-03-10T08:00:00.000Z',
          };
          txUpdates.set(oldBalTxId, tx);
          ops.push((b) => b.set(doc(db, 'transactions', oldBalTxId), tx));
          repairedCount += 1;
        }
      }

      if (f.advanceGiven > 0) {
        const hasAdv = allTransactions.some(
          (t) =>
            t.partyType === 'farmer' &&
            t.partyId === f.id &&
            t.type === 'Harvest Advance' &&
            Math.abs(t.debit - f.advanceGiven) <= 0.5
        );
        if (!hasAdv) {
          const tx: LedgerTransaction = {
            id: advTxId,
            date: '2026-04-01',
            partyType: 'farmer',
            partyId: f.id,
            partyName: f.name,
            partyCode: f.accountNumber,
            type: 'Harvest Advance',
            description: 'Initial Season Harvest Advance',
            credit: 0,
            debit: roundCurrency(f.advanceGiven),
            paymentMode: 'Cash',
            seasonId: f.seasonId || seasonFallback,
            createdBy: staffName,
            createdAt: '2026-04-01T09:00:00.000Z',
          };
          txUpdates.set(advTxId, tx);
          ops.push((b) => b.set(doc(db, 'transactions', advTxId), tx));
          repairedCount += 1;
        }
      }
    });

    // 4. Reconcile Buyer Opening Deposit
    allBuyers.forEach((b) => {
      if (b.openingDeposit > 0) {
        const hasDep = allTransactions.some(
          (t) =>
            t.partyType === 'buyer' &&
            t.partyId === b.id &&
            t.type === 'Advance Deposit' &&
            Math.abs(t.credit - b.openingDeposit) <= 0.5
        );
        if (!hasDep) {
          const openDepTxId = `TX-BOPEN-${b.id}`;
          const tx: LedgerTransaction = {
            id: openDepTxId,
            date: b.createdAt ? b.createdAt.slice(0, 10) : '2026-04-01',
            partyType: 'buyer',
            partyId: b.id,
            partyName: b.name,
            partyCode: b.buyerCode,
            type: 'Advance Deposit',
            description: 'Opening Advance Deposit on Buyer Account',
            credit: roundCurrency(b.openingDeposit),
            debit: 0,
            paymentMode: 'Cash',
            seasonId: b.seasonId || seasonFallback,
            createdBy: staffName,
            createdAt: b.createdAt || '2026-04-01T10:00:00.000Z',
          };
          txUpdates.set(openDepTxId, tx);
          ops.push((batch) => batch.set(doc(db, 'transactions', openDepTxId), tx));
          repairedCount += 1;
        }
      }
    });

    const lotMap = new Map(allInwardLots.map((l) => [l.id, l]));
    const tollMap = new Map(allTollEntries.map((t) => [t.id, t]));

    // 5. Repair stale & bidirectional InwardLot <-> FarmerBill and TollEntry <-> Bill foreign keys
    allInwardLots.forEach((lot) => {
      const patch: Partial<InwardLot> = {};
      if (lot.status === 'Billed' && lot.linkedBillId && !farmerBillMap.has(lot.linkedBillId)) {
        const claimingBill = allFarmerBills.find((fb) => fb.linkedLotIds?.includes(lot.id));
        if (claimingBill) {
          patch.linkedBillId = claimingBill.id;
        } else {
          patch.status = 'Arrived';
          patch.linkedBillId = '';
        }
      }
      const masterFarmer = farmerMap.get(lot.farmerId);
      if (
        masterFarmer &&
        (lot.farmerName !== masterFarmer.name ||
          lot.accountNumber !== masterFarmer.accountNumber ||
          lot.village !== masterFarmer.village ||
          lot.mobile !== masterFarmer.mobile)
      ) {
        patch.farmerName = masterFarmer.name;
        patch.accountNumber = masterFarmer.accountNumber;
        patch.village = masterFarmer.village;
        patch.mobile = masterFarmer.mobile;
      }
      if (Object.keys(patch).length > 0) {
        lotPatches.set(lot.id, patch);
      }
    });

    allFarmerBills.forEach((fb) => {
      (fb.linkedLotIds || []).forEach((lotId) => {
        const lot = lotMap.get(lotId);
        if (lot && (lot.status !== 'Billed' || lot.linkedBillId !== fb.id)) {
          const existing = lotPatches.get(lot.id) || {};
          lotPatches.set(lot.id, { ...existing, status: 'Billed', linkedBillId: fb.id });
        }
      });
      (fb.linkedTollIds || []).forEach((tollId) => {
        const toll = tollMap.get(tollId);
        if (toll && (!toll.farmerBilled || toll.linkedFarmerBillId !== fb.id)) {
          const existing = tollPatches.get(toll.id) || {};
          tollPatches.set(toll.id, {
            ...existing,
            farmerBilled: true,
            linkedFarmerBillId: fb.id,
          });
        }
      });
      const masterFarmer = farmerMap.get(fb.farmerId);
      if (
        masterFarmer &&
        (fb.farmerName !== masterFarmer.name ||
          fb.accountNumber !== masterFarmer.accountNumber ||
          fb.village !== masterFarmer.village ||
          fb.mobile !== masterFarmer.mobile)
      ) {
        const existing = fbPatches.get(fb.id) || {};
        const partyPatch: Partial<FarmerBill> = {
          ...existing,
          farmerName: masterFarmer.name,
          accountNumber: masterFarmer.accountNumber,
          village: masterFarmer.village,
          mobile: masterFarmer.mobile,
        };
        fbPatches.set(fb.id, partyPatch);
      }
    });

    allBuyerBills.forEach((bb) => {
      (bb.linkedTollIds || []).forEach((tollId) => {
        const toll = tollMap.get(tollId);
        if (toll && (!toll.buyerBilled || toll.linkedBuyerBillId !== bb.id)) {
          const existing = tollPatches.get(toll.id) || {};
          tollPatches.set(toll.id, {
            ...existing,
            buyerBilled: true,
            linkedBuyerBillId: bb.id,
          });
        }
      });
      const masterBuyer = buyerMap.get(bb.buyerId);
      if (
        masterBuyer &&
        (bb.buyerName !== masterBuyer.name ||
          bb.buyerCode !== masterBuyer.buyerCode ||
          bb.location !== masterBuyer.location ||
          bb.mobile !== masterBuyer.mobile)
      ) {
        const existing = bbPatches.get(bb.id) || {};
        bbPatches.set(bb.id, {
          ...existing,
          buyerName: masterBuyer.name,
          buyerCode: masterBuyer.buyerCode,
          location: masterBuyer.location,
          mobile: masterBuyer.mobile,
        });
      }
    });

    allTollEntries.forEach((toll) => {
      const patch: Partial<TollEntry> = { ...(tollPatches.get(toll.id) || {}) };
      if (toll.lotId && !lotMap.has(toll.lotId)) {
        patch.lotId = '';
      }
      if (toll.farmerBilled && toll.linkedFarmerBillId && !farmerBillMap.has(toll.linkedFarmerBillId)) {
        patch.farmerBilled = false;
        patch.linkedFarmerBillId = '';
      }
      if (toll.buyerBilled && toll.linkedBuyerBillId && !buyerBillMap.has(toll.linkedBuyerBillId)) {
        patch.buyerBilled = false;
        patch.linkedBuyerBillId = '';
      }
      const masterFarmer = farmerMap.get(toll.farmerId);
      if (
        masterFarmer &&
        (toll.farmerName !== masterFarmer.name ||
          toll.farmerAccountNumber !== masterFarmer.accountNumber ||
          toll.farmerVillage !== masterFarmer.village)
      ) {
        patch.farmerName = masterFarmer.name;
        patch.farmerAccountNumber = masterFarmer.accountNumber;
        patch.farmerVillage = masterFarmer.village;
      }
      const masterBuyer = buyerMap.get(toll.buyerId);
      if (
        masterBuyer &&
        (toll.buyerName !== masterBuyer.name ||
          toll.buyerCode !== masterBuyer.buyerCode ||
          toll.buyerLocation !== masterBuyer.location)
      ) {
        patch.buyerName = masterBuyer.name;
        patch.buyerCode = masterBuyer.buyerCode;
        patch.buyerLocation = masterBuyer.location;
      }
      if (Object.keys(patch).length > 0) {
        tollPatches.set(toll.id, patch);
      }
    });

    lotPatches.forEach((patch, id) => {
      ops.push((b) => b.update(doc(db, 'inward_lots', id), patch));
      repairedCount += 1;
    });
    tollPatches.forEach((patch, id) => {
      ops.push((b) => b.update(doc(db, 'toll_entries', id), patch));
      repairedCount += 1;
    });
    fbPatches.forEach((patch, id) => {
      ops.push((b) => b.update(doc(db, 'farmer_bills', id), patch));
      repairedCount += 1;
    });
    bbPatches.forEach((patch, id) => {
      ops.push((b) => b.update(doc(db, 'buyer_bills', id), patch));
      repairedCount += 1;
    });

    // 6. Clean orphan LedgerTransactions & sync party name/code drift on remaining txs
    allTransactions.forEach((tx) => {
      const missingParty =
        (tx.partyType === 'farmer' && !farmerMap.has(tx.partyId)) ||
        (tx.partyType === 'buyer' && !buyerMap.has(tx.partyId));
      if (missingParty) {
        txDeletes.add(tx.id);
        ops.push((b) => b.delete(doc(db, 'transactions', tx.id)));
        repairedCount += 1;
        return;
      }
      if (!txUpdates.has(tx.id)) {
        if (tx.partyType === 'farmer') {
          const f = farmerMap.get(tx.partyId);
          if (f && (tx.partyName !== f.name || tx.partyCode !== f.accountNumber)) {
            const patchedTx: LedgerTransaction = {
              ...tx,
              partyName: f.name,
              partyCode: f.accountNumber,
            };
            txUpdates.set(tx.id, patchedTx);
            ops.push((b) =>
              b.update(doc(db, 'transactions', tx.id), {
                partyName: f.name,
                partyCode: f.accountNumber,
              })
            );
            repairedCount += 1;
          }
        } else if (tx.partyType === 'buyer') {
          const buyer = buyerMap.get(tx.partyId);
          if (buyer && (tx.partyName !== buyer.name || tx.partyCode !== buyer.buyerCode)) {
            const patchedTx: LedgerTransaction = {
              ...tx,
              partyName: buyer.name,
              partyCode: buyer.buyerCode,
            };
            txUpdates.set(tx.id, patchedTx);
            ops.push((b) =>
              b.update(doc(db, 'transactions', tx.id), {
                partyName: buyer.name,
                partyCode: buyer.buyerCode,
              })
            );
            repairedCount += 1;
          }
        }
      }
    });

    const mpPatches = new Map<string, Partial<MandiPurchase>>();
    const exportMap = new Map(allOwnVehicleExports.map((ex) => [ex.id, ex]));

    allMandiPurchases.forEach((mp) => {
      const expectedBal = roundCurrency(Math.max(0, mp.netPurchaseAmount - mp.paidAmount));
      const expectedStatus: MandiPurchase['paymentStatus'] =
        expectedBal === 0 && mp.netPurchaseAmount > 0
          ? 'Paid'
          : mp.paidAmount > 0
          ? 'Partial'
          : 'Unpaid';
      const patch: Partial<MandiPurchase> = {};
      if (Math.abs(mp.balancePayable - expectedBal) > 0.5 || mp.paymentStatus !== expectedStatus) {
        patch.balancePayable = expectedBal;
        patch.paymentStatus = expectedStatus;
      }
      if (mp.linkedExportLoadId && !exportMap.has(mp.linkedExportLoadId)) {
        patch.linkedExportLoadId = '';
        patch.linkedExportLoadNumber = '';
      }
      const masterBuyer = buyerMap.get(mp.supplierBuyerId);
      if (
        masterBuyer &&
        (mp.supplierName !== masterBuyer.name ||
          mp.supplierCode !== masterBuyer.buyerCode ||
          mp.supplierLocation !== masterBuyer.location ||
          mp.supplierMobile !== masterBuyer.mobile)
      ) {
        patch.supplierName = masterBuyer.name;
        patch.supplierCode = masterBuyer.buyerCode;
        patch.supplierLocation = masterBuyer.location;
        patch.supplierMobile = masterBuyer.mobile;
      }
      if (Object.keys(patch).length > 0) {
        mpPatches.set(mp.id, patch);
      }

      const mpTxId = `TX-MP-${mp.id}`;
      const existingMpTx = allTransactions.find(
        (t) =>
          t.id === mpTxId ||
          (t.partyType === 'buyer' && t.type === 'Mandi Purchase' && t.referenceId === mp.id)
      );
      if (!existingMpTx || Math.abs(existingMpTx.credit - mp.netPurchaseAmount) > 0.5) {
        const repairedTx: LedgerTransaction = stripUndefined({
          id: existingMpTx?.id || mpTxId,
          date: mp.date,
          partyType: 'buyer',
          partyId: mp.supplierBuyerId,
          partyName: mp.supplierName,
          partyCode: mp.supplierCode,
          type: 'Mandi Purchase',
          description: `Mandi Purchase ${mp.purchaseNumber} (Loose Bulk ${mp.totalWeightKg} KG — ${mp.items.map((i) => i.variety).join(', ')})`,
          credit: roundCurrency(mp.netPurchaseAmount),
          debit: 0,
          paymentMode: 'Purchase',
          referenceId: mp.id,
          seasonId: mp.seasonId || seasonFallback,
          createdBy: mp.createdBy || staffName,
          createdAt: mp.createdAt,
        });
        txUpdates.set(repairedTx.id, repairedTx);
        ops.push((b) => b.set(doc(db, 'transactions', repairedTx.id), repairedTx));
        repairedCount += 1;
      }
    });

    mpPatches.forEach((patch, id) => {
      ops.push((b) => b.update(doc(db, 'mandi_purchases', id), patch));
      repairedCount += 1;
    });

    if (ops.length === 0) {
      return {
        repairedCount: 0,
        summary: 'All multi-table relationships, bill balances, and ledger entries are 100% synchronized.',
      };
    }

    if (fbPatches.size > 0) {
      setAllFarmerBills((prev) => {
        const next = prev.map((b) => (fbPatches.has(b.id) ? { ...b, ...fbPatches.get(b.id)! } : b));
        saveCachedCollection(CACHE_KEYS.farmerBills, next);
        return next;
      });
    }
    if (bbPatches.size > 0) {
      setAllBuyerBills((prev) => {
        const next = prev.map((b) => (bbPatches.has(b.id) ? { ...b, ...bbPatches.get(b.id)! } : b));
        saveCachedCollection(CACHE_KEYS.buyerBills, next);
        return next;
      });
    }
    if (mpPatches.size > 0) {
      setAllMandiPurchases((prev) => {
        const next = prev.map((p) => (mpPatches.has(p.id) ? { ...p, ...mpPatches.get(p.id)! } : p));
        saveCachedCollection(CACHE_KEYS.mandiPurchases, next);
        return next;
      });
    }
    if (lotPatches.size > 0) {
      setAllInwardLots((prev) => {
        const next = prev.map((l) => (lotPatches.has(l.id) ? { ...l, ...lotPatches.get(l.id)! } : l));
        saveCachedCollection(CACHE_KEYS.inwardLots, next);
        return next;
      });
    }
    if (tollPatches.size > 0) {
      setAllTollEntries((prev) => {
        const next = prev.map((t) => (tollPatches.has(t.id) ? { ...t, ...tollPatches.get(t.id)! } : t));
        saveCachedCollection(CACHE_KEYS.tollEntries, next);
        return next;
      });
    }
    if (txUpdates.size > 0 || txDeletes.size > 0) {
      setAllTransactions((prev) => {
        let next = prev.filter((t) => !txDeletes.has(t.id) && !txUpdates.has(t.id));
        txUpdates.forEach((tx) => next.push(tx));
        next = next.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
        saveCachedCollection(CACHE_KEYS.transactions, next);
        return next;
      });
    }

    try {
      await commitBatchChunked(ops);
      const summary = `Reconciled & repaired ${repairedCount} cross-collection link(s) and ledger balance(s).`;
      await logActivity('UPDATE', 'Party Ledgers', summary);
      return { repairedCount, summary };
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'reconcile-ledger');
      return { repairedCount: 0, summary: 'Reconciliation encountered an error.' };
    }
  };

  // Season-filtered views
  const filterBySeason = <T extends { seasonId?: string }>(items: T[]): T[] => {
    if (!selectedSeasonId || selectedSeasonId === 'ALL') return items;
    return items.filter((item) => !item.seasonId || item.seasonId === selectedSeasonId);
  };

  return (
    <MandiContext.Provider
      value={{
        currentUser,
        operators,
        isSuperAdmin,
        addOperator,
        updateOperatorPassword,
        updateOperatorBirthday,
        deleteOperator,
        login,
        logout,
        businessLogo,
        updateBusinessLogo,
        updateUserProfilePhoto,
        varieties,
        addMangoVariety,
        operationalRates,
        updateOperationalRates,
        themeId,
        setThemeId,
        defaultThemeId,
        setDefaultThemeId,
        glassMode,
        setGlassMode,
        densityMode,
        setDensityMode,
        resetAppearance,
        seasons,
        selectedSeasonId,
        setSelectedSeasonId,
        rates,
        farmers: allFarmers,
        buyers: allBuyers,
        inwardLots: filterBySeason(allInwardLots),
        tollEntries: filterBySeason(allTollEntries),
        farmerBills: filterBySeason(allFarmerBills),
        buyerBills: filterBySeason(allBuyerBills),
        mandiPurchases: filterBySeason(allMandiPurchases),
        ownVehicleExports: filterBySeason(allOwnVehicleExports),
        transactions: filterBySeason(allTransactions),
        allInwardLots,
        allTollEntries,
        allFarmerBills,
        allBuyerBills,
        allMandiPurchases,
        allOwnVehicleExports,
        allTransactions,
        activityLogs: filterBySeason(allActivityLogs),
        isLoading,
        logActivity,
        saveFarmer,
        deleteFarmer,
        saveBuyer,
        deleteBuyer,
        saveInwardLot,
        splitInwardLot,
        deleteInwardLot,
        saveTollEntry,
        saveTollBatch,
        deleteTollEntry,
        markTollEntriesBilled,
        saveFarmerBill,
        saveBuyerBill,
        deleteFarmerBill,
        deleteBuyerBill,
        saveMandiPurchase,
        deleteMandiPurchase,
        saveOwnVehicleExport,
        deleteOwnVehicleExport,
        toggleBillHandover,
        batchToggleHandover,
        incrementBillPrintCount,
        batchSettleBills,
        recordLedgerTransaction,
        matchMutualPartyBills,
        deleteLedgerTransaction,
        updateFarmerOldBalances,
        batchUpdateFarmerOldBalances,
        saveSeason,
        endSeason,
        toggleArchiveSeason,
        saveRate,
        reconcileAndRepairLedger,
        lotToConvert,
        setLotToConvert,
        tollEntriesForFarmerBill,
        setTollEntriesForFarmerBill,
        tollEntriesForBuyerBill,
        setTollEntriesForBuyerBill,
        exportLoadForBuyerBill,
        setExportLoadForBuyerBill,
      }}
    >
      {children}
    </MandiContext.Provider>
  );
};

export function useMandi() {
  const ctx = useContext(MandiContext);
  if (!ctx) throw new Error('useMandi must be used inside MandiProvider');
  return ctx;
}
