import React, { useEffect, useMemo, useRef, useState } from 'react';
import { geoCircle, geoDistance, geoGraticule10, geoOrthographic, geoPath } from 'd3-geo';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import landTopology from 'world-atlas/land-110m.json';
import { City } from '../types';
import { PRESET_CITIES } from '../constants';
import { getZonedParts, isLocalTimeZone } from '../services/timezone';
import { getSubsolarPoint } from '../services/sun';

interface GlobeProps {
  cities: City[];
  baseDate: Date;
}

const topology = landTopology as unknown as Topology<{ land: GeometryCollection }>;
const land = feature(topology, topology.objects.land);

const MARGIN = 16;
// Fallback latitude for the view when the home location is only known from the UTC offset
const DEFAULT_LATITUDE = 25;

// Shade by the sun's altitude: twilight edge, then civil, nautical and astronomical night
const NIGHT_BANDS: [radius: number, alpha: number][] = [
  [94, 0.12],
  [90, 0.4],
  [84, 0.3],
  [78, 0.3],
  [72, 0.3],
];

const getCoordinates = (city: City): [number, number] | null => {
  if (city.lat !== undefined && city.lon !== undefined) return [city.lon, city.lat];
  // Custom cities have no coordinates; fall back to a known city in the same timezone
  const match =
    PRESET_CITIES.find(p => p.name === city.name && p.timezone === city.timezone) ??
    PRESET_CITIES.find(p => p.timezone === city.timezone);
  return match ? [match.lon, match.lat] : null;
};

// Where the view centers: the tracked city in the browser's timezone, else a preset
// city in that timezone, else the longitude implied by the local UTC offset
const getHomeCoordinates = (cities: City[], date: Date): [number, number] => {
  for (const city of cities) {
    if (!isLocalTimeZone(city.timezone)) continue;
    const coords = getCoordinates(city);
    if (coords) return coords;
  }
  const preset = PRESET_CITIES.find(p => isLocalTimeZone(p.timezone));
  if (preset) return [preset.lon, preset.lat];
  return [-date.getTimezoneOffset() / 4, DEFAULT_LATITUDE];
};

