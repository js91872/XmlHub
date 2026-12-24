import React from 'react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { ApprovalStatus, SafetyLevel } from '@/types/domain';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function StatusBadge({ status }: { status: ApprovalStatus }) {
  const styles: Record<ApprovalStatus, string> = {
    draft: 'bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-600',
    technical_review: 'bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-700',
    language_review: 'bg-sky-50 text-sky-800 border-sky-300 dark:bg-sky-950/60 dark:text-sky-300 dark:border-sky-700',
    approved: 'bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-700',
    released: 'bg-navy-100 text-navy-900 border-navy-300 dark:bg-navy-800 dark:text-navy-100 dark:border-navy-600',
    superseded: 'bg-purple-50 text-purple-800 border-purple-300 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-700',
    archived: 'bg-zinc-100 text-zinc-600 border-zinc-300 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700',
  };
  return (
    <span className={cn('inline-flex items-center px-1.5 py-0.5 text-2xs font-medium border rounded capitalize whitespace-nowrap', styles[status])}>
      {status.replace(/_/g, ' ')}
    </span>
  );
}

export function SafetyLevelBadge({ level }: { level: SafetyLevel }) {
  const map: Record<SafetyLevel, string> = {
    DANGER: 'bg-safety-danger text-white',
    WARNING: 'bg-safety-warning text-white',
    CAUTION: 'bg-safety-caution text-slate-900',
    NOTICE: 'bg-safety-notice text-white',
    NOTE: 'bg-safety-note text-white',
    TIP: 'bg-sky-600 text-white',
  };
  return <span className={cn('inline-flex items-center px-1.5 py-0.5 rounded text-2xs font-bold tracking-wider', map[level])}>{level}</span>;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatShortDate(iso: string): string {
  if (!iso) return '—';
  return iso.slice(0, 10);
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center p-10 text-center border border-dashed border-steel-300 dark:border-navy-700 rounded bg-white/60 dark:bg-navy-900/40">
      <div className="text-steel-500 dark:text-steel-400 mb-3">{icon}</div>
      <h3 className="text-sm font-semibold text-navy-900 dark:text-slate-100">{title}</h3>
      <p className="text-xs text-slate-600 dark:text-slate-400 max-w-md mt-1 mb-4">{description}</p>
      {action}
    </div>
  );
}
