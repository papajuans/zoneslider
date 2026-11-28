import React, { useState } from 'react';
import { Timeline } from './components/Timeline';
import { AddCityForm } from './components/AddCityForm';
import { INITIAL_CITIES } from './constants';
import { City } from './types';
import { Globe, Plus, RotateCcw } from 'lucide-react';

export default function App() {
  const [cities, setCities] = useState<City[]>(INITIAL_CITIES);
  const [baseDate, setBaseDate] = useState(new Date());

  const handleAddCities = (newCities: City[]) => {
    const unique = newCities.filter(nc => !cities.some(c => c.timezone === nc.timezone));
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
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 relative">
      
      {/* Top Navigation Bar */}
      <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="bg-indigo-600 p-2 rounded-lg text-white">
              <Globe className="w-5 h-5" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-800">ChronoSync<span className="text-indigo-600">.ai</span></span>
          </div>
          
          <div className="flex items-center gap-4">
             <button 
               onClick={handleReset}
               className="text-slate-500 hover:text-slate-800 text-sm font-medium flex items-center gap-1 transition-colors"
             >
               <RotateCcw className="w-4 h-4" /> Reset Time
             </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          
          {/* Main Content Area */}
          <div className="lg:col-span-3 space-y-6">
            <div className="flex flex-col gap-1">
               <h1 className="text-2xl font-bold text-slate-800">Global Timeline</h1>
               <p className="text-slate-500">Visualize your team's local time across different days.</p>
            </div>

            <Timeline 
              cities={cities} 
              baseDate={baseDate} 
              onRemoveCity={handleRemoveCity}
              onTimeSelect={(t) => setBaseDate(t)}
            />
            
            {/* Quick Tips */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-6">
               <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                 <h4 className="font-semibold text-slate-800 mb-1 text-sm">Visualize Overlaps</h4>
                 <p className="text-xs text-slate-500">See which cities fall into the green "Business Hours" zone simultaneously.</p>
               </div>
               <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                 <h4 className="font-semibold text-slate-800 mb-1 text-sm">Cross-Day Planning</h4>
                 <p className="text-xs text-slate-500">Check if a meeting today for you is actually tomorrow for your team in Asia.</p>
               </div>
               <div className="bg-white border border-slate-200 p-4 rounded-xl shadow-sm">
                 <h4 className="font-semibold text-slate-800 mb-1 text-sm">Intuitive Dragging</h4>
                 <p className="text-xs text-slate-500">Click and drag horizontally on the film strip to dynamically adjust time travel coordinates.</p>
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
             <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-sm">
                <h3 className="font-semibold text-slate-800 mb-3 text-sm flex items-center gap-2">
                  <Globe className="w-4 h-4 text-slate-400" />
                  Tracked Locations
                </h3>
                <div className="flex flex-wrap gap-2">
                   {cities.map(c => (
                     <div key={c.id} className="flex items-center gap-1.5 text-xs bg-slate-50 text-slate-700 pl-2 pr-1 py-1 rounded border border-slate-200">
                       <span>{c.name}</span>
                       <button onClick={() => handleRemoveCity(c.id)} className="hover:bg-red-100 hover:text-red-500 rounded p-0.5 transition-colors">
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