import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BalanceDirectionFilter,
  Buyer,
  BuyerBill,
  Farmer,
  FarmerBill,
  InwardLot,
  LedgerTransaction,
  MandiPurchase,
} from '../types';
import { BUSINESS_INFO } from '../data/seedData';
import {
  amountToIndianWords,
  formatDateTimeIN,
  formatNumberIN,
  getTodayISO,
} from './formatters';
import {
  computeBuyerStatementData,
  computeFarmerStatementData,
  formatPeriodLabel,
} from './statementHelpers';

type JsPdfWithAutoTable = jsPDF & {
  lastAutoTable?: { finalY: number };
};

export interface PdfLedgerPartyRow {
  id: string;
  partyType: 'farmer' | 'buyer';
  code: string;
  name: string;
  locationOrVillage: string;
  mobile: string;
  totalCredit: number;
  totalDebit: number;
  netBalance: number;
  owesToMst: boolean;
  mstOwesToParty: boolean;
  isSettled: boolean;
  absBalance: number;
}

const WATERMARK_IMAGE_PATH = '/assets/aistudio/watermark_3d5be2f0.jpeg';

const logoCache = new Map<string, string | null>();
let watermarkCache: { dataUrl: string; aspectRatio: number } | null | undefined;
const kannadaTextCache = new Map<
  string,
  { dataUrl: string; widthMm: number; heightMm: number } | null
>();

function formatPdfINR(amount: number, showDecimals = true): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = formatNumberIN(Math.abs(safe), showDecimals ? 2 : 0);
  return `${safe < 0 ? '-' : ''}Rs. ${formatted}`;
}

function sanitizeFileSlug(input: string): string {
  return (input || 'document')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function getLastTableY(doc: jsPDF, fallbackY: number): number {
  return (doc as JsPdfWithAutoTable).lastAutoTable?.finalY ?? fallbackY;
}

async function loadLogoPngDataUrl(src?: string): Promise<string | null> {
  if (!src || typeof document === 'undefined') return null;
  if (logoCache.has(src)) return logoCache.get(src) ?? null;

  const result = await new Promise<string | null>((resolve) => {
    const img = new Image();
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 1500);

    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
        ctx.fill();

        ctx.save();
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(img, 0, 0, size, size);
        ctx.restore();

        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(size / 2, size / 2, size / 2 - 2, 0, Math.PI * 2);
        ctx.stroke();

        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = src;
  });

  logoCache.set(src, result);
  return result;
}

async function loadWatermarkPngDataUrl(): Promise<{ dataUrl: string; aspectRatio: number } | null> {
  if (typeof document === 'undefined') return null;
  if (watermarkCache !== undefined) return watermarkCache;

  const result = await new Promise<{ dataUrl: string; aspectRatio: number } | null>((resolve) => {
    const img = new Image();
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        resolve(null);
      }
    }, 1800);

    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      try {
        const natW = img.naturalWidth || img.width;
        const natH = img.naturalHeight || img.height;
        if (!natW || !natH) {
          resolve(null);
          return;
        }
        const scale = Math.min(1, 900 / Math.max(natW, natH));
        const srcW = Math.max(10, Math.round(natW * scale));
        const srcH = Math.max(10, Math.round(natH * scale));

        const srcCanvas = document.createElement('canvas');
        srcCanvas.width = srcW;
        srcCanvas.height = srcH;
        const srcCtx = srcCanvas.getContext('2d');
        if (!srcCtx) {
          resolve(null);
          return;
        }
        srcCtx.drawImage(img, 0, 0, srcW, srcH);

        const imgData = srcCtx.getImageData(0, 0, srcW, srcH);
        const data = imgData.data;

        let minX = srcW;
        let minY = srcH;
        let maxX = 0;
        let maxY = 0;

        for (let y = 0; y < srcH; y++) {
          for (let x = 0; x < srcW; x++) {
            const idx = (y * srcW + x) * 4;
            const r = data[idx];
            const g = data[idx + 1];
            const b = data[idx + 2];
            const lum = 0.299 * r + 0.587 * g + 0.114 * b;

            if (lum < 246) {
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }

            // Fade white background cleanly to transparent and apply soft watermark opacity
            if (lum >= 248) {
              data[idx + 3] = 0;
            } else if (lum >= 232) {
              const t = (248 - lum) / 16;
              data[idx + 3] = Math.round(255 * 0.34 * t);
            } else {
              data[idx + 3] = Math.round(255 * 0.34);
            }
          }
        }

        srcCtx.putImageData(imgData, 0, 0);

        if (maxX <= minX || maxY <= minY) {
          minX = 0;
          minY = 0;
          maxX = srcW - 1;
          maxY = srcH - 1;
        }

        const pad = 6;
        const cx = Math.max(0, minX - pad);
        const cy = Math.max(0, minY - pad);
        const cw = Math.min(srcW - cx, maxX - minX + 1 + pad * 2);
        const ch = Math.min(srcH - cy, maxY - minY + 1 + pad * 2);

        const outCanvas = document.createElement('canvas');
        outCanvas.width = cw;
        outCanvas.height = ch;
        const outCtx = outCanvas.getContext('2d');
        if (!outCtx) {
          resolve(null);
          return;
        }
        outCtx.drawImage(srcCanvas, cx, cy, cw, ch, 0, 0, cw, ch);

        resolve({
          dataUrl: outCanvas.toDataURL('image/png'),
          aspectRatio: cw / ch,
        });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => {
      if (!settled) {
        settled = true;
        window.clearTimeout(timer);
        resolve(null);
      }
    };
    img.src = WATERMARK_IMAGE_PATH;
  });

  watermarkCache = result;
  return result;
}

function renderKannadaTextImage(
  text: string,
  options?: { fontSizePx?: number; color?: string; bold?: boolean }
): { dataUrl: string; widthMm: number; heightMm: number } | null {
  if (typeof document === 'undefined' || !text) return null;
  const fontSizePx = options?.fontSizePx ?? 24;
  const color = options?.color ?? '#1e293b';
  const bold = options?.bold ?? true;
  const cacheKey = `${text}|${fontSizePx}|${color}|${bold ? 'b' : 'n'}`;
  if (kannadaTextCache.has(cacheKey)) {
    return kannadaTextCache.get(cacheKey) ?? null;
  }

  try {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    const fontSpec = `${bold ? '700' : '500'} ${fontSizePx}px "Noto Sans Kannada", "Tunga", "Nirmala UI", sans-serif`;
    ctx.font = fontSpec;
    const metrics = ctx.measureText(text);
    const padX = 6;
    const padY = 6;
    const widthPx = Math.ceil(metrics.width + padX * 2);
    const heightPx = Math.ceil(fontSizePx * 1.45 + padY * 2);

    canvas.width = Math.max(widthPx, 10);
    canvas.height = Math.max(heightPx, 10);
    const drawCtx = canvas.getContext('2d');
    if (!drawCtx) return null;

    drawCtx.font = fontSpec;
    drawCtx.fillStyle = color;
    drawCtx.textBaseline = 'middle';
    drawCtx.fillText(text, padX, heightPx / 2);

    // 96px ~ 25.4mm at 1x, scale down cleanly by ~3x for sharp 288dpi print
    const pxToMm = 25.4 / 288;
    const payload = {
      dataUrl: canvas.toDataURL('image/png'),
      widthMm: Number((widthPx * pxToMm).toFixed(2)),
      heightMm: Number((heightPx * pxToMm).toFixed(2)),
    };
    kannadaTextCache.set(cacheKey, payload);
    return payload;
  } catch {
    return null;
  }
}

function stampPageFooters(
  doc: jsPDF,
  leftLabel: string,
  watermark?: { dataUrl: string; aspectRatio: number } | null
): void {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    if (watermark) {
      const targetW = Math.min(pageWidth, pageHeight) * 0.56;
      const targetH = targetW / (watermark.aspectRatio || 1);
      const wx = (pageWidth - targetW) / 2;
      const wy = (pageHeight - targetH) / 2;
      doc.addImage(watermark.dataUrl, 'PNG', wx, wy, targetW, targetH, 'mst-watermark', 'FAST');
    }

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(14, pageHeight - 12, pageWidth - 14, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(leftLabel, 14, pageHeight - 7.5);
    doc.text(`Page ${i} of ${totalPages}`, pageWidth - 14, pageHeight - 7.5, {
      align: 'right',
    });
  }
}

interface AdaptiveColumnStyle {
  cellWidth: number;
  halign?: 'left' | 'right' | 'center';
  fontStyle?: 'normal' | 'bold';
}

interface AdaptiveTableLayout {
  fontSize: number;
  cellPadding: number;
  columnStyles: Record<number, AdaptiveColumnStyle>;
}

function measureMultilineMaxWidth(doc: jsPDF, text: string): number {
  const str = String(text ?? '');
  if (!str) return 0;
  const lines = str.split('\n');
  let maxW = 0;
  for (const line of lines) {
    const w = doc.getTextWidth(line);
    if (w > maxW) maxW = w;
  }
  return maxW;
}

