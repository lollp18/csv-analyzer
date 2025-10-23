import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import Redis from "ioredis";
import crypto from "crypto";

export const runtime = "nodejs";

// Types
type FileData = {
  headers: string[];
  rows: string[][];
};

type Stats = {
  min: number;
  max: number;
  mean: number;
};

type MissingStats = {
  count: number;
  percentage: number;
  topMissingRows: { rowIndex: number; missingCount: number }[];
};

type ColumnStats = Stats & {
  missing: MissingStats;
  distinct: number;
  topValues: { value: string; count: number }[];
  histogram?: { bin: number; count: number }[];
};

type CorrelationPair = {
  columns: [string, string];
  correlation: number;
  type: 'pearson' | 'spearman';
};

type OutlierInfo = {
  rowIndex: number;
  value: number;
  zscore: number;
  isIQROutlier: boolean;
};

type ColumnOutliers = {
  column: string;
  outliers: OutlierInfo[];
  stats: {
    mean: number;
    stdDev: number;
    q1: number;
    q3: number;
    iqr: number;
    totalOutliers: number;
  };
};

type AnalysisResult = {
  fileA: { 
    rows: number; 
    cols: number;
    completeness: number; // overall file completeness score (0-100)
    rowsWithMostMissing: { rowIndex: number; missingCount: number }[];
  };
  fileB: { 
    rows: number; 
    cols: number;
    completeness: number;
    rowsWithMostMissing: { rowIndex: number; missingCount: number }[];
  };
  diff: { added: string[]; removed: string[] };
  diffCSV: string;
  statsA: Record<string, ColumnStats>;
  statsB: Record<string, ColumnStats>;
  columnTypesA: Record<string, string>;
  columnTypesB: Record<string, string>;
  dateColumns: string[];
  numericColumns: string[];
  correlations: {
    pearson: CorrelationPair[];
    spearman?: CorrelationPair[];
    matrix: number[][]; // correlation matrix for heatmap
    columnOrder: string[]; // column names in order of matrix
  };
  outliers: {
    fileA: ColumnOutliers[];
    fileB: ColumnOutliers[];
  };
  seriesData: Array<{
    column: string;
    data: Array<{ date: string; value: number; column: string }>;
    trend?: {
      movingAverage: number[];
      anomalies: { index: number; zscore: number }[];
      seasonality?: 'daily' | 'weekly' | 'monthly' | 'yearly' | null;
    };
  }>;
  duplicates?: {
    exact: { count: number; groups: number[][]; }; // groups of row indices
    fuzzy?: { 
      count: number;
      pairs: Array<{ 
        rows: [number, number];
        similarity: number;
        diffFields: string[];
      }>;
    };
  };
  cached: boolean;
};

// Configure Redis with retries and error handling
const redis = new Redis(process.env.REDIS_URL || "redis://localhost:6379", {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    if (times > 3) {
      console.warn('Redis connection failed, proceeding without cache');
      return null; // Stop retrying
    }
    return Math.min(times * 50, 2000); // Exponential backoff
  }
});

redis.on('error', (err) => {
  console.warn('Redis error:', err);
  // Continue without cache
});

// Helper functions
function detectOutliers(headers: string[], rows: string[][], numericColumns: string[]): ColumnOutliers[] {
  const outliers: ColumnOutliers[] = [];

  numericColumns.forEach(col => {
    const idx = headers.indexOf(col);
    const values = rows.map(r => parseFloat(r[idx])).filter(n => !isNaN(n));
    
    if (values.length < 4) return; // Need enough data points

    // Calculate basic stats
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const stdDev = Math.sqrt(
      values.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / values.length
    );

    // Calculate quartiles
    const sorted = [...values].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const iqrThreshold = 1.5 * iqr;

    // Find outliers
    const columnOutliers: OutlierInfo[] = [];
    values.forEach((value, i) => {
      const zscore = Math.abs((value - mean) / stdDev);
      const isIQROutlier = value < (q1 - iqrThreshold) || value > (q3 + iqrThreshold);
      
      if (zscore > 3 || isIQROutlier) {
        columnOutliers.push({
          rowIndex: i,
          value,
          zscore,
          isIQROutlier
        });
      }
    });

    if (columnOutliers.length > 0) {
      outliers.push({
        column: col,
        outliers: columnOutliers.sort((a, b) => Math.abs(b.zscore) - Math.abs(a.zscore)),
        stats: {
          mean,
          stdDev,
          q1,
          q3,
          iqr,
          totalOutliers: columnOutliers.length
        }
      });
    }
  });

  return outliers;
}

