import React, { useEffect, useRef, useState } from 'react';
import { Check, Clock, Copy } from 'lucide-react';
import { City } from '../types';
import { track } from '../services/analytics';
import { formatTime, getZonedParts } from '../services/timezone';

interface TimeSummaryProps {
  cities: City[];
  baseDate: Date;
  use24Hour: boolean;
}

export const TimeSummary: React.FC<TimeSummaryProps> = ({ cities, baseDate, use24Hour }) => {
  const summaryText = cities.map(c => {
    try {
      const { hour, minute, day, weekday } = getZonedParts(c.timezone.trim(), baseDate);
      const timeStr = formatTime(hour, minute, use24Hour);
      // Flag cities whose date differs from the browser's local one
      const info = day !== baseDate.getDate() ? ` (${weekday} ${day})` : '';
      return `${c.name} - ${timeStr}${info}`;
    } catch (e) {
      return `${c.name} - Error`;
    }
  }).join('\n');

  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<ReturnType<typeof setTimeout>>();
  useEffect(() => () => clearTimeout(copyTimer.current), []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
    } catch {
      return;
    }
    track('copy_summary', { cities: cities.length });
    setCopied(true);
    clearTimeout(copyTimer.current);
    copyTimer.current = setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm">
      <div className="flex items-center justify-between mb-3">
        <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm flex items-center gap-2">
          <Clock className="w-4 h-4 text-slate-400 dark:text-slate-500" />
          Time Summary
        </h3>
        <button
          type="button"
          onClick={handleCopy}
          className={`flex items-center gap-1.5 text-xs font-medium px-2.5 py-1.5 rounded-md border transition-colors ${
            copied
              ? 'bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
              : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <div className="bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg p-3 shadow-inner">
        <pre className="text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
          {summaryText}
        </pre>
      </div>
    </div>
  );
};
