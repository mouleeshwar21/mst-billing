import {
  Season,
  MangoVarietyInfo,
  Farmer,
  Buyer,
  InwardLot,
  FarmerBill,
  BuyerBill,
  LedgerTransaction,
  ActivityLog,
} from '../types';

export const BUSINESS_INFO = {
  appName: 'MST Billing',
  shortCode: 'MST',
  englishName: 'Sri Manjunathaswamy Traders',
  kannadaName: 'ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಟ್ರೇಡರ್ಸ್',
  invocation: '॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥',
  businessType: 'Mango Order Suppliers & Commission Agents',
  businessTypeKannada: 'ಮಾವು ಕಮಿಷನ್ ಏಜೆಂಟ್ ಮತ್ತು ಆರ್ಡರ್ ಸಪ್ಲೈಯರ್ಸ್',
  address: 'APMC Yard, Chintamani Road, Srinivaspur-563135',
  yardSubtitle: 'Srinivasapur APMC Yard',
  proprietor: 'M. Shivanna (ಮಾಲೀಕರು: ಎಂ. ಶಿವಣ್ಣ)',
  coProprietor: 'Mouleeshwar M S',
  officeStaff: 'Goutham B M, Adil Pasha',
  phones: ['9449481654', '9743127078', '9880215419'],
  singleAccount: {
    username: 'mst2011',
    phone: '9449481654 / 9743127078 / 9880215419',
    members: 'M. Shivanna, Mouleeshwar M S, Goutham B M, Adil Pasha',
  },
  ownersAccount: {
    username: 'mst2011',
    phone: '9743127078 / 9880215419',
    members: 'M. Shivanna & Mouleeshwar M S',
  },
  officeAccount: {
    username: 'mst2011',
    phone: '9449481654',
    members: 'Goutham B M & Adil Pasha',
  },
};

export const INITIAL_SEASONS: Season[] = [
  {
    id: 'SEASON-2026',
    name: '2026 Mango Harvest Season',
    year: 2026,
    startDate: '2026-03-01',
    endDate: '',
    isActive: true,
    isArchived: false,
    createdAt: '2026-03-01T06:00:00.000Z',
  },
];

// Master List of 28 Farmers (Account No, Name, Village, Mobile)
const RAW_MASTER_FARMERS: {
  accountNumber: string;
  name: string;
  village: string;
  mobile: string;
}[] = [
  { accountNumber: 'F-0001', name: 'Ramesh', village: 'Y Hosakote', mobile: '9741024367' },
  { accountNumber: 'F-0002', name: 'ShashiKumar', village: 'Shettimadamangala', mobile: '6361302772' },
  { accountNumber: 'F-0003', name: 'Nusurath Pasha', village: 'Upparapalli', mobile: '9743054909' },
  { accountNumber: 'F-0004', name: 'Shamareddy', village: 'Devireddipalli', mobile: '9448832793' },
  { accountNumber: 'F-0005', name: 'Krishnappa Netholu', village: 'Sriniivasapura', mobile: '9964623093' },
  { accountNumber: 'F-0006', name: 'Keshavmurthy', village: 'Pulgurkote', mobile: '990980753' },
  { accountNumber: 'F-0007', name: 'VenkataChalapathy', village: 'Pulgurkote', mobile: '9482776678' },
  { accountNumber: 'F-0008', name: 'Manju', village: 'Katarmuddalapalli', mobile: '9740500272' },
  { accountNumber: 'F-0009', name: 'Lakshmanna', village: 'Devireddipalli', mobile: 'N/A' },
  { accountNumber: 'F-0010', name: 'Shamagiri', village: 'Lakshmipura', mobile: '9743066805' },
  { accountNumber: 'F-0011', name: 'Manju', village: 'Jonnapalli', mobile: '9535774989' },
  { accountNumber: 'F-0012', name: 'Bipin', village: 'Chakapalli', mobile: '9743918686' },
  { accountNumber: 'F-0013', name: 'Lakshmidevamma', village: 'Upparapalli', mobile: '9964723837' },
  { accountNumber: 'F-0014', name: 'B B S Mango', village: 'Sriniivasapura', mobile: '9902790675' },
  { accountNumber: 'F-0015', name: 'Sonnapareddy', village: 'J. Thimmasandra', mobile: '8553344613' },
  { accountNumber: 'F-0016', name: 'Ansar Khan', village: 'Kadiri', mobile: '6301095123' },
  { accountNumber: 'F-0017', name: 'Shivanna P N', village: 'Upparapalli', mobile: '9964691126' },
  { accountNumber: 'F-0018', name: 'Ambrish', village: 'Gattahalli', mobile: '9738189219' },
  { accountNumber: 'F-0019', name: 'A G Narayanswamy', village: 'Shettihalli', mobile: '9663668554' },
  { accountNumber: 'F-0020', name: 'Shivashankar T N S', village: 'Thadigol', mobile: '9620372093' },
  { accountNumber: 'F-0021', name: 'M N K', village: 'Muthukapalli', mobile: '9902405394' },
  { accountNumber: 'F-0022', name: 'Rajanna', village: 'Yamanur', mobile: '8748067249' },
  { accountNumber: 'F-0023', name: 'Narayanamurthy', village: 'Shettihalli', mobile: '9945411160' },
  { accountNumber: 'F-0024', name: 'D V Srinivasreddy', village: 'Dimbala', mobile: '9844239425' },
  { accountNumber: 'F-0025', name: 'Gopal Sharma', village: 'Kotaballapalli', mobile: '9449262248' },
  { accountNumber: 'F-0026', name: 'V T Narayanareddy', village: 'Venkatapura', mobile: '9740574183' },
  { accountNumber: 'F-0027', name: 'Ravindra Chari', village: 'Upparapalli', mobile: '9620938085' },
  { accountNumber: 'F-0028', name: 'Redanna', village: 'Dimbala', mobile: '9916533274' },
];

