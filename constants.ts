import { City } from './types';

export const INITIAL_CITIES: City[] = [
  { id: '1', name: 'San Francisco', timezone: 'America/Los_Angeles', country: 'USA' },
  { id: '2', name: 'New York', timezone: 'America/New_York', country: 'USA' },
  { id: '3', name: 'London', timezone: 'Europe/London', country: 'UK' },
  { id: '4', name: 'Tokyo', timezone: 'Asia/Tokyo', country: 'Japan' },
  { id: '5', name: 'Tarawa', timezone: 'Pacific/Tarawa', country: 'Kiribati' },
]
  
export const HOURS_IN_VIEW = 24 * 7; // Render 1 week of timeline