function computeAdaptiveTableLayout(
  doc: jsPDF,
  params: {
    availableWidth: number;
    headers: string[];
    body: string[][];
    foot?: string[][];
    baseFontSize: number;
    minFontSize?: number;
    cellPadding?: number;
    boldCols?: number[];
    haligns?: ('left' | 'right' | 'center')[];
    flexCols?: number[];
    minColWidths?: Record<number, number>;
    maxColWidths?: Record<number, number>;
  }
): AdaptiveTableLayout {
  const {
    availableWidth,
    headers,
    body,
    foot = [],
    baseFontSize,
    minFontSize = 6.4,
    cellPadding = 2,
    boldCols = [],
    haligns = [],
    flexCols = [],
    minColWidths = {},
    maxColWidths = {},
  } = params;

  const colCount = headers.length;
  const allRows = [...body, ...foot];

  const measureAt = (fontSize: number, pad: number): number[] => {
    const widths: number[] = [];
    for (let c = 0; c < colCount; c++) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(fontSize);
      let maxTextW = measureMultilineMaxWidth(doc, headers[c]);

      const isBoldCol = boldCols.includes(c);
      doc.setFont('helvetica', isBoldCol ? 'bold' : 'normal');
      doc.setFontSize(fontSize);
      for (const row of allRows) {
        const cellW = measureMultilineMaxWidth(doc, row[c] ?? '');
        if (cellW > maxTextW) maxTextW = cellW;
      }

      const minW = minColWidths[c] ?? 10;
      const maxW = maxColWidths[c] ?? availableWidth;
      const rawW = maxTextW + pad * 2 + 1.5;
      widths.push(Math.max(minW, Math.min(maxW, rawW)));
    }
    return widths;
  };

  let chosenFontSize = baseFontSize;
  let chosenPadding = cellPadding;
  let widths = measureAt(chosenFontSize, chosenPadding);
  let totalW = widths.reduce((sum, w) => sum + w, 0);

  if (totalW > availableWidth) {
    let f = baseFontSize - 0.25;
    while (f >= minFontSize - 0.001) {
      const testPad = f <= minFontSize + 0.3 ? Math.max(1.4, cellPadding - 0.35) : cellPadding;
      const testWidths = measureAt(f, testPad);
      const testTotal = testWidths.reduce((sum, w) => sum + w, 0);
      chosenFontSize = Number(f.toFixed(2));
      chosenPadding = testPad;
      widths = testWidths;
      totalW = testTotal;
      if (totalW <= availableWidth) {
        break;
      }
      f -= 0.25;
    }
  }

  if (totalW <= availableWidth) {
    const extra = availableWidth - totalW;
    if (extra > 0.2) {
      const targetCols = flexCols.length > 0 ? flexCols : headers.map((_, idx) => idx);
      const targetSum = targetCols.reduce((sum, c) => sum + widths[c], 0) || 1;
      for (const c of targetCols) {
        widths[c] += (extra * widths[c]) / targetSum;
      }
    }
  } else {
    // Keep non-flex (numeric/code/date) columns intact first; shrink flex columns proportionally
    const flexSet = new Set(flexCols);
    let fixedSum = 0;
    let flexSum = 0;
    for (let c = 0; c < colCount; c++) {
      if (flexSet.has(c)) flexSum += widths[c];
      else fixedSum += widths[c];
    }

    const minFlexFloor = 16;
    const minFlexRequired = flexCols.length * minFlexFloor;
    if (flexCols.length > 0 && availableWidth - fixedSum >= minFlexRequired) {
      const remainingForFlex = availableWidth - fixedSum;
      for (const c of flexCols) {
        widths[c] = Math.max(minFlexFloor, (widths[c] / (flexSum || 1)) * remainingForFlex);
      }
    } else {
      // Scale all columns proportionally above their minimum floor so table stays strictly within margins
      const floors = widths.map((_, c) =>
        flexSet.has(c) ? Math.max(14, minColWidths[c] ?? 14) : Math.max(9, minColWidths[c] ?? 9)
      );
      const floorSum = floors.reduce((sum, w) => sum + w, 0);
      if (floorSum >= availableWidth) {
        const scale = availableWidth / totalW;
        for (let c = 0; c < colCount; c++) {
          widths[c] = widths[c] * scale;
        }
      } else {
        const excessBudget = availableWidth - floorSum;
        const currentExcess = widths.reduce((sum, w, c) => sum + Math.max(0, w - floors[c]), 0) || 1;
        for (let c = 0; c < colCount; c++) {
          const colExcess = Math.max(0, widths[c] - floors[c]);
          widths[c] = floors[c] + (excessBudget * colExcess) / currentExcess;
        }
      }
    }
  }

  // Normalize floating-point rounding so total width matches availableWidth cleanly
  const rounded = widths.map((w) => Number(w.toFixed(2)));
  const roundedSum = rounded.reduce((s, w) => s + w, 0);
  const diff = Number((availableWidth - roundedSum).toFixed(2));
  const adjustIdx = flexCols.length > 0 ? flexCols[0] : colCount - 1;
  rounded[adjustIdx] = Number((rounded[adjustIdx] + diff).toFixed(2));

  const columnStyles: Record<number, AdaptiveColumnStyle> = {};
  for (let c = 0; c < colCount; c++) {
    columnStyles[c] = {
      cellWidth: rounded[c],
      ...(haligns[c] ? { halign: haligns[c] } : {}),
      ...(boldCols.includes(c) ? { fontStyle: 'bold' } : {}),
    };
  }

  return {
    fontSize: chosenFontSize,
    cellPadding: chosenPadding,
    columnStyles,
  };
}

/* ============================================================================
   1. BILLS & INVOICES PDF EXPORT (Farmer Harvest Patti & Buyer Dispatch Invoice)
   ============================================================================ */

