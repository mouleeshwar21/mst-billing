import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { ChevronDown, Check } from 'lucide-react';

export interface ParsedOption {
  value: string;
  label: string;
  disabled?: boolean;
}

function extractTextFromNode(node: React.ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return '';
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractTextFromNode).join('');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return extractTextFromNode(props.children);
  }
  return '';
}

function parseOptionChildren(children: React.ReactNode): ParsedOption[] {
  const result: ParsedOption[] = [];

  React.Children.forEach(children, (child) => {
    if (!React.isValidElement(child)) return;
    const props = child.props as {
      value?: string | number;
      disabled?: boolean;
      children?: React.ReactNode;
      label?: string;
    };

    if (child.type === 'option') {
      const labelText = extractTextFromNode(props.children).trim();
      const val = props.value !== undefined ? String(props.value) : labelText;
      result.push({
        value: val,
        label: labelText || val,
        disabled: Boolean(props.disabled),
      });
    } else if (child.type === React.Fragment || child.type === 'optgroup') {
      result.push(...parseOptionChildren(props.children));
    }
  });

  return result;
}

export interface LiquidSelectProps {
  id?: string;
  value?: string | number;
  onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  title?: string;
  'aria-label'?: string;
  children?: React.ReactNode;
  variant?: 'auto' | 'dark' | 'light';
}

