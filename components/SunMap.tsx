import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoCircle, geoEqualEarth, geoGraticule10, geoPath } from 'd3-geo';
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

const wrapLongitude = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

// A meridian from pole to pole, with a midpoint so the path follows it rather than the other way round
const meridian = (lon: number) => ({
  type: 'LineString' as const,
  coordinates: [[lon, -89.9], [lon, 0], [lon, 89.9]],
});

type Side = 'left' | 'right';
interface Box { x0: number; x1: number; y0: number; y1: number }

const LABEL_HEIGHT = 18;
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

// Rough label size at 10px: proportional name plus monospace time, plus padding and gap
const estimateLabelWidth = (name: string, time: string) => name.length * 6.2 + time.length * 6.1 + 14;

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

  useEffect(() => {
    if (!wrapperRef.current) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.floor(entry.contentRect.width)));
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, []);

  const sun = useMemo(() => getSubsolarPoint(baseDate), [baseDate]);
  const noonLon = sun[0];
  const midnightLon = wrapLongitude(sun[0] + 180);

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

    // Noon and midnight meridians: everywhere east of noon is already afternoon (PM)
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    path(meridian(noonLon));
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.8)';
    ctx.stroke();
    ctx.beginPath();
    path(meridian(midnightLon));
    ctx.strokeStyle = 'rgba(165, 180, 252, 0.7)';
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.beginPath();
    path(SPHERE);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }, [projection, width, height, sun, noonLon, midnightLon]);

  const sunPoint = width ? projection(sun) : null;
  // Meridians curve on Equal Earth, so anchor each label near the top end of its line
  const noonLabel = width ? projection([noonLon, 84]) : null;
  const midnightLabel = width ? projection([midnightLon, 84]) : null;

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
    drag.current = { x, date: new Date(baseDate) };
    setIsDragging(true);
  };
  const moveDrag = (x: number) => {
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

  return (
    <div className="p-3 sm:p-4">
      <div
        ref={wrapperRef}
        className="relative w-full cursor-grab active:cursor-grabbing select-none"
        // pan-y: let vertical swipes scroll the page while horizontal ones scrub time
        style={{ height: height || undefined, touchAction: 'pan-y' }}
        onMouseDown={(e) => startDrag(e.clientX)}
        onTouchStart={(e) => startDrag(e.touches[0].clientX)}
        onTouchMove={(e) => moveDrag(e.touches[0].clientX)}
        onTouchEnd={() => setIsDragging(false)}
        onTouchCancel={() => setIsDragging(false)}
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

        {sunPoint && (
          <div
            className="absolute pointer-events-none"
            style={{ left: sunPoint[0], top: sunPoint[1] }}
            aria-hidden
          >
            <span className="absolute -left-2.5 -top-2.5 w-5 h-5 rounded-full bg-yellow-300 shadow-[0_0_18px_8px_rgba(253,224,71,0.55)]" />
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
              className={`absolute ${side === 'left' ? 'right-2.5 flex-row-reverse' : 'left-2.5'} flex items-center gap-1 whitespace-nowrap rounded px-1 h-[18px] text-[10px] leading-4 bg-slate-950/75 ${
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
