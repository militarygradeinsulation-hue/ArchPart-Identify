export interface ScanResult {
  id: string;
  timestamp: number;
  imageUrl: string;
  rawText: string;
  title?: string;
  category?: string;
  manufacturer?: string;
  specs?: string[];
  uses?: string[];
  sources?: Array<{
    title: string;
    uri: string;
  }>;
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  costEstimate?: string;
  subParts?: ScanResult[];
}

export enum AppView {
  HOME = 'HOME',
  CAMERA = 'CAMERA',
  RESULT = 'RESULT',
  HISTORY = 'HISTORY',
  COST_SHEET = 'COST_SHEET'
}

export interface HistoryItem {
  id: string;
  timestamp: number;
  imageUrl: string;
  summary: string;
}
