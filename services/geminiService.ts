import { GoogleGenAI, GenerateContentResponse } from "@google/genai";
import { ScanResult } from "../types";

const processEnvApiKey = process.env.GEMINI_API_KEY;

if (!processEnvApiKey) {
  console.error("GEMINI_API_KEY is missing from environment variables.");
}

const ai = new GoogleGenAI({ apiKey: processEnvApiKey || 'dummy-key-for-build' });

/**
 * Fallback for crypto.randomUUID if not available
 */
const generateId = () => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
};

/**
 * Robust JSON parsing utility with syntax correction and property-extracting fallback
 */
const robustJsonParse = (text: string): any => {
  let cleaned = text.trim();
  
  // 1. Remove markdown code blocks if present
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n/, '').replace(/\n```$/, '');
  }
  cleaned = cleaned.trim();

  // 2. Remove single-line comments // and multi-line comments /* ... */
  cleaned = cleaned.replace(/\/\*[\s\S]*?\*\//g, '');
  cleaned = cleaned.replace(/(?:^|[^:])\/\/.*$/gm, '');

  // 3. Fix trailing commas (e.g. [1, 2, ] or {a: 1, })
  cleaned = cleaned.replace(/,\s*([}\]])/g, '$1');

  try {
    return JSON.parse(cleaned);
  } catch (error) {
    console.error("Standard JSON.parse failed, trying second-pass repair:", error);
    
    // Attempt to escape invalid newlines inside string values
    try {
      const repaired = cleaned.replace(/(:\s*"[\s\S]*?")/g, (match) => {
        return match.replace(/\n/g, '\\n');
      });
      return JSON.parse(repaired);
    } catch (e2) {
      console.error("Second-pass repair failed:", e2);
    }
    
    // Regex-based extraction fallback for high resilience
    const fallback: any = {};
    
    const titleMatch = cleaned.match(/"title"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
    if (titleMatch) fallback.title = titleMatch[1];
    
    const categoryMatch = cleaned.match(/"category"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
    if (categoryMatch) fallback.category = categoryMatch[1];
    
    const manufacturerMatch = cleaned.match(/"manufacturer"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
    if (manufacturerMatch) fallback.manufacturer = manufacturerMatch[1];
    
    const descMatch = cleaned.match(/"description"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
    if (descMatch) fallback.description = descMatch[1];
    
    const costMatch = cleaned.match(/"costEstimate"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"/);
    if (costMatch) fallback.costEstimate = costMatch[1];

    // specs array
    const specsMatch = cleaned.match(/"specs"\s*:\s*\[([\s\S]*?)\]/);
    if (specsMatch) {
      fallback.specs = specsMatch[1]
        .split(',')
        .map(s => s.trim().replace(/^"|"$/g, ''))
        .filter(s => s.length > 0);
    }

    // uses array
    const usesMatch = cleaned.match(/"uses"\s*:\s*\[([\s\S]*?)\]/);
    if (usesMatch) {
      fallback.uses = usesMatch[1]
        .split(',')
        .map(s => s.trim().replace(/^"|"$/g, ''))
        .filter(s => s.length > 0);
    }

    // boundingBox object
    const bbMatch = cleaned.match(/"boundingBox"\s*:\s*\{([\s\S]*?)\}/);
    if (bbMatch) {
      try {
        const xVal = bbMatch[1].match(/"x"\s*:\s*(\d+)/);
        const yVal = bbMatch[1].match(/"y"\s*:\s*(\d+)/);
        const wVal = bbMatch[1].match(/"width"\s*:\s*(\d+)/);
        const hVal = bbMatch[1].match(/"height"\s*:\s*(\d+)/);
        if (xVal && yVal && wVal && hVal) {
          fallback.boundingBox = {
            x: parseInt(xVal[1]),
            y: parseInt(yVal[1]),
            width: parseInt(wVal[1]),
            height: parseInt(hVal[1])
          };
        }
      } catch (bbError) {
        // ignore
      }
    }

    if (Object.keys(fallback).length > 0) {
      console.log("Successfully extracted partial fields via regex fallback:", fallback);
      return fallback;
    }

    throw error;
  }
};

/**
 * Strict JSON schema constraint to guarantee perfect model response format
 */
const PART_RESPONSE_SCHEMA = {
  type: "OBJECT" as const,
  properties: {
    title: { type: "STRING" as const },
    category: { type: "STRING" as const },
    manufacturer: { type: "STRING" as const },
    specs: {
      type: "ARRAY" as const,
      items: { type: "STRING" as const }
    },
    uses: {
      type: "ARRAY" as const,
      items: { type: "STRING" as const }
    },
    description: { type: "STRING" as const },
    boundingBox: {
      type: "OBJECT" as const,
      properties: {
        x: { type: "INTEGER" as const },
        y: { type: "INTEGER" as const },
        width: { type: "INTEGER" as const },
        height: { type: "INTEGER" as const }
      },
      required: ["x", "y", "width", "height"]
    },
    costEstimate: { type: "STRING" as const }
  },
  required: ["title", "category", "manufacturer", "specs", "uses", "description", "boundingBox", "costEstimate"]
};

/**
 * Analyzes an image of a part using Gemini with Google Search grounding and strict schema output.
 * @param base64Image Base64 encoded string of the image
 * @returns Parsed ScanResult with grounding sources
 */
export const identifyPart = async (base64Image: string): Promise<ScanResult> => {
  const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");

  const prompt = `
    Analyze this image as an expert technical specialist and engineer. Identify the primary physical object, component, connector, device, or part shown.
    Use your web search tool to find actual datasheets, exact manufacturer specifications, and technical ratings where possible.
    
    You must output your findings strictly according to the required JSON schema structure.
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Data
            }
          },
          {
            text: prompt
          }
        ]
      },
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: 'application/json',
        responseSchema: PART_RESPONSE_SCHEMA
      }
    });

    const text = response.text || "{}";
    const data = robustJsonParse(text);

    const sources: Array<{ title: string; uri: string }> = [];
    if (response.candidates?.[0]?.groundingMetadata?.groundingChunks) {
      response.candidates[0].groundingMetadata.groundingChunks.forEach((chunk: any) => {
        if (chunk.web) {
          sources.push({
            title: chunk.web.title || "Reference Documentation",
            uri: chunk.web.uri
          });
        }
      });
    }

    const uniqueSources = sources.filter((v, i, a) => a.findIndex(t => t.uri === v.uri) === i);

    return {
      id: generateId(),
      timestamp: Date.now(),
      imageUrl: base64Image,
      rawText: data.description || "No description available.",
      title: data.title || "Unidentified Part",
      category: data.category || "Electronics",
      manufacturer: data.manufacturer || "Unknown",
      specs: data.specs || [],
      uses: data.uses || [],
      sources: uniqueSources,
      boundingBox: data.boundingBox && data.boundingBox.width > 0 ? data.boundingBox : undefined,
      costEstimate: data.costEstimate
    };

  } catch (error) {
    console.error("Gemini API Error in identifyPart:", error);
    throw new Error("Failed to analyze image. Please try again.");
  }
};

