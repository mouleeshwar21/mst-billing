export function formatINR(amount: number, showDecimals = true): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  }).format(Math.abs(safeAmount));
  return safeAmount < 0 ? `-${formatted}` : formatted;
}

export function formatNumberIN(num: number, decimals = 2): string {
  const safe = Number.isFinite(num) ? num : 0;
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function convertTwoDigit(n: number): string {
  if (n < 20) return ONES[n];
  const ten = Math.floor(n / 10);
  const one = n % 10;
  return `${TENS[ten]}${one > 0 ? ' ' + ONES[one] : ''}`;
}

export function amountToIndianWords(amount: number): string {
  const rounded = Math.round(Math.abs(amount || 0));
  if (rounded === 0) return 'Rupees Zero Only';

  let n = rounded;
  const parts: string[] = [];

  const crore = Math.floor(n / 10000000);
  n %= 10000000;
  if (crore > 0) {
    parts.push(`${convertTwoDigit(crore)} Crore`);
  }

  const lakh = Math.floor(n / 100000);
  n %= 100000;
  if (lakh > 0) {
    parts.push(`${convertTwoDigit(lakh)} Lakh`);
  }

  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (thousand > 0) {
    parts.push(`${convertTwoDigit(thousand)} Thousand`);
  }

  const hundred = Math.floor(n / 100);
  n %= 100;
  if (hundred > 0) {
    parts.push(`${ONES[hundred]} Hundred`);
  }

  if (n > 0) {
    if (parts.length > 0) parts.push('and');
    parts.push(convertTwoDigit(n));
  }

  return `Rupees ${parts.join(' ')} Only`;
}

export function generateLotBarcode(dateStr: string, lotNumber: string): string {
  const cleanDate = (dateStr || new Date().toISOString().slice(0, 10)).replace(/-/g, '');
  const cleanLot = lotNumber.replace(/\./g, 'S').padStart(3, '0');
  return `LOT-${cleanDate}-${cleanLot}`;
}

export function getTodayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getCurrentTimeFormatted(): string {
  return new Date().toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

export function formatDateTimeIN(isoStr?: string): string {
  if (!isoStr) return '—';
  const d = new Date(isoStr);
  if (Number.isNaN(d.getTime())) return isoStr;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// Deterministic pseudo-Code128 bar pattern generator for crisp SVG barcode labels
export function getBarcodeBars(code: string): number[] {
  const bars: number[] = [2, 1, 1, 2, 1, 2]; // Start pattern
  for (let i = 0; i < code.length; i++) {
    const charCode = code.charCodeAt(i);
    bars.push(((charCode >> 0) % 3) + 1);
    bars.push(((charCode >> 2) % 2) + 1);
    bars.push(((charCode >> 4) % 3) + 1);
    bars.push(((charCode >> 1) % 2) + 1);
  }
  bars.push(2, 3, 1, 1, 2); // Stop pattern
  return bars;
}

export const MANGO_VARIETIES: { name: string; kannada: string; defaultRate: number }[] = [
  { name: 'Totapuri', kannada: 'ತೋತಾಪುರಿ', defaultRate: 0 },
  { name: 'Alphonso / Badami', kannada: 'ಬಾದಾಮಿ / ಆಲ್ಫಾನ್ಸೊ', defaultRate: 0 },
  { name: 'Raspuri', kannada: 'ರಸಪುರಿ', defaultRate: 0 },
  { name: 'Mallika', kannada: 'ಮಲ್ಲಿಕಾ', defaultRate: 0 },
  { name: 'Neelam', kannada: 'ನೀಲಂ', defaultRate: 0 },
  { name: 'Sendhura', kannada: 'ಸಿಂಧೂರ', defaultRate: 0 },
  { name: 'Banganapalli / Benisha', kannada: 'ಬಂಗನಪಲ್ಲಿ / ಬೇನಿಷಾ', defaultRate: 0 },
  { name: 'Kesar', kannada: 'ಕೇಸರ್', defaultRate: 0 },
  { name: 'Dasheri', kannada: 'ದಶೇರಿ', defaultRate: 0 },
  { name: 'Chinna Rasalu', kannada: 'ಚಿನ್ನ ರಸಾಲು', defaultRate: 0 },
  { name: 'Pedda Rasalu', kannada: 'ಪೆದ್ದ ರಸಾಲು', defaultRate: 0 },
  { name: 'Imam Pasand / Himayat', kannada: 'ಇಮಾಮ್ ಪಸಂದ್ / ಹಿಮಾಯತ್', defaultRate: 0 },
  { name: 'Keel (Wastage)', kannada: 'ಕೀಲ್ (ವೇಸ್ಟೇಜ್)', defaultRate: 0 },
];

export function isWastageVariety(variety?: string): boolean {
  const v = (variety || '').toLowerCase();
  return v.includes('keel') || v.includes('wastage');
}

