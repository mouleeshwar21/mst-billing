export type UserRole = 'owner' | 'office';

export interface ActiveSessionUser {
  id: string;
  name: string;
  role: UserRole;
  designation: string;
  avatarDataUrl?: string;
  loginAccountId?: 'mst2011' | 'mstraders2011';
  canViewProfitLoss?: boolean;
}

export interface MangoVarietyInfo {
  id: string;
  variety: string;
  kannadaName: string;
  ratePerKg: number;
  minRate: number;
  maxRate: number;
  updatedAt: string;
}

export interface Season {
  id: string;
  name: string;
  year: number;
  startDate: string;
  endDate?: string;
  endedAt?: string;
  isActive: boolean;
  isArchived: boolean;
  createdAt: string;
}

export interface Farmer {
  id: string;
  accountNumber: string; // e.g., F-101
  name: string;
  village: string;
  mobile: string;
  oldBalance: number; // Previous season due owed to MST (debit)
  advanceGiven: number; // Harvest advance given by MST (debit)
  notes?: string;
  seasonId: string;
  createdAt: string;
  updatedAt: string;
}

export type PartnerRole = 'buyer' | 'mandi_supplier' | 'both';

export interface Buyer {
  id: string;
  buyerCode: string; // e.g., B-01
  name: string;
  companyName?: string;
  /** Mandi firm / shop name — shown in dropdowns for two-way / mandi_supplier parties */
  mandiName?: string;
  /** Primary contact number of the mandi owner (separate from vehicle/driver mobile) */
  mandiMobile?: string;
  partnerRole?: PartnerRole;
  location: string;
  mobile: string;
  vehicleNumber: string;
  openingDeposit: number; // Advance credit deposited by buyer
  seasonId: string;
  createdAt: string;
  updatedAt: string;
}

export interface InwardLot {
  id: string;
  lotNumber: string; // Sequential daily lot number (1, 2, 3) or sub-lot (1.1, 1.2)
  barcode: string; // e.g., LOT-20260515-001
  date: string; // YYYY-MM-DD
  arrivalTime: string; // e.g., 06:45 AM
  farmerId: string;
  farmerName: string;
  accountNumber: string;
  village: string;
  mobile: string;
  variety: string;
  boxCount: number;
  totalWeightKg: number;
  transportRent: number;
  vehicleNumber?: string;
  status: 'Arrived' | 'Billed';
  linkedBillId?: string;
  seasonId: string;
  createdAt: string;
}

export interface FarmerBillItem {
  id: string;
  lotNumber: string;
  barcode?: string;
  variety: string;
  boxCount: number;
  quantityKg: number;
  ratePerKg: number;
  effectiveRatePerKg: number;
  unloadingApplicable: boolean;
  customUnloadedKg?: number;
  unloadingChargeItem: number;
  grossAmount: number;
}

export interface FarmerBill {
  id: string;
  billNumber: string; // e.g., MST-FB-2026-001
  date: string;
  farmerId: string;
  farmerName: string;
  accountNumber: string;
  village: string;
  mobile: string;
  items: FarmerBillItem[];
  totalWeightKg: number;
  grossAmount: number;
  unloadingRatePerKg: number; // Default ₹2.00/kg
  unloadingDeduction: number;
  vehicleRentDeduction: number;
  advanceDeduction: number;
  recoveredOpeningAdvance?: number;
  otherExpenditure: number;
  totalDeductions: number;
  netPayable: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  paymentMode: 'Cash' | 'UPI' | 'NEFT' | 'Credit';
  isGiven: boolean; // Handover status ✓ Given / ನೀಡಲಾಗಿದೆ
  givenAt?: string;
  givenBy?: string;
  printCount: number;
  lastPrintedAt?: string;
  linkedLotIds?: string[];
  linkedTollIds?: string[];
  seasonId: string;
  createdBy: string;
  createdAt: string;
}

export interface BuyerBillItem {
  id: string;
  variety: string;
  lotRef?: string;
  billingMode: 'boxes' | 'weight';
  crateWeightMethod?: 'fixed_per_crate' | 'gross_minus_tare';
  grossScaleKg?: number;
  tarePerCrateKg?: number;
  boxCount: number;
  weightPerBoxKg: number;
  totalWeightKg: number;
  rate: number; // Effective rate per KG
  rateUnit?: 'kg' | 'ton';
  enteredRate?: number;
  amount: number;
}

