import React, { useEffect, useState } from 'react';
import { track } from '../services/analytics';
import { City } from '../types';
import { TimeStrip } from './TimeStrip';
import { SunMap } from './SunMap';
import { PRESET_CITIES } from '../constants';
import { formatOffset, formatTime, isLocalTimeZone } from '../services/timezone';
import { MapPin, MousePointer2 } from 'lucide-react';

interface TimelineProps {
  cities: City[];
  baseDate: Date;
  onRemoveCity: (id: string) => void;
  onTimeSelect: (time: Date) => void;
  use24Hour: boolean;
  onUse24HourChange: (use24Hour: boolean) => void;
}

// The big clock shows the browser's local time, so name that place: a tracked city in the
// browser's timezone, else a preset city there, else the timezone's own name ("New York")
const getCurrentLocationName = (cities: City[]) => {
  const match = cities.find(c => isLocalTimeZone(c.timezone)) ?? PRESET_CITIES.find(p => isLocalTimeZone(p.timezone));
  if (match) return match.name;
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone.split('/').pop()?.replace(/_/g, ' ') ?? zone;
};

export const Timeline: React.FC<TimelineProps> = ({ 
  cities, 
  baseDate, 
  onRemoveCity,
  onTimeSelect,
  use24Hour,
  onUse24HourChange
}) => {
  const [view, setView] = useState<'timeline' | 'map'>('map');

  const locationName = getCurrentLocationName(cities);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  const offsetMs = baseDate.getTime() - now;
  const isAtNow = Math.abs(offsetMs) < 60000;

  const handleBackToNow = () => {
    track('jump_to_now');
    onTimeSelect(new Date());
  };

  return (
    <div className="flex flex-col w-full bg-white dark:bg-slate-900 rounded-2xl shadow-sm border border-slate-200 dark:border-slate-700 overflow-hidden relative">
      
      {/* Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 sm:p-4 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50">
        
        {/* Left Side: selected time, how far it is from now, and the way back */}
        <div className="flex items-center gap-3">
           <span className="text-lg sm:text-xl font-mono font-bold text-slate-800 dark:text-slate-100 tracking-tight" aria-live="off">
             {formatTime(baseDate.getHours(), baseDate.getMinutes(), use24Hour)}
           </span>
           <span className="flex items-center gap-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400" title="Your current location">
             <MapPin className="w-3.5 h-3.5 shrink-0" />
             {locationName}
           </span>
           {!isAtNow && (
             <>
               <span className="text-xs font-mono font-semibold text-indigo-600 dark:text-indigo-300">{formatOffset(offsetMs)}</span>
               <button
                 type="button"
                 onClick={handleBackToNow}
                 className="text-xs font-medium px-2 py-1 rounded-md bg-indigo-600 text-white hover:bg-indigo-500 transition-colors whitespace-nowrap"
               >
                 Back to now
               </button>
             </>
           )}
        </div>

        {/* Right Side: view and time format */}
        <div className="flex items-center gap-2">
           <div role="group" aria-label="View" className="flex bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
             {(['timeline', 'map'] as const).map(v => (
               <button
                 key={v}
                 type="button"
                 aria-pressed={view === v}
                 onClick={() => { if (v !== view) track('change_view', { view: v }); setView(v); }}
                 className={`text-xs font-medium px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-md capitalize transition-colors ${
                   view === v ? 'bg-indigo-600 text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
                 }`}
               >
                 {v}
               </button>
             ))}
           </div>
           <div role="group" aria-label="Time format" className="flex bg-white dark:bg-slate-900 p-0.5 rounded-lg border border-slate-200 dark:border-slate-700 shadow-sm">
             {[false, true].map(is24 => (
               <button
                 key={String(is24)}
                 type="button"
                 aria-pressed={use24Hour === is24}
                 onClick={() => { if (is24 !== use24Hour) track('change_time_format', { format: is24 ? '24h' : '12h' }); onUse24HourChange(is24); }}
                 className={`text-xs font-medium px-2.5 py-1.5 sm:px-2 sm:py-1 rounded-md transition-colors ${
                   use24Hour === is24 ? 'bg-indigo-600 text-white' : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
                 }`}
               >
                 {is24 ? '24h' : '12h'}
               </button>
             ))}
           </div>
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
        {/* The map has its own on-map hint */}
        {view === 'timeline' ? (
          <div className="flex items-center gap-2">
            <MousePointer2 className="w-3 h-3" />
            <span>Drag or swipe the timeline sideways to time travel.</span>
          </div>
        ) : <span />}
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

    </div>
  );
};