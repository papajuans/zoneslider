import React, { useState, useMemo } from 'react';
import { City } from '../types';
import { PRESET_CITIES, PresetCity } from '../constants';
import { Plus, Search, MapPin, Globe, ChevronDown, ChevronUp } from 'lucide-react';

interface AddCityFormProps {
  currentCities: City[];
  onAddCities: (cities: City[]) => void;
}


// Case- and accent-insensitive, so "sao" finds São Paulo
const normalize = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const isTracked = (preset: PresetCity, cities: City[]) =>
  cities.some(c => c.name === preset.name && c.timezone === preset.timezone);

const presetKey = (preset: PresetCity) => `${preset.name}|${preset.timezone}`;

const COMMON_TIMEZONES = [
  'UTC',
  'America/Los_Angeles',
  'America/Denver',
  'America/Chicago',
  'America/New_York',
  'America/Sao_Paulo',
  'America/Argentina/Buenos_Aires',
  'America/Mexico_City',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Europe/Athens',
  'Europe/Moscow',
  'Africa/Cairo',
  'Africa/Johannesburg',
  'Asia/Dubai',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Shanghai',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
  'Australia/Melbourne',
  'Pacific/Auckland',
  'Pacific/Honolulu'
];

export const AddCityForm: React.FC<AddCityFormProps> = ({ currentCities, onAddCities }) => {
  const [search, setSearch] = useState('');
  const [showCustom, setShowCustom] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customTimezone, setCustomTimezone] = useState('UTC');
  const [customCountry, setCustomCountry] = useState('');

  // Quick action presets (exclude already added ones)
  const quickPresets = useMemo(() => {
    return PRESET_CITIES.filter(preset => !isTracked(preset, currentCities)).slice(0, 8);
  }, [currentCities]);

  // Search filter
  const filteredPresets = useMemo(() => {
    const query = normalize(search.trim());
    if (!query) return [];
    return PRESET_CITIES.filter(
      preset =>
        (normalize(preset.name).includes(query) || normalize(preset.country).includes(query)) &&
        !isTracked(preset, currentCities)
    )
      // Names starting with the query come first
      .sort((a, b) => Number(!normalize(a.name).startsWith(query)) - Number(!normalize(b.name).startsWith(query)));
  }, [search, currentCities]);

  const handleAddPreset = (preset: PresetCity) => {
    const newCity: City = {
      id: `manual-${Date.now()}`,
      name: preset.name,
      timezone: preset.timezone,
      country: preset.country,
      lat: preset.lat,
      lon: preset.lon,
    };
    onAddCities([newCity]);
    setSearch('');
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;

    const newCity: City = {
      id: `manual-${Date.now()}`,
      name: customName.trim(),
      timezone: customTimezone,
      country: customCountry.trim() || 'Custom',
    };

    onAddCities([newCity]);
    setCustomName('');
    setCustomCountry('');
    setShowCustom(false);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm space-y-4">
      {/* Header */}
      <div className="flex items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-2">
        <div className="bg-indigo-50 dark:bg-indigo-950 p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400">
          <MapPin className="w-4 h-4" />
        </div>
        <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-sm">Add Location</h3>
      </div>

      {/* Search Autocomplete */}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400 dark:text-slate-500">
          <Search className="w-4 h-4" />
        </div>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search world cities..."
          className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-base sm:text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900 transition-all placeholder:text-slate-400 dark:placeholder:text-slate-500"
        />
        
        {/* Search Results Dropdown */}
        {filteredPresets.length > 0 && (
          <div className="absolute left-0 right-0 mt-1 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg max-h-64 sm:max-h-48 overflow-y-auto z-50 divide-y divide-slate-100 dark:divide-slate-800">
            {filteredPresets.map((preset) => (
              <button
                key={presetKey(preset)}
                onClick={() => handleAddPreset(preset)}
                className="w-full text-left px-3 py-3 sm:py-2 text-sm sm:text-xs hover:bg-indigo-50 dark:hover:bg-indigo-950 flex items-center justify-between group transition-colors"
              >
                <div>
                  <span className="font-semibold text-slate-700 dark:text-slate-200">{preset.name}</span>
                  <span className="text-slate-400 dark:text-slate-500 text-[10px] ml-1">({preset.country})</span>
                </div>
                <span className="text-[9px] font-mono text-slate-400 dark:text-slate-500 bg-slate-100 dark:bg-slate-800 group-hover:bg-indigo-100 dark:group-hover:bg-indigo-900 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 px-1.5 py-0.5 rounded transition-all">
                  {preset.timezone}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Quick Add Presets Grid */}
      {quickPresets.length > 0 && (
        <div className="space-y-1.5">
          <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider">Quick Add</span>
          <div className="grid grid-cols-2 gap-1.5">
            {quickPresets.map((preset) => (
              <button
                key={presetKey(preset)}
                onClick={() => handleAddPreset(preset)}
                className="flex items-center justify-between text-[11px] bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 hover:text-indigo-700 dark:hover:text-indigo-300 hover:border-indigo-200 dark:hover:border-indigo-800 border border-slate-200 dark:border-slate-700 rounded-lg p-2.5 sm:p-2 text-slate-600 dark:text-slate-300 font-medium transition-all text-left"
              >
                <span className="truncate">{preset.name}</span>
                <Plus className="w-3 h-3 text-slate-400 dark:text-slate-500 shrink-0 ml-1 group-hover:text-indigo-600" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Custom Form Expander */}
      <button
        onClick={() => setShowCustom(!showCustom)}
        className="w-full flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 pt-2 border-t border-slate-100 dark:border-slate-800 transition-colors"
      >
        <span className="flex items-center gap-1.5 font-medium">
          <Globe className="w-3.5 h-3.5" />
          Custom Location Form
        </span>
        {showCustom ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
      </button>

      {/* Expandable Form */}
      {showCustom && (
        <form onSubmit={handleAddCustom} className="space-y-3 pt-1 border-t border-slate-100 dark:border-slate-800 animate-fadeIn">
          <div>
            <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1">City Name</label>
            <input
              type="text"
              required
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="e.g. Geneva"
              className="w-full px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-md text-base sm:text-xs focus:ring-1 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1">Country</label>
            <input
              type="text"
              value={customCountry}
              onChange={(e) => setCustomCountry(e.target.value)}
              placeholder="e.g. Switzerland"
              className="w-full px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-md text-base sm:text-xs focus:ring-1 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase mb-1">Timezone (IANA)</label>
            <select
              value={customTimezone}
              onChange={(e) => setCustomTimezone(e.target.value)}
              className="w-full px-2.5 py-1.5 border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 rounded-md text-base sm:text-xs focus:ring-1 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none text-slate-700 dark:text-slate-200"
            >
              {COMMON_TIMEZONES.map((tz) => (
                <option key={tz} value={tz}>
                  {tz}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="w-full py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-md text-xs shadow-sm transition-all flex items-center justify-center gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Add Location
          </button>
        </form>
      )}
    </div>
  );
};
