import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import landTopology from 'world-atlas/land-110m.json';
import { City } from '../types';
import { PRESET_CITIES } from '../constants';

const topology = landTopology as unknown as Topology<{ land: GeometryCollection }>;
export const land = feature(topology, topology.objects.land);

// Shade by the sun's altitude (a circle of radius r around the antisolar point is altitude r - 90).
// Many thin layers whose combined opacity follows a smoothstep from the day side (+6 degrees)
// down to full astronomical night (-18 degrees), so there are no visible steps.
const NIGHT_START = 96;
const NIGHT_END = 72;
const NIGHT_STEPS = 36;
const NIGHT_MAX_OPACITY = 0.8;

export const NIGHT_BANDS: [radius: number, alpha: number][] = (() => {
  const bands: [number, number][] = [];
  let prev = 0;
  for (let i = 1; i <= NIGHT_STEPS; i++) {
    const t = i / NIGHT_STEPS;
    const target = NIGHT_MAX_OPACITY * t * t * (3 - 2 * t);
    // Alpha for this layer so the stacked result equals the target
    bands.push([NIGHT_START - t * (NIGHT_START - NIGHT_END), 1 - (1 - target) / (1 - prev)]);
    prev = target;
  }
  return bands;
})();

export const getCoordinates = (city: City): [number, number] | null => {
  if (city.lat !== undefined && city.lon !== undefined) return [city.lon, city.lat];
  // Custom cities have no coordinates; fall back to a known city in the same timezone
  const match =
    PRESET_CITIES.find(p => p.name === city.name && p.timezone === city.timezone) ??
    PRESET_CITIES.find(p => p.timezone === city.timezone);
  return match ? [match.lon, match.lat] : null;
};
