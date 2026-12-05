import { GoogleGenAI, Type } from "@google/genai";
import { City, MeetingProposal } from '../types';

const getAi = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const suggestCities = async (query: string): Promise<City[]> => {
  const ai = getAi();
  
  const prompt = `Extract cities mentioned in the following text and return their details including valid IANA timezone strings. Text: "${query}"`;
  
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              timezone: { type: Type.STRING, description: "Valid IANA timezone identifier (e.g. Europe/London)" },
              country: { type: Type.STRING }
            },
            required: ["name", "timezone", "country"]
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];
    
    const rawCities = JSON.parse(text);
    return rawCities.map((c: any, index: number) => ({
      ...c,
      id: `suggested-${Date.now()}-${index}`
    }));

  } catch (error) {
    console.error("Error suggesting cities:", error);
    return [];
  }
};

export const analyzeMeetingTimes = async (cities: City[], date: Date): Promise<MeetingProposal[]> => {
  const ai = getAi();
  
  const citiesList = cities.map(c => `${c.name} (${c.timezone})`).join(", ");
  const baseDate = date.toISOString();

  const prompt = `
    Given these cities: ${citiesList}.
    Reference date: ${baseDate}.
    Find the 3 best 1-hour meeting slots in the next 72 hours where it is reasonably convenient for all parties (ideally between 8am and 9pm local time).
    Prioritize overlap. If no perfect overlap, minimize inconvenience (avoid 2am-5am).
    Return a JSON list.
  `;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              start: { type: Type.STRING, description: "ISO 8601 start time" },
              end: { type: Type.STRING, description: "ISO 8601 end time" },
              reason: { type: Type.STRING, description: "Why this slot is good" },
              score: { type: Type.NUMBER, description: "Suitability score 0-10" }
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return [];
    return JSON.parse(text);
  } catch (error) {
    console.error("Error analyzing meeting times:", error);
    return [];
  }
};
