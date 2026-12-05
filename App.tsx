import React, { useState } from 'react';
import { Timeline } from './components/Timeline';
import { AddCityForm } from './components/AddCityForm';
import { INITIAL_CITIES } from './constants';
import { City } from './types';
import { Globe, Moon, Plus, RotateCcw, Sun } from 'lucide-react';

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
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg text-white">
              <Globe className="w-5 h-5" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-800 dark:text-slate-100">Hours Apart</span>
          </div>
          
          <div className="flex items-center gap-4">
             <button 
               onClick={handleReset}
               className="text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 text-sm font-medium flex items-center gap-1 transition-colors"
             >
               <RotateCcw className="w-4 h-4" /> Reset Time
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

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Main Content Area */}
          <div className="lg:col-span-3 space-y-6">
            <div className="flex flex-col gap-1">
               <h1 className="text-2xl font-bold text-slate-800 dark:text-slate-100">Global Timeline</h1>
               <p className="text-slate-500 dark:text-slate-400">Visualize your team's local time across different days.</p>
            </div>

            <Timeline 
              cities={cities} 
              baseDate={baseDate} 
              onRemoveCity={handleRemoveCity}
              onTimeSelect={(t) => setBaseDate(t)}
            />
            
            {/* Quick Tips */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
               <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm">
                 <h4 className="font-semibold text-slate-800 dark:text-slate-100 mb-1 text-sm">Visualize Overlaps</h4>
                 <p className="text-xs text-slate-500 dark:text-slate-400">See which cities show a green "Business Hours" dot at the same time.</p>
               </div>
               <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm">
                 <h4 className="font-semibold text-slate-800 dark:text-slate-100 mb-1 text-sm">Cross-Day Planning</h4>
                 <p className="text-xs text-slate-500 dark:text-slate-400">Check if a meeting today for you is actually tomorrow for your team in Asia.</p>
               </div>
               <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-4 rounded-xl shadow-sm">
                 <h4 className="font-semibold text-slate-800 dark:text-slate-100 mb-1 text-sm">Intuitive Dragging</h4>
                 <p className="text-xs text-slate-500 dark:text-slate-400">Click and drag horizontally on the film strip to dynamically adjust time travel coordinates.</p>
               </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="lg:col-span-1 space-y-6">
             <AddCityForm 
               currentCities={cities} 
               onAddCities={handleAddCities} 
             />

             {/* Active List */}
             <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-4 shadow-sm">
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 mb-3 text-sm flex items-center gap-2">
                  <Globe className="w-4 h-4 text-slate-400 dark:text-slate-500" />
                  Tracked Locations
                </h3>
                <div className="flex flex-wrap gap-2">
                   {cities.map(c => (
                     <div key={c.id} className="flex items-center gap-1.5 text-xs bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 pl-2 pr-1 py-1 rounded border border-slate-200 dark:border-slate-700">
                       <span>{c.name}</span>
                       <button onClick={() => handleRemoveCity(c.id)} className="hover:bg-red-100 dark:hover:bg-red-950 hover:text-red-500 dark:hover:text-red-400 rounded p-0.5 transition-colors">
                         <Plus className="w-3 h-3 rotate-45" />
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