function detectType(values: string[]): string {
  let numeric = 0, date = 0, total = values.length;
  for (const v of values) {
    if (!v) continue;
    if (!isNaN(Number(v))) numeric++;
    else if (!isNaN(Date.parse(v))) date++;
  }
  if (numeric / total > 0.8) return "number";
  if (date / total > 0.8) return "date";
  return "string";
}

function computeStats(headers: string[], rows: string[][]): Record<string, ColumnStats> {
  const stats: Record<string, ColumnStats> = {};
  
  headers.forEach((h, i) => {
    // Get column values
    const values = rows.map(r => r[i]);
    const nonEmpty = values.filter(v => v !== null && v !== undefined && v !== '');
    
    // Missing data analysis
    const missingCount = values.length - nonEmpty.length;
    const missingPercentage = (missingCount / values.length) * 100;
    
    // Find rows with most missing values
    const rowsWithMissing = values
      .map((v, idx) => ({ rowIndex: idx, isEmpty: !v }))
      .filter(x => x.isEmpty)
      .slice(0, 5); // top 5 rows
    
    // Numeric stats
    const nums = nonEmpty.map(v => parseFloat(v)).filter(n => !isNaN(n));
    
    // Value distribution
    const valueCounts = new Map<string, number>();
    nonEmpty.forEach(v => {
      valueCounts.set(v, (valueCounts.get(v) || 0) + 1);
    });
    
    const topValues = Array.from(valueCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([value, count]) => ({ value, count }));

    const distinctCount = valueCounts.size;
    
    // For numeric columns, compute histogram
    let histogram: { bin: number; count: number }[] | undefined;
    if (nums.length > 0) {
      const binCount = Math.min(20, Math.ceil(Math.sqrt(nums.length)));
      const binWidth = (Math.max(...nums) - Math.min(...nums)) / binCount;
      
      histogram = Array(binCount).fill(0).map((_, i) => {
        const binStart = Math.min(...nums) + (i * binWidth);
        const count = nums.filter(n => n >= binStart && n < (binStart + binWidth)).length;
        return { bin: binStart, count };
      });
    }
    
    stats[h] = {
      min: nums.length > 0 ? Math.min(...nums) : 0,
      max: nums.length > 0 ? Math.max(...nums) : 0,
      mean: nums.length > 0 ? nums.reduce((a, b) => a + b, 0) / nums.length : 0,
      missing: {
        count: missingCount,
        percentage: missingPercentage,
        topMissingRows: rowsWithMissing
      },
      distinct: distinctCount,
      topValues,
      ...(histogram ? { histogram } : {})
    };
  });
  
  return stats;
}

function computeCorrelations(headers: string[], rows: string[][], numericColumns: string[]): {
  pearson: CorrelationPair[];
  matrix: number[][];
  columnOrder: string[];
} {
  // Only correlate numeric columns
  const numericIndices = numericColumns.map(col => headers.indexOf(col));
  const matrix: number[][] = [];
  const correlations: CorrelationPair[] = [];

  // Helper to compute Pearson correlation
  function pearsonCorrelation(x: number[], y: number[]): number {
    const n = x.length;
    const sum_x = x.reduce((a, b) => a + b, 0);
    const sum_y = y.reduce((a, b) => a + b, 0);
    const sum_xy = x.reduce((a, b, i) => a + b * y[i], 0);
    const sum_x2 = x.reduce((a, b) => a + b * b, 0);
    const sum_y2 = y.reduce((a, b) => a + b * b, 0);

    const numerator = n * sum_xy - sum_x * sum_y;
    const denominator = Math.sqrt((n * sum_x2 - sum_x * sum_x) * (n * sum_y2 - sum_y * sum_y));
    
    return denominator === 0 ? 0 : numerator / denominator;
  }

  // Compute correlation matrix
  for (let i = 0; i < numericColumns.length; i++) {
    matrix[i] = [];
    const colI = numericIndices[i];
    const valuesI = rows.map(r => parseFloat(r[colI])).filter(n => !isNaN(n));

    for (let j = 0; j < numericColumns.length; j++) {
      const colJ = numericIndices[j];
      const valuesJ = rows.map(r => parseFloat(r[colJ])).filter(n => !isNaN(n));
      
      // Only compute if we have matching non-NaN values
      const pairs = valuesI.map((v, idx) => [v, valuesJ[idx]])
        .filter(([a, b]) => !isNaN(a) && !isNaN(b));
      
      if (pairs.length > 0) {
        const correlation = pearsonCorrelation(
          pairs.map(p => p[0]),
          pairs.map(p => p[1])
        );
        matrix[i][j] = correlation;

        // Store high correlations (|r| > 0.8) for pairs
        if (i < j && Math.abs(correlation) > 0.8) {
          correlations.push({
            columns: [numericColumns[i], numericColumns[j]],
            correlation,
            type: 'pearson'
          });
        }
      } else {
        matrix[i][j] = 0;
      }
    }
  }

  return {
    pearson: correlations.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation)),
    matrix,
    columnOrder: numericColumns
  };
}

