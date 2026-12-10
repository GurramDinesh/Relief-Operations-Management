import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  Truck,
  XCircle,
  Radio,
} from 'lucide-react';

const STYLE_MAP = {
  Critical: {
    cls: 'bg-red-500/15 text-red-400 border-red-500/30 dark:bg-red-500/15 dark:text-red-300',
    Icon: AlertOctagon,
  },
  Severe: {
    cls: 'bg-red-500/15 text-red-400 border-red-500/30 dark:bg-red-500/15 dark:text-red-300',
    Icon: ShieldAlert,
  },
  High: {
    cls: 'bg-amber-500/15 text-amber-500 border-amber-500/30 dark:text-amber-300',
    Icon: AlertTriangle,
  },
  Moderate: {
    cls: 'bg-yellow-500/15 text-yellow-600 border-yellow-500/30 dark:text-yellow-300',
    Icon: AlertTriangle,
  },
  Medium: {
    cls: 'bg-yellow-500/15 text-yellow-600 border-yellow-500/30 dark:text-yellow-300',
    Icon: Info,
  },
  Low: {
    cls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  Available: {
    cls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  Delivered: {
    cls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  Completed: {
    cls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  Approved: {
    cls: 'bg-cyan-500/15 text-cyan-600 border-cyan-500/30 dark:text-cyan-300',
    Icon: CheckCircle2,
  },
  Assigned: {
    cls: 'bg-blue-500/15 text-blue-600 border-blue-500/30 dark:text-blue-300',
    Icon: Truck,
  },
  'In Transit': {
    cls: 'bg-cyan-500/15 text-cyan-600 border-cyan-500/30 dark:text-cyan-300',
    Icon: Truck,
  },
  Responding: {
    cls: 'bg-cyan-500/15 text-cyan-600 border-cyan-500/30 dark:text-cyan-300',
    Icon: Radio,
  },
  Assessed: {
    cls: 'bg-blue-500/15 text-blue-600 border-blue-500/30 dark:text-blue-300',
    Icon: Info,
  },
  Pending: {
    cls: 'bg-amber-500/15 text-amber-600 border-amber-500/30 dark:text-amber-300',
    Icon: Clock,
  },
  Reported: {
    cls: 'bg-amber-500/15 text-amber-600 border-amber-500/30 dark:text-amber-300',
    Icon: Clock,
  },
  Idle: {
    cls: 'bg-slate-500/15 text-slate-600 border-slate-500/30 dark:text-slate-300',
    Icon: Clock,
  },
  Unavailable: {
    cls: 'bg-red-500/15 text-red-500 border-red-500/30 dark:text-red-300',
    Icon: XCircle,
  },
  Rejected: {
    cls: 'bg-red-500/15 text-red-500 border-red-500/30 dark:text-red-300',
    Icon: XCircle,
  },
  Cancelled: {
    cls: 'bg-slate-500/15 text-slate-500 border-slate-500/30 dark:text-slate-400',
    Icon: XCircle,
  },
  Resolved: {
    cls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  SIMULATED: {
    cls: 'bg-amber-500/15 text-amber-600 border-amber-500/30 dark:text-amber-300',
    Icon: Info,
  },
  LIVE: {
    cls: 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30 dark:text-emerald-300',
    Icon: Radio,
  },
};

export function StatusBadge({ status, size = 'sm' }) {
  const cfg = STYLE_MAP[status] || {
    cls: 'bg-slate-500/15 text-slate-600 border-slate-500/30 dark:text-slate-300',
    Icon: Info,
  };
  const { Icon, cls } = cfg;
  const padding = size === 'xs' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${padding} ${cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