export const Globe: React.FC<GlobeProps> = ({ cities, baseDate }) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState(0);

  useEffect(() => {
    if (!wrapperRef.current) return;
    const observer = new ResizeObserver(([entry]) => setSize(Math.floor(entry.contentRect.width)));
    observer.observe(wrapperRef.current);
    return () => observer.disconnect();
  }, []);

  const sun = useMemo(() => getSubsolarPoint(baseDate), [baseDate]);

  // The globe stays still, centered on home; only the daylight moves as time changes
  const [homeLon, homeLat] = getHomeCoordinates(cities, baseDate);

  const projection = useMemo(() => {
    const radius = Math.max(0, size / 2 - MARGIN);
    return geoOrthographic()
      .scale(radius)
      .translate([size / 2, size / 2])
      .rotate([-homeLon, -homeLat])
      .clipAngle(90);
  }, [size, homeLon, homeLat]);

  // The far hemisphere as seen through the globe: viewed from the antipode and mirrored,
  // so each far-side point lands where it would show through the front
  const backProjection = useMemo(() => {
    const radius = Math.max(0, size / 2 - MARGIN);
    return geoOrthographic()
      .scale(radius)
      .translate([size / 2, size / 2])
      .rotate([-(homeLon + 180), homeLat])
      .reflectX(true)
      .clipAngle(90);
  }, [size, homeLon, homeLat]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx || size === 0) return;

    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const path = geoPath(projection, ctx);
    const c = size / 2;
    const r = projection.scale();

    // Where the light comes from on screen. When the sun is behind the globe, its
    // projection lands on the near side, so move it out to the limb in the same direction.
    const [rotLon, rotLat] = projection.rotate();
    const sunAngle = geoDistance(sun, [-rotLon, -rotLat]);
    let [sunX, sunY] = projection(sun) ?? [c, c];
    if (sunAngle > Math.PI / 2) {
      const dx = sunX - c;
      const dy = sunY - c;
      const len = Math.hypot(dx, dy) || 1;
      sunX = c + (dx / len) * r;
      sunY = c + (dy / len) * r;
    }
    // Full sun highlight when the sun is overhead at the center, none once it has set
    const sunStrength = Math.max(0, Math.cos(sunAngle));

    // Atmosphere
    const atmosphere = ctx.createRadialGradient(c, c, r * 0.96, c, c, r + MARGIN);
    atmosphere.addColorStop(0, 'rgba(96, 165, 250, 0.45)');
    atmosphere.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = atmosphere;
    ctx.beginPath();
    ctx.arc(c, c, r + MARGIN, 0, 2 * Math.PI);
    ctx.fill();

    // Ocean, brightest under the sun
    const ocean = ctx.createRadialGradient(sunX, sunY, 0, c, c, r * 1.1);
    ocean.addColorStop(0, '#2f6fd6');
    ocean.addColorStop(1, '#0b1d45');
    ctx.fillStyle = ocean;
    ctx.beginPath();
    path({ type: 'Sphere' });
    ctx.fill();

    // Far-side land, faintly visible through the globe
    ctx.beginPath();
    geoPath(backProjection, ctx)(land);
    ctx.fillStyle = 'rgba(134, 190, 146, 0.16)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    ctx.beginPath();
    path(geoGraticule10());
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    ctx.beginPath();
    path(land);
    ctx.fillStyle = '#4f8a5b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 0.5;
    ctx.stroke();

    // Night side
    const antisolar: [number, number] = [sun[0] + 180, -sun[1]];
    for (const [radius, alpha] of NIGHT_BANDS) {
      ctx.beginPath();
      path(geoCircle().center(antisolar).radius(radius)());
      ctx.fillStyle = `rgba(2, 6, 23, ${alpha})`;
      ctx.fill();
    }

    // Darken toward the edge and add a soft highlight under the sun, for depth
    const limb = ctx.createRadialGradient(c, c, r * 0.55, c, c, r);
    limb.addColorStop(0, 'rgba(0, 0, 0, 0)');
    limb.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
    ctx.fillStyle = limb;
    ctx.beginPath();
    path({ type: 'Sphere' });
    ctx.fill();

    const highlight = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, r * 0.6);
    highlight.addColorStop(0, `rgba(255, 255, 255, ${0.18 * sunStrength})`);
    highlight.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = highlight;
    ctx.beginPath();
    path({ type: 'Sphere' });
    ctx.fill();
  }, [projection, backProjection, size, sun]);

  // City glows are DOM elements over the canvas, so they can pulse with CSS
  const markers = useMemo(() => {
    if (size === 0) return [];
    const [lambda, phi] = projection.rotate();
    const center: [number, number] = [-lambda, -phi];

    const all = cities.flatMap(city => {
      const coords = getCoordinates(city);
      if (!coords) return [];
      // Cities on the far side are drawn faintly, as if seen through the globe
      const behind = geoDistance(coords, center) > Math.PI / 2;
      const point = behind ? backProjection(coords) : projection(coords);
      if (!point) return [];
      const { hour } = getZonedParts(city.timezone, baseDate);
      return [{
        city,
        x: point[0],
        y: point[1],
        isLocal: isLocalTimeZone(city.timezone),
        isBusiness: hour >= 9 && hour <= 17,
        behind,
        // Put the label on the inner side so it isn't cut off at the edge
        labelLeft: point[0] > size * 0.6,
      }];
    });
    // Far-side markers first, so near-side ones draw over them
    return all.sort((a, b) => Number(b.behind) - Number(a.behind));
  }, [cities, baseDate, projection, backProjection, size]);

  return (
    <div className="bg-slate-950 border border-slate-200 dark:border-slate-700 rounded-xl shadow-sm overflow-hidden">
      <div ref={wrapperRef} className="relative w-full aspect-square">
        <canvas
          ref={canvasRef}
          className="absolute inset-0"
          style={{ width: size, height: size }}
          role="img"
          aria-label="Globe showing daylight and tracked cities at the selected time"
        />
        {markers.map(({ city, x, y, isLocal, isBusiness, labelLeft, behind }) => (
          <div
            key={city.id}
            className={`absolute pointer-events-none ${behind ? 'opacity-50 scale-75' : ''}`}
            style={{ left: x, top: y }}
          >
            {!behind && (
              <span
                className={`absolute -left-2 -top-2 w-4 h-4 rounded-full opacity-60 motion-safe:animate-ping ${
                  isBusiness ? 'bg-emerald-400' : 'bg-slate-200'
                }`}
              />
            )}
            <span
              className={`absolute -left-1.5 -top-1.5 w-3 h-3 rounded-full ${
                isBusiness ? 'bg-emerald-300 shadow-[0_0_10px_3px_rgba(52,211,153,0.8)]' : 'bg-white shadow-[0_0_10px_3px_rgba(226,232,240,0.7)]'
              } ${isLocal ? 'ring-2 ring-indigo-400' : ''}`}
            />
            <span className={`absolute -top-4 ${labelLeft ? 'right-2.5' : 'left-2.5'} text-[10px] font-semibold text-white whitespace-nowrap [text-shadow:0_1px_3px_rgba(0,0,0,0.9)]`}>
              {city.name}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
