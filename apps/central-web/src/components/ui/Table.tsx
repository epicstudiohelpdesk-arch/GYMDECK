import React from 'react';

export interface TableShellProps {
  children: React.ReactNode;
  className?: string;
}

export function TableShell({ children, className = '' }: TableShellProps) {
  return (
    <div
      className={`rounded-xl border border-central-border bg-white shadow-card overflow-hidden ${className}`}
    >
      <div className="overflow-x-auto">{children}</div>
    </div>
  );
}

export function DataTable({
  children,
  className = '',
  ...rest
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <table className={`w-full border-collapse text-left text-xs ${className}`} {...rest}>
      {children}
    </table>
  );
}

export function TableHead({
  children,
  className = '',
  ...rest
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead
      className={`bg-central-surface-subtle border-b border-central-border text-[11px] font-bold uppercase tracking-[0.07em] text-central-muted ${className}`}
      {...rest}
    >
      {children}
    </thead>
  );
}

export function Th({
  children,
  className = '',
  ...rest
}: React.ThHTMLAttributes<HTMLTableCellElement>) {
  return (
    <th className={`px-4 py-3 font-bold whitespace-nowrap ${className}`} {...rest}>
      {children}
    </th>
  );
}

export function Tr({
  children,
  clickable = false,
  selected = false,
  className = '',
  ...rest
}: React.HTMLAttributes<HTMLTableRowElement> & { clickable?: boolean; selected?: boolean }) {
  return (
    <tr
      className={[
        'border-b border-central-border/60 last:border-b-0 transition-colors',
        selected ? 'bg-orange-50/70' : 'hover:bg-slate-50/80',
        clickable ? 'cursor-pointer' : '',
        className,
      ].join(' ')}
      {...rest}
    >
      {children}
    </tr>
  );
}

export function Td({
  children,
  className = '',
  ...rest
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td className={`px-4 py-3 align-middle text-central-ink ${className}`} {...rest}>
      {children}
    </td>
  );
}
