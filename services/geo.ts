import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';
import landTopology from 'world-atlas/land-110m.json';
import { City } from '../types';
import { PRESET_CITIES } from '../constants';

const topology = landTopology as unknown as Topology<{ land: GeometryCollection }>;
export const land = feature(topology, topology.objects.land);

// Shade by the sun's altitude: twilight edge, then civil, nautical and astronomical night
export const NIGHT_BANDS: [radius: number, alpha: number][] = [
  [94, 0.12],
  [90, 0.4],
  [84, 0.3],
  [78, 0.3],
  [72, 0.3],
];

export const getCoordinates = (city: City): [number, number] | null => {
  if (city.lat !== undefined && city.lon !== undefined) return [city.lon, city.lat];
  // Custom cities have no coordinates; fall back to a known city in the same timezone
  const match =
    PRESET_CITIES.find(p => p.name === city.name && p.timezone === city.timezone) ??
    PRESET_CITIES.find(p => p.timezone === city.timezone);
  return match ? [match.lon, match.lat] : null;
};