export interface BuyerBill {
  id: string;
  invoiceNumber: string; // e.g., MST-INV-2026-001
  date: string;
  buyerId: string;
  buyerCode: string; // e.g., B-01
  buyerName: string;
  location: string;
  mobile: string;
  vehicleNumber: string;
  driverName?: string;
  driverMobile?: string;
  gatePassNumber?: string;
  ewayBillNumber?: string;
  items: BuyerBillItem[];
  totalBoxes: number;
  totalWeightKg: number;
  subTotal: number;
  loadingCharge: number;
  tattiCharge: number; // Packing material / Tatti
  apmcCessAmount?: number;
  commissionRate: number; // %
  commissionAmount: number;
  rcApplicable: boolean;
  rcDeduction: number;
  otherCharges: number;
  netAmount: number;
  cashPaid: number;
  balanceDue: number;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  paymentMode: 'Cash' | 'UPI' | 'NEFT' | 'Credit';
  isGiven: boolean; // Handover status ✓ Given / ನೀಡಲಾಗಿದೆ
  givenAt?: string;
  givenBy?: string;
  printCount: number;
  lastPrintedAt?: string;
  linkedTollIds?: string[];
  billCategory?: 'mandi_dispatch' | 'export_sale';
  linkedExportLoadId?: string;
  linkedExportLoadNumber?: string;
  seasonId: string;
  createdBy: string;
  createdAt: string;
}

export interface MandiPurchaseItem {
  id: string;
  variety: string;
  lotRef?: string;
  billingMode?: 'boxes' | 'weight';
  boxCount: number;
  weightPerBoxKg: number;
  totalWeightKg: number;
  ratePerKg: number;
  amount: number;
}

export interface MandiPurchase {
  id: string;
  purchaseNumber: string; // e.g., MST-MP-2601
  date: string;
  supplierBuyerId: string; // Links directly to Buyer / Partner Mandi account for automatic ledger netting
  supplierCode: string;
  supplierName: string;
  supplierLocation: string;
  supplierMobile: string;
  vehicleNumber: string;
  items: MandiPurchaseItem[];
  totalBoxes: number;
  totalWeightKg: number;
  subTotal: number;
  mandiCommission: number;
  loadingAndPacking: number;
  transportToYard: number;
  otherCharges: number;
  rcApplicable?: boolean;
  rcDeduction?: number;
  netPurchaseAmount: number;
  paidAmount: number;
  balancePayable: number;
  paymentStatus: 'Paid' | 'Partial' | 'Unpaid';
  paymentMode: 'Cash' | 'UPI' | 'NEFT' | 'Credit';
  isGiven?: boolean;
  givenAt?: string;
  givenBy?: string;
  printCount?: number;
  lastPrintedAt?: string;
  linkedExportLoadId?: string;
  linkedExportLoadNumber?: string;
  notes?: string;
  seasonId: string;
  createdBy: string;
  createdAt: string;
}

export interface OwnVehicleCargoItem {
  id: string;
  sourceType: 'mandi_purchase' | 'my_mandi_toll' | 'yard_stock';
  sourcePurchaseId?: string;
  sourceTollId?: string;
  sourceLotId?: string;
  sourceRef: string;
  variety: string;
  boxCount: number;
  totalWeightKg: number;
  costRatePerKg: number;
  cargoCost: number;
}