export const LiquidSelect: React.FC<LiquidSelectProps> = ({
  id,
  value = '',
  onChange,
  disabled = false,
  className = '',
  title,
  'aria-label': ariaLabel,
  children,
  variant = 'auto',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(-1);
  const [menuPosition, setMenuPosition] = useState<{
    top: number;
    left: number;
    width: number;
    openUpward: boolean;
  }>({ top: 0, left: 0, width: 220, openUpward: false });

  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const options = useMemo(() => parseOptionChildren(children), [children]);
  const stringValue = String(value ?? '');
  const selectedOption =
    options.find((opt) => opt.value === stringValue) || options[0] || null;

  // Detect whether trigger is styled for a dark header/login or light workspace card
  const isDarkTrigger = useMemo(() => {
    if (variant === 'dark') return true;
    if (variant === 'light') return false;
    return (
      className.includes('text-white') ||
      className.includes('text-amber-200') ||
      className.includes('text-amber-300') ||
      className.includes('bg-slate-900') ||
      className.includes('bg-white/10') ||
      className.includes('liquid-glass-login-input')
    );
  }, [variant, className]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const estimatedHeight = Math.min(280, options.length * 42 + 20);
    const openUpward = spaceBelow < estimatedHeight && rect.top > estimatedHeight;

    setMenuPosition({
      top: openUpward ? rect.top - 8 : rect.bottom + 6,
      left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 200) - 8)),
      width: Math.max(rect.width, 190),
      openUpward,
    });
  }, [options.length]);

  useEffect(() => {
    if (!isOpen) return;
    updatePosition();

    const handleScrollOrResize = () => {
      updatePosition();
    };

    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        triggerRef.current &&
        !triggerRef.current.contains(target) &&
        menuRef.current &&
        !menuRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };

    window.addEventListener('scroll', handleScrollOrResize, true);
    window.addEventListener('resize', handleScrollOrResize);
    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('scroll', handleScrollOrResize, true);
      window.removeEventListener('resize', handleScrollOrResize);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen, updatePosition]);

  const handleSelectValue = (newVal: string) => {
    if (onChange) {
      const syntheticEvent = {
        target: { value: newVal },
        currentTarget: { value: newVal },
        preventDefault: () => {},
        stopPropagation: () => {},
      } as unknown as React.ChangeEvent<HTMLSelectElement>;
      onChange(syntheticEvent);
    }
    setIsOpen(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!isOpen) {
        updatePosition();
        setIsOpen(true);
        const idx = options.findIndex((o) => o.value === stringValue);
        setHighlightedIdx(idx >= 0 ? idx : 0);
      } else {
        setHighlightedIdx((prev) => (prev + 1) % Math.max(1, options.length));
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!isOpen) {
        updatePosition();
        setIsOpen(true);
        setHighlightedIdx(Math.max(0, options.length - 1));
      } else {
        setHighlightedIdx((prev) =>
          prev <= 0 ? Math.max(0, options.length - 1) : prev - 1
        );
      }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      if (isOpen && highlightedIdx >= 0 && options[highlightedIdx]) {
        if (!options[highlightedIdx].disabled) {
          handleSelectValue(options[highlightedIdx].value);
        }
      } else {
        updatePosition();
        setIsOpen((prev) => !prev);
      }
    } else if (e.key === 'Escape') {
      if (isOpen) {
        e.preventDefault();
        setIsOpen(false);
      }
    }
  };

  return (
    <>
      <button
        id={id}
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-label={ariaLabel || title}
        title={title}
        disabled={disabled}
        onClick={() => {
          if (!disabled) {
            updatePosition();
            setIsOpen((prev) => !prev);
          }
        }}
        onKeyDown={handleKeyDown}
        className={`relative flex items-center justify-between gap-2 text-left select-none transition-all duration-200 ${
          disabled ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
        } ${
          isDarkTrigger
            ? 'backdrop-blur-xl'
            : 'liquid-glass-select-trigger'
        } ${className}`}
      >
        <span className="truncate flex-1">
          {selectedOption ? selectedOption.label : 'Select...'}
        </span>
        <motion.span
          animate={{ rotate: isOpen ? 180 : 0 }}
          transition={{ type: 'spring', stiffness: 460, damping: 28, mass: 0.6 }}
          className={`shrink-0 flex items-center justify-center ${
            isDarkTrigger ? 'text-amber-300' : 'text-slate-500'
          }`}
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </motion.span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
            {isOpen && (
              <motion.div
                ref={menuRef}
                role="listbox"
                initial={{
                  opacity: 0,
                  y: menuPosition.openUpward ? 10 : -10,
                  scale: 0.95,
                  filter: 'blur(8px)',
                }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: 1,
                  filter: 'blur(0px)',
                }}
                exit={{
                  opacity: 0,
                  y: menuPosition.openUpward ? 8 : -8,
                  scale: 0.96,
                  filter: 'blur(6px)',
                }}
                transition={{
                  type: 'spring',
                  stiffness: 460,
                  damping: 32,
                  mass: 0.65,
                }}
                style={{
                  position: 'fixed',
                  top: menuPosition.openUpward ? undefined : menuPosition.top,
                  bottom: menuPosition.openUpward
                    ? window.innerHeight - menuPosition.top
                    : undefined,
                  left: menuPosition.left,
                  width: menuPosition.width,
                  zIndex: 9999,
                }}
                className="rounded-2xl p-1.5 liquid-glass-dropdown-menu max-h-64 overflow-y-auto custom-scrollbar space-y-1"
              >
                {/* Specular Top Sunlight Refraction Sheen */}
                <div className="pointer-events-none sticky top-0 inset-x-3 h-[1.5px] bg-gradient-to-r from-transparent via-white/85 to-transparent mb-0.5" />

                {options.map((opt, idx) => {
                  const isSelected = opt.value === stringValue;
                  const isHighlighted = idx === highlightedIdx;

                  return (
                    <motion.button
                      key={`${opt.value}-${idx}`}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      disabled={opt.disabled}
                      initial={{ opacity: 0, x: -6 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        type: 'spring',
                        stiffness: 500,
                        damping: 34,
                        delay: Math.min(idx * 0.018, 0.16),
                      }}
                      whileHover={opt.disabled ? undefined : { x: 3, scale: 1.008 }}
                      whileTap={opt.disabled ? undefined : { scale: 0.985 }}
                      onMouseEnter={() => setHighlightedIdx(idx)}
                      onClick={() => {
                        if (!opt.disabled) {
                          handleSelectValue(opt.value);
                        }
                      }}
                      className={`w-full px-3 py-2 rounded-xl liquid-glass-dropdown-option flex items-center justify-between gap-2 text-left text-xs font-semibold ${
                        opt.disabled
                          ? 'opacity-45 cursor-not-allowed text-white/50'
                          : 'cursor-pointer text-white'
                      } ${isSelected ? 'is-selected font-bold' : ''} ${
                        isHighlighted && !isSelected
                          ? 'border-amber-200/75 bg-white/22'
                          : ''
                      }`}
                    >
                      <span className="truncate leading-snug">{opt.label}</span>
                      {isSelected && (
                        <motion.span
                          initial={{ scale: 0 }}
                          animate={{ scale: 1 }}
                          transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                          className="w-4 h-4 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(52,211,153,0.75)]"
                        >
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </motion.span>
                      )}
                    </motion.button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
};
