import React, { useMemo, useRef, useState, useEffect } from 'react';
import { City } from '../types';

interface TimeStripProps {
  cities: City[];
  baseDate: Date;
  onRemoveCity: (id: string) => void;
  onTimeSelect: (date: Date) => void;
}

// Helper to get the timezone offset in hours relative to the browser's local time (or baseDate's timezone context)
const getCityHourOffset = (city: City, baseDate: Date) => {
  const tz = city.timezone.trim();
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      year: 'numeric'
    });
    
    const parts = formatter.formatToParts(baseDate);
    const getPart = (type: string) => parts.find(p => p.type === type)?.value;
    
    const hour = parseInt(getPart('hour') || '0', 10);
    const minute = parseInt(getPart('minute') || '0', 10);
    
    const year = parseInt(getPart('year') || '2023', 10);
    const month = parseInt(getPart('month') || '1', 10);
    const day = parseInt(getPart('day') || '1', 10);
    
    // City "Wall Clock" time as a timestamp (Projected)
    const cityWallTime = new Date(year, month - 1, day, hour, minute).getTime();
    
    // Base "Wall Clock" time (using its own local components)
    const baseWallTime = new Date(
        baseDate.getFullYear(), 
        baseDate.getMonth(), 
        baseDate.getDate(), 
        baseDate.getHours(), 
        baseDate.getMinutes()
    ).getTime();
    
    const diffMs = cityWallTime - baseWallTime;
    const diffHours = diffMs / (1000 * 60 * 60);
    
    return {
        offsetHours: diffHours, 
        displayTime: { hour: hour === 24 ? 0 : hour, minute, dayName: getPart('weekday') }
    };

  } catch (e) {
    console.error(`Error calc offset for city: ${city.name} (${tz})`, e);
    return { offsetHours: 0, displayTime: { hour: 0, minute: 0, dayName: '' } };
  }
};

export const TimeStrip: React.FC<TimeStripProps> = ({ 
  cities, 
  baseDate, 
  onRemoveCity,
  onTimeSelect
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
         return { ...c, ...info };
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

     // Pad with 12 hours on each side to ensure labels aren't clipped horizontally
     const start = Math.floor(minOffset - 12);
     const end = Math.ceil(maxOffset + 12);
     const span = end - start;

     return { 
       cityOffsets: computed, 
       renderRange: { start, end },
       totalHours: span > 0 ? span : 24 // Fallback
     };
  }, [cities, baseDate]);

  // Dynamic cell width calculation
  const cellWidth = containerWidth > 0 ? containerWidth / totalHours : 0;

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

  // 2. Stack lanes
  const stackedCities = useMemo(() => {
    return cityOffsets.map((c, i) => ({ ...c, lane: i }));
  }, [cityOffsets]);

  if (containerWidth === 0) {
    return <div ref={containerRef} className="w-full h-full bg-slate-50" />;
  }

  // Helper to place items: Start of range is at 0px.
  // offset - renderRange.start gives positive distance from left edge in 'hours'
  const getLeftPos = (offset: number) => {
    return (offset - renderRange.start) * cellWidth;
  };

  return (
    <div 
      className="relative w-full min-h-[400px] overflow-hidden cursor-grab active:cursor-grabbing select-none"
      style={{ height: Math.max(400, 110 + (cities.length * 52)) }}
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
    >
       {/* Horizontal Divider at bottom of hour film strip */}
       <div className="absolute left-0 right-0 border-b border-slate-200 z-10" style={{ top: 56 }} />

       {/* Background Grid */}
       <div className="absolute inset-0 flex items-center pointer-events-none">
          {gridLines.map(({ date: h, offset }) => {
            const leftPos = getLeftPos(offset);
            
            if (leftPos < -cellWidth || leftPos > containerWidth + cellWidth) return null;

            const hour = h.getHours();
            const isBusiness = hour >= 9 && hour <= 17;
            const isNight = hour < 8 || hour >= 20;
            const isMidnight = hour === 0;

            return (
               <div 
                 key={h.getTime()} 
                 className={`absolute top-0 bottom-0 flex flex-col justify-end pb-2
                    ${isMidnight ? 'border-l-[3px] border-slate-300' : 'border-l border-slate-100'}
                    ${isBusiness ? 'bg-emerald-50/20' : ''} 
                    ${isNight ? 'bg-slate-100/30' : ''}
                 `}
                 style={{ left: leftPos, width: cellWidth }}
               >
                 {hour % 3 === 0 && (
                   <div className="absolute top-4 left-1 text-[9px] text-slate-400 font-mono font-medium whitespace-nowrap">
                     {hour}:00
                   </div>
                 )}
                 
                 {isMidnight && (
                   <div className="absolute top-10 left-1.5 text-[10px] font-bold text-slate-400 uppercase whitespace-nowrap">
                     {h.toLocaleDateString(undefined, { weekday: 'short' })}
                   </div>
                 )}
               </div>
            );
          })}
       </div>

        {/* Visual Lines (Behind Markers) */}
        <div className="absolute inset-0 pointer-events-none z-10">
          {stackedCities.map((c) => {
             const leftPos = getLeftPos(c.offsetHours);
             return (
               <div
                 key={`line-${c.id}`}
                 className="absolute border-l border-dashed border-slate-300"
                 style={{ 
                   left: leftPos, // Align exactly to the left edge of the CityMarker
                   top: 56, // Stop at the bottom of the hour film strip
                   height: 24 + (c.lane * 52), // Reaches the center of the marker
                 }}
               />
             );
          })}
        </div>

        {/* City Markers */}
       <div className="absolute inset-0 pointer-events-none z-20">
          {stackedCities.map((c) => {
             const leftPos = getLeftPos(c.offsetHours);
             const { hour, minute, dayName } = c.displayTime;

             return (
               <div
                 key={c.id}
                 className="absolute transition-all duration-300 ease-out"
                 style={{ 
                   left: leftPos,
                   top: 80 + (c.lane * 52),
                   transform: 'translateX(0px)' 
                 }}
               >
                 <div className="flex items-center gap-1 bg-white/95 backdrop-blur-sm shadow-sm border border-slate-200 rounded-full pl-1 pr-2 py-0.5 w-max pointer-events-auto">
                    <div className={`w-2 h-2 rounded-full ${
                      (hour >= 9 && hour <= 17) ? 'bg-emerald-400' : 'bg-slate-300'
                    }`}></div>
                    <span className="text-[10px] font-bold text-slate-700 whitespace-nowrap">{c.name}</span>
                    <span className="text-[10px] font-mono text-slate-500 whitespace-nowrap">
                      {hour}:{minute.toString().padStart(2, '0')}
                    </span>
                    <span className="text-[9px] text-slate-400 font-medium px-1 bg-slate-50 rounded uppercase whitespace-nowrap">
                       {dayName}
                    </span>
                    <button 
                       className="ml-1 text-slate-300 hover:text-red-500"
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