function renderSingleBillPage(
  doc: jsPDF,
  bill: FarmerBill | BuyerBill | MandiPurchase,
  copyType: 'original' | 'duplicate',
  logoPng: string | null,
  invocationImg: { dataUrl: string; widthMm: number; heightMm: number } | null,
  kannadaNameImg: { dataUrl: string; widthMm: number; heightMm: number } | null
): void {
  const isFarmer = 'farmerId' in bill;
  const isMandiPurchase = 'purchaseNumber' in bill;
  const fb = bill as FarmerBill;
  const bb = bill as BuyerBill;
  const mp = bill as MandiPurchase;
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const accentRgb: [number, number, number] = isFarmer
    ? [20, 83, 45]
    : isMandiPurchase
    ? [16, 43, 36]
    : [15, 23, 42];
  const tintRgb: [number, number, number] = isFarmer
    ? [250, 248, 242]
    : isMandiPurchase
    ? [240, 253, 244]
    : [248, 250, 252];

  let y = 12;

  // Top strip: Phones | Invocation | Copy Badge
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Mob: ${BUSINESS_INFO.phones.join(', ')}`, marginX, y + 3);

  if (invocationImg) {
    doc.addImage(
      invocationImg.dataUrl,
      'PNG',
      pageWidth / 2 - invocationImg.widthMm / 2,
      y - 1.2,
      invocationImg.widthMm,
      invocationImg.heightMm
    );
  }

  const copyLabel =
    copyType === 'original'
      ? isFarmer
        ? 'FARMER COPY · ORIGINAL'
        : isMandiPurchase
        ? 'MANDI COPY · ORIGINAL'
        : 'BUYER COPY · ORIGINAL'
      : 'OFFICE COPY · DUPLICATE';

  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(pageWidth - marginX - 42, y - 1.5, 42, 5.5, 1, 1, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7);
  doc.setTextColor(30, 41, 59);
  doc.text(copyLabel, pageWidth - marginX - 21, y + 2.2, { align: 'center' });

  y += 6.5;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.25);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4;

  // Masthead: Logo + Business Details + Invoice Number Box
  const textStartX = logoPng ? marginX + 18 : marginX;
  if (logoPng) {
    doc.addImage(logoPng, 'PNG', marginX, y, 15, 15);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.text(BUSINESS_INFO.englishName.toUpperCase(), textStartX, y + 4.5);

  let headerSubY = y + 6;
  if (kannadaNameImg) {
    doc.addImage(
      kannadaNameImg.dataUrl,
      'PNG',
      textStartX,
      headerSubY - 0.5,
      kannadaNameImg.widthMm,
      kannadaNameImg.heightMm
    );
    headerSubY += kannadaNameImg.heightMm + 0.5;
  } else {
    headerSubY += 1.5;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(BUSINESS_INFO.businessType, textStartX, headerSubY + 2.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(BUSINESS_INFO.address, textStartX, headerSubY + 6.2);
  doc.text('Prop: M. Shivanna (Srinivasapur APMC Yard)', textStartX, headerSubY + 9.8);

  // Right Document Tag + Bill Number + Paid Pill
  const badgeW = 54;
  const badgeX = pageWidth - marginX - badgeW;
  doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.roundedRect(badgeX, y, badgeW, 7, 1.2, 1.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 255, 255);
  doc.text(
    isFarmer ? 'FARMER HARVEST PATTI' : isMandiPurchase ? 'MANDI PURCHASE BILL' : 'BUYER DISPATCH INVOICE',
    badgeX + badgeW / 2,
    y + 4.7,
    {
      align: 'center',
    }
  );

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(
    `No: ${isFarmer ? fb.billNumber : isMandiPurchase ? mp.purchaseNumber : bb.invoiceNumber}`,
    pageWidth - marginX,
    y + 11.5,
    {
      align: 'right',
    }
  );

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`Date: ${bill.date}`, pageWidth - marginX, y + 15.8, { align: 'right' });

  if (bill.paymentStatus === 'Paid') {
    doc.setFillColor(236, 253, 245);
    doc.setDrawColor(5, 150, 105);
    doc.setLineWidth(0.5);
    doc.roundedRect(pageWidth - marginX - 28, y + 17.5, 28, 5.5, 1, 1, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(4, 120, 87);
    doc.text('PAID IN FULL', pageWidth - marginX - 14, y + 21.2, { align: 'center' });
  }

  y = Math.max(y + 23, headerSubY + 12.5);
  doc.setDrawColor(accentRgb[0], accentRgb[1], accentRgb[2]);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4;

  // Party Information Box (Name & Location separated, dynamic height by character length)
  const midX = marginX + contentWidth * 0.56;
  const leftInnerW = midX - marginX - 7;
  const rightInnerW = marginX + contentWidth - midX - 4;

  if (isFarmer) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const nameLines = doc.splitTextToSize(fb.farmerName || '—', leftInnerW) as string[];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const villageLines = doc.splitTextToSize(
      `Location / Village: ${fb.village || '—'}`,
      leftInnerW
    ) as string[];
    const acLines = doc.splitTextToSize(`A/C No: ${fb.accountNumber}`, leftInnerW) as string[];

    const handoverStr = `Handover: ${
      fb.isGiven ? `Given (${formatDateTimeIN(fb.givenAt)})` : 'Pending Handover'
    }`;
    doc.setFont('helvetica', 'bold');
    const handoverLines = doc.splitTextToSize(handoverStr, rightInnerW) as string[];

    const leftH = 8 + nameLines.length * 4.3 + villageLines.length * 3.8 + acLines.length * 3.8 + 2;
    const rightH = 8 + 4.5 + handoverLines.length * 4 + 2;
    const partyBoxH = Math.max(20, leftH, rightH);

    doc.setFillColor(tintRgb[0], tintRgb[1], tintRgb[2]);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, contentWidth, partyBoxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('FARMER / GROWER DETAILS', marginX + 3.5, y + 4.5);
    doc.text('CONTACT & HANDOVER', midX, y + 4.5);

    let ly = y + 9.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, marginX + 3.5, ly);
    ly += nameLines.length * 4.3;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(villageLines, marginX + 3.5, ly);
    ly += villageLines.length * 3.8;
    doc.text(acLines, marginX + 3.5, ly);

    doc.text(`Mobile: ${fb.mobile || '—'}`, midX, y + 9.2);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(fb.isGiven ? 4 : 180, fb.isGiven ? 120 : 83, fb.isGiven ? 87 : 9);
    doc.text(handoverLines, midX, y + 14);

    y += partyBoxH + 4;
  } else if (isMandiPurchase) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const nameLines = doc.splitTextToSize(mp.supplierName || '—', leftInnerW) as string[];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const locationLines = doc.splitTextToSize(
      `Location / Market: ${mp.supplierLocation || '—'}`,
      leftInnerW
    ) as string[];
    const codeLines = doc.splitTextToSize(`Mandi Code: ${mp.supplierCode}`, leftInnerW) as string[];

    const lorryMobLines = doc.splitTextToSize(
      `Lorry: ${mp.vehicleNumber || 'N/A'}   |   Mob: ${mp.supplierMobile || '—'}`,
      rightInnerW
    ) as string[];
    const handoverLines = doc.splitTextToSize(
      `Handover: ${mp.isGiven ? 'Given / Settled' : 'Pending Handover'}`,
      rightInnerW
    ) as string[];

    const leftH = 8 + nameLines.length * 4.3 + locationLines.length * 3.8 + codeLines.length * 3.8 + 2;
    const rightH = 8 + lorryMobLines.length * 4 + handoverLines.length * 4 + 2;
    const partyBoxH = Math.max(20, leftH, rightH);

    doc.setFillColor(tintRgb[0], tintRgb[1], tintRgb[2]);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, contentWidth, partyBoxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('MANDI SUPPLIER DETAILS', marginX + 3.5, y + 4.5);
    doc.text('VEHICLE & HANDOVER STATUS', midX, y + 4.5);

    let ly = y + 9.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, marginX + 3.5, ly);
    ly += nameLines.length * 4.3;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(locationLines, marginX + 3.5, ly);
    ly += locationLines.length * 3.8;
    doc.text(codeLines, marginX + 3.5, ly);

    let rry = y + 9.2;
    doc.text(lorryMobLines, midX, rry);
    rry += lorryMobLines.length * 4 + 0.5;
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(mp.isGiven ? 4 : 180, mp.isGiven ? 120 : 83, mp.isGiven ? 87 : 9);
    doc.text(handoverLines, midX, rry);

    y += partyBoxH + 4;
  } else {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const nameLines = doc.splitTextToSize(bb.buyerName || '—', leftInnerW) as string[];
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    const locationLines = doc.splitTextToSize(
      `Location / Market: ${bb.location || '—'}`,
      leftInnerW
    ) as string[];
    const codeLines = doc.splitTextToSize(`Trader Code: ${bb.buyerCode}`, leftInnerW) as string[];

    const driverInfo = bb.driverName
      ? `   |   Driver: ${bb.driverName}${bb.driverMobile ? ` (${bb.driverMobile})` : ''}`
      : bb.driverMobile
      ? `   |   Driver Mob: ${bb.driverMobile}`
      : '';
    const lorryMobLines = doc.splitTextToSize(
      `Lorry: ${bb.vehicleNumber || 'N/A'}   |   Mob: ${bb.mobile || '—'}${driverInfo}`,
      rightInnerW
    ) as string[];
    const complianceStr = [
      bb.gatePassNumber ? `Gate Pass: ${bb.gatePassNumber}` : '',
      bb.ewayBillNumber ? `E-Way: ${bb.ewayBillNumber}` : '',
    ]
      .filter(Boolean)
      .join('   |   ');
    const complianceLines = complianceStr
      ? (doc.splitTextToSize(complianceStr, rightInnerW) as string[])
      : [];
    const handoverLines = doc.splitTextToSize(
      `Handover: ${bb.isGiven ? 'Given / Dispatched' : 'Pending Handover'}`,
      rightInnerW
    ) as string[];

    const leftH = 8 + nameLines.length * 4.3 + locationLines.length * 3.8 + codeLines.length * 3.8 + 2;
    const rightH =
      8 +
      lorryMobLines.length * 4 +
      (complianceLines.length > 0 ? complianceLines.length * 3.8 + 0.5 : 0) +
      handoverLines.length * 4 +
      2;
    const partyBoxH = Math.max(20, leftH, rightH);

    doc.setFillColor(tintRgb[0], tintRgb[1], tintRgb[2]);
    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, contentWidth, partyBoxH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text('BUYER / TRADER DETAILS', marginX + 3.5, y + 4.5);
    doc.text('DISPATCH LOGISTICS & STATUS', midX, y + 4.5);

    let ly = y + 9.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(nameLines, marginX + 3.5, ly);
    ly += nameLines.length * 4.3;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(51, 65, 85);
    doc.text(locationLines, marginX + 3.5, ly);
    ly += locationLines.length * 3.8;
    doc.text(codeLines, marginX + 3.5, ly);

    let rry = y + 9.2;
    doc.text(lorryMobLines, midX, rry);
    rry += lorryMobLines.length * 4 + 0.5;
    if (complianceLines.length > 0) {
      doc.text(complianceLines, midX, rry);
      rry += complianceLines.length * 3.8 + 0.5;
    }
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(bb.isGiven ? 4 : 180, bb.isGiven ? 120 : 83, bb.isGiven ? 87 : 9);
    doc.text(handoverLines, midX, rry);

    y += partyBoxH + 4;
  }

  // Line Items Table (adaptive column widths & row heights by character size)
  if (isFarmer) {
    const headRow = ['Lot #', 'Mango Variety', 'Loose Net (KG)', 'Rate / KG', 'Gross Amount'];
    const bodyRows = fb.items.map((item) => [
      `#${item.lotNumber}`,
      item.variety,
      formatNumberIN(item.quantityKg, 1),
      formatPdfINR(item.effectiveRatePerKg, true),
      formatPdfINR(item.grossAmount, false),
    ]);
    const layout = computeAdaptiveTableLayout(doc, {
      availableWidth: contentWidth,
      headers: headRow,
      body: bodyRows,
      baseFontSize: 8.5,
      minFontSize: 7.2,
      cellPadding: 2.4,
      boldCols: [0, 4],
      haligns: ['left', 'left', 'right', 'right', 'right'],
      flexCols: [1],
      minColWidths: { 0: 15, 1: 42 },
    });

    autoTable(doc, {
      startY: y,
      tableWidth: contentWidth,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        overflow: 'linebreak',
        valign: 'middle',
        cellPadding: layout.cellPadding,
      },
      headStyles: {
        fillColor: accentRgb,
        textColor: [255, 255, 255],
        fontSize: Math.max(7.2, layout.fontSize - 0.4),
        fontStyle: 'bold',
        cellPadding: layout.cellPadding,
      },
      bodyStyles: {
        fontSize: layout.fontSize,
        textColor: [15, 23, 42],
        cellPadding: layout.cellPadding,
      },
      alternateRowStyles: {
        fillColor: [250, 250, 249],
      },
      columnStyles: layout.columnStyles,
      head: [headRow],
      body: bodyRows,
    });
  } else if (isMandiPurchase) {
    const headRow = ['Mango Variety', 'Stock Form', 'Loose Net (KG)', 'Rate / KG', 'Gross Amount'];
    const bodyRows = mp.items.map((item) => [
      item.variety,
      'Loose Bulk',
      formatNumberIN(item.totalWeightKg, 1),
      formatPdfINR(item.ratePerKg, true),
      formatPdfINR(item.amount, false),
    ]);
    const layout = computeAdaptiveTableLayout(doc, {
      availableWidth: contentWidth,
      headers: headRow,
      body: bodyRows,
      baseFontSize: 8.5,
      minFontSize: 7.2,
      cellPadding: 2.4,
      boldCols: [4],
      haligns: ['left', 'left', 'right', 'right', 'right'],
      flexCols: [0],
      minColWidths: { 0: 44, 1: 22 },
    });

    autoTable(doc, {
      startY: y,
      tableWidth: contentWidth,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        overflow: 'linebreak',
        valign: 'middle',
        cellPadding: layout.cellPadding,
      },
      headStyles: {
        fillColor: accentRgb,
        textColor: [255, 255, 255],
        fontSize: Math.max(7.2, layout.fontSize - 0.4),
        fontStyle: 'bold',
        cellPadding: layout.cellPadding,
      },
      bodyStyles: {
        fontSize: layout.fontSize,
        textColor: [15, 23, 42],
        cellPadding: layout.cellPadding,
      },
      alternateRowStyles: {
        fillColor: [240, 253, 244],
      },
      columnStyles: layout.columnStyles,
      head: [headRow],
      body: bodyRows,
    });
  } else {
    const headRow = ['Mango Variety', 'Mode', 'Crates / Tare', 'Total KG', 'Rate', 'Gross Amount'];
    const bodyRows = bb.items.map((item) => {
      const crateText =
        item.billingMode === 'boxes'
          ? item.crateWeightMethod === 'gross_minus_tare'
            ? `${item.boxCount} C (${item.grossScaleKg || 0}-${Number(((item.boxCount || 0) * (item.tarePerCrateKg || 0)).toFixed(1))}kg)`
            : `${item.boxCount} x ${item.weightPerBoxKg}kg`
          : 'Loose Weight';
      const rateText =
        item.rateUnit === 'ton' && item.enteredRate
          ? `${formatPdfINR(item.enteredRate, true)}/T`
          : `${formatPdfINR(item.rate, true)}/kg`;
      return [
        item.variety,
        item.billingMode === 'boxes' ? 'Crates' : 'Loose',
        crateText,
        formatNumberIN(item.totalWeightKg, 1),
        rateText,
        formatPdfINR(item.amount, false),
      ];
    });
    const layout = computeAdaptiveTableLayout(doc, {
      availableWidth: contentWidth,
      headers: headRow,
      body: bodyRows,
      baseFontSize: 8.5,
      minFontSize: 7.2,
      cellPadding: 2.4,
      boldCols: [5],
      haligns: ['left', 'left', 'right', 'right', 'right', 'right'],
      flexCols: [0, 2],
      minColWidths: { 0: 34, 1: 16 },
    });

    autoTable(doc, {
      startY: y,
      tableWidth: contentWidth,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        overflow: 'linebreak',
        valign: 'middle',
        cellPadding: layout.cellPadding,
      },
      headStyles: {
        fillColor: accentRgb,
        textColor: [255, 255, 255],
        fontSize: Math.max(7.2, layout.fontSize - 0.4),
        fontStyle: 'bold',
        cellPadding: layout.cellPadding,
      },
      bodyStyles: {
        fontSize: layout.fontSize,
        textColor: [15, 23, 42],
        cellPadding: layout.cellPadding,
      },
      alternateRowStyles: {
        fillColor: [248, 250, 252],
      },
      columnStyles: layout.columnStyles,
      head: [headRow],
      body: bodyRows,
    });
  }

  y = getLastTableY(doc, y + 30) + 6;
  const pageHeight = doc.internal.pageSize.getHeight();
  if (y + 72 > pageHeight - 16) {
    doc.addPage();
    y = 18;
  }

  // Summary Breakdown & Amount in Words (2 Columns, dynamic height)
  const leftColW = contentWidth * 0.46;
  const rightColX = marginX + leftColW + 6;
  const rightColW = contentWidth - leftColW - 6;

  const netVal = isFarmer ? fb.netPayable : isMandiPurchase ? mp.netPurchaseAmount : bb.netAmount;
  const words = amountToIndianWords(netVal);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  const wordLines = doc.splitTextToSize(words, leftColW - 7) as string[];

  const summaryRows: { label: string; value: string; bold?: boolean; highlight?: 'net' | 'paid' | 'due' }[] = isFarmer
    ? [
        { label: 'Total Weight', value: `${formatNumberIN(fb.totalWeightKg, 1)} KG` },
        { label: 'Gross Amount', value: formatPdfINR(fb.grossAmount, false), bold: true },
        {
          label: `Unloading (${fb.unloadingRatePerKg >= 10 ? `Rs.${fb.unloadingRatePerKg}/1000kg` : `Rs.${fb.unloadingRatePerKg}/kg`})`,
          value: `- ${formatPdfINR(fb.unloadingDeduction, false)}`,
        },
        { label: 'Vehicle Rent', value: `- ${formatPdfINR(fb.vehicleRentDeduction, false)}` },
        ...(fb.advanceDeduction > 0
          ? [{ label: 'Advance Deduction', value: `- ${formatPdfINR(fb.advanceDeduction, false)}` }]
          : []),
        ...(fb.otherExpenditure > 0
          ? [{ label: 'Weighment Fee / Other Exp.', value: `- ${formatPdfINR(fb.otherExpenditure, false)}` }]
          : []),
        {
          label: 'Total Expenditures',
          value: `- ${formatPdfINR(fb.totalDeductions, false)}`,
          bold: true,
        },
        {
          label: 'NET PAYABLE',
          value: formatPdfINR(fb.netPayable, false),
          bold: true,
          highlight: 'net',
        },
        {
          label: 'Paid Amount',
          value: formatPdfINR(fb.paidAmount, false),
          bold: true,
          highlight: 'paid',
        },
        {
          label: 'Balance Due',
          value: formatPdfINR(fb.balanceAmount, false),
          bold: true,
          highlight: 'due',
        },
      ]
    : isMandiPurchase
    ? [
        {
          label: `Total Gross (${formatNumberIN(mp.totalWeightKg, 1)} KG)`,
          value: formatPdfINR(mp.subTotal, false),
          bold: true,
        },
        { label: 'Loading Charges', value: `+ ${formatPdfINR(mp.loadingAndPacking || 0, false)}` },
        ...(mp.mandiCommission > 0
          ? [{ label: 'Mandi Commission', value: `+ ${formatPdfINR(mp.mandiCommission, false)}` }]
          : []),
        ...(mp.transportToYard > 0
          ? [{ label: 'Transport Charges', value: `+ ${formatPdfINR(mp.transportToYard, false)}` }]
          : []),
        { label: 'Other Charges', value: `+ ${formatPdfINR(mp.otherCharges || 0, false)}` },
        ...(mp.rcApplicable && (mp.rcDeduction || 0) > 0
          ? [{ label: '2% RC Deduction', value: `- ${formatPdfINR(mp.rcDeduction || 0, false)}` }]
          : []),
        {
          label: 'TOTAL NET PURCHASE',
          value: formatPdfINR(mp.netPurchaseAmount, false),
          bold: true,
          highlight: 'net',
        },
        {
          label: 'Cash / Payment Paid',
          value: formatPdfINR(mp.paidAmount, false),
          bold: true,
          highlight: 'paid',
        },
        {
          label: 'Balance Payable',
          value: formatPdfINR(mp.balancePayable, false),
          bold: true,
          highlight: 'due',
        },
      ]
    : [
        {
          label: `Total Gross (${formatNumberIN(bb.totalWeightKg, 1)} KG)`,
          value: formatPdfINR(bb.subTotal, false),
          bold: true,
        },
        { label: 'Loading Charges', value: `+ ${formatPdfINR(bb.loadingCharge, false)}` },
        ...(bb.apmcCessAmount && bb.apmcCessAmount > 0
          ? [{ label: 'APMC Market Cess', value: `+ ${formatPdfINR(bb.apmcCessAmount, false)}` }]
          : []),
        ...(bb.tattiCharge > 0
          ? [{ label: 'Tatti / Packing', value: `+ ${formatPdfINR(bb.tattiCharge, false)}` }]
          : []),
        ...(bb.commissionAmount > 0
          ? [{ label: 'Mandi Commission', value: `+ ${formatPdfINR(bb.commissionAmount, false)}` }]
          : []),
        { label: 'Other Charges', value: `+ ${formatPdfINR(bb.otherCharges, false)}` },
        ...(bb.rcApplicable
          ? [{ label: '2% RC Deduction', value: `- ${formatPdfINR(bb.rcDeduction, false)}` }]
          : []),
        {
          label: 'TOTAL NET AMOUNT',
          value: formatPdfINR(bb.netAmount, false),
          bold: true,
          highlight: 'net',
        },
        {
          label: 'Cash / Payment Recd',
          value: formatPdfINR(bb.cashPaid, false),
          bold: true,
          highlight: 'paid',
        },
        {
          label: 'Remaining Balance',
          value: formatPdfINR(bb.balanceDue, false),
          bold: true,
          highlight: 'due',
        },
      ];

  const rowH = 5.6;
  const rightBoxH = summaryRows.length * rowH + 4;
  const minLeftH = 12 + wordLines.length * 4 + 19;
  const leftBoxH = Math.max(38, minLeftH, rightBoxH);

  // Left Box: Words + Payment Info
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(marginX, y, leftColW, leftBoxH, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('AMOUNT IN WORDS', marginX + 3.5, y + 5.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(15, 23, 42);
  doc.text(wordLines, marginX + 3.5, y + 11);

  const metaY = y + 12 + wordLines.length * 4 + 3;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    `Payment Status: ${bill.paymentStatus.toUpperCase()} (${bill.paymentMode})`,
    marginX + 3.5,
    metaY
  );
  doc.text(`Prepared By: ${bill.createdBy || 'MST'}`, marginX + 3.5, metaY + 5);
  doc.text(`Doc ID: ${bill.id}`, marginX + 3.5, metaY + 10);

  // Right Box: Line-by-line Financial Summary
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(rightColX, y, rightColW, rightBoxH, 1.5, 1.5, 'FD');

  let ry = y + 5;
  for (const row of summaryRows) {
    if (row.highlight === 'net') {
      doc.setFillColor(accentRgb[0], accentRgb[1], accentRgb[2]);
      doc.rect(rightColX + 0.5, ry - 4, rightColW - 1, rowH + 0.4, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.8);
    } else {
      doc.setFont('helvetica', row.bold ? 'bold' : 'normal');
      doc.setFontSize(8);
      if (row.highlight === 'paid') {
        doc.setTextColor(4, 120, 87);
      } else if (row.highlight === 'due') {
        doc.setTextColor(180, 83, 9);
      } else {
        doc.setTextColor(30, 41, 59);
      }
    }
    doc.text(row.label, rightColX + 3, ry);
    doc.text(row.value, rightColX + rightColW - 3, ry, { align: 'right' });
    ry += rowH;
  }

  // Signatures block below both summary columns
  const sigY = y + Math.max(leftBoxH, rightBoxH) + 12;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(marginX, sigY, marginX + 55, sigY);
  doc.line(pageWidth - marginX - 65, sigY, pageWidth - marginX, sigY);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text('Receiver / Party Signature', marginX, sigY + 4.5);
  doc.text('For Sri Manjunathaswamy Traders (MST)', pageWidth - marginX, sigY + 4.5, {
    align: 'right',
  });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Authorized Mandi Signatory', pageWidth - marginX, sigY + 8.5, {
    align: 'right',
  });
}