/**
 * Identifies a specific part at the specified coordinates on the image.
 * @param base64Image Base64 encoded string of the image
 * @param x Click X coordinate normalized (0 to 1000)
 * @param y Click Y coordinate normalized (0 to 1000)
 * @returns Parsed ScanResult for the part at that location
 */
export const identifyPartAtLocation = async (base64Image: string, x: number, y: number): Promise<ScanResult> => {
  const base64Data = base64Image.replace(/^data:image\/\w+;base64,/, "");

  const prompt = `
    The user clicked directly on a specific component in this image at normalized coordinates: X = ${Math.round(x)}, Y = ${Math.round(y)} (where 0,0 is top-left and 1000,1000 is bottom-right).
    
    Identify the exact component, IC, pin, connector, mechanical structure, or tool located directly at or closest to these coordinates.
    Use your search tool to retrieve specific manufacturer specifications and datasheets.
    
    You must output your findings strictly according to the required JSON schema. 
    Ensure the "boundingBox" properties correctly encircle the identified component (centered around X=${Math.round(x)}, Y=${Math.round(y)}).
  `;

  try {
    const response: GenerateContentResponse = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Data
            }
          },
          {
            text: prompt
          }
        ]
      },
      config: {
        tools: [{ googleSearch: {} }],
        responseMimeType: 'application/json',
        responseSchema: PART_RESPONSE_SCHEMA
      }
    });

    const text = response.text || "{}";
    const data = robustJsonParse(text);

    const sources: Array<{ title: string; uri: string }> = [];
    if (response.candidates?.[0]?.groundingMetadata?.groundingChunks) {
      response.candidates[0].groundingMetadata.groundingChunks.forEach((chunk: any) => {
        if (chunk.web) {
          sources.push({
            title: chunk.web.title || "Technical Source",
            uri: chunk.web.uri
          });
        }
      });
    }

    const uniqueSources = sources.filter((v, i, a) => a.findIndex(t => t.uri === v.uri) === i);

    // Ensure boundingBox is constrained inside 0-1000 limits
    const rawBox = data.boundingBox || { x: x - 50, y: y - 50, width: 100, height: 100 };
    const cleanBox = {
      x: Math.max(0, Math.min(1000, rawBox.x)),
      y: Math.max(0, Math.min(1000, rawBox.y)),
      width: Math.max(10, Math.min(1000, rawBox.width)),
      height: Math.max(10, Math.min(1000, rawBox.height))
    };

    return {
      id: generateId(),
      timestamp: Date.now(),
      imageUrl: base64Image,
      rawText: data.description || "No description available.",
      title: data.title || "Clicked Component",
      category: data.category || "Electronics",
      manufacturer: data.manufacturer || "Unknown",
      specs: data.specs || [],
      uses: data.uses || [],
      sources: uniqueSources,
      boundingBox: cleanBox,
      costEstimate: data.costEstimate
    };

  } catch (error) {
    console.error("Gemini API Error in identifyPartAtLocation:", error);
    throw new Error("Failed to identify part at selected coordinate.");
  }
};