export interface OwnVehicleExport {
  id: string;
  loadNumber: string; // e.g., MST-EXP-2026-001
  dispatchDate: string;
  vehicleNumber: string;
  driverName: string;
  driverMobile: string;
  destinationMarket: string;
  exportBuyerId?: string;
  exportBuyerCode?: string;
  exportBuyerName: string;
  postToExportBuyerLedger?: boolean;
  cargoItems: OwnVehicleCargoItem[];
  totalBoxes: number;
  totalWeightKg: number;
  totalCargoCost: number;
  vehicleFreight: number;
  packingAndBoxesCost: number;
  loadingAndLabourCost: number;
  exportAndCustomsCost: number;
  otherExpenses: number;
  totalExpenses: number;
  totalLandedCost: number;
  grossExportSale: number;
  destinationDeductions: number;
  netExportRealization: number;
  receivedAmount: number;
  balanceReceivable: number;
  netProfitLoss: number;
  status: 'Loading' | 'In Transit' | 'Sold / Realized' | 'Closed';
  linkedBuyerBillId?: string;
  linkedBuyerInvoiceNumber?: string;
  notes?: string;
  seasonId: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface LedgerTransaction {
  id: string;
  date: string;
  partyType: 'farmer' | 'buyer';
  partyId: string;
  partyName: string;
  partyCode: string;
  type:
    | 'Old Balance'
    | 'Harvest Advance'
    | 'Crop Credit (Patti)'
    | 'Farmer Payout'
    | 'Advance Deposit'
    | 'Dispatch Invoice'
    | 'Buyer Collection'
    | 'Mandi Purchase'
    | 'Mandi Purchase Payout'
    | 'Adjustment';
  description: string;
  credit: number;
  debit: number;
  paymentMode: string;
  referenceId?: string;
  allocations?: { billId: string; amount: number }[];
  seasonId: string;
  createdBy: string;
  createdAt: string;
}

export interface TollEntry {
  id: string;
  tollNumber: string; // e.g., TL-001
  date: string; // YYYY-MM-DD
  time: string; // e.g., 10:15 AM
  lotId?: string;
  lotNumber: string; // e.g., 1, 2, 1.1
  farmerId: string;
  farmerName: string;
  farmerAccountNumber: string;
  farmerVillage: string;
  buyerId: string;
  buyerName: string;
  buyerCode: string;
  buyerLocation: string;
  vehicleNumber?: string; // Lorry / Vehicle being loaded across multiple farmers
  loadSequence?: number; // Step 1, Step 2, Step 3 on the vehicle
  initialVehicleWeightKg?: number; // Vehicle weight before loading this farmer's mangoes
  finalVehicleWeightKg?: number; // Vehicle weight after loading this farmer's mangoes
  weighmentMode?: 'vehicle' | 'basket20'; // Lorry weighbridge vs 20 KG basket + odd KG for small lots
  basket20Count?: number; // Number of 20 KG baskets (multiplied by 20 KG)
  oddQuantityKg?: number; // Remaining loose/odd mango weight in KG
  weighmentStatus?: 'Pending Final Weight' | 'Completed';
  variety: string;
  boxCount: number;
  quantityKg: number; // Net Mango Weight = (finalVehicleWeightKg - initialVehicleWeightKg) OR (basket20Count * 20 + oddQuantityKg)
  referenceRatePerKg: number; // Agreed auction / reference rate per KG
  rateReferenceNote?: string; // Reference note for rate / quality / auction slip
  farmerBilled: boolean;
  buyerBilled: boolean;
  linkedFarmerBillId?: string;
  linkedBuyerBillId?: string;
  seasonId: string;
  createdBy: string;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  timestamp: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'PAYMENT' | 'HANDOVER' | 'PRINT' | 'LOGIN';
  module:
    | 'Inward Lots'
    | 'Toll Section'
    | 'Farmer Billing'
    | 'Buyer Invoices'
    | 'Mandi Purchase & Export'
    | 'Party Ledgers'
    | 'Contacts & CRM'
    | 'Old Balances'
    | 'Seasons & Rates'
    | 'Authentication';
  summary: string;
  userRole: string;
  userName: string;
  beforeDetails?: string;
  afterDetails?: string;
  seasonId?: string;
}

export interface OperatorAccount {
  id: string;
  name: string;
  password?: string;
  passwordSalt?: string;
  passwordHash?: string;
  role: UserRole;
  designation: string;
  birthday?: string; // MM-DD format, e.g., '06-11'
  birthdayLabel?: string; // Display format, e.g., '11 June'
  isSuperAdmin?: boolean;
  createdAt: string;
}

export interface UserProfileDoc {
  id: string;
  name: string;
  role: UserRole;
  designation: string;
  password?: string;
  passwordSalt?: string;
  passwordHash?: string;
  birthday?: string;
  birthdayLabel?: string;
  isOperatorAccount?: boolean;
  isSuperAdmin?: boolean;
  avatarDataUrl?: string;
  businessLogoDataUrl?: string;
  varieties?: string[];
  operationalRates?: {
    unloadingRatePerTon: number;
    loadingRatePerTon: number;
    farmerUnloadingRatePerKg: number;
  };
  defaultThemeId?: string;
  defaultGlassMode?: string;
  defaultDensityMode?: string;
  updatedAt: string;
}

export type ActiveModule =
  | 'dashboard'
  | 'inward_lots'
  | 'toll_section'
  | 'farmer_billing'
  | 'buyer_billing'
  | 'own_export'
  | 'bills_history'
  | 'party_ledgers'
  | 'contacts_crm'
  | 'old_balances'
  | 'rates_seasons'
  | 'reports_analytics'
  | 'profit_loss'
  | 'activity_logs'
  | 'settings';

export type BalanceDirectionFilter = 'all' | 'owe_me' | 'i_owe' | 'settled';
export type PrintPaperFormat = 'A4' | 'dot-matrix' | '80mm';