export const INITIAL_FARMERS: Farmer[] = RAW_MASTER_FARMERS.map((f) => ({
  id: `FARMER-${f.accountNumber}`,
  accountNumber: f.accountNumber,
  name: f.name,
  village: f.village,
  mobile: f.mobile,
  oldBalance: 0,
  advanceGiven: 0,
  seasonId: 'SEASON-2026',
  createdAt: '2026-03-01T06:00:00.000Z',
  updatedAt: '2026-03-01T06:00:00.000Z',
}));

export const INITIAL_RATES: MangoVarietyInfo[] = [];
export const INITIAL_BUYERS: Buyer[] = [];
export const INITIAL_INWARD_LOTS: InwardLot[] = [];
export const INITIAL_FARMER_BILLS: FarmerBill[] = [];
export const INITIAL_BUYER_BILLS: BuyerBill[] = [];
export const INITIAL_TRANSACTIONS: LedgerTransaction[] = [];
export const INITIAL_ACTIVITY_LOGS: ActivityLog[] = [];

// IDs of previously seeded demo records to purge from Firestore for a clean start
export const LEGACY_DEMO_IDS: Record<string, string[]> = {
  seasons: ['SEASON-2025'],
  rates: [
    'RATE-BADAMI',
    'RATE-TOTAPURI',
    'RATE-BANGANAPALLI',
    'RATE-MALLIKA',
    'RATE-NEELAM',
    'RATE-SENDURA',
    'RATE-RASPURI',
  ],
  farmers: ['FARMER-101', 'FARMER-102', 'FARMER-103', 'FARMER-104'],
  buyers: ['BUYER-01', 'BUYER-02', 'BUYER-03'],
  inward_lots: [
    'LOT-20260515-001',
    'LOT-20260515-002S1',
    'LOT-20260515-002S2',
    'LOT-20260515-003',
  ],
  farmer_bills: ['FB-2026-001', 'FB-2026-002', 'FB-2026-003'],
  buyer_bills: ['BB-2026-001', 'BB-2026-002'],
  transactions: [
    'TX-F101-1',
    'TX-F101-2',
    'TX-F101-3',
    'TX-F101-4',
    'TX-F102-1',
    'TX-F102-2',
    'TX-F103-1',
    'TX-F103-2',
    'TX-F104-1',
    'TX-F104-2',
    'TX-B01-1',
    'TX-B01-2',
    'TX-B02-1',
    'TX-B02-2',
  ],
  activity_logs: ['LOG-001', 'LOG-002', 'LOG-003', 'LOG-004'],
};
