import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoCircle, geoEqualEarth, geoGraticule, geoGraticule10, geoPath } from 'd3-geo';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { City } from '../types';
import { formatTime, getZonedParts, isLocalTimeZone } from '../services/timezone';
import { getSubsolarPoint } from '../services/sun';
import { getCoordinates, land, NIGHT_BANDS } from '../services/geo';

interface SunMapProps {
  cities: City[];
  baseDate: Date;
  onTimeSelect: (date: Date) => void;
  use24Hour: boolean;
}

const SPHERE = { type: 'Sphere' } as const;
const HOUR_MS = 3600000;

const INTRO_MS = 1000;
const INTRO_SPAN_HOURS = 3;

const wrapLongitude = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

// A meridian from pole to pole, with a midpoint so the path follows it rather than the other way round
const meridian = (lon: number) => ({
  type: 'LineString' as const,
  coordinates: [[lon, -89.9], [lon, 0], [lon, 89.9]],
});

type Side = 'left' | 'right';
interface Box { x0: number; x1: number; y0: number; y1: number }

const LABEL_HEIGHT = 22;
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

// Rough label size at 13px: proportional name plus monospace time, plus padding and gap
const estimateLabelWidth = (name: string, time: string) => name.length * 8 + time.length * 7.9 + 16;

/**
 * Greedy label placement: each label tries right of its dot, then left, then shifted
 * up or down, keeping the first spot that stays on the map and clear of labels placed so far.
 */
const placeLabels = <T extends { x: number; y: number; width: number }>(items: T[], mapWidth: number) => {
  const placed: Box[] = [];
  const candidates: [Side, number][] = [
    ['right', 0], ['left', 0],
    ['right', LABEL_HEIGHT], ['left', LABEL_HEIGHT],
    ['right', -LABEL_HEIGHT], ['left', -LABEL_HEIGHT],
    ['right', 2 * LABEL_HEIGHT], ['left', 2 * LABEL_HEIGHT],
  ];
  return [...items]
    .sort((a, b) => a.y - b.y)
    .map(item => {
      const boxFor = ([side, dy]: [Side, number]): Box => {
        const x0 = side === 'right' ? item.x + 10 : item.x - 10 - item.width;
        const y0 = item.y - LABEL_HEIGHT / 2 + dy;
        return { x0, x1: x0 + item.width, y0, y1: y0 + LABEL_HEIGHT };
      };
      const fits = (box: Box) => box.x0 >= 0 && box.x1 <= mapWidth && !placed.some(p => overlaps(p, box));
      const choice = candidates.find(c => fits(boxFor(c))) ?? candidates[item.x > mapWidth / 2 ? 1 : 0];
      placed.push(boxFor(choice));
      return { ...item, side: choice[0], dy: choice[1] };
    });
};