export async function downloadBillsPdf(params: {
  bills: (FarmerBill | BuyerBill | MandiPurchase)[];
  businessLogo?: string;
  copyMode?: 'original' | 'duplicate' | 'both';
  fileName?: string;
}): Promise<void> {
  const { bills, businessLogo, copyMode = 'original', fileName } = params;
  if (!bills || bills.length === 0) return;

  const [logoPng, watermarkPng, invocationImg, kannadaNameImg] = await Promise.all([
    loadLogoPngDataUrl(businessLogo),
    loadWatermarkPngDataUrl(),
    Promise.resolve(
      renderKannadaTextImage(BUSINESS_INFO.invocation, {
        fontSizePx: 22,
        color: '#0f172a',
        bold: true,
      })
    ),
    Promise.resolve(
      renderKannadaTextImage(BUSINESS_INFO.kannadaName, {
        fontSizePx: 22,
        color: '#334155',
        bold: true,
      })
    ),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const copies: ('original' | 'duplicate')[] =
    copyMode === 'both' ? ['original', 'duplicate'] : [copyMode];

  let isFirstPage = true;
  for (const bill of bills) {
    for (const c of copies) {
      if (!isFirstPage) {
        doc.addPage();
      }
      isFirstPage = false;
      renderSingleBillPage(doc, bill, c, logoPng, invocationImg, kannadaNameImg);
    }
  }

  stampPageFooters(
    doc,
    `Sri Manjunathaswamy Traders (MST) · Srinivasapur APMC Yard · Generated ${formatDateTimeIN(new Date().toISOString())}`,
    watermarkPng
  );

  let resolvedName = fileName;
  if (!resolvedName) {
    if (bills.length === 1) {
      const b = bills[0];
      if ('farmerId' in b) {
        const fb = b as FarmerBill;
        resolvedName = `MST-Farmer-Patti-${sanitizeFileSlug(fb.billNumber)}-${sanitizeFileSlug(fb.farmerName)}.pdf`;
      } else if ('purchaseNumber' in b) {
        const mp = b as MandiPurchase;
        resolvedName = `MST-Mandi-Purchase-${sanitizeFileSlug(mp.purchaseNumber)}-${sanitizeFileSlug(mp.supplierName)}.pdf`;
      } else {
        const bb = b as BuyerBill;
        resolvedName = `MST-Buyer-Invoice-${sanitizeFileSlug(bb.invoiceNumber)}-${sanitizeFileSlug(bb.buyerName)}.pdf`;
      }
    } else {
      const hasFarmer = bills.some((b) => 'farmerId' in b);
      const hasMandiPurchase = bills.some((b) => 'purchaseNumber' in b);
      const hasBuyer = bills.some((b) => !('farmerId' in b) && !('purchaseNumber' in b));
      const scopeCount = [hasFarmer, hasMandiPurchase, hasBuyer].filter(Boolean).length;
      const scope =
        scopeCount > 1
          ? 'Bills'
          : hasFarmer
          ? 'Farmer-Pattis'
          : hasMandiPurchase
          ? 'Mandi-Purchase-Bills'
          : 'Buyer-Invoices';
      resolvedName = `MST-${scope}-${bills.length}-Docs-${getTodayISO()}.pdf`;
    }
  }

  doc.save(resolvedName);
}

/* ============================================================================
   2. PARTY STATEMENT PDF EXPORT (Farmer Grower Passbook & Buyer Receivables)
   ============================================================================ */

export async function downloadPartyStatementPdf(params: {
  partyType: 'farmer' | 'buyer';
  farmer?: Farmer;
  buyer?: Buyer;
  farmerBills: FarmerBill[];
  buyerBills: BuyerBill[];
  inwardLots: InwardLot[];
  mandiPurchases?: MandiPurchase[];
  transactions: LedgerTransaction[];
  businessLogo?: string;
  fromDate?: string;
  toDate?: string;
  seasonLabel?: string;
}): Promise<void> {
  const {
    partyType,
    farmer,
    buyer,
    farmerBills,
    buyerBills,
    inwardLots,
    mandiPurchases = [],
    transactions,
    businessLogo,
    fromDate,
    toDate,
    seasonLabel,
  } = params;

  if (partyType === 'farmer' && !farmer) return;
  if (partyType === 'buyer' && !buyer) return;

  const [logoPng, watermarkPng, invocationImg] = await Promise.all([
    loadLogoPngDataUrl(businessLogo),
    loadWatermarkPngDataUrl(),
    Promise.resolve(
      renderKannadaTextImage(BUSINESS_INFO.invocation, {
        fontSizePx: 22,
        color: '#14532d',
        bold: true,
      })
    ),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;
  const periodStr = formatPeriodLabel(fromDate, toDate, seasonLabel);

  if (partyType === 'farmer' && farmer) {
    const data = computeFarmerStatementData(
      farmer,
      farmerBills,
      inwardLots,
      transactions,
      fromDate,
      toDate
    );
    const statementRef = `MST-F-STMT-${farmer.accountNumber.replace(/[^A-Z0-9]/gi, '')}`;
    const isSettled = Math.abs(data.closingBalance) < 0.01;
    const mstOwesFarmer = data.closingBalance > 0.01;

    let y = 12;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(20, 83, 45);
    doc.text('APMC GROWER PASSBOOK · COMMISSION MANDI', marginX, y + 3);
    if (invocationImg) {
      doc.addImage(
        invocationImg.dataUrl,
        'PNG',
        pageWidth / 2 - invocationImg.widthMm / 2,
        y - 1.2,
        invocationImg.widthMm,
        invocationImg.heightMm
      );
    }
    doc.setTextColor(87, 83, 78);
    doc.text(`REF: ${statementRef}`, pageWidth - marginX, y + 3, { align: 'right' });

    y += 7;
    const textStartX = logoPng ? marginX + 17 : marginX;
    if (logoPng) {
      doc.addImage(logoPng, 'PNG', marginX, y, 14, 14);
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(20, 83, 45);
    doc.text(BUSINESS_INFO.englishName.toUpperCase(), textStartX, y + 4.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(68, 64, 60);
    doc.text(
      'Srinivasapur APMC Yard, Kolar Dist., Karnataka · Wholesale Mango Mandi & Patti Agents',
      textStartX,
      y + 9
    );
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(146, 64, 14);
    doc.text('Grower Harvest & Settlement Statement', textStartX, y + 13.5);

    // Period Box
    doc.setFillColor(250, 248, 242);
    doc.setDrawColor(214, 211, 209);
    doc.roundedRect(pageWidth - marginX - 56, y, 56, 15, 1, 1, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(120, 113, 108);
    doc.text('STATEMENT ISSUED', pageWidth - marginX - 53, y + 4);
    doc.setFontSize(7.8);
    doc.setTextColor(15, 23, 42);
    doc.text(formatDateTimeIN(new Date().toISOString()), pageWidth - marginX - 53, y + 8.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(87, 83, 78);
    const periodLines = doc.splitTextToSize(`Period: ${periodStr}`, 50);
    doc.text(periodLines[0] || '', pageWidth - marginX - 53, y + 12.2);

    y += 18;
    doc.setDrawColor(20, 83, 45);
    doc.setLineWidth(0.7);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 4;

    // Grower Identity Card (Separate Name & Village/Location columns, dynamically sized by character length)
    const idCols = [
      { x: marginX + 3, w: contentWidth * 0.34 - 4 },
      { x: marginX + contentWidth * 0.34 + 2, w: contentWidth * 0.28 - 4 },
      { x: marginX + contentWidth * 0.62 + 2, w: contentWidth * 0.19 - 4 },
      { x: marginX + contentWidth * 0.81 + 2, w: contentWidth * 0.19 - 5 },
    ];

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    const fNameLines = doc.splitTextToSize(farmer.name || '—', idCols[0].w) as string[];
    const fVillageLines = doc.splitTextToSize(farmer.village || '—', idCols[1].w) as string[];
    const fAcLines = doc.splitTextToSize(farmer.accountNumber || '—', idCols[2].w) as string[];
    const fMobLines = doc.splitTextToSize(farmer.mobile || '—', idCols[3].w) as string[];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    const fVarLines = doc.splitTextToSize(
      `Varieties: ${data.varietiesSummary || '—'}`,
      idCols[0].w + idCols[1].w
    ) as string[];

    const topLinesMax = Math.max(
      fNameLines.length,
      fVillageLines.length,
      fAcLines.length,
      fMobLines.length
    );
    const topBlockH = 7.5 + topLinesMax * 4;
    const identityCardH = Math.max(17, topBlockH + Math.max(1, fVarLines.length) * 3.5 + 2.5);

    doc.setFillColor(250, 248, 242);
    doc.setDrawColor(214, 211, 209);
    doc.setLineWidth(0.3);
    doc.roundedRect(marginX, y, contentWidth, identityCardH, 1.2, 1.2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(120, 113, 108);
    doc.text('GROWER NAME', idCols[0].x, y + 4);
    doc.text('LOCATION / VILLAGE', idCols[1].x, y + 4);
    doc.text('ACCOUNT NO.', idCols[2].x, y + 4);
    doc.text('MOBILE', idCols[3].x, y + 4);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.2);
    doc.setTextColor(15, 23, 42);
    doc.text(fNameLines, idCols[0].x, y + 8.6);
    doc.text(fVillageLines, idCols[1].x, y + 8.6);
    doc.setTextColor(20, 83, 45);
    doc.text(fAcLines, idCols[2].x, y + 8.6);
    doc.setTextColor(15, 23, 42);
    doc.text(fMobLines, idCols[3].x, y + 8.6);

    const subRowY = y + topBlockH + 1.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(87, 83, 78);
    doc.text(fVarLines, idCols[0].x, subRowY);
    doc.text(`Lots: ${data.lotsInRange.length}  |  Season: ${seasonLabel || 'All'}`, idCols[2].x, subRowY);
    doc.text(`Pattis: ${data.billsInRange.length}`, idCols[3].x, subRowY);

    y += identityCardH + 3.5;

    // 4 KPI Cards
    const cardW = (contentWidth - 6) / 4;
    const kpis = [
      {
        title: 'HARVEST SUPPLIED',
        val: `${formatNumberIN(data.totalKg, 1)} KG`,
        sub: `Loose Bulk · ${data.billsInRange.length} Patti(s)`,
        color: [15, 23, 42] as [number, number, number],
      },
      {
        title: 'GROSS AUCTION VALUE',
        val: formatPdfINR(data.totalGross, false),
        sub: `Ded: ${formatPdfINR(data.totalDeductions, false)}`,
        color: [15, 23, 42] as [number, number, number],
      },
      {
        title: 'NET PATTI CREDITS (+)',
        val: formatPdfINR(data.totalPeriodCredit),
        sub: data.hasPriorEntries
          ? `Op B/F: ${formatPdfINR(data.openingBalance, false)}`
          : 'Crop earnings credited',
        color: [20, 83, 45] as [number, number, number],
      },
      {
        title: 'ADVANCES & PAYOUTS (-)',
        val: formatPdfINR(data.totalPeriodDebit),
        sub: 'Old bal, advances & payouts',
        color: [146, 64, 14] as [number, number, number],
      },
    ];
    kpis.forEach((k, idx) => {
      const kx = marginX + idx * (cardW + 2);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(214, 211, 209);
      doc.roundedRect(kx, y, cardW, 17, 1, 1, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(120, 113, 108);
      doc.text(k.title, kx + 2.5, y + 4.2);
      doc.setFontSize(9.5);
      doc.setTextColor(k.color[0], k.color[1], k.color[2]);
      doc.text(k.val, kx + 2.5, y + 10);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.8);
      doc.setTextColor(100, 116, 139);
      doc.text(k.sub, kx + 2.5, y + 14.5);
    });

    y += 19.5;

    // Settlement Position Strip
    const posBg: [number, number, number] = isSettled
      ? [245, 245, 244]
      : mstOwesFarmer
      ? [240, 253, 244]
      : [255, 251, 235];
    const posText: [number, number, number] = isSettled
      ? [15, 23, 42]
      : mstOwesFarmer
      ? [20, 83, 45]
      : [120, 53, 15];
    doc.setFillColor(posBg[0], posBg[1], posBg[2]);
    doc.setDrawColor(214, 211, 209);
    doc.roundedRect(marginX, y, contentWidth, 13, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(posText[0], posText[1], posText[2]);
    doc.text(
      isSettled
        ? 'SETTLEMENT POSITION: ACCOUNT FULLY SETTLED'
        : mstOwesFarmer
        ? 'SETTLEMENT POSITION: NET BALANCE PAYABLE TO GROWER'
        : 'SETTLEMENT POSITION: NET ADVANCE / OLD BALANCE RECOVERABLE',
      marginX + 3.5,
      y + 5.2
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.text(
      `In Words: ${amountToIndianWords(Math.round(Math.abs(data.closingBalance)))}`,
      marginX + 3.5,
      y + 10
    );
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(formatPdfINR(Math.abs(data.closingBalance)), pageWidth - marginX - 3.5, y + 8.5, {
      align: 'right',
    });

    y += 17;

    // Section A: Harvest Patti Register
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(20, 83, 45);
    doc.text(
      `SECTION A · HARVEST PATTI & DEDUCTION REGISTER (${data.billsInRange.length} Patti Record(s))`,
      marginX,
      y
    );
    y += 2.5;

    const secAHead = ['Patti No.', 'Date', 'Varieties & Lots', 'Loose (KG)', 'Gross', 'Deduct.', 'Net Patti', 'Paid / Mode'];
    const secABody =
      data.billsInRange.length === 0
        ? [['—', '—', 'No Farmer Patti bills generated in selected period', '—', '—', '—', '—', '—']]
        : data.billsInRange.map((b) => {
            const lotInfo = b.items.map((i) => `${i.variety} (L${i.lotNumber})`).join(', ');
            return [
              b.billNumber,
              b.date,
              lotInfo,
              formatNumberIN(b.totalWeightKg, 1),
              formatPdfINR(b.grossAmount, false),
              formatPdfINR(b.totalDeductions, false),
              formatPdfINR(b.netPayable, false),
              `${formatPdfINR(b.paidAmount, false)} (${b.paymentMode})`,
            ];
          });
    const secAFoot =
      data.billsInRange.length > 0
        ? [
            [
              'TOTALS',
              '',
              `${data.billsInRange.length} Patti(s)`,
              formatNumberIN(data.totalKg, 1),
              formatPdfINR(data.totalGross, false),
              formatPdfINR(data.totalDeductions, false),
              formatPdfINR(data.totalNetPatti, false),
              formatPdfINR(data.totalBillPaid, false),
            ],
          ]
        : [];
    const secALayout = computeAdaptiveTableLayout(doc, {
      availableWidth: contentWidth,
      headers: secAHead,
      body: secABody,
      foot: secAFoot,
      baseFontSize: 7.5,
      minFontSize: 6.5,
      cellPadding: 1.9,
      boldCols: [0, 6],
      haligns: ['left', 'left', 'left', 'right', 'right', 'right', 'right', 'right'],
      flexCols: [2, 7],
      minColWidths: { 2: 26, 7: 22 },
    });

    autoTable(doc, {
      startY: y,
      tableWidth: contentWidth,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        overflow: 'linebreak',
        valign: 'middle',
        cellPadding: secALayout.cellPadding,
      },
      headStyles: {
        fillColor: [20, 83, 45],
        textColor: [255, 255, 255],
        fontSize: secALayout.fontSize,
        fontStyle: 'bold',
        cellPadding: secALayout.cellPadding,
      },
      bodyStyles: {
        fontSize: secALayout.fontSize,
        textColor: [15, 23, 42],
        cellPadding: secALayout.cellPadding,
      },
      footStyles: {
        fillColor: [250, 248, 242],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: secALayout.fontSize,
        cellPadding: secALayout.cellPadding,
      },
      columnStyles: secALayout.columnStyles,
      showFoot: 'lastPage',
      head: [secAHead],
      body: secABody,
      foot: secAFoot.length > 0 ? secAFoot : undefined,
    });

    y = getLastTableY(doc, y + 20) + 7;
    if (y > pageHeight - 50) {
      doc.addPage();
      y = 18;
    }

    // Section B: Chronological Ledger
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(20, 83, 45);
    doc.text('SECTION B · CHRONOLOGICAL GROWER PASSBOOK LEDGER', marginX, y);
    y += 2.5;

    const ledgerBody: string[][] = [];
    if (data.hasPriorEntries) {
      ledgerBody.push([
        fromDate || 'Opening',
        'Opening B/F',
        `Balance brought forward prior to ${fromDate}`,
        '—',
        '—',
        '—',
        `${formatPdfINR(Math.abs(data.openingBalance))} ${
          data.openingBalance >= 0 ? 'Cr' : 'Dr'
        }`,
      ]);
    }
    if (data.ledgerRows.length === 0) {
      ledgerBody.push(['—', '—', 'No ledger transactions recorded in this date window', '—', '—', '—', '—']);
    } else {
      for (const row of data.ledgerRows) {
        const balLabel =
          Math.abs(row.runningBalance) < 0.01
            ? 'Settled'
            : row.runningBalance > 0
            ? 'Payable'
            : 'Adv Due';
        ledgerBody.push([
          row.date,
          row.type,
          row.description,
          row.paymentMode,
          row.credit > 0 ? `+${formatPdfINR(row.credit, false)}` : '—',
          row.debit > 0 ? `-${formatPdfINR(row.debit, false)}` : '—',
          `${formatPdfINR(Math.abs(row.runningBalance))} ${balLabel}`,
        ]);
      }
    }

    const secBHead = ['Date', 'Category', 'Particulars', 'Mode', 'Credit +', 'Debit -', 'Running Bal.'];
    const secBFoot = [
      [
        'CLOSING',
        '',
        'Period Totals & Closing Position',
        '',
        `+${formatPdfINR(data.totalPeriodCredit)}`,
        `-${formatPdfINR(data.totalPeriodDebit)}`,
        `${formatPdfINR(Math.abs(data.closingBalance))} ${
          isSettled ? 'Settled' : mstOwesFarmer ? 'To Farmer' : 'From Farmer'
        }`,
      ],
    ];
    const secBLayout = computeAdaptiveTableLayout(doc, {
      availableWidth: contentWidth,
      headers: secBHead,
      body: ledgerBody,
      foot: secBFoot,
      baseFontSize: 7.5,
      minFontSize: 6.5,
      cellPadding: 1.9,
      boldCols: [1, 6],
      haligns: ['left', 'left', 'left', 'left', 'right', 'right', 'right'],
      flexCols: [2, 1],
      minColWidths: { 2: 34, 1: 22 },
    });

    autoTable(doc, {
      startY: y,
      tableWidth: contentWidth,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        overflow: 'linebreak',
        valign: 'middle',
        cellPadding: secBLayout.cellPadding,
      },
      headStyles: {
        fillColor: [20, 83, 45],
        textColor: [255, 255, 255],
        fontSize: secBLayout.fontSize,
        fontStyle: 'bold',
        cellPadding: secBLayout.cellPadding,
      },
      bodyStyles: {
        fontSize: secBLayout.fontSize,
        textColor: [15, 23, 42],
        cellPadding: secBLayout.cellPadding,
      },
      footStyles: {
        fillColor: [250, 248, 242],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: secBLayout.fontSize,
        cellPadding: secBLayout.cellPadding,
      },
      columnStyles: secBLayout.columnStyles,
      showFoot: 'lastPage',
      head: [secBHead],
      body: ledgerBody,
      foot: secBFoot,
    });

    y = getLastTableY(doc, y + 20) + 10;
    if (y > pageHeight - 36) {
      doc.addPage();
      y = 24;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(87, 83, 78);
    doc.text(
      'Certification: All arrival weights, unloading charges, vehicle rent, and 90% effective Patti rates verified against Srinivasapur APMC Mandi records.',
      marginX,
      y,
      { maxWidth: contentWidth }
    );
    y += 14;
    doc.setDrawColor(148, 163, 184);
    doc.line(marginX, y, marginX + 60, y);
    doc.line(pageWidth - marginX - 65, y, pageWidth - marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    const fSigLines = doc.splitTextToSize(`Grower Signature (${farmer.name})`, 75) as string[];
    doc.text(fSigLines, marginX, y + 4.5);
    doc.text('For Sri Manjunathaswamy Traders (MST)', pageWidth - marginX, y + 4.5, {
      align: 'right',
    });

    stampPageFooters(
      doc,
      `MST Farmer Statement · ${farmer.accountNumber} ${farmer.name} · Srinivasapur APMC Yard`,
      watermarkPng
    );
    doc.save(
      `MST-Farmer-Statement-${sanitizeFileSlug(farmer.accountNumber)}-${sanitizeFileSlug(farmer.name)}.pdf`
    );
    return;
  }

  if (partyType === 'buyer' && buyer) {
    const data = computeBuyerStatementData(
      buyer,
      buyerBills,
      transactions,
      fromDate,
      toDate,
      mandiPurchases
    );
    const statementRef = `MST-B-AR-${buyer.buyerCode.replace(/[^A-Z0-9]/gi, '')}`;
    const isSettled = Math.abs(data.closingReceivable) < 0.01;
    const buyerOwesMst = data.closingReceivable > 0.01;
    const tonnageMt = data.totalKg / 1000;

    let y = 10;
    // Executive Dark-Slate Top Banner
    doc.setFillColor(15, 23, 42);
    doc.rect(marginX, y, contentWidth, 24, 'F');

    const textStartX = logoPng ? marginX + 19 : marginX + 4;
    if (logoPng) {
      doc.addImage(logoPng, 'PNG', marginX + 3, y + 4.5, 14, 14);
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(125, 211, 252);
    doc.text('ACCOUNTS RECEIVABLE LEDGER · SRINIVASAPUR APMC YARD', textStartX, y + 6.5);

    doc.setFontSize(12);
    doc.setTextColor(255, 255, 255);
    doc.text('COMMERCIAL DISPATCH & RECEIVABLES STATEMENT', textStartX, y + 12.8);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(203, 213, 225);
    doc.text(
      'Sri Manjunathaswamy Traders (MST) · Wholesale Fruit Dispatch & Billing Division',
      textStartX,
      y + 18.2
    );

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(125, 211, 252);
    doc.text(`DOC: ${statementRef}`, pageWidth - marginX - 4, y + 7.5, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(203, 213, 225);
    doc.text(`Period: ${periodStr}`, pageWidth - marginX - 4, y + 12.8, { align: 'right' });
    doc.text(
      `Generated: ${formatDateTimeIN(new Date().toISOString())}`,
      pageWidth - marginX - 4,
      y + 18,
      { align: 'right' }
    );

    y += 28;

    // Bill-To + Net Position Card (Name & Location separated, dynamic height by character count)
    const leftBoxW = contentWidth * 0.58;
    const rightBoxX = marginX + leftBoxW + 4;
    const rightBoxW = contentWidth - leftBoxW - 4;
    const leftInnerW = leftBoxW - 7;

    const buyerNameTitle = buyer.companyName ? `${buyer.companyName} (${buyer.name})` : buyer.name;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    const bNameLines = doc.splitTextToSize(buyerNameTitle || '—', leftInnerW) as string[];

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    const bLocCodeLines = doc.splitTextToSize(
      `Location / Market: ${buyer.location || '—'}   |   Code: ${buyer.buyerCode}`,
      leftInnerW
    ) as string[];
    const bVehMobLines = doc.splitTextToSize(
      `Vehicle: ${buyer.vehicleNumber || '—'}   |   Phone: ${buyer.mobile || '—'}`,
      leftInnerW
    ) as string[];
    const bVarLines = doc.splitTextToSize(
      `Varieties: ${data.varietiesSummary || '—'}`,
      leftInnerW
    ) as string[];

    const wordPreview = amountToIndianWords(Math.round(Math.abs(data.closingReceivable)));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    const bWordLines = doc.splitTextToSize(wordPreview, rightBoxW - 7) as string[];

    const calcLeftH =
      7 +
      bNameLines.length * 4.3 +
      bLocCodeLines.length * 3.8 +
      bVehMobLines.length * 3.8 +
      bVarLines.length * 3.8 +
      2;
    const calcRightH = 19 + bWordLines.length * 3 + 2;
    const billToCardH = Math.max(25, calcLeftH, calcRightH);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(marginX, y, leftBoxW, billToCardH, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(30, 58, 138);
    doc.text('BILL-TO TRADER / BUYER ACCOUNT', marginX + 3.5, y + 4.5);

    let bly = y + 9.5;
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text(bNameLines, marginX + 3.5, bly);
    bly += bNameLines.length * 4.3;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(51, 65, 85);
    doc.text(bLocCodeLines, marginX + 3.5, bly);
    bly += bLocCodeLines.length * 3.8;
    doc.text(bVehMobLines, marginX + 3.5, bly);
    bly += bVehMobLines.length * 3.8;
    doc.text(bVarLines, marginX + 3.5, bly);

    const cardFill: [number, number, number] = isSettled
      ? [248, 250, 252]
      : buyerOwesMst
      ? [30, 27, 75]
      : [6, 78, 59];
    const cardFg: [number, number, number] = isSettled ? [15, 23, 42] : [255, 255, 255];

    doc.setFillColor(cardFill[0], cardFill[1], cardFill[2]);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(rightBoxX, y, rightBoxW, billToCardH, 1.2, 1.2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(cardFg[0], cardFg[1], cardFg[2]);
    doc.text('NET ACCOUNT POSITION', rightBoxX + 3.5, y + 4.5);
    doc.setFontSize(13);
    doc.text(formatPdfINR(Math.abs(data.closingReceivable)), rightBoxX + 3.5, y + 11.8);
    doc.setFontSize(7.8);
    doc.text(
      isSettled
        ? 'Account Balanced — Zero Due'
        : buyerOwesMst
        ? 'Net Receivable Due from Buyer'
        : data.purchasesInRange.length > 0 || buyer.partnerRole === 'mandi_supplier' || buyer.partnerRole === 'both'
        ? 'Credit / Net Payable to Partner Mandi'
        : 'Advance Credit Held on Account',
      rightBoxX + 3.5,
      y + 16.8
    );
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.text(bWordLines, rightBoxX + 3.5, y + 21);

    y += billToCardH + 3.5;

    // 4 KPI Cards
    const cardW = (contentWidth - 6) / 4;
    const buyerKpis = [
      {
        title: 'DISPATCH VOLUME',
        val: `${data.totalBoxes} Crates`,
        sub: `${formatNumberIN(data.totalKg, 1)} KG (${formatNumberIN(tonnageMt, 2)} MT)`,
        color: [15, 23, 42] as [number, number, number],
      },
      {
        title: data.purchasesInRange.length > 0 ? 'INWARD PURCHASES' : 'GOODS & FEES',
        val:
          data.purchasesInRange.length > 0
            ? formatPdfINR(data.totalPurchaseValue, false)
            : formatPdfINR(data.totalSubTotal, false),
        sub:
          data.purchasesInRange.length > 0
            ? `${data.purchasesInRange.length} Vouch. · ${formatNumberIN(data.totalPurchasedKg, 0)} KG`
            : `Fees/RC: ${formatPdfINR(data.totalAncillaryCharges - data.totalRcDeduction, false)}`,
        color: [15, 23, 42] as [number, number, number],
      },
      {
        title: 'BILLED & PAID DEBIT (+)',
        val: formatPdfINR(data.totalPeriodDebit),
        sub: `${data.billsInRange.length} Inv. + Payouts`,
        color: [30, 58, 138] as [number, number, number],
      },
      {
        title: 'COLL. & PURCH. CREDIT (-)',
        val: formatPdfINR(data.totalPeriodCredit),
        sub:
          data.purchasesInRange.length > 0
            ? 'Collections & Mandi Purchases'
            : 'Deposits, Cash, UPI & NEFT',
        color: [6, 95, 70] as [number, number, number],
      },
    ];
    buyerKpis.forEach((k, idx) => {
      const kx = marginX + idx * (cardW + 2);
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(203, 213, 225);
      doc.roundedRect(kx, y, cardW, 16.5, 1, 1, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(k.title, kx + 2.5, y + 4.2);
      doc.setFontSize(9.2);
      doc.setTextColor(k.color[0], k.color[1], k.color[2]);
      doc.text(k.val, kx + 2.5, y + 10);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.7);
      doc.setTextColor(100, 116, 139);
      doc.text(k.sub, kx + 2.5, y + 14.2);
    });

    y += 20;

    // Section 01: Dispatch Invoice Register
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text(
      `01 · DISPATCH INVOICE REGISTER & SETTLEMENT BREAKDOWN (${data.billsInRange.length} Invoice(s))`,
      marginX,
      y
    );
    y += 2.5;

    const bSec1Head = [
      'Invoice No.',
      'Date',
      'Lorry',
      'Location',
      'Crates / KG',
      'Goods Val',
      'Fees/RC',
      'Net Inv.',
      'Paid',
      'Status',
    ];
    const bSec1Body =
      data.billsInRange.length === 0
        ? [['—', '—', '—', 'No Buyer Dispatch Invoices in selected period', '—', '—', '—', '—', '—', '—']]
        : data.billsInRange.map((b) => {
            const chargesNet =
              (b.loadingCharge || 0) +
              (b.tattiCharge || 0) +
              (b.commissionAmount || 0) +
              (b.otherCharges || 0) +
              (b.apmcCessAmount || 0) -
              (b.rcDeduction || 0);
            return [
              b.invoiceNumber,
              b.date,
              b.vehicleNumber || '—',
              b.location || '—',
              `${b.totalBoxes} B / ${formatNumberIN(b.totalWeightKg, 1)}`,
              formatPdfINR(b.subTotal, false),
              chargesNet >= 0 ? `+${formatPdfINR(chargesNet, false)}` : formatPdfINR(chargesNet, false),
              formatPdfINR(b.netAmount, false),
              formatPdfINR(b.cashPaid, false),
              b.balanceDue > 0
                ? `${b.paymentStatus}\nDue ${formatPdfINR(b.balanceDue, false)}`
                : b.paymentStatus,
            ];
          });
    const bSec1Foot =
      data.billsInRange.length > 0
        ? [
            [
              'TOTALS',
              '',
              '',
              `${data.billsInRange.length} Inv.`,
              `${data.totalBoxes} B / ${formatNumberIN(data.totalKg, 1)}`,
              formatPdfINR(data.totalSubTotal, false),
              formatPdfINR(data.totalAncillaryCharges - data.totalRcDeduction, false),
              formatPdfINR(data.totalNetInvoiced, false),
              formatPdfINR(data.totalCashPaidOnBills, false),
              formatPdfINR(data.totalNetInvoiced - data.totalCashPaidOnBills, false),
            ],
          ]
        : [];
    const bSec1Layout = computeAdaptiveTableLayout(doc, {
      availableWidth: contentWidth,
      headers: bSec1Head,
      body: bSec1Body,
      foot: bSec1Foot,
      baseFontSize: 7.4,
      minFontSize: 6.2,
      cellPadding: 1.7,
      boldCols: [0, 7],
      haligns: ['left', 'left', 'left', 'left', 'right', 'right', 'right', 'right', 'right', 'right'],
      flexCols: [2, 3, 9],
      minColWidths: { 2: 15, 3: 18, 9: 17 },
    });

    autoTable(doc, {
      startY: y,
      tableWidth: contentWidth,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        overflow: 'linebreak',
        valign: 'middle',
        cellPadding: bSec1Layout.cellPadding,
      },
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: bSec1Layout.fontSize,
        fontStyle: 'bold',
        cellPadding: bSec1Layout.cellPadding,
      },
      bodyStyles: {
        fontSize: bSec1Layout.fontSize,
        textColor: [15, 23, 42],
        cellPadding: bSec1Layout.cellPadding,
      },
      footStyles: {
        fillColor: [241, 245, 249],
        textColor: [15, 23, 42],
        fontStyle: 'bold',
        fontSize: bSec1Layout.fontSize,
        cellPadding: bSec1Layout.cellPadding,
      },
      columnStyles: bSec1Layout.columnStyles,
      showFoot: 'lastPage',
      head: [bSec1Head],
      body: bSec1Body,
      foot: bSec1Foot.length > 0 ? bSec1Foot : undefined,
    });

    y = getLastTableY(doc, y + 20) + 7;
    if (y > pageHeight - 50) {
      doc.addPage();
      y = 18;
    }

    if (data.purchasesInRange.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(6, 78, 59);
      doc.text(
        `01B · MANDI PURCHASE REGISTER (INWARD FROM PARTNER MANDI — ${data.purchasesInRange.length} Voucher(s))`,
        marginX,
        y
      );
      y += 2.5;

      const mpHead = [
        'Purchase No.',
        'Date',
        'Varieties & Export Link',
        'Loose (KG)',
        'Goods Val',
        'Fees',
        'Net Cost',
        'Spot Paid',
        'Status',
      ];
      const mpBody = data.purchasesInRange.map((p) => {
        const fees =
          (p.mandiCommission || 0) +
          (p.loadingAndPacking || 0) +
          (p.transportToYard || 0) +
          (p.otherCharges || 0) -
          (p.rcDeduction || 0);
        const varTxt = p.items.map((it) => `${it.variety} (${formatNumberIN(it.totalWeightKg, 0)}kg)`).join(', ');
        return [
          p.purchaseNumber,
          p.date,
          p.linkedExportLoadNumber ? `${varTxt} -> ${p.linkedExportLoadNumber}` : varTxt,
          formatNumberIN(p.totalWeightKg, 1),
          formatPdfINR(p.subTotal, false),
          fees < 0 ? `- ${formatPdfINR(Math.abs(fees), false)}` : formatPdfINR(fees, false),
          formatPdfINR(p.netPurchaseAmount, false),
          formatPdfINR(p.paidAmount, false),
          p.balancePayable > 0 ? `${p.paymentStatus}\nBal ${formatPdfINR(p.balancePayable, false)}` : p.paymentStatus,
        ];
      });
      const mpFoot = [
        [
          'TOTALS',
          '',
          `${data.purchasesInRange.length} Voucher(s)`,
          formatNumberIN(data.totalPurchasedKg, 1),
          '',
          '',
          formatPdfINR(data.totalPurchaseValue, false),
          formatPdfINR(data.totalPurchasePaid, false),
          formatPdfINR(data.totalPurchaseValue - data.totalPurchasePaid, false),
        ],
      ];
      const mpLayout = computeAdaptiveTableLayout(doc, {
        availableWidth: contentWidth,
        headers: mpHead,
        body: mpBody,
        foot: mpFoot,
        baseFontSize: 7.3,
        minFontSize: 6.2,
        cellPadding: 1.7,
        boldCols: [0, 6],
        haligns: ['left', 'left', 'left', 'right', 'right', 'right', 'right', 'right', 'right'],
        flexCols: [2, 8],
        minColWidths: { 2: 28, 8: 16 },
      });

      autoTable(doc, {
        startY: y,
        tableWidth: contentWidth,
        margin: { left: marginX, right: marginX },
        theme: 'grid',
        styles: {
          overflow: 'linebreak',
          valign: 'middle',
          cellPadding: mpLayout.cellPadding,
        },
        headStyles: {
          fillColor: [6, 78, 59],
          textColor: [255, 255, 255],
          fontSize: mpLayout.fontSize,
          fontStyle: 'bold',
          cellPadding: mpLayout.cellPadding,
        },
        bodyStyles: {
          fontSize: mpLayout.fontSize,
          textColor: [15, 23, 42],
          cellPadding: mpLayout.cellPadding,
        },
        footStyles: {
          fillColor: [236, 253, 245],
          textColor: [15, 23, 42],
          fontStyle: 'bold',
          fontSize: mpLayout.fontSize,
          cellPadding: mpLayout.cellPadding,
        },
        columnStyles: mpLayout.columnStyles,
        showFoot: 'lastPage',
        head: [mpHead],
        body: mpBody,
        foot: mpFoot,
      });

      y = getLastTableY(doc, y + 20) + 7;
      if (y > pageHeight - 50) {
        doc.addPage();
        y = 18;
      }
    }

    // Section 02: Trade Receivables & Two-Way Netting Ledger
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('02 · TRADE ACCOUNT ACTIVITY & TWO-WAY NETTING LEDGER', marginX, y);
    y += 2.5;

    const buyerLedgerBody: string[][] = [];
    if (data.hasPriorEntries) {
      buyerLedgerBody.push([
        fromDate || 'Opening',
        'Opening B/F',
        `Trade balance brought forward before ${fromDate}`,
        '—',
        '—',
        '—',
        `${formatPdfINR(Math.abs(data.openingReceivable))} ${
          data.openingReceivable >= 0 ? 'Dr' : 'Cr'
        }`,
      ]);
    }
    if (data.ledgerRows.length === 0) {
      buyerLedgerBody.push(['—', '—', 'No account transactions recorded in this date window', '—', '—', '—', '—']);
    } else {
      for (const row of data.ledgerRows) {
        const statusSuffix =
          Math.abs(row.runningBalance) < 0.01
            ? 'Settled'
            : row.runningBalance > 0
            ? 'Due'
            : 'Credit';
        buyerLedgerBody.push([
          row.date,
          row.type,
          row.description,
          row.paymentMode,
          row.debit > 0 ? `+${formatPdfINR(row.debit, false)}` : '—',
          row.credit > 0 ? `-${formatPdfINR(row.credit, false)}` : '—',
          `${formatPdfINR(Math.abs(row.runningBalance))} ${statusSuffix}`,
        ]);
      }
    }

    const bSec2Head = ['Date', 'Voucher Type', 'Particulars', 'Mode', 'Billed/Paid Dr +', 'Coll./Purch Cr -', 'Net Bal.'];
    const bSec2Foot = [
      [
        'CLOSING',
        '',
        'Closing Trade Ledger Summary',
        '',
        `+${formatPdfINR(data.totalPeriodDebit)}`,
        `-${formatPdfINR(data.totalPeriodCredit)}`,
        `${formatPdfINR(Math.abs(data.closingReceivable))} ${
          isSettled ? 'Settled' : buyerOwesMst ? 'Due' : 'Credit'
        }`,
      ],
    ];
    const bSec2Layout = computeAdaptiveTableLayout(doc, {
      availableWidth: contentWidth,
      headers: bSec2Head,
      body: buyerLedgerBody,
      foot: bSec2Foot,
      baseFontSize: 7.5,
      minFontSize: 6.5,
      cellPadding: 1.9,
      boldCols: [1, 6],
      haligns: ['left', 'left', 'left', 'left', 'right', 'right', 'right'],
      flexCols: [2, 1],
      minColWidths: { 2: 34, 1: 22 },
    });

    autoTable(doc, {
      startY: y,
      tableWidth: contentWidth,
      margin: { left: marginX, right: marginX },
      theme: 'grid',
      styles: {
        overflow: 'linebreak',
        valign: 'middle',
        cellPadding: bSec2Layout.cellPadding,
      },
      headStyles: {
        fillColor: [30, 58, 138],
        textColor: [255, 255, 255],
        fontSize: bSec2Layout.fontSize,
        fontStyle: 'bold',
        cellPadding: bSec2Layout.cellPadding,
      },
      bodyStyles: {
        fontSize: bSec2Layout.fontSize,
        textColor: [15, 23, 42],
        cellPadding: bSec2Layout.cellPadding,
      },
      footStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        fontSize: bSec2Layout.fontSize,
        cellPadding: bSec2Layout.cellPadding,
      },
      columnStyles: bSec2Layout.columnStyles,
      showFoot: 'lastPage',
      head: [bSec2Head],
      body: buyerLedgerBody,
      foot: bSec2Foot,
    });

    y = getLastTableY(doc, y + 20) + 10;
    if (y > pageHeight - 36) {
      doc.addPage();
      y = 24;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(
      `Remittance Terms: Please quote Trader Code ${buyer.buyerCode} on NEFT/RTGS/UPI remittance remarks. Report any weight or grade discrepancy within 48 hours of dispatch.`,
      marginX,
      y,
      { maxWidth: contentWidth }
    );
    y += 14;
    doc.setDrawColor(148, 163, 184);
    doc.line(marginX, y, marginX + 60, y);
    doc.line(pageWidth - marginX - 65, y, pageWidth - marginX, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    const bSigLines = doc.splitTextToSize(`Buyer / Trader Sign (${buyer.name})`, 75) as string[];
    doc.text(bSigLines, marginX, y + 4.5);
    doc.text('Authorized Accounts Signatory (MST)', pageWidth - marginX, y + 4.5, {
      align: 'right',
    });

    stampPageFooters(
      doc,
      `MST Commercial Statement · ${buyer.buyerCode} ${buyer.name} · Srinivasapur APMC Yard`,
      watermarkPng
    );
    doc.save(
      `MST-Buyer-Statement-${sanitizeFileSlug(buyer.buyerCode)}-${sanitizeFileSlug(buyer.name)}.pdf`
    );
  }
}

/* ============================================================================
   3. MASTER PARTY OUTSTANDING LEDGER REPORT PDF EXPORT
   ============================================================================ */

export async function downloadOutstandingLedgersPdf(params: {
  parties: PdfLedgerPartyRow[];
  categoryTab: 'farmer' | 'buyer' | 'combined';
  balanceFilter: BalanceDirectionFilter;
  totalRecoverable: number;
  totalPayable: number;
  netMandiPosition: number;
  businessLogo?: string;
  seasonLabel?: string;
}): Promise<void> {
  const {
    parties,
    categoryTab,
    balanceFilter,
    totalRecoverable,
    totalPayable,
    netMandiPosition,
    businessLogo,
    seasonLabel,
  } = params;

  if (!parties || parties.length === 0) return;

  const [logoPng, watermarkPng] = await Promise.all([
    loadLogoPngDataUrl(businessLogo),
    loadWatermarkPngDataUrl(),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2;

  const categoryTitle =
    categoryTab === 'farmer'
      ? 'Farmer Ledgers Outstanding Report'
      : categoryTab === 'buyer'
      ? 'Buyer Ledgers Outstanding Report'
      : 'Combined Party Ledgers Outstanding Report';

  const filterLabel =
    balanceFilter === 'owe_me'
      ? 'Filter: Receivable (Owe MST)'
      : balanceFilter === 'i_owe'
      ? 'Filter: Payable (MST Owes)'
      : balanceFilter === 'settled'
      ? 'Filter: Settled Accounts'
      : 'Filter: All Accounts';

  let y = 12;
  const textStartX = logoPng ? marginX + 17 : marginX;
  if (logoPng) {
    doc.addImage(logoPng, 'PNG', marginX, y, 14, 14);
  }
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.setTextColor(15, 23, 42);
  doc.text(BUSINESS_INFO.englishName.toUpperCase(), textStartX, y + 4.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text(`${BUSINESS_INFO.address} · Mob: ${BUSINESS_INFO.phones.join(', ')}`, textStartX, y + 9);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(180, 83, 9);
  doc.text(categoryTitle, textStartX, y + 14);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(filterLabel, pageWidth - marginX, y + 4.5, { align: 'right' });
  doc.text(`Season: ${seasonLabel || 'All Seasons'}`, pageWidth - marginX, y + 9, {
    align: 'right',
  });
  doc.text(`Generated: ${formatDateTimeIN(new Date().toISOString())}`, pageWidth - marginX, y + 13.5, {
    align: 'right',
  });

  y += 18;
  doc.setDrawColor(15, 23, 42);
  doc.setLineWidth(0.6);
  doc.line(marginX, y, pageWidth - marginX, y);
  y += 4;

  // 4 Summary KPI Boxes
  const cardW = (contentWidth - 6) / 4;
  const kpis = [
    {
      title: 'PARTIES LISTED',
      val: `${parties.length} Accounts`,
      color: [15, 23, 42] as [number, number, number],
    },
    {
      title: 'RECEIVABLE (OWE MST)',
      val: formatPdfINR(totalRecoverable),
      color: [185, 28, 28] as [number, number, number],
    },
    {
      title: 'PAYABLE (MST OWES)',
      val: formatPdfINR(totalPayable),
      color: [4, 120, 87] as [number, number, number],
    },
    {
      title: 'NET MANDI POSITION',
      val: formatPdfINR(netMandiPosition),
      color: [30, 58, 138] as [number, number, number],
    },
  ];
  kpis.forEach((k, idx) => {
    const kx = marginX + idx * (cardW + 2);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(203, 213, 225);
    doc.roundedRect(kx, y, cardW, 13, 1, 1, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(k.title, kx + 2.5, y + 4.2);
    doc.setFontSize(9.5);
    doc.setTextColor(k.color[0], k.color[1], k.color[2]);
    doc.text(k.val, kx + 2.5, y + 10);
  });

  y += 17;

  const sumCredits = parties.reduce((s, p) => s + p.totalCredit, 0);
  const sumDebits = parties.reduce((s, p) => s + p.totalDebit, 0);

  const ledgerHead = [
    'Code',
    'Type',
    'Party Name',
    'Location / Village',
    'Mobile',
    'Credits',
    'Debits',
    'Net Balance',
    'Status',
  ];
  const ledgerBody = parties.map((p) => [
    p.code,
    p.partyType === 'farmer' ? 'Farmer' : 'Buyer',
    p.name || '—',
    p.locationOrVillage || '—',
    p.mobile || '—',
    formatPdfINR(p.totalCredit, false),
    formatPdfINR(p.totalDebit, false),
    formatPdfINR(p.netBalance, false),
    p.isSettled
      ? 'Settled'
      : p.owesToMst
      ? `Owes MST ${formatPdfINR(p.absBalance, false)}`
      : `MST Owes ${formatPdfINR(p.absBalance, false)}`,
  ]);
  const ledgerFoot = [
    [
      'TOTAL',
      `${parties.length}`,
      'Filtered Ledger Summary',
      '',
      '',
      formatPdfINR(sumCredits, false),
      formatPdfINR(sumDebits, false),
      formatPdfINR(netMandiPosition, false),
      '',
    ],
  ];

  const ledgerLayout = computeAdaptiveTableLayout(doc, {
    availableWidth: contentWidth,
    headers: ledgerHead,
    body: ledgerBody,
    foot: ledgerFoot,
    baseFontSize: 8.2,
    minFontSize: 6.8,
    cellPadding: 2.2,
    boldCols: [0, 7],
    haligns: ['left', 'left', 'left', 'left', 'left', 'right', 'right', 'right', 'left'],
    flexCols: [2, 3, 8],
    minColWidths: { 2: 28, 3: 24, 8: 24 },
  });

  autoTable(doc, {
    startY: y,
    tableWidth: contentWidth,
    margin: { left: marginX, right: marginX },
    theme: 'grid',
    styles: {
      overflow: 'linebreak',
      valign: 'middle',
      cellPadding: ledgerLayout.cellPadding,
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontSize: ledgerLayout.fontSize,
      fontStyle: 'bold',
      cellPadding: ledgerLayout.cellPadding,
    },
    bodyStyles: {
      fontSize: ledgerLayout.fontSize,
      textColor: [15, 23, 42],
      cellPadding: ledgerLayout.cellPadding,
    },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
      fontSize: ledgerLayout.fontSize,
      cellPadding: ledgerLayout.cellPadding,
    },
    columnStyles: ledgerLayout.columnStyles,
    showFoot: 'lastPage',
    head: [ledgerHead],
    body: ledgerBody,
    foot: ledgerFoot,
  });

  stampPageFooters(
    doc,
    `Sri Manjunathaswamy Traders (MST) · ${categoryTitle} · Srinivasapur APMC Yard`,
    watermarkPng
  );
  doc.save(`MST-Outstanding-Ledgers-${categoryTab}-${getTodayISO()}.pdf`);
}
