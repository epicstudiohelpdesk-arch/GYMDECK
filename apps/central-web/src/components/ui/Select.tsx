import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search } from 'lucide-react';

export interface SelectOption<T extends string = string> {
  value: T;
  label: string;
  hint?: string;
  badge?: string;
  icon?: React.ReactNode;
}

export interface SelectProps<T extends string = string> {
  value: T;
  onChange: (value: T) => void;
  options: SelectOption<T>[];
  placeholder?: string;
  prefixLabel?: string;
  ariaLabel?: string;
  size?: 'xs' | 'sm' | 'md';
  searchable?: boolean;
  disabled?: boolean;
  className?: string;
  menuClassName?: string;
  align?: 'left' | 'right';
}

const TRIGGER_SIZE: Record<'xs' | 'sm' | 'md', string> = {
  xs: 'h-7 px-2.5 text-[11px] rounded-lg gap-1.5',
  sm: 'h-8 px-3 text-xs rounded-xl gap-2',
  md: 'h-9 px-3.5 text-xs rounded-xl gap-2',
};

export function Select<T extends string = string>({
  value,
  onChange,
  options,
  placeholder = 'Select…',
  prefixLabel,
  ariaLabel,
  size = 'sm',
  searchable = false,
  disabled = false,
  className = '',
  menuClassName = '',
  align = 'left',
}: SelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [highlighted, setHighlighted] = useState(0);
  const containerRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const selected = useMemo(
    () => options.find((opt) => opt.value === value) ?? null,
    [options, value],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.hint && opt.hint.toLowerCase().includes(q)) ||
        (opt.badge && opt.badge.toLowerCase().includes(q)),
    );
  }, [options, query]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) {
      setQuery('');
      const idx = filtered.findIndex((o) => o.value === value);
      setHighlighted(idx >= 0 ? idx : 0);
      if (searchable) {
        setTimeout(() => searchRef.current?.focus(), 10);
      }
    }
  }, [open]);

  const handleSelect = (opt: SelectOption<T>) => {
    onChange(opt.value);
    setOpen(false);
  };

  return (
    <div ref={containerRef} className={`relative inline-block ${className}`}>
      <button
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((prev) => !prev)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
            if (!open) {
              e.preventDefault();
              setOpen(true);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              setHighlighted((prev) => Math.min(filtered.length - 1, prev + 1));
            } else if (e.key === 'Enter' && filtered[highlighted]) {
              e.preventDefault();
              handleSelect(filtered[highlighted]!);
            }
          } else if (e.key === 'ArrowUp' && open) {
            e.preventDefault();
            setHighlighted((prev) => Math.max(0, prev - 1));
          }
        }}
        className={[
          'w-full inline-flex items-center justify-between font-semibold transition-all duration-150',
          'bg-white text-central-ink border shadow-[0_1px_2px_rgba(15,23,42,0.05),inset_0_1px_0_rgba(255,255,255,0.9)]',
          open
            ? 'border-central-obsidian ring-2 ring-central-obsidian/10'
            : 'border-central-border hover:border-central-border-strong hover:bg-central-surface-subtle/60',
          'disabled:opacity-50 disabled:pointer-events-none select-none',
          TRIGGER_SIZE[size],
        ].join(' ')}
      >
        <span className="flex items-center gap-1.5 min-w-0 truncate">
          {prefixLabel && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-central-muted shrink-0">
              {prefixLabel}:
            </span>
          )}
          {selected?.icon && <span className="shrink-0">{selected.icon}</span>}
          <span className="truncate">{selected ? selected.label : placeholder}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-central-muted shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180 text-central-accent' : ''
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className={[
            'absolute z-50 mt-1.5 min-w-[210px] w-full rounded-xl bg-white border border-central-border shadow-modal overflow-hidden',
            align === 'right' ? 'right-0' : 'left-0',
            menuClassName,
          ].join(' ')}
        >
          {searchable && (
            <div className="p-2 border-b border-central-border bg-central-surface-subtle/60">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-central-muted absolute left-2.5 top-2 pointer-events-none" />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setHighlighted(0);
                  }}
                  placeholder="Filter options…"
                  className="w-full h-7 rounded-lg border border-central-border bg-white pl-7 pr-2 text-xs text-central-ink focus:outline-none focus:border-central-accent"
                />
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-center text-[11px] text-central-muted">
                No matching options
              </div>
            ) : (
              filtered.map((opt, idx) => {
                const isSelected = opt.value === value;
                const isHighlighted = idx === highlighted;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onMouseEnter={() => setHighlighted(idx)}
                    onClick={() => handleSelect(opt)}
                    className={[
                      'w-full flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs transition-colors',
                      isSelected
                        ? 'bg-central-obsidian text-white font-bold'
                        : isHighlighted
                          ? 'bg-central-surface-subtle text-central-ink font-semibold'
                          : 'text-central-ink hover:bg-central-surface-subtle font-medium',
                    ].join(' ')}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {opt.icon && <span className="shrink-0">{opt.icon}</span>}
                      <div className="min-w-0">
                        <div className="truncate">{opt.label}</div>
                        {opt.hint && (
                          <div
                            className={`text-[10px] truncate ${
                              isSelected ? 'text-slate-300' : 'text-central-muted'
                            }`}
                          >
                            {opt.hint}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {opt.badge && (
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                            isSelected
                              ? 'bg-white/15 text-white'
                              : 'bg-slate-100 text-central-muted'
                          }`}
                        >
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <Check className="w-3.5 h-3.5 text-central-accent shrink-0" />}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export interface DropdownActionItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  danger?: boolean;
  disabled?: boolean;
  onSelect: () => void;
}

export interface DropdownMenuProps {
  trigger: React.ReactNode;
  items: DropdownActionItem[];
  align?: 'left' | 'right';
}

export function DropdownMenu({ trigger, items, align = 'right' }: DropdownMenuProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative inline-block">
      <div onClick={() => setOpen((p) => !p)} className="inline-flex">
        {trigger}
      </div>
      {open && (
        <div
          className={[
            'absolute z-50 mt-1.5 min-w-[180px] rounded-xl bg-white border border-central-border shadow-modal p-1.5 space-y-0.5',
            align === 'right' ? 'right-0' : 'left-0',
          ].join(' ')}
        >
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                setOpen(false);
                item.onSelect();
              }}
              className={[
                'w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold text-left transition-colors',
                item.danger
                  ? 'text-red-600 hover:bg-red-50'
                  : 'text-central-ink hover:bg-central-surface-subtle',
                'disabled:opacity-40 disabled:pointer-events-none',
              ].join(' ')}
            >
              {item.icon && <span className="shrink-0">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
