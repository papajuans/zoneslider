import React, { useMemo, useRef, useState, useEffect } from 'react';
import { City } from '../types';
import { formatTime, getHoursFromLocal, getZonedParts, isLocalTimeZone } from '../services/timezone';

interface TimeStripProps {
  cities: City[];
  baseDate: Date;
  onRemoveCity: (id: string) => void;
  onTimeSelect: (date: Date) => void;
  use24Hour: boolean;
}

// Helper to get the timezone offset in hours relative to the browser's local time (or baseDate's timezone context)
const getCityHourOffset = (city: City, baseDate: Date) => {
  const tz = city.timezone.trim();
  try {
    const { hour, minute, weekday } = getZonedParts(tz, baseDate);

    return {
        offsetHours: getHoursFromLocal(tz, baseDate),
        displayTime: { hour, minute, dayName: weekday }
    };

  } catch (e) {
    console.error(`Error calc offset for city: ${city.name} (${tz})`, e);
    return { offsetHours: 0, displayTime: { hour: 0, minute: 0, dayName: '' } };
  }
};

const formatDateLabel = (date: Date) =>
  date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });

// Height of the date and hour axis above the city rows
const AXIS_HEIGHT = 72;

const dateLabelClass =
  'absolute top-2 px-1 bg-slate-50 dark:bg-slate-950 text-lg leading-7 font-bold tracking-tight text-slate-800 dark:text-slate-100 whitespace-nowrap';

