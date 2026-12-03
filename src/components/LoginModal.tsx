import React, { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Lock,
  Eye,
  EyeOff,
  User,
  KeyRound,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Sparkles,
} from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { BUSINESS_INFO } from '../data/seedData';
import { LiquidSelect } from './LiquidSelect';
import loginMangoOrchardBg from '../assets/images/login_mango_orchard_1795754609265.jpg';

export const LoginScreen: React.FC = () => {
  const { login, businessLogo, operators } = useMandi();
  const [operatorName, setOperatorName] = useState<string>('');
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [verifiedLabel, setVerifiedLabel] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [bgSrc, setBgSrc] = useState<string>(loginMangoOrchardBg);

  const passwordInputRef = useRef<HTMLInputElement>(null);

  const isExecutiveUsername = username === 'mstraders2011';
  const selectedOperator = operators.find((op) => op.name === operatorName);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isVerified) return;

    setErrorMsg('');

    if (!username.trim()) {
      setErrorMsg('Please select a username from the dropdown list.');
      return;
    }

    const trimmedName = operatorName.trim();
    if (!isExecutiveUsername && !trimmedName) {
      setErrorMsg('Please select your operator name from the dropdown list.');
      return;
    }

    if (!password.trim()) {
      setErrorMsg(
        isExecutiveUsername
          ? 'Please enter your password.'
          : `Please enter password for ${trimmedName}.`
      );
      passwordInputRef.current?.focus();
      return;
    }

    setIsSubmitting(true);

    const result = await login(username, password, isExecutiveUsername ? '' : trimmedName);

    if (result.success) {
      setVerifiedLabel(isExecutiveUsername ? 'MST Executive' : trimmedName);
      setIsVerified(true);
      setErrorMsg('');
    } else {
      setIsSubmitting(false);
      setErrorMsg(result.error || 'Invalid credentials. Please try again.');
      setPassword('');
      passwordInputRef.current?.focus();
    }
  };

  return (
    <div className="relative min-h-screen text-white flex flex-col justify-between p-4 md:p-8 overflow-hidden select-none">
      {/* Full-Bleed Sun-Drenched Mango Orchard Background */}
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-gradient-to-br from-[#102b24] via-[#1c4231] to-[#3b1b0a]">
        <img
          src={bgSrc}
          alt="Sun-drenched mango orchard in Srinivasapur during peak summer harvest"
          onError={() => {
            if (bgSrc !== '/assets/images/login_mango_orchard_1795754609265.jpg') {
              setBgSrc('/assets/images/login_mango_orchard_1795754609265.jpg');
            }
          }}
          className="w-full h-full object-cover object-center scale-[1.03] transition-transform duration-1000"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 55% 8%, rgba(254, 243, 199, 0.28) 0%, rgba(245, 158, 11, 0.12) 28%, rgba(6, 24, 14, 0.42) 72%, rgba(2, 10, 6, 0.72) 100%)',
          }}
        />
        <div className="mango-mesh-orb-1 absolute -top-24 -left-20 w-96 h-96 rounded-full bg-amber-400/20 blur-3xl" />
        <div className="mango-mesh-orb-2 absolute bottom-10 -right-20 w-96 h-96 rounded-full bg-emerald-400/20 blur-3xl" />
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            isVerified ? 'opacity-100 bg-emerald-500/20' : 'opacity-0'
          }`}
        />
      </div>

      {/* Auspicious Top Invocation */}
      <motion.div
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
        className="relative z-10 text-center py-1"
      >
        <span className="inline-block px-6 py-1.5 rounded-full bg-white/60 backdrop-blur-2xl backdrop-saturate-[200%] border border-white/75 font-kannada text-[#27150a] text-sm md:text-base font-extrabold tracking-wide shadow-[0_14px_38px_rgba(0,0,0,0.28),inset_0_2px_3px_rgba(255,255,255,0.9),inset_0_-1px_2px_rgba(255,255,255,0.35)]">
          {BUSINESS_INFO.invocation}
        </span>
      </motion.div>

      {/* Floating Centered Apple Liquid Glass Login Card */}
      <motion.div
        initial={{ opacity: 0, y: 24, scale: 0.96 }}
        animate={{
          opacity: 1,
          y: 0,
          scale: 1,
          x: errorMsg && !isVerified ? [-8, 8, -6, 6, -3, 3, 0] : 0,
        }}
        transition={{
          duration: 0.5,
          ease: [0.16, 1, 0.3, 1],
          x: { duration: 0.35 },
        }}
        className={`relative z-20 max-w-md w-full mx-auto rounded-[34px] p-6 sm:p-7 liquid-glass-login-card border transition-all duration-500 my-auto ${
          isVerified
            ? 'border-emerald-300/85 shadow-[0_32px_90px_rgba(16,185,129,0.45),0_0_40px_rgba(52,211,153,0.35),inset_0_2px_4px_rgba(255,255,255,0.9)]'
            : 'border-white/55 shadow-[0_32px_85px_rgba(0,0,0,0.52),0_0_52px_rgba(251,191,36,0.18),inset_0_2px_4px_rgba(255,255,255,0.88),inset_0_-2px_3px_rgba(255,255,255,0.28)]'
        }`}
      >
        <div className="pointer-events-none absolute inset-0 rounded-[34px] overflow-hidden">
          <div className="absolute inset-x-8 top-0 h-[2px] bg-gradient-to-r from-transparent via-white to-transparent" />
          <div className="absolute inset-y-8 left-0 w-[1.5px] bg-gradient-to-b from-transparent via-white/75 to-transparent" />
          <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-72 h-24 rounded-full bg-amber-200/25 blur-2xl" />
        </div>

        {/* Business Identity Header */}
        <div className="relative flex items-center gap-3.5 p-3.5 rounded-2xl bg-white/55 backdrop-blur-xl border border-white/70 shadow-[inset_0_1.5px_2px_rgba(255,255,255,0.85),0_8px_24px_rgba(0,0,0,0.16)]">
          <div className="relative shrink-0 p-1 rounded-full bg-white/45 backdrop-blur-md border border-white/75 shadow-[0_8px_20px_rgba(0,0,0,0.22),inset_0_1.5px_2px_rgba(255,255,255,0.85)]">
            <img
              src={businessLogo}
              alt="MST Business Seal"
              referrerPolicy="no-referrer"
              className="w-12 h-12 md:w-14 md:h-14 rounded-full object-cover"
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <h1 className="text-[15px] sm:text-base md:text-lg leading-tight font-black tracking-tight text-slate-950 whitespace-normal">
                {BUSINESS_INFO.englishName}
              </h1>
              <span className="px-2 py-0.5 text-[9px] font-extrabold tracking-wider uppercase rounded-full bg-slate-900/12 backdrop-blur-md border border-slate-900/25 text-slate-950 shrink-0">
                MST
              </span>
            </div>
            <p className="font-kannada text-xs font-extrabold text-[#7c2d12] truncate">
              {BUSINESS_INFO.kannadaName}
            </p>
            <p className="text-[10px] text-slate-800 font-semibold truncate">
              {BUSINESS_INFO.address}
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">

            {/* Username Dropdown */}
            <div>
              <label
                htmlFor="username-select"
                className="block text-xs font-bold text-white/90 mb-1.5"
              >
                Username / ಬಳಕೆದಾರರ ಹೆಸರು
              </label>
              <div className="relative">
                <User className="w-4 h-4 text-white/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none z-10" />
                <LiquidSelect
                  id="username-select"
                  value={username}
                  onChange={(e) => {
                    setUsername(e.target.value);
                    setErrorMsg('');
                    setPassword('');
                  }}
                  disabled={isSubmitting || isVerified}
                  variant="dark"
                  aria-label="Select Username"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl liquid-glass-login-input text-white text-sm font-mono font-bold focus:outline-none focus:border-amber-300"
                >
                  <option value="">-- Select Username --</option>
                  <option value="mst2011">mst2011</option>
                  <option value="mstraders2011">mstraders2011</option>
                </LiquidSelect>
              </div>
            </div>

            {/* Operator Name Select (required for mst2011) */}
            {!isExecutiveUsername && (
              <div>
                <label className="flex items-center justify-between text-xs font-bold text-white/90 mb-1.5">
                  <span>Operator Name / ಆಪರೇಟರ್ ಹೆಸರು</span>
                  {selectedOperator && (
                    <span className="text-[11px] font-semibold text-amber-200">
                      {selectedOperator.designation}
                    </span>
                  )}
                </label>
                <LiquidSelect
                  value={operatorName}
                  onChange={(e) => {
                    setOperatorName(e.target.value);
                    setErrorMsg('');
                  }}
                  disabled={isSubmitting || isVerified}
                  variant="dark"
                  aria-label="Select Operator Name"
                  className="w-full px-3.5 py-2.5 rounded-xl liquid-glass-login-input text-white text-sm font-semibold focus:outline-none focus:border-amber-300"
                >
                  <option value="">-- Select Operator Name --</option>
                  {operators.map((op) => (
                    <option key={op.id} value={op.name}>
                      {op.name} ({op.designation})
                    </option>
                  ))}
                </LiquidSelect>
              </div>
            )}

            {/* Password */}
            <div>
              <label
                htmlFor="password-input"
                className="block text-xs font-bold text-white/90 mb-1.5"
              >
                Password / ಪಾಸ್‌ವರ್ಡ್
              </label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-white/65 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password-input"
                  ref={passwordInputRef}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMsg('');
                  }}
                  disabled={isSubmitting || isVerified}
                  placeholder="Enter password"
                  autoComplete="current-password"
                  className="w-full pl-10 pr-11 py-2.5 rounded-xl liquid-glass-login-input text-white placeholder:text-white/50 text-sm font-mono font-bold tracking-wider focus:outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/40 transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/75 hover:text-white p-1 cursor-pointer"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            <AnimatePresence>
              {errorMsg && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="p-3 rounded-xl bg-rose-500/35 border border-rose-300/65 backdrop-blur-xl text-xs text-rose-50 flex items-center gap-2 shadow-sm"
                >
                  <Lock className="w-4 h-4 text-rose-200 shrink-0" />
                  <span className="font-semibold leading-snug">{errorMsg}</span>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || isVerified}
              className={`w-full py-3 px-4 rounded-2xl font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 transition-all cursor-pointer border ${
                isVerified
                  ? 'bg-emerald-500/90 border-emerald-200 text-slate-950 shadow-[0_12px_30px_rgba(16,185,129,0.45)]'
                  : 'bg-gradient-to-r from-amber-300 via-amber-400 to-amber-300 hover:from-amber-200 hover:to-amber-300 border-white/75 text-slate-950 shadow-[0_14px_34px_rgba(245,158,11,0.38)] active:scale-[0.98]'
              }`}
            >
              {isVerified ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-slate-950" />
                  <span>✓ Verified! Welcome {verifiedLabel}...</span>
                </>
              ) : isSubmitting ? (
                <>
                  <Sparkles className="w-4 h-4 animate-spin text-slate-950" />
                  <span>Verifying Credentials...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-5 h-5 text-slate-950" />
                  <span>Sign In to MST Workspace</span>
                  <ArrowRight className="w-4 h-4 text-slate-950" />
                </>
              )}
            </button>
        </form>
      </motion.div>

      {/* Quiet Footer */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.25, duration: 0.4 }}
        className="relative z-10 text-center"
      >
        <span className="inline-block px-5 py-1.5 rounded-full bg-white/14 backdrop-blur-xl border border-white/35 text-[11px] md:text-xs text-white/90 font-medium shadow-[0_10px_28px_rgba(0,0,0,0.28)]">
          MST Billing · Sri Manjunathaswamy Traders · APMC Yard, Srinivaspur-563135
        </span>
      </motion.div>
    </div>
  );
};
