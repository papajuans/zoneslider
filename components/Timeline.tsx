import React from 'react';
import { City } from '../types';
import { TimeStrip } from './TimeStrip';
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
  
  const handleJumpToNow = () => {
    onTimeSelect(new Date());
  };

  return (
    <div className="flex flex-col w-full bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden relative">
      
      {/* Control Bar */}
      <div className="flex items-center justify-between p-4 border-b border-slate-100 bg-slate-50/50">
        
        {/* Left Side: Date & Jump Button */}
        <div className="flex items-center gap-4">
           <div className="flex items-center gap-2 bg-white px-3 py-1.5 rounded-lg border border-slate-200 shadow-sm">
             <Calendar className="w-4 h-4 text-indigo-500" />
             <span className="text-sm font-semibold text-slate-700">
               {baseDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
             </span>
           </div>
           
           <button 
             onClick={handleJumpToNow}
             className="text-xs font-medium text-indigo-600 hover:bg-indigo-50 px-2 py-1.5 rounded-md transition-colors border border-transparent hover:border-indigo-100"
           >
             Jump to Now
           </button>
        </div>

        {/* Right Side: Current Selected Time */}
        <div className="flex items-center gap-2">
           <Clock className="w-4 h-4 text-slate-400" />
           <span className="text-xl font-mono font-bold text-slate-800 tracking-tight">
             {baseDate.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false })}
           </span>
        </div>
      </div>

      {/* Main Visualization Area */}
      <div className="relative bg-slate-50 min-h-[400px] max-h-[700px] overflow-y-auto overflow-x-auto w-full transition-all duration-300">
        <TimeStrip 
          cities={cities}
          baseDate={baseDate}
          onRemoveCity={onRemoveCity}
          onTimeSelect={onTimeSelect}
        />
      </div>

      <div className="bg-white px-6 py-3 border-t border-slate-100 text-xs text-slate-500 flex justify-between items-center">
        <div className="flex items-center gap-2">
          <MousePointer2 className="w-3 h-3" />
          <span>Drag the timeline left or right to time travel.</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
             <div className="w-2 h-2 rounded-full bg-emerald-100 border border-emerald-200"></div>
             <span>Business Hours</span>
          </div>
          <div className="flex items-center gap-1.5">
              <div className="w-2 h-2 rounded-full bg-white border border-slate-200"></div>
              <span>Personal Time</span>
          </div>
        </div>
      </div>

      {/* Time Summary Box (Copyable) */}
      <div className="p-6 bg-slate-50 border-t border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <h4 className="text-sm font-semibold text-slate-700 flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Time Summary
          </h4>
          <span className="text-[10px] text-slate-400 font-medium bg-slate-100 px-1.5 py-0.5 rounded leading-none uppercase">
            Copy Friendly
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-inner">
          <pre className="text-xs font-mono text-slate-600 whitespace-pre-wrap leading-relaxed">
            {cities.map(c => {
               const tz = c.timezone.trim();
               try {
                 const formatter = new Intl.DateTimeFormat('en-US', {
                   timeZone: tz,
                   hour: '2-digit',
                   minute: '2-digit',
                   hour12: false,
                   weekday: 'short',
                   day: 'numeric',
                 });
                 const parts = formatter.formatToParts(baseDate);
                 const getPart = (type: string) => parts.find(p => p.type === type)?.value;
                 
                 const timeStr = `${getPart('hour')}:${getPart('minute')}`;
                 
                 // Get browser's local view of the day for comparison
                 const baseDay = baseDate.getDate();
                 const cityDay = parseInt(getPart('day') || '0', 10);
                 
                 let info = '';
                 if (cityDay !== baseDay) {
                   info = ` (${getPart('weekday')} ${getPart('day')})`;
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