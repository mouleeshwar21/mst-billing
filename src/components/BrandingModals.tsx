import React, { useState, useRef } from 'react';
import {
  X,
  Upload,
  ZoomIn,
  RotateCcw,
  Check,
  ShieldCheck,
  ShieldAlert,
  UserPlus,
  Trash2,
  Lock,
  Users,
  Cake,
  KeyRound,
} from 'lucide-react';
import { useMandi, DEFAULT_MST_LOGO } from '../context/MandiContext';
import { UserRole } from '../types';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const MONTH_OPTIONS = [
  { num: '01', name: 'Jan' },
  { num: '02', name: 'Feb' },
  { num: '03', name: 'Mar' },
  { num: '04', name: 'Apr' },
  { num: '05', name: 'May' },
  { num: '06', name: 'June' },
  { num: '07', name: 'July' },
  { num: '08', name: 'Aug' },
  { num: '09', name: 'Sept' },
  { num: '10', name: 'Oct' },
  { num: '11', name: 'Nov' },
  { num: '12', name: 'Dec' },
];

const DAY_OPTIONS = Array.from({ length: 31 }, (_, i) =>
  String(i + 1).padStart(2, '0')
);

export const ProfilePhotoModal: React.FC<ModalProps> = ({ isOpen, onClose }) => {
  const {
    currentUser,
    operators,
    isSuperAdmin,
    addOperator,
    updateOperatorPassword,
    updateOperatorBirthday,
    deleteOperator,
    updateUserProfilePhoto,
  } = useMandi();

  const [rawImage, setRawImage] = useState<string | null>(
    currentUser?.avatarDataUrl || DEFAULT_MST_LOGO
  );
  const [zoom, setZoom] = useState<number>(1);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [saving, setSaving] = useState(false);

  // Shivanna M Exclusive Operator Management state
  const [newOpName, setNewOpName] = useState('');
  const [newOpPassword, setNewOpPassword] = useState('');
  const [newOpDesignationChoice, setNewOpDesignationChoice] = useState('Office Operator');
  const [newOpBirthMonth, setNewOpBirthMonth] = useState('');
  const [newOpBirthDay, setNewOpBirthDay] = useState('');

  // Shivanna M Exclusive Inline DOB editor
  const [editingBdayOpId, setEditingBdayOpId] = useState<string | null>(null);
  const [editMonth, setEditMonth] = useState('01');
  const [editDay, setEditDay] = useState('01');

  // Shivanna M Exclusive Inline Password editor
  const [editingPassOpId, setEditingPassOpId] = useState<string | null>(null);
  const [editPasswordVal, setEditPasswordVal] = useState('');

  const [opFeedback, setOpFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [isAddingOp, setIsAddingOp] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen || !currentUser) return null;

  // Strictly only Senior Admin (mstraders2011) can change passwords, change DOB, add operators, or delete operators
  const canManageOperators = isSuperAdmin && currentUser.loginAccountId === 'mstraders2011';

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRawImage(reader.result);
        setZoom(1);
        setOffsetX(0);
        setOffsetY(0);
      }
    };
    reader.readAsDataURL(file);
  };

  const generateCroppedDataUrl = (): Promise<string> => {
    return new Promise((resolve) => {
      if (!rawImage) {
        resolve(DEFAULT_MST_LOGO);
        return;
      }
      if (rawImage === DEFAULT_MST_LOGO && zoom === 1 && offsetX === 0 && offsetY === 0) {
        resolve(DEFAULT_MST_LOGO);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const size = 240;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(rawImage);
          return;
        }
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, size, size);

        const minDim = Math.min(img.width, img.height);
        const scaledWidth = (img.width / minDim) * size * zoom;
        const scaledHeight = (img.height / minDim) * size * zoom;
        const dx = (size - scaledWidth) / 2 + offsetX;
        const dy = (size - scaledHeight) / 2 + offsetY;

        ctx.drawImage(img, dx, dy, scaledWidth, scaledHeight);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.onerror = () => resolve(rawImage);
      img.src = rawImage;
    });
  };

  const handleSave = async () => {
    setSaving(true);
    const cropped = await generateCroppedDataUrl();
    await updateUserProfilePhoto(cropped);
    setSaving(false);
    onClose();
  };

  const handleAddOperator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageOperators || isAddingOp) return;
    setOpFeedback(null);
    setIsAddingOp(true);

    let bdayCode: string | undefined;
    let bdayLabel: string | undefined;
    if (newOpBirthMonth && newOpBirthDay) {
      const mObj = MONTH_OPTIONS.find((m) => m.num === newOpBirthMonth);
      bdayCode = `${newOpBirthMonth}-${newOpBirthDay}`;
      bdayLabel = `${newOpBirthDay} ${mObj?.name || newOpBirthMonth}`;
    }

    const mappedRole: UserRole =
      newOpDesignationChoice === 'Proprietor' ||
      newOpDesignationChoice === 'Co Prop / Operator'
        ? 'owner'
        : 'office';

    const res = await addOperator(
      newOpName,
      newOpPassword,
      mappedRole,
      newOpDesignationChoice,
      bdayCode,
      bdayLabel
    );
    setIsAddingOp(false);
    if (res.success) {
      setOpFeedback({
        type: 'success',
        message: `Operator "${newOpName.trim()}" added successfully.`,
      });
      setNewOpName('');
      setNewOpPassword('');
      setNewOpDesignationChoice('Office Operator');
      setNewOpBirthMonth('');
      setNewOpBirthDay('');
    } else {
      setOpFeedback({
        type: 'error',
        message: res.error || 'Could not add operator.',
      });
    }
  };

  const handleSaveOperatorBirthday = async (opId: string, opName: string) => {
    if (!canManageOperators) return;
    setOpFeedback(null);
    const mObj = MONTH_OPTIONS.find((m) => m.num === editMonth);
    const bdayCode = `${editMonth}-${editDay}`;
    const bdayLabel = `${editDay} ${mObj?.name || editMonth}`;
    const res = await updateOperatorBirthday(opId, bdayCode, bdayLabel);
    setEditingBdayOpId(null);
    if (res.success) {
      setOpFeedback({
        type: 'success',
        message: `Updated Date of Birth for ${opName} to ${bdayLabel}.`,
      });
    } else {
      setOpFeedback({
        type: 'error',
        message: res.error || 'Could not update Date of Birth.',
      });
    }
  };

  const handleSaveOperatorPassword = async (opId: string, opName: string) => {
    if (!canManageOperators) return;
    setOpFeedback(null);
    const res = await updateOperatorPassword(opId, editPasswordVal);
    if (res.success) {
      setEditingPassOpId(null);
      setEditPasswordVal('');
      setOpFeedback({
        type: 'success',
        message: `Password for ${opName} has been updated by Senior Admin (mstraders2011).`,
      });
    } else {
      setOpFeedback({
        type: 'error',
        message: res.error || 'Could not update password.',
      });
    }
  };

  const handleDeleteOperator = async (opId: string, opName: string) => {
    if (!canManageOperators) return;
    setOpFeedback(null);
    const res = await deleteOperator(opId);
    if (res.success) {
      setOpFeedback({
        type: 'success',
        message: `Operator "${opName}" has been removed.`,
      });
    } else {
      setOpFeedback({
        type: 'error',
        message: res.error || 'Could not delete operator.',
      });
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white rounded-3xl border border-white/85 dark:border-slate-700/80 max-w-lg w-full p-4 sm:p-6 shadow-2xl max-h-[92vh] overflow-y-auto custom-scrollbar">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200/80 dark:border-slate-700/80">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Operator Profile &amp; Governance</span>
              {canManageOperators && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                  Senior Admin
                </span>
              )}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Signed in as <strong className="text-slate-800 dark:text-slate-200">{currentUser.name}</strong> ({currentUser.designation})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Strict Password & DOB Governance Notice */}
        <div className="mt-4 p-3 rounded-2xl bg-amber-50/90 dark:bg-amber-950/50 border border-amber-200/90 dark:border-amber-800/80 flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
            {canManageOperators ? (
              <>
                <span className="font-bold">Senior Admin Privileges Active (mstraders2011):</span> You have exclusive authority to change operator passwords, update Date of Birth (DOB), add or delete operators, and manage senior settings.
              </>
            ) : (
              <>
                <span className="font-bold">Restricted Governance:</span> Only{' '}
                <strong className="font-extrabold underline decoration-amber-500">Senior Admin (mstraders2011)</strong> has the right to change passwords, update Date of Birth (DOB), add/remove operators, or perform senior changes. Please contact{' '}
                <strong className="font-extrabold">Senior Management</strong> for any changes.
              </>
            )}
          </div>
        </div>

        {/* Operator Profile Photo Section */}
        <div className="mt-4 space-y-4">
          <div className="flex flex-col sm:flex-row items-center gap-4 p-3.5 rounded-2xl bg-slate-50/80 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/80">
            <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden border-2 border-amber-500 bg-slate-100 dark:bg-slate-800 relative flex items-center justify-center shrink-0 shadow-md">
              {rawImage ? (
                <img
                  src={rawImage}
                  alt="Profile Crop Preview"
                  referrerPolicy="no-referrer"
                  style={{
                    transform: `translate(${offsetX}px, ${offsetY}px) scale(${zoom})`,
                  }}
                  className="w-full h-full object-cover transition-transform duration-75"
                />
              ) : (
                <span className="text-2xl font-bold text-slate-400">
                  {currentUser.name.slice(0, 2).toUpperCase()}
                </span>
              )}
            </div>

            <div className="flex-1 text-center sm:text-left">
              <div className="text-sm font-extrabold text-slate-900 dark:text-white">{currentUser.name}</div>
              <div className="text-xs text-slate-500 dark:text-slate-400 mb-2.5">{currentUser.designation}</div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-3 py-1.5 bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 text-white dark:text-slate-950 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Choose Photo</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRawImage(DEFAULT_MST_LOGO);
                    setZoom(1);
                    setOffsetX(0);
                    setOffsetY(0);
                  }}
                  className="px-3 py-1.5 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>MST Logo</span>
                </button>
              </div>
            </div>
          </div>

          {rawImage && rawImage !== DEFAULT_MST_LOGO && (
            <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-slate-200/70 dark:border-slate-700/80">
              <div className="flex items-center gap-3">
                <ZoomIn className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <span className="text-xs text-slate-600 dark:text-slate-300 w-16">Zoom</span>
                <input
                  type="range"
                  min="1"
                  max="2.5"
                  step="0.05"
                  value={zoom}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="flex-1 accent-amber-600"
                />
              </div>
              <div className="flex items-center gap-3">
                <span className="text-xs text-slate-600 dark:text-slate-300 w-20">Pan X / Y</span>
                <input
                  type="range"
                  min="-60"
                  max="60"
                  step="2"
                  value={offsetX}
                  onChange={(e) => setOffsetX(parseInt(e.target.value, 10))}
                  className="flex-1 accent-amber-600"
                />
                <input
                  type="range"
                  min="-60"
                  max="60"
                  step="2"
                  value={offsetY}
                  onChange={(e) => setOffsetY(parseInt(e.target.value, 10))}
                  className="flex-1 accent-amber-600"
                />
              </div>
            </div>
          )}
        </div>

        {/* Operator Directory, DOB & Shivanna M Exclusive Password/DOB/Add/Delete Controls */}
        <div className="mt-5 pt-4 border-t border-slate-200/80 dark:border-slate-700/80">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                Operators, Roles &amp; DOB ({operators.length})
              </h3>
            </div>
            <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400">
              Managed by mstraders2011 only
            </span>
          </div>

          {/* Feedback Banner */}
          {opFeedback && (
            <div
              className={`mb-3 p-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border ${
                opFeedback.type === 'success'
                  ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-900 dark:text-rose-200'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{opFeedback.message}</span>
            </div>
          )}

          {/* Operator List */}
          <div className="space-y-2 max-h-60 overflow-y-auto pr-1 custom-scrollbar">
            {operators.map((op) => {
              const isFoundingProprietor = op.id === 'OP-SHIVANNA';
              const isEditingThisBday = canManageOperators && editingBdayOpId === op.id;
              const isEditingThisPass = canManageOperators && editingPassOpId === op.id;

              return (
                <div
                  key={op.id}
                  className="p-2.5 rounded-xl bg-slate-50/90 dark:bg-slate-900/55 border border-slate-200/80 dark:border-slate-700/80 space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {op.name}
                        </span>
                        {isFoundingProprietor ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold uppercase bg-amber-100 dark:bg-amber-950/70 text-amber-900 dark:text-amber-300 border border-amber-300 dark:border-amber-700">
                            Founding Proprietor
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-semibold uppercase bg-slate-200/75 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                            {op.designation}
                          </span>
                        )}
                        {op.birthdayLabel && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                            <Cake className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                            <span>DOB: {op.birthdayLabel}</span>
                          </span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {op.designation}
                      </div>
                    </div>

                    {/* Action Buttons — Strictly ONLY rendered when logged in as mstraders2011 */}
                    {canManageOperators ? (
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBdayOpId(null);
                            if (isEditingThisPass) {
                              setEditingPassOpId(null);
                            } else {
                              setEditPasswordVal('');
                              setEditingPassOpId(op.id);
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/70 text-emerald-900 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title={`Change password for ${op.name}`}
                        >
                          <KeyRound className="w-3 h-3 text-emerald-700 dark:text-emerald-400" />
                          <span>Password</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setEditingPassOpId(null);
                            if (isEditingThisBday) {
                              setEditingBdayOpId(null);
                            } else {
                              const [m, d] = (op.birthday || '01-01').split('-');
                              setEditMonth(m || '01');
                              setEditDay(d || '01');
                              setEditingBdayOpId(op.id);
                            }
                          }}
                          className="px-2 py-1 rounded-lg bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/70 text-amber-900 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                          title={`Add or change DOB for ${op.name}`}
                        >
                          <Cake className="w-3 h-3 text-amber-700 dark:text-amber-400" />
                          <span>{op.birthdayLabel ? 'Edit DOB' : '+ DOB'}</span>
                        </button>

                        {!isFoundingProprietor && (
                          <button
                            type="button"
                            onClick={() => handleDeleteOperator(op.id, op.name)}
                            className="px-2 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                            title={`Delete operator ${op.name}`}
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Delete</span>
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1 shrink-0">
                        <Lock className="w-3 h-3" />
                        <span>Locked</span>
                      </span>
                    )}
                  </div>

                  {/* Shivanna M Exclusive Inline Password Editor */}
                  {isEditingThisPass && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold text-emerald-900 dark:text-emerald-300">
                        New Password for {op.name}:
                      </span>
                      <input
                        type="text"
                        value={editPasswordVal}
                        onChange={(e) => setEditPasswordVal(e.target.value)}
                        placeholder="Enter new password"
                        className="w-28 px-2.5 py-1 rounded-lg border border-emerald-400 dark:border-emerald-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-700"
                      />
                      <button
                        type="button"
                        onClick={() => handleSaveOperatorPassword(op.id, op.name)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Save Password
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingPassOpId(null)}
                        className="px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}

                  {/* Shivanna M Exclusive Inline DOB Picker */}
                  {isEditingThisBday && (
                    <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/70 flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        DOB for {op.name}:
                      </span>
                      <select
                        value={editDay}
                        onChange={(e) => setEditDay(e.target.value)}
                        className="w-20 px-2 py-1 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                      >
                        {DAY_OPTIONS.map((d) => (
                          <option key={d} value={d}>
                            {d}
                          </option>
                        ))}
                      </select>
                      <select
                        value={editMonth}
                        onChange={(e) => setEditMonth(e.target.value)}
                        className="w-28 px-2 py-1 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-900 dark:text-white cursor-pointer"
                      >
                        {MONTH_OPTIONS.map((m) => (
                          <option key={m.num} value={m.num}>
                            {m.name}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => handleSaveOperatorBirthday(op.id, op.name)}
                        className="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold cursor-pointer"
                      >
                        Save DOB
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingBdayOpId(null)}
                        className="px-2 py-1 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 text-[11px] font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Add New Operator Form — strictly visible & active ONLY for mstraders2011 */}
          {canManageOperators ? (
            <form
              onSubmit={handleAddOperator}
              className="mt-4 p-3.5 rounded-2xl bg-emerald-50/60 dark:bg-emerald-950/40 border border-emerald-200/90 dark:border-emerald-800/80 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-200 flex items-center gap-1.5">
                  <UserPlus className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                  <span>Add New Operator (mstraders2011 Exclusive)</span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Operator Name *
                  </label>
                  <input
                    type="text"
                    value={newOpName}
                    onChange={(e) => setNewOpName(e.target.value)}
                    placeholder="e.g., Ramesh K"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Assigned Password *
                  </label>
                  <input
                    type="text"
                    value={newOpPassword}
                    onChange={(e) => setNewOpPassword(e.target.value)}
                    placeholder="e.g., 2026"
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono font-bold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Date of Birth (DOB)
                  </label>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={newOpBirthDay}
                      onChange={(e) => setNewOpBirthDay(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">Day</option>
                      {DAY_OPTIONS.map((d) => (
                        <option key={d} value={d}>
                          {d}
                        </option>
                      ))}
                    </select>
                    <select
                      value={newOpBirthMonth}
                      onChange={(e) => setNewOpBirthMonth(e.target.value)}
                      className="w-full px-2 py-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">Month</option>
                      {MONTH_OPTIONS.map((m) => (
                        <option key={m.num} value={m.num}>
                          {m.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Role / Designation
                  </label>
                  <select
                    value={newOpDesignationChoice}
                    onChange={(e) => setNewOpDesignationChoice(e.target.value)}
                    className="w-full px-2.5 py-1.5 bg-white dark:bg-slate-900 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-emerald-600 cursor-pointer"
                  >
                    <option value="Office Operator">Office Operator</option>
                    <option value="Co Prop / Operator">Co Prop / Operator</option>
                    <option value="Proprietor">Proprietor</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isAddingOp}
                className="w-full py-2 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>{isAddingOp ? 'Adding Operator...' : 'Add Operator'}</span>
              </button>
            </form>
          ) : (
            <div className="mt-3 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/70 border border-slate-200/80 dark:border-slate-700 flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300">
              <ShieldAlert className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
              <span>
                Only <strong className="text-slate-900 dark:text-white">Senior Admin (mstraders2011)</strong> has the right to change passwords, edit Date of Birth (DOB), or add/delete operators.
              </span>
            </div>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-xl flex items-center gap-1.5 cursor-pointer shadow-xs"
          >
            <Check className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile Photo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export const BusinessLogoModal: React.FC<ModalProps> = ({ isOpen, onClose }) => {
  const { businessLogo, updateBusinessLogo, isSuperAdmin } = useMandi();
  const [previewLogo, setPreviewLogo] = useState<string>(businessLogo);
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!isSuperAdmin) return;
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        // Resize on canvas to keep Firestore payload small & crisp
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 260;
          const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            setPreviewLogo(canvas.toDataURL('image/png', 0.9));
          } else {
            setPreviewLogo(reader.result as string);
          }
        };
        img.src = reader.result;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!isSuperAdmin) return;
    setSaving(true);
    await updateBusinessLogo(previewLogo);
    setSaving(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl border border-white/85 dark:border-slate-700/80 max-w-md w-full p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-700/80">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">APMC Business Seal &amp; Logo</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Reflected across top headers, Farmer Patti receipts, and Buyer Invoices
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {!isSuperAdmin && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-200 flex items-center gap-2">
            <Lock className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0" />
            <span>
              Only <strong>Senior Admin (mstraders2011)</strong> can modify the APMC Business Seal &amp; Logo.
            </span>
          </div>
        )}

        <div className="mt-5 flex flex-col items-center">
          <div className="w-32 h-32 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-3 flex items-center justify-center shadow-inner">
            <img
              src={previewLogo}
              alt="MST Seal Preview"
              referrerPolicy="no-referrer"
              className="max-w-full max-h-full object-contain"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              disabled={!isSuperAdmin}
              onClick={() => fileInputRef.current?.click()}
              className="px-4 py-2 bg-slate-900 dark:bg-amber-500 hover:bg-slate-800 dark:hover:bg-amber-400 disabled:opacity-45 disabled:cursor-not-allowed text-white dark:text-slate-950 text-xs font-semibold rounded-xl flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Custom Seal / Logo</span>
            </button>
            <button
              type="button"
              disabled={!isSuperAdmin}
              onClick={() => setPreviewLogo(DEFAULT_MST_LOGO)}
              className="px-3 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-45 disabled:cursor-not-allowed text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Default</span>
            </button>
          </div>
        </div>

        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-700/80 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl cursor-pointer"
          >
            Close
          </button>
          {isSuperAdmin && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-2 text-xs font-semibold bg-amber-600 hover:bg-amber-700 text-white rounded-xl flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-4 h-4" />
              <span>{saving ? 'Applying...' : 'Apply Business Logo'}</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