export const TimeStrip: React.FC<TimeStripProps> = ({ 
  cities, 
  baseDate, 
  onRemoveCity,
  onTimeSelect,
  use24Hour
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const startX = useRef(0);
  const startDate = useRef(baseDate);

  // Measure container width
  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, []);

  // 1. Calculate Offsets & Dynamic Range
  const { cityOffsets, renderRange, totalHours } = useMemo(() => {
     // Compute offsets for each city relative to baseDate
     const computed = cities.map(c => {
         const info = getCityHourOffset(c, baseDate);
         return { ...c, ...info, isLocal: isLocalTimeZone(c.timezone) };
     });

     // Calculate dynamic range based on cities
     // If no cities, default to -12 to +12
     let minOffset = -2;
     let maxOffset = 2;

     if (computed.length > 0) {
       minOffset = Math.min(...computed.map(c => c.offsetHours));
       maxOffset = Math.max(...computed.map(c => c.offsetHours));
     }

     // Ensure '0' (Selected Time) is always visible for context, even if all cities are in positive offsets
     minOffset = Math.min(0, minOffset);
     maxOffset = Math.max(0, maxOffset);

     // Pad each side so labels aren't clipped. Narrow screens get less padding,
     // since pills near the right edge flip to extend leftward instead.
     const pad = containerWidth > 0 && containerWidth < 640 ? 2 : 12;
     const start = Math.floor(minOffset - pad);
     const end = Math.ceil(maxOffset + pad);
     const span = end - start;

     return { 
       cityOffsets: computed, 
       renderRange: { start, end },
       totalHours: span > 0 ? span : 24 // Fallback
     };
  }, [cities, baseDate, containerWidth]);

  // Dynamic cell width calculation
  const cellWidth = containerWidth > 0 ? containerWidth / totalHours : 0;

  // Thin out hour labels when hours are narrow so they don't collide
  const labelEvery = cellWidth >= 14 ? 3 : 6;

  // Drag Logic
  const handleMouseDown = (e: React.MouseEvent) => {
    if (cellWidth === 0) return;
    setIsDragging(true);
    startX.current = e.clientX;
    startDate.current = new Date(baseDate);
    document.body.style.cursor = 'grabbing';
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!isDragging || cellWidth === 0) return;
    e.preventDefault();
    const diffX = startX.current - e.clientX; 
    const diffHours = diffX / cellWidth; 
    const newDate = new Date(startDate.current.getTime() + diffHours * 60 * 60 * 1000);
    onTimeSelect(newDate);
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    document.body.style.cursor = 'default';
  };

  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    } else {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, cellWidth]);

  // ---- Rendering ----

  // 1. Generate Grid Lines
  const gridLines = useMemo(() => {
    const arr = [];
    const anchor = new Date(baseDate);
    anchor.setMinutes(0, 0, 0); // Anchor to top of hour
    const minuteFrac = baseDate.getMinutes() / 60;

    for (let i = renderRange.start; i <= renderRange.end; i++) {
        const lineDate = new Date(anchor.getTime() + i * 3600000);
        // Position relative to '0' offset, minus the minute fraction shift
        const offset = i - minuteFrac;
        arr.push({ date: lineDate, offset }); 
    }
    return arr;
  }, [baseDate, renderRange]);

  // 2. Stack lanes west to east, so the pins form a staircase
  const stackedCities = useMemo(() => {
    return [...cityOffsets]
      .sort((a, b) => a.offsetHours - b.offsetHours || a.name.localeCompare(b.name))
      .map((c, i) => ({ ...c, lane: i }));
  }, [cityOffsets]);

  if (containerWidth === 0) {
    return <div ref={containerRef} className="w-full h-full bg-slate-50 dark:bg-slate-950" />;
  }

  // Helper to place items: Start of range is at 0px.
  // offset - renderRange.start gives positive distance from left edge in 'hours'
  const getLeftPos = (offset: number) => {
    return (offset - renderRange.start) * cellWidth;
  };

  // The day at the left edge has no midnight in view, so label it separately
  // unless the next day's label is close enough to collide with it
  const leftEdgeDate = new Date(baseDate.getTime() + renderRange.start * 3600000);
  const showLeftDate = !gridLines.some(({ date, offset }) => {
    const leftPos = getLeftPos(offset);
    return date.getHours() === 0 && leftPos > -cellWidth && leftPos < 160;
  });

  return (
    <div 
      className="relative w-full min-h-[400px] overflow-hidden cursor-grab active:cursor-grabbing select-none"
      // pan-y: let vertical swipes scroll the page while horizontal ones scrub time
      style={{ height: Math.max(400, AXIS_HEIGHT + 54 + (cities.length * 52)), touchAction: 'pan-y' }}
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onTouchStart={(e) => {
         if (cellWidth === 0) return;
         setIsDragging(true);
         startX.current = e.touches[0].clientX;
         startDate.current = new Date(baseDate);
      }}
      onTouchMove={(e) => {
        if(!isDragging || cellWidth === 0) return;
        const diffX = startX.current - e.touches[0].clientX;
        const diffHours = diffX / cellWidth;
        const newDate = new Date(startDate.current.getTime() + diffHours * 60 * 60 * 1000);
        onTimeSelect(newDate);
      }}
      onTouchEnd={() => setIsDragging(false)}
      onTouchCancel={() => setIsDragging(false)}
    >
       {/* Horizontal Divider at bottom of hour film strip */}
       <div className="absolute left-0 right-0 border-b border-slate-200 dark:border-slate-700 z-10" style={{ top: AXIS_HEIGHT }} />

       {/* Background Grid */}
       <div className="absolute inset-0 flex items-center pointer-events-none">
          {gridLines.map(({ date: h, offset }) => {
            const leftPos = getLeftPos(offset);
            
            if (leftPos < -cellWidth || leftPos > containerWidth + cellWidth) return null;

            const hour = h.getHours();
            const isMidnight = hour === 0;

            return (
               <div 
                 key={h.getTime()} 
                 className={`absolute top-0 bottom-0
                    ${isMidnight ? 'border-l-[3px] border-slate-300 dark:border-slate-600' : 'border-l border-slate-100 dark:border-slate-800'}
                 `}
                 style={{ left: leftPos, width: cellWidth }}
               />
            );
          })}
       </div>

        {/* Hairlines from the time axis down to each pin (behind markers) */}
        <div className="absolute inset-0 pointer-events-none z-10">
          {stackedCities.map((c) => {
             const leftPos = getLeftPos(c.offsetHours);
             return (
               <div
                 key={`line-${c.id}`}
                 className={`absolute border-l ${
                   c.isLocal
                     ? 'border-indigo-600 dark:border-indigo-400'
                     : 'border-slate-500 dark:border-slate-400'
                 }`}
                 style={{ 
                   left: leftPos, // The exact minute on the grid
                   top: 0, // Start at the top of the time strip
                   height: AXIS_HEIGHT + 36 + (c.lane * 52), // Ends at the pin
                 }}
               />
             );
          })}
        </div>

        {/* Hour and date labels (above the pin lines so they stay legible) */}
        <div className="absolute inset-0 pointer-events-none z-[15]">
          {gridLines.map(({ date: h, offset }) => {
             const leftPos = getLeftPos(offset);
             const hour = h.getHours();

             return (
               <React.Fragment key={`label-${h.getTime()}`}>
                 {hour % labelEvery === 0 && (
                   <div
                     className="absolute top-11 px-0.5 bg-slate-50 dark:bg-slate-950 text-[9px] text-slate-600 dark:text-slate-300 font-mono font-medium whitespace-nowrap"
                     style={{ left: leftPos + 3 }}
                   >
                     {use24Hour ? `${hour}:00` : `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`}
                   </div>
                 )}
                 {hour === 0 && (
                   <div className={dateLabelClass} style={{ left: leftPos + 5 }}>
                     {formatDateLabel(h)}
                   </div>
                 )}
               </React.Fragment>
             );
          })}
          {showLeftDate && (
            <div className={dateLabelClass} style={{ left: 4 }}>
              {formatDateLabel(leftEdgeDate)}
            </div>
          )}
        </div>

        {/* City Markers */}
       <div className="absolute inset-0 pointer-events-none z-20">
          {stackedCities.map((c) => {
             const leftPos = getLeftPos(c.offsetHours);
             const { hour, minute, dayName } = c.displayTime;
             // Pills near the right edge extend leftward from the pin so they stay on screen
             const flip = leftPos > containerWidth - 200 && leftPos > containerWidth / 2;

             return (
               <div
                 key={c.id}
                 className="absolute flex items-center h-6"
                 style={{ 
                   left: leftPos,
                   top: AXIS_HEIGHT + 24 + (c.lane * 52),
                 }}
               >
                 {/* The status dot doubles as the pin, so it is centered on the exact time */}
                 <div 
                   title={c.isLocal ? 'Your current timezone' : undefined}
                   className={`${flip ? 'flex-row-reverse -translate-x-full ml-[9.5px] pr-1 pl-2' : '-ml-[9.5px] pl-1 pr-2'} flex items-center gap-1 border rounded-full py-0.5 w-max pointer-events-auto ${
                     c.isLocal
                       ? 'bg-indigo-50 dark:bg-indigo-950 border-indigo-600 dark:border-indigo-400 ring-2 ring-indigo-500/50 shadow-md'
                       : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm'
                   }`}
                 >
                    <div className={`w-2.5 h-2.5 shrink-0 rounded-full ${
                      (hour >= 9 && hour <= 17) ? 'bg-emerald-400' : 'bg-slate-300 dark:bg-slate-600'
                    }`}></div>
                    <span className="text-[10px] font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">{c.name}</span>
                    {c.isLocal && (
                      <span className="text-[9px] font-bold text-white bg-indigo-600 px-1 rounded uppercase whitespace-nowrap">You</span>
                    )}
                    <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatTime(hour, minute, use24Hour)}
                    </span>
                    <span className="text-[9px] text-slate-400 dark:text-slate-500 font-medium px-1 bg-slate-50 dark:bg-slate-800 rounded uppercase whitespace-nowrap">
                       {dayName}
                    </span>
                    <button 
                       aria-label={`Remove ${c.name}`}
                       onMouseDown={(e) => e.stopPropagation()}
                       onTouchStart={(e) => e.stopPropagation()}
                       className="px-1 -my-1 py-1 text-slate-300 dark:text-slate-600 hover:text-red-500 dark:hover:text-red-400"
                       onClick={(e) => { e.stopPropagation(); onRemoveCity(c.id); }}
                    >
                      ×
                    </button>
                 </div>
               </div>
             );
          })}
       </div>
    </div>
  );
};