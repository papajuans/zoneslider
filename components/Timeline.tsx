import React, { useState } from 'react';
import { City } from '../types';
import { TimeStrip } from './TimeStrip';
import { SunMap } from './SunMap';
import { formatTime, getZonedParts } from '../services/timezone';
import { Clock, Calendar, MousePointer2 } from 'lucide-react';

interface TimelineProps {
  cities: City[];
  baseDate: Date;
  onRemoveCity: (id: string) => void;
  onTimeSelect: (time: Date) => void;
}

export const Timeline: React.FC<TimelineProps> = ({ 
  cities, 
  baseDate, 
  onRemoveCity,
  onTimeSelect
}) => {
  const [use24Hour, setUse24Hour] = useState(true);
  const [view, setView] = useState<'timeline' | 'map'>('map');

  const handleJumpToNow = () => {
    onTimeSelect(new Date());
  };

  return (
    <div className="flex flex-col w-full bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden relative">
      
      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
        
        {/* Left Side: Date & Jump Button */}
        <div className="flex items-center gap-2 sm:gap-4">
           <div className="flex items-center gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
             <Calendar className="w-4 h-4 text-indigo-500" />
             <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
               {baseDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
             </span>
           </div>
           
           <button 
             onClick={handleJumpToNow}
             className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950 px-2 py-2 sm:py-1.5 whitespace-nowrap rounded-md transition-colors border border-transparent hover:border-indigo-100 dark:hover:border-indigo-900"
           >
             Jump to Now
           </button>
        </div>

        {/* Right Side: Current Selected Time */}
        <div className="flex items-center gap-2">
           <div role="group" aria-label="View" className="flex bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
             {(['timeline', 'map'] as const).map(v => (
               <button
                 key={v}
                 type="button"
                 aria-pressed={view === v}
                 onClick={() => setView(v)}
                 className={`text-xs font-medium px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-md capitalize transition-colors ${
                   view === v ? 'bg-indigo-600 text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
                 }`}
               >
                 {v}
               </button>
             ))}
           </div>
           <div role="group" aria-label="Time format" className="flex bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm sm:mr-2">
             {[false, true].map(is24 => (
               <button
                 key={String(is24)}
                 type="button"
                 aria-pressed={use24Hour === is24}
                 onClick={() => setUse24Hour(is24)}
                 className={`text-xs font-medium px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-md transition-colors ${
                   use24Hour === is24 ? 'bg-indigo-600 text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
                 }`}
               >
                 {is24 ? '24h' : '12h'}
               </button>
             ))}
           </div>
           <Clock className="hidden sm:block w-4 h-4 text-slate-400 dark:text-slate-500" />
           <span className="text-lg sm:text-xl font-mono font-bold text-slate-800 dark:text-slate-100 tracking-tight">
             {formatTime(baseDate.getHours(), baseDate.getMinutes(), use24Hour)}
           </span>
        </div>
      </div>

      {/* Main Visualization Area */}
      {view === 'map' ? (
        <div className="bg-slate-50 dark:bg-slate-950 w-full">
          <SunMap cities={cities} baseDate={baseDate} onTimeSelect={onTimeSelect} use24Hour={use24Hour} />
        </div>
      ) : (
        <div className="relative bg-slate-50 dark:bg-slate-950 min-h-[400px] max-h-[700px] overflow-y-auto overflow-x-hidden w-full transition-all duration-300">
          <TimeStrip 
            cities={cities}
            baseDate={baseDate}
            onRemoveCity={onRemoveCity}
            onTimeSelect={onTimeSelect}
            use24Hour={use24Hour}
          />
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 px-4 sm:px-6 py-3 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap gap-x-4 gap-y-2 justify-between items-center">
        <div className="flex items-center gap-2">
          <MousePointer2 className="w-3 h-3" />
          <span>Drag or swipe the {view} sideways to time travel.</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
             <div className="w-2 h-2 rounded-full bg-emerald-400"></div>
             <span>Business Hours</span>
          </div>
          <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-600"></div>
              <span>Off Hours</span>
          </div>
        </div>
      </div>

      {/* Time Summary Box (Copyable) */}
      <div className="p-4 sm:p-6 bg-slate-50 dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Time Summary
          </h4>
          <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded leading-none uppercase">
            Copy Friendly
          </span>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-inner">
          <pre className="text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
            {cities.map(c => {
               const tz = c.timezone.trim();
               try {
                 const { hour, minute, day, weekday } = getZonedParts(tz, baseDate);
                 const timeStr = formatTime(hour, minute, use24Hour);
                 
                 // Get browser's local view of the day for comparison
                 const baseDay = baseDate.getDate();
                 
                 let info = '';
                 if (day !== baseDay) {
                   info = ` (${weekday} ${day})`;
                 }
                 
                 return `${c.name} - ${timeStr}${info}`;
               } catch (e) {
                 return `${c.name} - Error`;
               }
            }).join('\n')}
          </pre>
        </div>
      </div>

    </div>
  );
};