export const SunMap: React.FC<SunMapProps> = ({ cities, baseDate, onTimeSelect, use24Hour }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const drag = useRef({ x: 0, date: baseDate });
  const [isHovered, setIsHovered] = useState(false);
  // Until the user drags, show the hint and the pulsing sun (not remembered between visits)
  const [hasDragged, setHasDragged] = useState(false);
  const intro = useRef({ cancelled: false, running: false });
  const introPlayed = useRef(false);
  const onTimeSelectRef = useRef(onTimeSelect);
  onTimeSelectRef.current = onTimeSelect;
  const baseDateRef = useRef(baseDate);
  baseDateRef.current = baseDate;

  useEffect(() => {
    if (!wrapperRef.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, []);

  // On every load, spin the clock up to the current time: start 12 hours back and ease out to now
  const ready = width > 0;
  useEffect(() => {
    if (!ready || introPlayed.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const end = baseDateRef.current.getTime();
    const from = end - INTRO_SPAN_HOURS * HOUR_MS;
    const state = { cancelled: false, running: true };
    intro.current = state;
    const t0 = performance.now();
    let frame = 0;
    const tick = (t: number) => {
      if (state.cancelled) return;
      const p = Math.min((t - t0) / INTRO_MS, 1);
      const eased = 1 - Math.pow(1 - p, 3);
      onTimeSelectRef.current(new Date(from + (end - from) * eased));
      if (p < 1) frame = requestAnimationFrame(tick);
      else { state.running = false; introPlayed.current = true; }
    };
    onTimeSelectRef.current(new Date(from));
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      if (state.running) onTimeSelectRef.current(new Date(end));
      state.cancelled = true;
      state.running = false;
    };
  }, [ready]);

  const isActive = isHovered || isDragging;
  const sun = useMemo(() => getSubsolarPoint(baseDate), [baseDate]);
  const noonLon = sun[0];
  const midnightLon = wrapLongitude(sun[0] + 180);

  // The calendar date flips at the midnight meridian and again at the date line (the map's edges),
  // so the map holds two dates: [-180, midnight] and [midnight, 180]. Solar time is continuous
  // inside each band, so the date at a band's middle is the date for the whole band.
  const dateBands = useMemo(() => {
    const dateAt = (lon: number) =>
      new Date(baseDate.getTime() + (lon / 15) * HOUR_MS).toLocaleDateString('en-US', {
        weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC',
      });
    return [
      { from: -180, to: midnightLon, label: dateAt((-180 + midnightLon) / 2), isLater: false },
      { from: midnightLon, to: 180, label: dateAt((midnightLon + 180) / 2), isLater: true },
    ];
  }, [baseDate, midnightLon]);

  const { projection, height } = useMemo(() => {
    const p = geoEqualEarth().fitWidth(Math.max(width, 1), SPHERE);
    const [, [, y1]] = geoPath(p).bounds(SPHERE);
    return { projection: p, height: Math.ceil(y1) };
  }, [width]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || width === 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);

    const path = geoPath(projection, ctx);

    ctx.beginPath();
    path(SPHERE);
    ctx.fillStyle = '#1d4f9e';
    ctx.fill();

    ctx.beginPath();
    path(geoGraticule10());
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    ctx.beginPath();
    path(land);
    ctx.fillStyle = '#4f8a5b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Night: nested circles around the point opposite the sun. Their edge is the terminator,
    // which on a flat map comes out as the familiar wave.
    const antisolar: [number, number] = [sun[0] + 180, -sun[1]];
    for (const [radius, alpha] of NIGHT_BANDS) {
      ctx.beginPath();
      path(geoCircle().center(antisolar).radius(radius)());
      ctx.fillStyle = `rgba(2, 6, 23, ${alpha})`;
      ctx.fill();
    }

    // Tint the later calendar date (east of midnight) so the two days read as separate regions
    const later = dateBands[1];
    if (later.to - later.from > 0.5) {
      ctx.beginPath();
      path(geoGraticule().extent([[later.from, -90], [later.to, 90]]).outline());
      ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
      ctx.fill();
    }

    // Noon and midnight meridians: everywhere east of noon is already afternoon (PM)
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = isActive ? 2 : 1;
    ctx.beginPath();
    path(meridian(noonLon));
    ctx.strokeStyle = isActive ? 'rgba(253, 224, 71, 1)' : 'rgba(253, 224, 71, 0.8)';
    ctx.stroke();
    ctx.beginPath();
    path(meridian(midnightLon));
    ctx.strokeStyle = isActive ? 'rgba(199, 210, 254, 1)' : 'rgba(165, 180, 252, 0.7)';
    ctx.stroke();
    ctx.setLineDash([]);

    // The map's left and right edges are the date line
    ctx.beginPath();
    path(SPHERE);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }, [projection, width, height, sun, noonLon, midnightLon, dateBands, isActive]);

  const sunPoint = width ? projection(sun) : null;
  // Meridians curve on Equal Earth, so anchor each label near the top end of its line
  const noonLabel = width ? projection([noonLon, 84]) : null;
  const midnightLabel = width ? projection([midnightLon, 84]) : null;

  // One date label per band, centred along the bottom; skipped when the band is too narrow to hold it
  const dateLabels = useMemo(() => {
    if (width === 0) return [];
    const LABEL_W = width < 640 ? 120 : 200;
    return dateBands.flatMap(b => {
      const a = projection([b.from, 0]);
      const z = projection([b.to, 0]);
      if (!a || !z || z[0] - a[0] < LABEL_W) return [];
      return [{ ...b, x: (a[0] + z[0]) / 2 }];
    });
  }, [dateBands, projection, width]);

  const markers = useMemo(() => {
    if (width === 0) return [];
    const points = cities.flatMap(city => {
      const coords = getCoordinates(city);
      const point = coords && projection(coords);
      if (!point) return [];
      const { hour, minute } = getZonedParts(city.timezone, baseDate);
      const time = formatTime(hour, minute, use24Hour);
      return [{
        city,
        x: point[0],
        y: point[1],
        time,
        width: estimateLabelWidth(city.name, time),
        isLocal: isLocalTimeZone(city.timezone),
        isBusiness: hour >= 9 && hour <= 17,
      }];
    });
    return placeLabels(points, width);
  }, [cities, baseDate, projection, width, use24Hour]);

  // Dragging left moves the daylight left, which is the way it travels as time passes.
  // The full map width is one day.
  const startDrag = (x: number) => {
    if (width === 0) return;
    intro.current.cancelled = true;
    intro.current.running = false;
    introPlayed.current = true;
    drag.current = { x, date: new Date(baseDate) };
    setIsDragging(true);
  };
  const moveDrag = (x: number) => {
    if (!hasDragged) {
      setHasDragged(true);
    }
    const hours = ((drag.current.x - x) / width) * 24;
    onTimeSelect(new Date(drag.current.date.getTime() + hours * HOUR_MS));
  };

  useEffect(() => {
    if (!isDragging) return;
    const onMove = (e: MouseEvent) => { e.preventDefault(); moveDrag(e.clientX); };
    const onUp = () => setIsDragging(false);
    document.body.style.cursor = 'grabbing';
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      document.body.style.cursor = '';
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, [isDragging, width]);

  const dragHandlers = {
    onMouseDown: (e: React.MouseEvent) => startDrag(e.clientX),
    onTouchStart: (e: React.TouchEvent) => startDrag(e.touches[0].clientX),
    onTouchMove: (e: React.TouchEvent) => moveDrag(e.touches[0].clientX),
    onTouchEnd: () => setIsDragging(false),
    onTouchCancel: () => setIsDragging(false),
  };

  return (
    <div className="p-3 sm:p-4">
      <div
        ref={wrapperRef}
        className="relative w-full cursor-grab active:cursor-grabbing select-none"
        // pan-y: let vertical swipes scroll the page while horizontal ones scrub time
        style={{ height: height || undefined, touchAction: 'pan-y' }}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
        {...dragHandlers}
      >
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          style={{ width, height }}
          role="img"
          aria-label="World map showing where it is day and night at the selected time"
        />

        {noonLabel && (
          <span
            className="absolute -translate-x-1/2 top-0 text-[10px] font-semibold uppercase tracking-wide text-yellow-300 bg-slate-950/70 px-1 rounded pointer-events-none"
            style={{ left: noonLabel[0] }}
          >
            Noon
          </span>
        )}
        {midnightLabel && (
          <span
            className="absolute -translate-x-1/2 top-0 text-[10px] font-semibold uppercase tracking-wide text-indigo-200 bg-slate-950/70 px-1 rounded pointer-events-none"
            style={{ left: midnightLabel[0] }}
          >
            Midnight
          </span>
        )}

        {dateLabels.map(b => (
          <span
            key={b.isLater ? 'later' : 'earlier'}
            className="absolute bottom-1 -translate-x-1/2 text-3xl font-bold tracking-tight text-white/50 pointer-events-none whitespace-nowrap"
            style={{ left: b.x }}
          >
            {b.label}
          </span>
        ))}

        {!hasDragged && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-14 flex items-center gap-2 rounded-full bg-slate-950/80 px-3 py-1.5 text-xs font-medium text-white shadow-lg pointer-events-none whitespace-nowrap animate-pulse">
            <ChevronLeft className="w-4 h-4" />
            Drag to travel in time
            <ChevronRight className="w-4 h-4" />
          </div>
        )}

        {sunPoint && (
          <div
            className="absolute pointer-events-none"
            style={{ left: sunPoint[0], top: sunPoint[1] }}
            aria-hidden
          >
            {/* The sun doubles as a handle: it pulses until first use and grows arrows on hover */}
            {!hasDragged && (
              <span className="absolute -left-4 -top-4 w-8 h-8 rounded-full border-2 border-yellow-200/80 animate-ping" />
            )}
            <span
              className={`absolute -left-2.5 -top-2.5 w-5 h-5 rounded-full bg-yellow-300 shadow-[0_0_18px_8px_rgba(253,224,71,0.55)] transition-transform ${
                isActive ? 'scale-125' : ''
              }`}
            />
            <ChevronLeft className={`absolute -left-9 -top-3 w-6 h-6 text-yellow-200 drop-shadow transition-opacity ${isActive ? 'opacity-100' : 'opacity-0'}`} />
            <ChevronRight className={`absolute left-3 -top-3 w-6 h-6 text-yellow-200 drop-shadow transition-opacity ${isActive ? 'opacity-100' : 'opacity-0'}`} />
          </div>
        )}

        {markers.map(({ city, x, y, time, isLocal, isBusiness, side, dy }) => (
          <div key={city.id} className="absolute pointer-events-none" style={{ left: x, top: y }}>
            <span
              className={`absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full border border-slate-900 ${
                isBusiness ? 'bg-emerald-400' : 'bg-slate-300'
              } ${isLocal ? 'ring-2 ring-indigo-400' : ''}`}
            />
            <span
              style={{ top: dy - LABEL_HEIGHT / 2 }}
              className={`absolute ${side === 'left' ? 'right-2.5 flex-row-reverse' : 'left-2.5'} flex items-center gap-1 whitespace-nowrap rounded px-1 h-[22px] text-[13px] leading-5 bg-slate-950/75 ${
                isLocal ? 'ring-1 ring-indigo-400' : ''
              }`}
            >
              <span className="font-semibold text-white">{city.name}</span>
              <span className="font-mono text-slate-300">{time}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
