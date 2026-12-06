import React, { useState } from 'react';
import { Timeline } from './components/Timeline';
import { AddCityForm } from './components/AddCityForm';
import { Globe } from './components/Globe';
import { INITIAL_CITIES } from './constants';
import { City } from './types';
import { Globe as GlobeIcon, Moon, Plus, RotateCcw, Sun } from 'lucide-react';

export default function App() {
  const [cities, setCities] = useState<City[]>(INITIAL_CITIES);
  const [baseDate, setBaseDate] = useState(new Date());

  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('theme', next ? 'dark' : 'light'); } catch {}
  };

  const handleAddCities = (newCities: City[]) => {
    const unique = newCities.filter(nc => !cities.some(c => c.name === nc.name && c.timezone === nc.timezone));
    setCities([...cities, ...unique]);
  };

  const handleRemoveCity = (id: string) => {
    setCities(cities.filter(c => c.id !== id));
  };

  const handleReset = () => {
    setBaseDate(new Date());
    setCities(INITIAL_CITIES);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 font-sans selection:bg-indigo-100 dark:selection:bg-indigo-900 selection:text-indigo-900 dark:selection:text-indigo-100 relative">
      
      {/* Top Navigation Bar */}
      <nav className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-700 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg text-white">
              <GlobeIcon className="w-5 h-5" />
            </div>
            <span className="font-bold text-lg sm:text-xl tracking-tight text-slate-800 dark:text-slate-100">Hours Apart</span>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-4">
             <button 
               onClick={handleReset}
               aria-label="Reset time"
               className="p-2 sm:p-0 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 text-sm font-medium flex items-center gap-1 transition-colors"
             >
               <RotateCcw className="w-4 h-4" /> <span className="hidden sm:inline">Reset Time</span>
             </button>
             <button
               type="button"
               onClick={toggleTheme}
               aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
               title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
               className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 transition-colors"
             >
               {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
             </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8">
        {/* Visually hidden, outside the grid, so the timeline lines up with the sidebar */}
        <h1 className="sr-only">Hours Apart timeline</h1>
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 sm:gap-8">
          
          {/* Main Content Area */}
          <div className="lg:col-span-3 space-y-6 min-w-0">
            <Timeline 
              cities={cities} 
              baseDate={baseDate} 
              onRemoveCity={handleRemoveCity}
              onTimeSelect={(t) => setBaseDate(t)}
            />
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-4 sm:space-y-6">
             <div className="max-w-sm mx-auto lg:max-w-none">
               <Globe cities={cities} baseDate={baseDate} />
             </div>

             <AddCityForm 
               currentCities={cities} 
               onAddCities={handleAddCities} 
             />

             {/* Active List */}
             <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm">
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-3 text-sm flex items-center gap-2">
                  <GlobeIcon className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                  Tracked Locations
                </h3>
                <div className="flex flex-wrap gap-2">
                   {cities.map(c => (
                     <div key={c.id} className="flex items-center gap-1.5 text-sm sm:text-xs bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 pl-2 pr-1 py-1 rounded border border-slate-200 dark:border-slate-700">
                       <span>{c.name}</span>
                       <button onClick={() => handleRemoveCity(c.id)} aria-label={`Remove ${c.name}`} className="hover:bg-red-100 dark:hover:bg-red-950 hover:text-red-500 dark:hover:text-red-400 rounded p-1.5 sm:p-0.5 transition-colors">
                         <Plus className="w-3.5 h-3.5 sm:w-3 sm:h-3 rotate-45" />
                       </button>
                     </div>
                   ))}
                </div>
             </div>
          </div>

        </div>
      </main>
    </div>
  );
}