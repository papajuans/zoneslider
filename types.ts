export interface City {
  id: string;
  name: string;
  timezone: string; // IANA timezone string e.g., 'America/New_York'
  country: string;
  lat?: number; // Used to place the city on the globe
  lon?: number;
}

export interface MeetingProposal {
  start: string; // ISO string
  end: string;   // ISO string
  reason: string;
  score: number; // 0-10 suitability
}

export interface TimeSlot {
  hour: number;
  date: Date;
  isBusinessHour: boolean; // Simple logic: 9am-5pm
}