function detectColumnTypes(headers: string[], rows: string[][]): Record<string, string> {
  const types: Record<string, string> = {};
  headers.forEach((h, i) => {
    const colVals = rows.map((r) => r[i]);
    types[h] = detectType(colVals);
  });
  return types;
}

function diffRows(a: string[][], b: string[][]): { added: string[]; removed: string[] } {
  const aSet = new Set(a.map((r) => r.join(",")));
  const bSet = new Set(b.map((r) => r.join(",")));
  const added = [...bSet].filter((r) => !aSet.has(r));
  const removed = [...aSet].filter((r) => !bSet.has(r));
  return { added, removed };
}

function diffToCSV(added: string[], removed: string[]): string {
  let csv = "ChangeType,Row\n";
  added.forEach((r) => (csv += `Added,"${r}"\n`));
  removed.forEach((r) => (csv += `Removed,"${r}"\n`));
  return csv;
}

async function parseFile(file: File): Promise<FileData> {
  const name = file.name.toLowerCase();
  const buf = await file.arrayBuffer();

  try {
    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
      const workbook = XLSX.read(buf, { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const data: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
      const [headers, ...rows] = data;
      return { headers: headers as string[], rows: rows as string[][] };
    } else {
      const str = new TextDecoder().decode(buf);
      const parsed = Papa.parse<string[]>(str.trim(), { skipEmptyLines: true });
      const [headers, ...rows] = parsed.data;
      return { headers, rows };
    }
  } catch (err) {
    throw new Error(`Fehler beim Parsen der Datei ${file.name}: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function makeKey(fileA: File, fileB: File): string {
  const hash = crypto.createHash("md5");
  hash.update(fileA.name + fileA.size + fileB.name + fileB.size);
  return "csvcache:" + hash.digest("hex");
}



export async function POST(req: NextRequest) {
  console.log('API /api/analyze POST received');
  try {
    const form = await req.formData();
    const fileAData = form.get("fileA");
    const fileBData = form.get("fileB");
    
    if (!fileAData || !fileBData || !(fileAData instanceof File) || !(fileBData instanceof File)) {
      return NextResponse.json(
        { error: "Fehlende oder ungültige Dateien" },
        { status: 400 }
      );
    }
    
    // Validate file types
    const validTypes = [".csv", ".xlsx", ".xls"];
    const fileAExt = "." + fileAData.name.split(".").pop()?.toLowerCase();
    const fileBExt = "." + fileBData.name.split(".").pop()?.toLowerCase();
    
    if (!validTypes.includes(fileAExt || "") || !validTypes.includes(fileBExt || "")) {
      return NextResponse.json(
        { error: "Ungültiger Dateityp. Erlaubt sind: CSV, XLSX, XLS" },
        { status: 400 }
      );
    }
    
    let useCache = true;
    try {
      // Check cache
      const cacheKey = makeKey(fileAData, fileBData);
      const cached = await Promise.race([
        redis.get(cacheKey),
        new Promise((_, reject) => setTimeout(() => reject(new Error('Redis timeout')), 1000))
      ]);
      
      if (cached) {
        try {
          const parsedCache = JSON.parse(cached) as AnalysisResult;
          return NextResponse.json(parsedCache);
        } catch (e) {
          console.warn("Cache parse error:", e);
          // Continue with fresh analysis
        }
      }
    } catch (e) {
      console.warn("Cache access error:", e);
      useCache = false;
      // Continue without cache
    }

    // Process files
    console.log(`Processing files: A='${fileAData.name}' (${fileAData.size} bytes), B='${fileBData.name}' (${fileBData.size} bytes)`);
    let headersA, rowsA, headersB, rowsB;
    try {
      const parsedA = await parseFile(fileAData);
      headersA = parsedA.headers;
      rowsA = parsedA.rows;
      console.log(`Parsed file A: headers=${headersA.length}, rows=${rowsA.length}`);
    } catch (e) {
      console.error(`Error parsing file A (${fileAData.name}):`, e);
      throw e;
    }

    try {
      const parsedB = await parseFile(fileBData);
      headersB = parsedB.headers;
      rowsB = parsedB.rows;
      console.log(`Parsed file B: headers=${headersB.length}, rows=${rowsB.length}`);
    } catch (e) {
      console.error(`Error parsing file B (${fileBData.name}):`, e);
      throw e;
    }

    if (!headersA.length || !headersB.length) {
      throw new Error("Leere oder ungültige Datei-Struktur");
    }

    const diff = diffRows(rowsA, rowsB);
    const columnTypesA = detectColumnTypes(headersA, rowsA);
    const columnTypesB = detectColumnTypes(headersB, rowsB);
    const dateColumns = headersA.filter((h) => columnTypesA[h] === "date");
    const numericColumns = headersA.filter((h) => columnTypesA[h] === "number");

    // Enhanced statistics with missing data
    const statsA = computeStats(headersA, rowsA);
    const statsB = computeStats(headersB, rowsB);

    // Compute overall completeness scores
    const fileACompleteness = 100 * (1 - Object.values(statsA)
      .reduce((sum, s) => sum + s.missing.count, 0) / (rowsA.length * headersA.length));
    const fileBCompleteness = 100 * (1 - Object.values(statsB)
      .reduce((sum, s) => sum + s.missing.count, 0) / (rowsB.length * headersB.length));

    // Get rows with most missing values
    const getMissingByRow = (rows: string[][]) => {
      return rows.map((row, idx) => ({
        rowIndex: idx,
        missingCount: row.filter(cell => !cell).length
      }))
      .sort((a, b) => b.missingCount - a.missingCount)
      .slice(0, 5);
    };

    // Compute correlations for numeric columns
    const correlations = computeCorrelations(headersA, rowsA, numericColumns);

    // Detect outliers
    const outliersA = detectOutliers(headersA, rowsA, numericColumns);
    const outliersB = detectOutliers(headersB, rowsB, numericColumns);

    // Zeitreihen-Daten generieren
    const seriesData: AnalysisResult["seriesData"] = [];
    
    if (dateColumns.length > 0 && numericColumns.length > 0) {
      const dateIdx = headersA.indexOf(dateColumns[0]);
      numericColumns.forEach((col) => {
        const colIdx = headersA.indexOf(col);
        const points = rowsA
          .filter((r) => {
            const dateValid = !isNaN(Date.parse(r[dateIdx]));
            const numValid = !isNaN(Number(r[colIdx]));
            return dateValid && numValid && r[dateIdx] && r[colIdx];
          })
          .map((r) => ({
            date: new Date(r[dateIdx]).toISOString(),
            value: Number(r[colIdx]),
            column: col
          }));
        
        if (points.length > 0) {
          seriesData.push({ column: col, data: points });
        }
      });
    }

    const result: AnalysisResult = {
      fileA: { 
        rows: rowsA.length, 
        cols: headersA.length,
        completeness: fileACompleteness,
        rowsWithMostMissing: getMissingByRow(rowsA)
      },
      fileB: { 
        rows: rowsB.length, 
        cols: headersB.length,
        completeness: fileBCompleteness,
        rowsWithMostMissing: getMissingByRow(rowsB)
      },
      diff,
      diffCSV: diffToCSV(diff.added, diff.removed),
      statsA,
      statsB,
      columnTypesA,
      columnTypesB,
      dateColumns,
      numericColumns,
      correlations,
      outliers: {
        fileA: outliersA,
        fileB: outliersB
      },
      seriesData,
      cached: false
    };

    // Cache the result if Redis is working
    if (useCache) {
      try {
        const cacheKey = makeKey(fileAData, fileBData);
        await Promise.race([
          redis.setex(cacheKey, 3600, JSON.stringify({ ...result, cached: true })),
          new Promise((_, reject) => setTimeout(() => reject(new Error('Redis write timeout')), 1000))
        ]);
      } catch (e) {
        console.warn("Cache write error:", e);
        // Continue even if caching fails
      }
    }

    return NextResponse.json(result);
    
  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error("API Error:", {
      message: errorMessage,
      stack: err instanceof Error ? err.stack : undefined,
      type: err instanceof Error ? err.constructor.name : typeof err
    });
    
    return NextResponse.json(
      { error: errorMessage },
      { status: 500 }
    );
  }
}

export async function GET() {
  // simple healthcheck to verify the route is reachable from the client
  try {
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Healthcheck error', err);
    return NextResponse.json({ ok: false, error: String(err) }, { status: 500 });
  }
}
