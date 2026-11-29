import React, { useState } from 'react';
import { X, Printer, Tag } from 'lucide-react';
import { InwardLot } from '../types';
import { getBarcodeBars, formatNumberIN } from '../utils/formatters';

interface PrintableLotLabelsModalProps {
  lots: InwardLot[];
  onClose: () => void;
}

export const BarcodeSvg: React.FC<{ code: string; height?: number }> = ({
  code,
  height = 42,
}) => {
  const bars = getBarcodeBars(code);
  const totalUnits = bars.reduce((sum, w) => sum + w, 0);
  let currentX = 0;

  return (
    <svg
      viewBox={`0 0 ${totalUnits} ${height}`}
      className="w-full h-11 bg-white"
      preserveAspectRatio="none"
    >
      {bars.map((width, idx) => {
        const x = currentX;
        currentX += width;
        if (idx % 2 === 0) {
          return <rect key={idx} x={x} y={0} width={width} height={height} fill="#0f172a" />;
        }
        return null;
      })}
    </svg>
  );
};

export const PrintableLotLabelsModal: React.FC<PrintableLotLabelsModalProps> = ({
  lots,
  onClose,
}) => {
  const [labelLayout, setLabelLayout] = useState<'thermal' | 'sheet'>('thermal');
  const [copiesPerLot, setCopiesPerLot] = useState<number>(1);
  const [printingSilent, setPrintingSilent] = useState<boolean>(false);

  if (lots.length === 0) return null;

  const handlePrint = async () => {
    const winAny = window as unknown as {
      electronAPI?: {
        isElectron?: boolean;
        printReceiptSilent?: (opts: {
          pageSize: string;
          copies: number;
        }) => Promise<{ success: boolean }>;
      };
    };

    if (winAny.electronAPI?.isElectron && winAny.electronAPI.printReceiptSilent) {
      setPrintingSilent(true);
      await winAny.electronAPI.printReceiptSilent({
        pageSize: '80mm',
        copies: copiesPerLot,
      });
      setPrintingSilent(false);
    } else {
      window.print();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white rounded-xl border border-slate-200 dark:border-slate-700/80 max-w-3xl w-full shadow-2xl overflow-hidden my-8">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-slate-900 dark:bg-slate-950 text-white flex items-center justify-between no-print">
          <div className="flex items-center gap-2.5">
            <Tag className="w-5 h-5 text-amber-400" />
            <div>
              <h2 className="text-base font-bold">
                Printable Gate Arrival Lot Barcode Labels ({lots.length})
              </h2>
              <p className="text-xs text-slate-400">
                Sri Manjunathaswamy Traders (MST) · Srinivasapur APMC Yard
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="px-3.5 py-1.5 bg-slate-800 hover:bg-red-600 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>Close</span>
          </button>
        </div>

        {/* Controls Bar */}
        <div className="px-6 py-3 bg-slate-50 dark:bg-slate-900/90 border-b border-slate-200 dark:border-slate-700/80 flex flex-wrap items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">Label Format:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-200/80 dark:bg-slate-800 rounded-lg">
              <button
                type="button"
                onClick={() => setLabelLayout('thermal')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  labelLayout === 'thermal'
                    ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                80mm Thermal Roll
              </button>
              <button
                type="button"
                onClick={() => setLabelLayout('sheet')}
                className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                  labelLayout === 'sheet'
                    ? 'bg-white dark:bg-amber-500 text-slate-900 dark:text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                2-Column Sticker Grid
              </button>
            </div>

            <div className="flex items-center gap-2 ml-2">
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Copies:</label>
              <input
                type="number"
                min={1}
                max={10}
                value={copiesPerLot}
                onChange={(e) => setCopiesPerLot(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-14 px-2 py-1 border border-slate-300 dark:border-slate-700 rounded text-xs font-mono text-center bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              disabled={printingSilent}
              className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-lg flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{printingSilent ? 'Printing...' : 'Print Barcode Labels'}</span>
            </button>
          </div>
        </div>

        {/* Printable Preview Area */}
        <div
          id="printable-area"
          className="p-6 max-h-[70vh] overflow-y-auto bg-slate-100 dark:bg-slate-900/75 flex justify-center"
        >
          <div
            className={
              labelLayout === 'thermal'
                ? 'w-80 space-y-4'
                : 'w-full grid grid-cols-1 md:grid-cols-2 gap-4'
            }
          >
            {lots.map((lot) => (
              <div
                key={lot.id}
                className="bg-white border-2 border-slate-900 rounded-lg p-4 text-slate-900 shadow-xs relative overflow-hidden"
              >
                <img
                  src="/assets/aistudio/watermark_3d5be2f0.jpeg"
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none select-none absolute inset-0 m-auto w-[72%] max-w-[190px] object-contain opacity-[0.28] mix-blend-multiply z-10"
                />
                <div className="flex items-center justify-between border-b border-slate-300 pb-2 mb-2">
                  <div>
                    <p className="text-[10px] font-kannada font-bold text-slate-700">
                      ॥ ಶ್ರೀ ಮಂಜುನಾಥಸ್ವಾಮಿ ಪ್ರಸನ್ನ ॥
                    </p>
                    <p className="text-xs font-extrabold tracking-tight uppercase">
                      MST APMC SRINIVASAPUR
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-slate-500 block">LOT NO</span>
                    <span className="text-xl font-black font-mono text-slate-950">
                      #{lot.lotNumber}
                    </span>
                  </div>
                </div>

                <div className="space-y-1 text-xs mb-3">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Farmer / ರೈತರು:</span>
                    <span className="font-bold text-slate-900 truncate max-w-[170px]">
                      {lot.farmerName} ({lot.accountNumber})
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Village / ಊರು:</span>
                    <span className="font-medium text-slate-800 truncate max-w-[170px]">
                      {lot.village}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Variety / ಮಾವಿನ ತಳಿ:</span>
                    <span className="font-bold text-slate-950">{lot.variety}</span>
                  </div>
                  <div className="flex justify-between pt-1 border-t border-dashed border-slate-300">
                    <span className="font-semibold text-slate-700">
                      Arrival: <strong className="font-mono">Loose Bulk</strong>
                    </span>
                    <span className="font-semibold text-slate-700">
                      Net Wt:{' '}
                      <strong className="font-mono">
                        {formatNumberIN(lot.totalWeightKg, 1)} KG
                      </strong>
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] text-slate-500">
                    <span>Date: {lot.date}</span>
                    <span>Time: {lot.arrivalTime}</span>
                  </div>
                </div>

                <div className="pt-2 border-t border-slate-300 text-center relative z-20 bg-white">
                  <BarcodeSvg code={lot.barcode} height={38} />
                  <p className="font-mono text-xs font-bold tracking-widest mt-1 text-slate-900">
                    {lot.barcode}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
