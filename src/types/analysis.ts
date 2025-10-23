export type AnalysisResult = {
  fileA: { rows: number; cols: number };
  fileB: { rows: number; cols: number };
  diff: { added: string[]; removed: string[] };
  diffCSV: string;
  statsA: Record<string, { min: number; max: number; mean: number }>;
  statsB: Record<string, { min: number; max: number; mean: number }>;
  columnTypesA: Record<string, string>;
  columnTypesB: Record<string, string>;
  dateColumns: string[];
  numericColumns: string[];
  seriesData: Array<{
    column: string;
    data: Array<{ date: string; value: number; column: string }>;
  }>;
  cached: boolean;
};