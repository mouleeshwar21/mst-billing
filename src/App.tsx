/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Menu,
  X,
  LayoutDashboard,
  QrCode,
  FileSpreadsheet,
  Truck,
  CheckCircle2,
  BookOpen,
  History,
  Calendar,
  ShieldAlert,
  LogOut,
  Users,
  Scale,
  ChevronRight,
  Sparkles,
  BarChart3,
  Settings,
  TrendingUp,
  Globe,
} from 'lucide-react';
import { MandiProvider, useMandi } from './context/MandiContext';
import { ActiveModule } from './types';
import { LoginScreen } from './components/LoginModal';
import { ProfilePhotoModal, BusinessLogoModal } from './components/BrandingModals';
import { LiquidSelect } from './components/LiquidSelect';
import { PWAInstallButton } from './components/PWAInstallButton';
import { DashboardView } from './components/DashboardView';
import { InwardLotsView } from './components/InwardLotsView';
import { TollSectionView } from './components/TollSectionView';
import { FarmerBillingView } from './components/FarmerBillingView';
import { BuyerBillingView } from './components/BuyerBillingView';
import { OwnVehicleExportView } from './components/OwnVehicleExportView';
import { BillsHistoryView } from './components/BillsHistoryView';
import { PartyLedgersView } from './components/PartyLedgersView';
import { ContactsCrmView } from './components/ContactsCrmView';
import { OldBalancesView } from './components/OldBalancesView';
import { SeasonsAndRatesView } from './components/SeasonsAndRatesView';
import { ReportsAnalyticsView } from './components/ReportsAnalyticsView';
import { SeasonProfitLossView } from './components/SeasonProfitLossView';
import { ActivityLogsView } from './components/ActivityLogsView';
import { SettingsView } from './components/SettingsView';

const NAV_ITEMS: {
  id: ActiveModule;
  label: string;
  kannadaLabel: string;
  shortcut: string;
  shortcutCode: string;
  shortcutKey: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  {
    id: 'dashboard',
    label: 'Mandi Overview',
    kannadaLabel: 'ಮಂಡಿ ಮುನ್ನೋಟ',
    shortcut: 'Alt+1',
    shortcutCode: 'Digit1',
    shortcutKey: '1',
    icon: LayoutDashboard,
  },
  {
    id: 'inward_lots',
    label: 'Inward Lots & Gate Arrival',
    kannadaLabel: 'ಮಾವಿನ ಲಾಟ್ ಆಗಮನ',
    shortcut: 'Alt+2',
    shortcutCode: 'Digit2',
    shortcutKey: '2',
    icon: QrCode,
  },
  {
    id: 'toll_section',
    label: 'Toll Section (Weighment & Rate Ref)',
    kannadaLabel: 'ತೂಕ ಮತ್ತು ಟೋಲ್ ವಿಭಾಗ',
    shortcut: 'Alt+3',
    shortcutCode: 'Digit3',
    shortcutKey: '3',
    icon: Scale,
  },
  {
    id: 'farmer_billing',
    label: 'Farmer Harvest Billing (Patti)',
    kannadaLabel: 'ರೈತರ ಪಟ್ಟಿ ಬಿಲ್ಲಿಂಗ್',
    shortcut: 'Alt+4',
    shortcutCode: 'Digit4',
    shortcutKey: '4',
    icon: FileSpreadsheet,
  },
  {
    id: 'buyer_billing',
    label: 'Buyer Cash & Credit Invoices',
    kannadaLabel: 'ಖರೀದಿದಾರರ ಬಿಲ್',
    shortcut: 'Alt+5',
    shortcutCode: 'Digit5',
    shortcutKey: '5',
    icon: Truck,
  },
  {
    id: 'own_export',
    label: 'Mandi Purchase & Export Vehicle',
    kannadaLabel: 'ಮಂಡಿ ಖರೀದಿ ಮತ್ತು ಸ್ವಂತ ವಾಹನ ರಫ್ತು',
    shortcut: 'Alt+E',
    shortcutCode: 'KeyE',
    shortcutKey: 'e',
    icon: Globe,
  },
  {
    id: 'bills_history',
    label: 'Bills History & ✓ Given Handover',
    kannadaLabel: 'ಬಿಲ್ ಇತಿಹಾಸ ಮತ್ತು ವಿತರಣೆ',
    shortcut: 'Alt+6',
    shortcutCode: 'Digit6',
    shortcutKey: '6',
    icon: CheckCircle2,
  },
  {
    id: 'party_ledgers',
    label: 'Party Financial Ledgers',
    kannadaLabel: 'ಖಾತೆ ಪುಸ್ತಕ / ಬಾಕಿ ವಿವರ',
    shortcut: 'Alt+7',
    shortcutCode: 'Digit7',
    shortcutKey: '7',
    icon: BookOpen,
  },
  {
    id: 'contacts_crm',
    label: 'Contacts & CRM Directory',
    kannadaLabel: 'ರೈತರ ಮತ್ತು ಖರೀದಿದಾರರ ಸಂಪರ್ಕ (CRM)',
    shortcut: 'Alt+8',
    shortcutCode: 'Digit8',
    shortcutKey: '8',
    icon: Users,
  },
  {
    id: 'old_balances',
    label: 'Old Balances & Advances',
    kannadaLabel: 'ಹಳೆಯ ಬಾಕಿ ಮತ್ತು ಮುಂಗಡ',
    shortcut: 'Alt+9',
    shortcutCode: 'Digit9',
    shortcutKey: '9',
    icon: History,
  },
  {
    id: 'rates_seasons',
    label: 'Harvest Seasons',
    kannadaLabel: 'ಮಾವಿನ ಸುಗ್ಗಿ ಸೀಸನ್',
    shortcut: 'Alt+0',
    shortcutCode: 'Digit0',
    shortcutKey: '0',
    icon: Calendar,
  },
  {
    id: 'reports_analytics',
    label: 'SQL Reports & Analytics',
    kannadaLabel: 'SQL ವರದಿಗಳು ಮತ್ತು ಆಪರೇಟರ್ ವಿಶ್ಲೇಷಣೆ',
    shortcut: 'Alt+R',
    shortcutCode: 'KeyR',
    shortcutKey: 'r',
    icon: BarChart3,
  },
  {
    id: 'profit_loss',
    label: 'Season Profit & Loss',
    kannadaLabel: 'ಸೀಸನ್ ಲಾಭ ಮತ್ತು ನಷ್ಟ ವರದಿ',
    shortcut: 'Alt+P',
    shortcutCode: 'KeyP',
    shortcutKey: 'p',
    icon: TrendingUp,
  },
  {
    id: 'activity_logs',
    label: 'Activity Audit Logs',
    kannadaLabel: 'ಆಡಿಟ್ ಲಾಗ್ಸ್',
    shortcut: 'Alt+L',
    shortcutCode: 'KeyL',
    shortcutKey: 'l',
    icon: ShieldAlert,
  },
  {
    id: 'settings',
    label: 'Settings & Themes',
    kannadaLabel: 'ಸೆಟ್ಟಿಂಗ್ಸ್ ಮತ್ತು ಥೀಮ್‌ಗಳು',
    shortcut: 'Alt+S',
    shortcutCode: 'KeyS',
    shortcutKey: 's',
    icon: Settings,
  },
];

interface MandiFestival {
  id: string;
  name: string;
  emoji: string;
  kannadaWish: string;
  englishWish: string;
  blessing: string;
  dates: string[]; // MM-DD matches
}

const MANDI_FESTIVALS: MandiFestival[] = [
  {
    id: 'deepavali',
    name: 'Deepavali (Festival of Lights)',
    emoji: '🪔',
    kannadaWish: 'ದೀಪಾವಳಿ ಹಬ್ಬದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Deepavali! Wishing Wealth & Prosperity to All Farmers & Buyers',
    blessing: 'ಬೆಳಕಿನ ಹಬ್ಬ ದೀಪಾವಳಿಯು ಎಲ್ಲಾ ರೈತ ಹಾಗೂ ವರ್ತಕ ಬಾಂಧವರಿಗೆ ಸುಖ, ಶಾಂತಿ ಮತ್ತು ಸಮೃದ್ಧಿಯನ್ನು ತರಲಿ.',
    dates: ['10-20', '10-21', '10-22', '11-06', '11-07', '11-08', '11-09', '11-10'],
  },
  {
    id: 'rajyotsava',
    name: 'Kannada Rajyotsava',
    emoji: '💛❤️',
    kannadaWish: 'ಕನ್ನಡ ರಾಜ್ಯೋತ್ಸವದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Kannada Rajyotsava! Pride of Karnataka Farmers & Mandi',
    blessing: 'ಸಿರಿಗನ್ನಡಂ ಗೆಲ್ಗೆ, ಸಿರಿಗನ್ನಡಂ ಬಾಳ್ಗೆ! ನಾಡಿನ ಸಮಸ್ತ ರೈತ ಹಾಗೂ ವರ್ತಕ ಬಾಂಧವರಿಗೆ ಕನ್ನಡ ರಾಜ್ಯೋತ್ಸವದ ಶುಭಾಶಯಗಳು.',
    dates: ['11-01', '11-02', '11-03'],
  },
  {
    id: 'ugadi',
    name: 'Ugadi (New Year & Harvest Start)',
    emoji: '🥭',
    kannadaWish: 'ಯುಗಾದಿ ಹಬ್ಬದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Ugadi! Wishing a Bountiful Mango Harvest Season',
    blessing: 'ಹೊಸ ವರ್ಷವು ಸಮಸ್ತ ರೈತ ಬಾಂಧವರಿಗೆ ಸಮೃದ್ಧ ಫಸಲು ಮತ್ತು ಉತ್ತಮ ಧಾರಣೆಯನ್ನು ತರಲಿ.',
    dates: ['03-19', '03-20', '03-29', '03-30', '04-06', '04-07'],
  },
  {
    id: 'sankranti',
    name: 'Makara Sankranti (Suggi Habba)',
    emoji: '🌾',
    kannadaWish: 'ಮಕರ ಸಂಕ್ರಾಂತಿ ಹಬ್ಬದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Makara Sankranti! Celebrating Our Farmers & Harvest',
    blessing: 'ಎಳ್ಳು ಬೆಲ್ಲ ತಿಂದು ಒಳ್ಳೆಯ ಮಾತಾಡೋಣ. ಸುಗ್ಗಿ ಹಬ್ಬವು ಎಲ್ಲರಿಗೂ ಸಮೃದ್ಧಿ ತರಲಿ.',
    dates: ['01-14', '01-15'],
  },
  {
    id: 'shivaratri',
    name: 'Maha Shivaratri',
    emoji: '🔱',
    kannadaWish: 'ಮಹಾ ಶಿವರಾತ್ರಿ ಹಬ್ಬದ ಶುಭಾಶಯಗಳು',
    englishWish: 'Maha Shivaratri Blessings from Sri Manjunathaswamy & MST Mandi',
    blessing: 'ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿಯ ಕೃಪೆ ಸದಾ ನಿಮ್ಮ ಹಾಗೂ ನಿಮ್ಮ ಕುಟುಂಬದ ಮೇಲಿರಲಿ.',
    dates: ['02-15', '02-16', '02-26'],
  },
  {
    id: 'ganesha',
    name: 'Ganesha Chaturthi & Gowri Habba',
    emoji: '🐘',
    kannadaWish: 'ಗೌರಿ-ಗಣೇಶ ಚತುರ್ಥಿ ಹಬ್ಬದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Ganesha Chaturthi! May Lord Vigneshwara Bless Your Business',
    blessing: 'ವಿಘ್ನನಿವಾರಕ ಶ್ರೀ ಗಣಪತಿಯು ನಿಮ್ಮೆಲ್ಲರ ಕೃಷಿ ಮತ್ತು ವ್ಯಾಪಾರದಲ್ಲಿ ಯಶಸ್ಸು ಕರುಣಿಸಲಿ.',
    dates: ['08-26', '08-27', '09-14', '09-15'],
  },
  {
    id: 'dasara',
    name: 'Nada Habba Dasara & Ayudha Pooja',
    emoji: '🌼',
    kannadaWish: 'ನಾಡಹಬ್ಬ ದಸರಾ ಮತ್ತು ಆಯುಧ ಪೂಜೆಯ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Dasara & Ayudha Pooja! Victory & Prosperity to All',
    blessing: 'ಶ್ರೀ ಚಾಮುಂಡೇಶ್ವರಿ ದೇವಿಯ ಆಶೀರ್ವಾದದಿಂದ ನಿಮ್ಮ ವ್ಯಾಪಾರ ಮತ್ತು ಕೃಷಿ ಸಮೃದ್ಧವಾಗಿರಲಿ.',
    dates: ['10-01', '10-02', '10-19', '10-20'],
  },
  {
    id: 'independence',
    name: 'Independence Day',
    emoji: '🇮🇳',
    kannadaWish: 'ಸ್ವಾತಂತ್ರ್ಯ ದಿನಾಚರಣೆಯ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Independence Day! Jai Jawan, Jai Kisan',
    blessing: 'ಜೈ ಜವಾನ್, ಜೈ ಕಿಸಾನ್! ದೇಶದ ಬೆನ್ನೆಲುಬಾದ ರೈತರಿಗೆ ಸ್ವಾತಂತ್ರ್ಯ ದಿನಾಚರಣೆಯ ಶುಭಾಶಯಗಳು.',
    dates: ['08-15'],
  },
  {
    id: 'republic',
    name: 'Republic Day',
    emoji: '🇮🇳',
    kannadaWish: 'ಗಣರಾಜ್ಯೋತ್ಸವದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು',
    englishWish: 'Happy Republic Day! Saluting Our Farmers & Traders',
    blessing: 'ಸಮಸ್ತ ಭಾರತೀಯರಿಗೆ ಹಾಗೂ ರೈತ ಬಾಂಧವರಿಗೆ ಗಣರಾಜ್ಯೋತ್ಸವದ ಶುಭಾಶಯಗಳು.',
    dates: ['01-26'],
  },
];

const menuListVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.025,
      delayChildren: 0.04,
    },
  },
  exit: {
    opacity: 0,
    transition: {
      duration: 0.14,
      ease: [0.4, 0, 1, 1] as [number, number, number, number],
    },
  },
};

const menuItemVariants = {
  hidden: { opacity: 0, x: -16, scale: 0.96 },
  visible: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      type: 'spring' as const,
      stiffness: 420,
      damping: 30,
    },
  },
  exit: {
    opacity: 0,
    x: -10,
    transition: { duration: 0.12 },
  },
};

const MainWorkspace: React.FC = () => {
  const {
    currentUser,
    operators,
    isSuperAdmin,
    logout,
    businessLogo,
    seasons,
    selectedSeasonId,
    setSelectedSeasonId,
  } = useMandi();

  const [activeModule, setActiveModule] = useState<ActiveModule>('dashboard');
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [hoveredRailId, setHoveredRailId] = useState<ActiveModule | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState<boolean>(false);
  const [isLogoModalOpen, setIsLogoModalOpen] = useState<boolean>(false);

  // Automatic Device Detection: 'laptop' | 'tablet' | 'mobile'
  const detectDeviceVersion = (): 'laptop' | 'tablet' | 'mobile' => {
    if (typeof window === 'undefined') return 'laptop';
    const width = window.innerWidth;
    if (width < 768) return 'mobile';
    if (width < 1024) return 'tablet';
    // Also detect touch-first tablets (e.g., iPad / Android tablet in landscape up to 1180px)
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
    const isTouchTablet =
      width <= 1180 &&
      typeof navigator !== 'undefined' &&
      navigator.maxTouchPoints > 1 &&
      /iPad|Android|Tablet/i.test(ua);
    if (isTouchTablet) return 'tablet';
    return 'laptop';
  };

  const [effectiveDeviceVersion, setEffectiveDeviceVersion] = useState<'laptop' | 'tablet' | 'mobile'>(
    () => detectDeviceVersion()
  );

  useEffect(() => {
    const handleViewportChange = () => {
      setEffectiveDeviceVersion(detectDeviceVersion());
    };
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
    };
  }, []);

  // Festival & Operator Birthday Greeting State
  const [selectedFestivalMode, setSelectedFestivalMode] = useState<string>(() => {
    return localStorage.getItem('mst_festival_mode') || 'auto';
  });
  const [customFestivalKannada, setCustomFestivalKannada] = useState<string>(() => {
    return localStorage.getItem('mst_custom_fest_kn') || 'ಮಾವಿನ ಸುಗ್ಗಿ ಹಬ್ಬದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು';
  });
  const [customFestivalEnglish, setCustomFestivalEnglish] = useState<string>(() => {
    return localStorage.getItem('mst_custom_fest_en') || 'Happy Mango Harvest Festival! Best Wishes from MST';
  });
  const [isFestivalPickerOpen, setIsFestivalPickerOpen] = useState<boolean>(false);
  const [showCenterFestivalCard, setShowCenterFestivalCard] = useState<boolean>(false);

  const todayMonthDay = (() => {
    const now = new Date();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${m}-${d}`;
  })();

  const operatorBirthdayCelebrations: MandiFestival[] = operators
    .filter((op) => Boolean(op.birthday))
    .map((op) => ({
      id: `bday-${op.id}`,
      name: `${op.name} Birthday (${op.birthdayLabel || op.birthday})`,
      emoji: '🎂',
      kannadaWish: `ಹುಟ್ಟುಹಬ್ಬದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು ${op.name}`,
      englishWish: `Happy Birthday ${op.name}! (${op.birthdayLabel || op.birthday})`,
      blessing: `ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿಯ ಕೃಪೆಯಿಂದ ${op.name} ಅವರಿಗೆ ಆಯುರಾರೋಗ್ಯ, ಸುಖ-ಶಾಂತಿ ಮತ್ತು ಐಶ್ವರ್ಯ ಲಭಿಸಲಿ ಎಂದು ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಟ್ರೇಡರ್ಸ್ ವತಿಯಿಂದ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು.`,
      dates: op.birthday ? [op.birthday] : [],
    }));

  const allCelebrations: MandiFestival[] = [
    ...operatorBirthdayCelebrations,
    ...MANDI_FESTIVALS,
  ];

  const activeFestival: MandiFestival | null = (() => {
    if (selectedFestivalMode === 'off') return null;
    if (selectedFestivalMode === 'custom') {
      return {
        id: 'custom',
        name: 'Custom Mandi Greeting',
        emoji: '🎉',
        kannadaWish: customFestivalKannada,
        englishWish: customFestivalEnglish,
        blessing: 'ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಟ್ರೇಡರ್ಸ್ ವತಿಯಿಂದ ಸಮಸ್ತ ರೈತ ಹಾಗೂ ವರ್ತಕ ಬಾಂಧವರಿಗೆ ಹಾರ್ದಿಕ ಶುಭಾಶಯಗಳು.',
        dates: [],
      };
    }
    if (selectedFestivalMode === 'auto') {
      return allCelebrations.find((f) => f.dates.includes(todayMonthDay)) || null;
    }
    return allCelebrations.find((f) => f.id === selectedFestivalMode) || null;
  })();

  // Dashboard V22 Opening Curtain Sweep Reveal when entering Workspace
  const [showIntroCurtain, setShowIntroCurtain] = useState<boolean>(true);

  useEffect(() => {
    if (!currentUser) {
      setShowIntroCurtain(true);
      return;
    }
    const timer = window.setTimeout(() => {
      setShowIntroCurtain(false);
    }, 680);
    return () => window.clearTimeout(timer);
  }, [currentUser]);

  // Strict Background Scroll Lock when Menu or any Modal Overlay is open
  useEffect(() => {
    const syncScrollLock = () => {
      const hasActiveOverlay =
        isMenuOpen ||
        isProfileModalOpen ||
        isLogoModalOpen ||
        document.querySelectorAll('.fixed.inset-0.z-50').length > 0;

      if (hasActiveOverlay) {
        const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
        if (scrollbarWidth > 0 && !document.body.style.paddingRight) {
          document.body.style.paddingRight = `${scrollbarWidth}px`;
        }
        document.body.style.overflow = 'hidden';
        document.documentElement.style.overflow = 'hidden';
      } else {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
        document.body.style.paddingRight = '';
      }
    };

    syncScrollLock();

    const observer = new MutationObserver(() => {
      syncScrollLock();
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      observer.disconnect();
      document.body.style.overflow = '';
      document.documentElement.style.overflow = '';
      document.body.style.paddingRight = '';
    };
  }, [isMenuOpen, isProfileModalOpen, isLogoModalOpen]);

  const canViewProfitLoss = Boolean(
    currentUser?.canViewProfitLoss === true && currentUser?.loginAccountId === 'mstraders2011'
  );

  // Global keyboard shortcuts (Escape to close overlays, Alt+1..0 / R / P / L / S to switch modules)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isMenuOpen) {
        setIsMenuOpen(false);
        return;
      }

      if (!currentUser) return;
      if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (typeof e.getModifierState === 'function' && e.getModifierState('AltGraph')) return;

      const pressedCode = e.code;
      const pressedKey = e.key.toLowerCase();
      const matched = NAV_ITEMS.find(
        (item) => item.shortcutCode === pressedCode || item.shortcutKey === pressedKey
      );

      if (!matched) return;
      if (matched.id === 'profit_loss' && !canViewProfitLoss) return;

      e.preventDefault();
      setActiveModule(matched.id);
      setIsMenuOpen(false);
      setIsProfileModalOpen(false);
      setIsLogoModalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentUser, isMenuOpen, canViewProfitLoss]);

  useEffect(() => {
    if (activeModule === 'profit_loss' && !canViewProfitLoss) {
      setActiveModule('dashboard');
    }
  }, [activeModule, canViewProfitLoss]);

  if (!currentUser) {
    return <LoginScreen />;
  }

  const visibleNavItems = NAV_ITEMS.filter(
    (item) => item.id !== 'profit_loss' || canViewProfitLoss
  );

  const currentNavMeta = visibleNavItems.find((n) => n.id === activeModule) || visibleNavItems[0];
  const CurrentSectorIcon = currentNavMeta.icon;

  const handleSelectModule = (mod: ActiveModule) => {
    if (mod === 'profit_loss' && !canViewProfitLoss) return;
    setActiveModule(mod);
    setIsMenuOpen(false);
  };

  const MOBILE_DOCK_ITEMS: {
    id: ActiveModule;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { id: 'dashboard', shortLabel: 'Overview', icon: LayoutDashboard },
    { id: 'inward_lots', shortLabel: 'Lots', icon: QrCode },
    { id: 'toll_section', shortLabel: 'Toll/Wt', icon: Scale },
    { id: 'farmer_billing', shortLabel: 'Farmer', icon: FileSpreadsheet },
    { id: 'buyer_billing', shortLabel: 'Buyer', icon: Truck },
  ];

  return (
    <div
      style={{ backgroundColor: 'var(--mst-canvas-solid)' }}
      className={`relative min-h-screen flex flex-col text-slate-900 dark:text-slate-100 overflow-x-clip device-version-${effectiveDeviceVersion}`}
    >
      {/* ======================================================================
          0. DASHBOARD V22 OPENING CURTAIN SWEEP REVEAL (00:00 -> 00:01 in video)
          Deep Emerald-Forest Workspace Splash that peels open with a smooth arc
         ====================================================================== */}
      <AnimatePresence>
        {showIntroCurtain && (
          <motion.div
            data-motion-overlay="true"
            initial={{ clipPath: 'circle(150% at 50% 50%)' }}
            animate={{ clipPath: 'circle(150% at 50% 50%)' }}
            exit={{
              clipPath: 'circle(0% at 4% 8%)',
              transition: { duration: 0.72, ease: [0.76, 0, 0.24, 1] },
            }}
            style={{ background: 'var(--mst-curtain-bg)' }}
            className="fixed inset-0 z-[60] flex flex-col items-center justify-center text-white pointer-events-none select-none no-print"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.86, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.9, y: -10, transition: { duration: 0.28 } }}
              transition={{ type: 'spring', stiffness: 360, damping: 26 }}
              className="flex flex-col items-center gap-3"
            >
              <div className="p-2 rounded-full bg-white/10 border border-white/25 shadow-[0_0_50px_rgba(16,185,129,0.35)]">
                <img
                  src={businessLogo}
                  alt="MST Seal"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-full object-contain bg-slate-950"
                />
              </div>
              <div className="text-center">
                <p className="font-kannada text-amber-300 text-xs font-bold tracking-wide">
                  ॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥
                </p>
                <h2 className="text-lg font-extrabold tracking-tight text-white mt-1">
                  Sri Manjunathaswamy Traders
                </h2>
                <p className="text-xs text-emerald-300/80 font-medium">
                  MST Workspace · Srinivasapur APMC Yard
                </p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ======================================================================
          1. THE LIQUID GLASS AMBIENT BACKGROUND:
          Theme-Responsive Ambient Canvas & Orbs for Glass Refraction
         ====================================================================== */}
      <div
        style={{ background: 'var(--mst-canvas-bg)' }}
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print transition-colors duration-300"
      >
        <div
          className="mango-mesh-orb-1 absolute -top-24 -left-20 w-[680px] h-[560px] rounded-full blur-[105px]"
          style={{ background: 'var(--mst-orb-1)' }}
        />
        <div
          className="mango-mesh-orb-2 absolute top-1/4 -right-24 w-[620px] h-[620px] rounded-full blur-[115px]"
          style={{ background: 'var(--mst-orb-2)' }}
        />
        <div
          className="mango-mesh-orb-3 absolute -bottom-28 left-1/3 w-[640px] h-[520px] rounded-full blur-[110px]"
          style={{ background: 'var(--mst-orb-3)' }}
        />
      </div>

      {/* ======================================================================
          2. TOP NAVIGATION BAR (Deep Emerald Forest Liquid Glass Shell):
         ====================================================================== */}
      <motion.header
        initial={{ y: -20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
        className="sticky top-0 z-30 liquid-glass-shell text-white px-3 sm:px-4 md:px-6 py-2.5 md:py-3 no-print"
      >
        <div className="max-w-[1640px] mx-auto flex items-center justify-between gap-2 sm:gap-4">
          {/* Left Zone: Mobile/Tablet Menu Trigger + Business Title & MST Badge */}
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            {effectiveDeviceVersion !== 'laptop' && (
              <motion.button
                whileHover={{ scale: 1.06 }}
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={() => setIsMenuOpen(true)}
                title="Open Mandi Navigation Menu"
                className="w-9 h-9 rounded-xl bg-white/12 hover:bg-white/22 border border-white/25 flex items-center justify-center text-amber-300 cursor-pointer shrink-0 shadow-inner"
              >
                <Menu className="w-4 h-4" />
              </motion.button>
            )}

            <motion.button
              whileHover={{ scale: 1.08, rotate: 4 }}
              whileTap={{ scale: 0.94 }}
              type="button"
              onClick={() => setIsLogoModalOpen(true)}
              title="Click to upload custom APMC Business Logo"
              className="relative group shrink-0 cursor-pointer"
            >
              <img
                src={businessLogo}
                alt="MST Seal"
                referrerPolicy="no-referrer"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-full object-contain border border-white/45 bg-slate-950 shadow-sm"
              />
            </motion.button>

            <div className="leading-tight min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-xs sm:text-sm md:text-base font-extrabold tracking-tight text-white truncate drop-shadow-xs">
                  Sri Manjunathaswamy Traders
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-white/15 border border-white/30 text-[10px] font-black text-amber-300 shrink-0">
                  MST
                </span>
              </div>
              <p className="text-[10px] sm:text-[11px] text-emerald-100/75 truncate">
                Srinivasapur APMC Yard
              </p>
            </div>
          </div>

          {/* Center Zone: Prominently Centered Auspicious Kannada Invocation */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.08, duration: 0.3 }}
            className="hidden lg:flex flex-col items-center justify-center text-center"
          >
            <p className="font-kannada text-amber-300 text-sm xl:text-base font-bold tracking-wide whitespace-nowrap drop-shadow-xs">
              ॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥
            </p>
          </motion.div>

          {/* Right Zone: Season Filter + User Profile & Role Control */}
          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <LiquidSelect
              value={selectedSeasonId}
              onChange={(e) => setSelectedSeasonId(e.target.value)}
              aria-label="Harvest Season Selector"
              variant="dark"
              className="px-2.5 sm:px-3 py-1.5 bg-white/10 hover:bg-white/18 border border-white/25 rounded-xl text-[11px] sm:text-xs font-bold text-amber-200 focus:outline-none focus:border-amber-300 cursor-pointer min-w-[115px] sm:min-w-[140px]"
            >
              <option value="ALL">All Seasons</option>
              {seasons.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name} {s.isArchived ? '(Archived)' : ''}
                </option>
              ))}
            </LiquidSelect>

            <motion.button
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              title={
                isSuperAdmin
                  ? 'Profile Photo & Senior Governance (mstraders2011)'
                  : 'View Operator Profile & Directory'
              }
              className="flex items-center gap-2 px-2 sm:px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/18 border border-white/20 cursor-pointer"
            >
              {currentUser.avatarDataUrl ? (
                <img
                  src={currentUser.avatarDataUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover border border-white/40"
                />
              ) : (
                <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 font-bold text-[10px] flex items-center justify-center">
                  {currentUser.name.slice(0, 2).toUpperCase()}
                </span>
              )}
              <div className="hidden sm:block text-left leading-none">
                <div className="text-xs font-bold text-white truncate max-w-[140px]">
                  {currentUser.name}
                </div>
                <div className="text-[10px] text-amber-300 font-medium truncate max-w-[140px]">
                  {isSuperAdmin
                    ? 'Senior Admin · Manage Operators'
                    : currentUser.designation}
                </div>
              </div>
            </motion.button>

            <PWAInstallButton variant="header" />

            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={() => handleSelectModule('settings')}
              title="Software Settings & Themes (Alt+S)"
              aria-label="Software Settings and Themes"
              className={`p-2 rounded-xl border transition-colors cursor-pointer ${
                activeModule === 'settings'
                  ? 'bg-amber-400 text-slate-950 border-amber-300 shadow-sm'
                  : 'bg-white/10 hover:bg-white/20 border-white/20 text-white hover:text-amber-300'
              }`}
            >
              <Settings className="w-4 h-4" />
            </motion.button>

            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={logout}
              title="Log Out / Switch Operator"
              className="p-2 rounded-xl bg-white/10 hover:bg-rose-500/35 border border-white/20 text-white hover:text-rose-200 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </motion.button>
          </div>
        </div>

        {/* Mobile / Tablet Portrait Kannada Invocation Bar */}
        <div className="lg:hidden text-center pt-1.5 mt-1.5 border-t border-white/15">
          <p className="font-kannada text-amber-300 text-xs font-bold">
            ॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥
          </p>
        </div>
      </motion.header>

      {/* ======================================================================
          POP-UP / SLIDE-OVER LIQUID GLASS NAVIGATION MENU OVERLAY
          Locks background scrolling & uses spring enter + Apple sheet exit curve
         ====================================================================== */}
      <AnimatePresence>
        {isMenuOpen && (
          <div
            data-motion-overlay="true"
            className="fixed inset-0 z-50 flex items-center justify-start no-print overflow-hidden"
          >
            {/* Blurred & Dimmed Backdrop — blocks wheel & touch bleed to background */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: { duration: 0.26, ease: [0.22, 1, 0.36, 1] },
              }}
              exit={{
                opacity: 0,
                transition: { duration: 0.2, ease: [0.4, 0, 1, 1] },
              }}
              onWheel={(e) => e.stopPropagation()}
              onTouchMove={(e) => e.preventDefault()}
              onClick={() => setIsMenuOpen(false)}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-md cursor-pointer"
            />

            {/* Floating Deep-Emerald Liquid Glass Menu Panel */}
            <motion.aside
              initial={{ x: -48, scale: 0.92, opacity: 0 }}
              animate={{
                x: 0,
                scale: 1,
                opacity: 1,
                transition: {
                  type: 'spring',
                  stiffness: 380,
                  damping: 30,
                  mass: 0.78,
                },
              }}
              exit={{
                x: -36,
                scale: 0.94,
                opacity: 0,
                transition: {
                  duration: 0.2,
                  ease: [0.32, 0.72, 0, 1],
                },
              }}
              onWheel={(e) => e.stopPropagation()}
              className="relative z-10 m-2.5 sm:m-4 h-[calc(100dvh-1.25rem)] sm:h-[calc(100dvh-2rem)] w-[356px] max-w-[calc(100vw-1.25rem)] rounded-[32px] liquid-glass-shell text-white flex flex-col justify-between overflow-hidden"
            >
              {/* Menu Header (Fixed / Non-Scrolling) */}
              <div className="shrink-0 p-4 sm:p-5 border-b border-white/15 bg-white/[0.04] flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={businessLogo}
                    alt="MST Seal"
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-full object-contain border border-white/45 bg-slate-950 shrink-0 shadow-sm"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-sm text-white truncate">
                        MST Billing
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-amber-400/20 border border-amber-300/40 text-[9px] font-black text-amber-300">
                        MENU
                      </span>
                    </div>
                    <p className="text-[11px] text-emerald-100/75 truncate">
                      Operator: <strong className="text-amber-300">{currentUser.name}</strong> ({currentUser.designation})
                    </p>
                  </div>
                </div>

                <motion.button
                  whileHover={{ scale: 1.08, rotate: 90 }}
                  whileTap={{ scale: 0.92 }}
                  transition={{ duration: 0.18 }}
                  type="button"
                  onClick={() => setIsMenuOpen(false)}
                  aria-label="Close Menu"
                  title="Close Menu (Esc)"
                  className="p-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white/85 hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </motion.button>
              </div>

              {/* Scroll-Isolated Navigation Sector List */}
              <motion.nav
                variants={menuListVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                onWheel={(e) => e.stopPropagation()}
                className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto overscroll-contain custom-scrollbar"
              >
                <div className="px-3 py-1.5 flex items-center justify-between">
                  <span className="text-[10px] font-extrabold uppercase tracking-widest text-amber-300/90">
                    All Mandi Sectors ({visibleNavItems.length})
                  </span>
                  <span className="text-[10px] text-white/50 font-mono">ESC to close</span>
                </div>

                {visibleNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeModule === item.id;
                  return (
                    <motion.button
                      variants={menuItemVariants}
                      whileHover={{ x: 4 }}
                      whileTap={{ scale: 0.985 }}
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectModule(item.id)}
                      className={`group relative w-full px-3.5 py-2.5 rounded-2xl text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        isActive
                          ? 'text-slate-950 font-bold'
                          : 'text-white/85 hover:bg-white/10 hover:text-white font-medium'
                      }`}
                    >
                      {isActive && (
                        <motion.div
                          layoutId="activeMenuPill"
                          transition={{
                            type: 'spring',
                            stiffness: 420,
                            damping: 32,
                          }}
                          style={{ backgroundColor: 'var(--mst-pill-active-bg)' }}
                          className="absolute inset-0 rounded-2xl shadow-[0_8px_24px_rgba(0,0,0,0.28)]"
                        />
                      )}

                      <div className="relative z-10 flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                            isActive
                              ? 'bg-[#102b24] text-amber-300 shadow-xs'
                              : 'bg-white/10 text-amber-300 group-hover:bg-white/18'
                          }`}
                        >
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="leading-tight min-w-0">
                          <div
                            style={isActive ? { color: 'var(--mst-pill-active-text)' } : undefined}
                            className="text-xs truncate"
                          >
                            {item.label}
                          </div>
                          <div
                            className={`font-kannada text-[10px] truncate mt-0.5 ${
                              isActive ? 'text-amber-700 font-bold' : 'text-emerald-100/65'
                            }`}
                          >
                            {item.kannadaLabel}
                          </div>
                        </div>
                      </div>

                      <div className="relative z-10 flex items-center gap-2 shrink-0">
                        <kbd
                          className={`hidden sm:inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-mono font-semibold border leading-none ${
                            isActive
                              ? 'bg-[#102b24]/15 border-[#102b24]/25 text-[#102b24]'
                              : 'bg-white/8 border-white/15 text-white/60 group-hover:text-white/85 group-hover:border-white/30'
                          }`}
                        >
                          {item.shortcut}
                        </kbd>
                        <ChevronRight
                          className={`w-4 h-4 shrink-0 transition-all duration-200 ${
                            isActive
                              ? 'text-[#102b24] translate-x-0 opacity-100'
                              : 'text-white/40 -translate-x-1 opacity-0 group-hover:translate-x-0 group-hover:opacity-100'
                          }`}
                        />
                      </div>
                    </motion.button>
                  );
                })}
              </motion.nav>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* ======================================================================
          3. THE DASHBOARD V22 WORKSPACE SHELL (AUTO-DETECTED FOR LAPTOP, TABLET & MOBILE):
          - Laptop Version: Full max-w-[1640px] + Left Vertical Pill Rail + Multi-Column Bento
          - Tablet Version: Full Tablet Width + Left Vertical Pill Rail + 2-Col Adaptive Grids
          - Mobile Version: Full Mobile Screen Width + Bottom Liquid Glass Dock
         ====================================================================== */}
      <div
        className={`relative z-10 flex-1 flex w-full mx-auto transition-all duration-300 ${
          effectiveDeviceVersion === 'mobile'
            ? 'w-full px-2.5 sm:px-3 py-2.5 pb-24'
            : effectiveDeviceVersion === 'tablet'
            ? 'w-full px-3.5 sm:px-5 py-3.5 gap-3.5'
            : 'max-w-[1640px] px-4 md:px-6 py-4 gap-4'
        }`}
      >
        {/* Vertical Liquid Glass Pill Icon Rail on Laptop & Tablet (hidden on Mobile in favor of Bottom Dock) */}
        {effectiveDeviceVersion !== 'mobile' && (
          <motion.aside
            initial={{ x: -32, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            transition={{ delay: 0.12, type: 'spring', stiffness: 340, damping: 28 }}
            className="z-40 flex flex-col items-center justify-between py-2.5 px-2 rounded-[34px] liquid-glass-pill-rail text-white self-start sticky top-[4.5rem] h-[calc(100dvh-5.5rem)] no-print shrink-0 select-none"
          >
            {/* Icon Rail Buttons with Hover Tooltips & LayoutId Active Circle */}
            <div className="flex-1 flex flex-col items-center justify-evenly py-1">
              {visibleNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeModule === item.id;
                const isHovered = hoveredRailId === item.id;
                return (
                  <div
                    key={item.id}
                    className="relative flex items-center"
                    onMouseEnter={() => setHoveredRailId(item.id)}
                    onMouseLeave={() => setHoveredRailId(null)}
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectModule(item.id)}
                      aria-label={`${item.label} (${item.shortcut})`}
                      style={isActive ? { color: 'var(--mst-pill-active-text)' } : undefined}
                      className={`relative w-9 h-9 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                        isActive ? '' : 'text-emerald-100/75 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="railActiveCircle"
                          transition={{ type: 'spring', stiffness: 420, damping: 30, mass: 0.8 }}
                          style={{ backgroundColor: 'var(--mst-pill-active-bg)' }}
                          className="absolute inset-0 rounded-full shadow-[0_6px_18px_rgba(0,0,0,0.3)]"
                        />
                      )}
                      <Icon className="relative z-10 w-4 h-4" />
                    </button>

                    {/* Floating Liquid Glass Tooltip Card on Hover */}
                    <AnimatePresence>
                      {isHovered && (
                        <motion.div
                          initial={{ opacity: 0, x: -8, scale: 0.92 }}
                          animate={{ opacity: 1, x: 0, scale: 1 }}
                          exit={{ opacity: 0, x: -6, scale: 0.94 }}
                          transition={{ type: 'spring', stiffness: 450, damping: 28 }}
                          className="pointer-events-none absolute left-12 z-50 px-3.5 py-2 rounded-2xl liquid-glass-shell text-white whitespace-nowrap"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="text-xs font-extrabold">{item.label}</span>
                            <kbd className="px-1.5 py-0.5 rounded bg-white/15 border border-white/20 text-[10px] font-mono font-bold text-amber-200 leading-none">
                              {item.shortcut}
                            </kbd>
                          </div>
                          <div className="font-kannada text-[10px] text-amber-300 font-semibold mt-0.5">
                            {item.kannadaLabel}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            {/* Bottom Operator Avatar Trigger */}
            <motion.button
              whileHover={{ scale: 1.08 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={() => setIsProfileModalOpen(true)}
              title={`Operator: ${currentUser.name}`}
              className="w-9 h-9 rounded-full border-2 border-amber-400/80 overflow-hidden bg-slate-900 flex items-center justify-center cursor-pointer shrink-0 shadow-md"
            >
              {currentUser.avatarDataUrl ? (
                <img
                  src={currentUser.avatarDataUrl}
                  alt={currentUser.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="text-[10px] font-black text-amber-300">
                  {currentUser.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </motion.button>
          </motion.aside>
        )}

        {/* Central Rounded Bento Workspace Container */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Contextual Sub-Header Bar with Centered Festival Greeting */}
          <div className="relative z-30 mb-3.5 sm:mb-4 rounded-2xl liquid-glass-subheader px-3 sm:px-4 md:px-5 py-2.5 no-print flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            {/* Left: Current Active Sector Title */}
            <AnimatePresence mode="wait">
              <motion.div
                key={currentNavMeta.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                className="flex items-center gap-2.5 min-w-0 shrink-0"
              >
                <div className="w-7 h-7 rounded-xl mst-hero-card border text-amber-300 flex items-center justify-center shrink-0 shadow-xs">
                  <CurrentSectorIcon className="w-3.5 h-3.5" />
                </div>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 min-w-0">
                  <span className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-slate-100 truncate">
                    {currentNavMeta.label}
                  </span>
                  <span className="text-slate-400 dark:text-slate-500 hidden sm:inline">·</span>
                  <span className="font-kannada text-[11px] sm:text-xs font-bold text-amber-800 dark:text-amber-300 truncate">
                    {currentNavMeta.kannadaLabel}
                  </span>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Middle: Active Festival Wish Banner (Centered in Sub-Header + Clickable for Center-Screen Greeting) */}
            <div className="flex-1 flex items-center justify-center min-w-[200px]">
              <AnimatePresence mode="wait">
                {activeFestival ? (
                  <motion.button
                    key={activeFestival.id + activeFestival.kannadaWish}
                    type="button"
                    onClick={() => setShowCenterFestivalCard(true)}
                    initial={{ opacity: 0, scale: 0.92, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.92, y: -4 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    title="Click to display full Festival Greeting in the middle of the screen"
                    className="group relative flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-xl bg-gradient-to-r from-amber-500/15 via-orange-500/20 to-amber-500/15 border border-amber-500/40 shadow-xs hover:shadow-md hover:border-amber-600/60 transition-all cursor-pointer max-w-full"
                  >
                    <span className="text-base leading-none shrink-0 animate-bounce">
                      {activeFestival.emoji}
                    </span>
                    <div className="flex flex-col sm:flex-row sm:items-center gap-x-2 text-center sm:text-left min-w-0">
                      <span className="font-kannada text-xs md:text-sm font-extrabold text-amber-950 dark:text-amber-200 truncate">
                        {activeFestival.kannadaWish}
                      </span>
                      <span className="hidden md:inline text-amber-700/60 dark:text-amber-400/60">•</span>
                      <span className="text-[11px] font-bold text-amber-900/90 dark:text-amber-300/90 truncate">
                        {activeFestival.englishWish}
                      </span>
                    </div>
                    <span className="text-base leading-none shrink-0">
                      {activeFestival.emoji}
                    </span>
                  </motion.button>
                ) : (
                  <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500 italic hidden lg:inline">
                    No festival scheduled today
                  </span>
                )}
              </AnimatePresence>
            </div>

            {/* Right: Festival Wish Selector Trigger */}
            <div className="relative flex items-center gap-1.5 shrink-0">
              {activeFestival && (
                <button
                  type="button"
                  onClick={() => setShowCenterFestivalCard(true)}
                  className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-900 dark:text-amber-300 border border-amber-500/30 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  title="Show Full Screen Center Greeting"
                >
                  <Sparkles className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" />
                  <span className="hidden sm:inline">Screen Wish</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsFestivalPickerOpen((prev) => !prev)}
                className="px-2.5 py-1.5 rounded-xl bg-white/70 dark:bg-slate-800/80 hover:bg-white dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300/80 dark:border-slate-600 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-2xs"
                title="Configure Festival Wishes"
              >
                <span>🪔</span>
                <span className="hidden sm:inline">Festival</span>
              </button>

              {/* Dropdown Popover to Choose or Customize Festival Wish */}
              <AnimatePresence>
                {isFestivalPickerOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 8, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 6, scale: 0.96 }}
                    transition={{ duration: 0.16 }}
                    className="absolute right-0 top-full mt-2 w-80 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl p-3.5 z-50 text-slate-800 dark:text-slate-100"
                  >
                    <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                      <div>
                        <div className="text-xs font-extrabold text-slate-900 dark:text-slate-100">
                          Festival Greeting Display
                        </div>
                        <div className="font-kannada text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          ಹಬ್ಬದ ಶುಭಾಶಯಗಳ ಆಯ್ಕೆ
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setIsFestivalPickerOpen(false)}
                        className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Select Festival or Operator Birthday
                    </label>
                    <select
                      value={selectedFestivalMode}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSelectedFestivalMode(val);
                        localStorage.setItem('mst_festival_mode', val);
                      }}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-800 px-2.5 py-2 text-xs font-bold text-slate-900 dark:text-slate-100 mb-2.5 focus:outline-none focus:border-emerald-700 cursor-pointer"
                    >
                      <option value="auto">✨ Auto-Detect (Festivals &amp; Birthdays)</option>
                      {operatorBirthdayCelebrations.map((b) => (
                        <option key={b.id} value={b.id}>
                          {b.emoji} {b.name}
                        </option>
                      ))}
                      {MANDI_FESTIVALS.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.emoji} {f.name}
                        </option>
                      ))}
                      <option value="custom">✍️ Custom Festival / Mandi Event</option>
                      <option value="off">🚫 Hide Wishes</option>
                    </select>

                    {selectedFestivalMode === 'custom' && (
                      <div className="space-y-2 mb-3 p-2.5 rounded-xl bg-amber-50/70 border border-amber-200/80">
                        <div>
                          <label className="block text-[10px] font-bold text-amber-900 mb-0.5">
                            Kannada Wish (ಕನ್ನಡ ಶುಭಾಶಯ)
                          </label>
                          <input
                            type="text"
                            value={customFestivalKannada}
                            onChange={(e) => {
                              setCustomFestivalKannada(e.target.value);
                              localStorage.setItem('mst_custom_fest_kn', e.target.value);
                            }}
                            className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-kannada font-bold text-slate-900"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-amber-900 mb-0.5">
                            English Wish
                          </label>
                          <input
                            type="text"
                            value={customFestivalEnglish}
                            onChange={(e) => {
                              setCustomFestivalEnglish(e.target.value);
                              localStorage.setItem('mst_custom_fest_en', e.target.value);
                            }}
                            className="w-full rounded-lg border border-amber-300 bg-white px-2 py-1 text-xs font-semibold text-slate-900"
                          />
                        </div>
                      </div>
                    )}

                    {activeFestival && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsFestivalPickerOpen(false);
                          setShowCenterFestivalCard(true);
                        }}
                        className="w-full py-2 rounded-xl bg-[#102b24] hover:bg-emerald-900 text-amber-300 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Display Wish in Center of Screen</span>
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Center-Screen Grand Festival Greeting Modal when triggered */}
            <AnimatePresence>
              {showCenterFestivalCard && activeFestival && (
                <div
                  data-motion-overlay="true"
                  className="fixed inset-0 z-50 flex items-center justify-center p-4"
                >
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowCenterFestivalCard(false)}
                    className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
                  />
                  <motion.div
                    initial={{ opacity: 0, scale: 0.86, y: 24 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.9, y: 16 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    className="relative z-10 w-full max-w-lg rounded-3xl bg-gradient-to-b from-[#102b24] via-[#13352c] to-[#0c211b] text-white border-2 border-amber-400/60 shadow-[0_32px_90px_rgba(0,0,0,0.65)] p-6 md:p-8 text-center overflow-hidden"
                  >
                    {/* Top Marigold / Auspicious Header */}
                    <div className="font-kannada text-xs font-extrabold text-amber-300 tracking-wider mb-3">
                      ॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥
                    </div>

                    <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-amber-400/15 border border-amber-300/40 flex items-center justify-center text-4xl shadow-inner">
                      {activeFestival.emoji}
                    </div>

                    <h2 className="font-kannada text-xl md:text-2xl font-black text-amber-300 leading-snug mb-2">
                      {activeFestival.kannadaWish}
                    </h2>

                    <p className="text-sm md:text-base font-extrabold text-white mb-3">
                      {activeFestival.englishWish}
                    </p>

                    <p className="font-kannada text-xs md:text-sm text-emerald-100/90 leading-relaxed bg-white/8 rounded-2xl p-3.5 border border-white/10 mb-5">
                      {activeFestival.blessing}
                    </p>

                    <div className="text-[11px] font-extrabold uppercase tracking-widest text-amber-300/90 mb-5">
                      Sri Manjunathaswamy Traders · ಮಾವಿನ ಮಂಡಿ
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowCenterFestivalCard(false)}
                      className="px-6 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors shadow-lg"
                    >
                      ಶುಭವಾಗಲಿ · Continue to Workspace
                    </button>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </div>

          {/* Main Content Viewport: Choreographed Dashboard V22 Module Transitions */}
          <main className="flex-1 w-full pb-6 overflow-x-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeModule}
                initial={{ opacity: 0, y: 20, scale: 0.975 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  transition: {
                    type: 'spring',
                    stiffness: 320,
                    damping: 28,
                    mass: 0.85,
                  },
                }}
                exit={{
                  opacity: 0,
                  y: -12,
                  scale: 0.985,
                  transition: { duration: 0.16, ease: [0.4, 0, 1, 1] },
                }}
              >
                {activeModule === 'dashboard' && <DashboardView onNavigate={setActiveModule} />}
                {activeModule === 'inward_lots' && <InwardLotsView onNavigate={setActiveModule} />}
                {activeModule === 'toll_section' && <TollSectionView onNavigate={setActiveModule} />}
                {activeModule === 'farmer_billing' && <FarmerBillingView />}
                {activeModule === 'buyer_billing' && <BuyerBillingView />}
                {activeModule === 'own_export' && (
                  <OwnVehicleExportView onNavigate={setActiveModule} />
                )}
                {activeModule === 'bills_history' && <BillsHistoryView />}
                {activeModule === 'party_ledgers' && <PartyLedgersView />}
                {activeModule === 'contacts_crm' && <ContactsCrmView />}
                {activeModule === 'old_balances' && <OldBalancesView />}
                {activeModule === 'rates_seasons' && <SeasonsAndRatesView />}
                {activeModule === 'reports_analytics' && <ReportsAnalyticsView />}
                {activeModule === 'profit_loss' && canViewProfitLoss && <SeasonProfitLossView />}
                {activeModule === 'activity_logs' && <ActivityLogsView />}
                {activeModule === 'settings' && (
                  <SettingsView
                    onNavigate={setActiveModule}
                    onOpenProfile={() => setIsProfileModalOpen(true)}
                    onOpenLogo={() => setIsLogoModalOpen(true)}
                  />
                )}
              </motion.div>
            </AnimatePresence>
          </main>
        </div>
      </div>

      {/* ======================================================================
          4. MOBILE VERSION FLOATING BOTTOM LIQUID GLASS NAVIGATION DOCK
          One-handed thumb navigation for APMC Yard Mobile users
         ====================================================================== */}
      <AnimatePresence>
        {effectiveDeviceVersion === 'mobile' && (
          <motion.nav
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
            aria-label="Mobile Bottom Navigation"
            className="fixed bottom-2.5 inset-x-2.5 z-40 max-w-lg mx-auto rounded-2xl liquid-glass-mobile-dock p-1.5 grid grid-cols-6 items-center gap-1 no-print select-none"
          >
            {MOBILE_DOCK_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectModule(item.id)}
                  className={`relative min-h-[44px] flex flex-col items-center justify-center py-1 px-1 rounded-xl transition-colors cursor-pointer ${
                    isActive ? 'text-slate-950 font-extrabold' : 'text-white/80 hover:text-white'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="mobileDockActivePill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl bg-amber-400 shadow-[0_4px_14px_rgba(251,191,36,0.5)]"
                    />
                  )}
                  <Icon className="relative z-10 w-4 h-4 shrink-0" />
                  <span className="relative z-10 text-[10px] mt-0.5 leading-none truncate max-w-full">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              className="relative min-h-[44px] flex flex-col items-center justify-center py-1 px-1 rounded-xl text-amber-300 hover:text-amber-200 cursor-pointer"
            >
              <Menu className="w-4 h-4 shrink-0" />
              <span className="text-[10px] font-bold mt-0.5 leading-none">Menu</span>
            </button>
          </motion.nav>
        )}
      </AnimatePresence>

      {/* Modals for Custom Device Uploads */}
      <ProfilePhotoModal
        isOpen={isProfileModalOpen}
        onClose={() => setIsProfileModalOpen(false)}
      />
      <BusinessLogoModal
        isOpen={isLogoModalOpen}
        onClose={() => setIsLogoModalOpen(false)}
      />
    </div>
  );
};

export default function App() {
  return (
    <MandiProvider>
      <MainWorkspace />
    </MandiProvider>
  );
}
