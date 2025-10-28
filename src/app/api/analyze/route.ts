
import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import * as XLSX from "xlsx";
import Sentiment from 'sentiment';
import prisma from '../../../lib/prisma';
import { kmeans } from 'ml-kmeans';

export const dynamic = "force-dynamic"
export const runtime = "nodejs";

// Types
type FileData = {
  name: string;
  headers: string[];
  rows: string[][];
};

type Stats = {
  min: number;
  max: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
};

type MissingStats = {
  count: number;
  percentage: number;
};

type TextStats = {
    avgLength: number;
    avgWords: number;
    sentiment: {
        score: number;
        label: string;
    }
}

type ColumnStats = Stats & {
  missing: MissingStats;
  distinct: number;
  topValues: { value: string; count: number }[];
  histogram?: { bin: number; count: number }[];
  textStats?: TextStats;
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

type DuplicateInfo = {
    count: number;
    percentage: number;
}

type ClusterPoint = {
    [key: string]: number;
    cluster: number;
};

type ClusterResult = {
    k: number;
    columnOrder: string[];
    points: ClusterPoint[];
    centroids: number[][];
};

type SingleFileAnalysis = {
  name: string;
  rows: number;
  cols: number;
  completeness: number;
  duplicates: DuplicateInfo;
  columnTypes: Record<string, string>;
  stats: Record<string, ColumnStats>;
  numericColumns: string[];
  dateColumns: string[];
  correlations: {
    pearson: CorrelationPair[];
    matrix: number[][];
    columnOrder: string[];
  };
  outliers: ColumnOutliers[];
  seriesData: Array<{
    column: string;
    data: Array<{ date: string; value: number }>;
  }>;
  clusterAnalysis: ClusterResult | null;
  sampleRows: string[][];
};

type AnalysisResult = {
  files: SingleFileAnalysis[];
  comparison: {
    commonColumns: string[];
    differingColumns: Record<string, string[]>; 
    statisticalComparison: Record<string, Record<string, number>>;
  };
};

const SAMPLE_SIZE = 500; 

// --- Analysis Helper Functions ---

function computeClusters(
  numericColumns: string[],
  rows: string[][],
  headers: string[],
  k: number = 3
): ClusterResult | null {
  if (numericColumns.length < 2) return null;

  const numericIndices = numericColumns.map(col => headers.indexOf(col));
  const data = rows.map(row =>
    numericIndices.map(index => parseFloat(row[index]))
  ).filter(point => point.every(val => !isNaN(val)));

  if (data.length < k) return null;

  const mins = Array(numericColumns.length).fill(Infinity);
  const maxs = Array(numericColumns.length).fill(-Infinity);

  for (const point of data) {
    for (let i = 0; i < point.length; i++) {
      if (point[i] < mins[i]) mins[i] = point[i];
      if (point[i] > maxs[i]) maxs[i] = point[i];
    }
  }

  const ranges = maxs.map((max, i) => max - mins[i]);
  const normalizedData = data.map(point =>
    point.map((val, i) => (ranges[i] > 0 ? (val - mins[i]) / ranges[i] : 0))
  );

  const ans = kmeans(normalizedData, k, { seed: 1234 });

  const points: ClusterPoint[] = data.map((originalPoint, index) => {
    const pointObject: ClusterPoint = { cluster: ans.clusters[index] };
    numericColumns.forEach((colName, i) => {
        pointObject[colName] = originalPoint[i];
    });
    return pointObject;
  });

  const centroids = ans.centroids.map(centroid =>
      centroid.map((val, i) => (ranges[i] > 0 ? val * ranges[i] + mins[i] : mins[i]))
  );

  return {
    k,
    columnOrder: numericColumns,
    points,
    centroids
  };
}

function analyzeSentiment(texts: string[]): { score: number; label: string } {
    const sentiment = new Sentiment();
    let totalScore = 0;
    const sampleSize = Math.min(texts.length, 200);
    if (sampleSize === 0) return { score: 0, label: 'Neutral' };

    for (let i = 0; i < sampleSize; i++) {
        totalScore += sentiment.analyze(texts[i]).comparative;
    }

    const avgScore = totalScore / sampleSize;
    let label = 'Neutral';
    if (avgScore > 0.1) label = 'Positive';
    else if (avgScore < -0.1) label = 'Negative';

    return { score: avgScore, label };
}

function findDuplicates(rows: string[][]): DuplicateInfo {
    if (rows.length === 0) return { count: 0, percentage: 0 };
    const rowStrings = new Set<string>();
    let duplicateCount = 0;
    for (const row of rows) {
        const rowStr = JSON.stringify(row);
        if (rowStrings.has(rowStr)) {
            duplicateCount++;
        } else {
            rowStrings.add(rowStr);
        }
    }
    return {
        count: duplicateCount,
        percentage: (duplicateCount / rows.length) * 100
    };
}

function detectOutliers(headers: string[], rows: string[][], numericColumns: string[]): ColumnOutliers[] {
  const outliers: ColumnOutliers[] = [];
  numericColumns.forEach(col => {
    const idx = headers.indexOf(col);
    const values = rows.map(r => parseFloat(r[idx])).filter(n => !isNaN(n));
    if (values.length < 10) return;

    const sorted = [...values].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length * 0.25)];
    const q3 = sorted[Math.floor(sorted.length * 0.75)];
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;
    const mean = values.reduce((a, b) => a + b, 0) / values.length;
    const stdDev = Math.sqrt(values.map(x => Math.pow(x - mean, 2)).reduce((a, b) => a + b) / values.length);

    const columnOutliers: OutlierInfo[] = [];
    values.forEach((value, rowIndex) => {
      const zscore = stdDev === 0 ? 0 : (value - mean) / stdDev;
      const isIQROutlier = value < lowerBound || value > upperBound;
      if (Math.abs(zscore) > 3 || isIQROutlier) {
        columnOutliers.push({ rowIndex, value, zscore: zscore, isIQROutlier });
      }
    });

    if (columnOutliers.length > 0) {
      outliers.push({
        column: col,
        outliers: columnOutliers.slice(0, 20), 
        stats: { mean, stdDev, q1, q3, iqr, totalOutliers: columnOutliers.length }
      });
    }
  });
  return outliers;
}

function detectType(values: string[]): string {
    const cleanValues = values.filter(v => v !== null && v !== undefined && v.trim() !== '');
    if (cleanValues.length === 0) return 'empty';
    const numericCount = cleanValues.filter(v => !isNaN(Number(v)) && v.trim() !== '').length;
    const dateCount = cleanValues.filter(v => !isNaN(new Date(v).getTime())).length;
    const avgWords = cleanValues.reduce((sum, v) => sum + v.split(/\s+/).filter(Boolean).length, 0) / cleanValues.length;

    if (numericCount / cleanValues.length > 0.8) return "number";
    if (dateCount / cleanValues.length > 0.8) return "date";
    if (avgWords > 3) return "text";
    return "string";
}

function computeStats(headers: string[], rows: string[][], columnTypes: Record<string, string>): Record<string, ColumnStats> {
  const stats: Record<string, ColumnStats> = {};
  headers.forEach((h, i) => {
    const values = rows.map(r => r[i]);
    const nonEmpty = values.filter(v => v !== null && v !== undefined && v !== '');
    const missingCount = values.length - nonEmpty.length;
    const nums = nonEmpty.map(v => parseFloat(v)).filter(n => !isNaN(n));
    const valueCounts = new Map<string, number>();
    nonEmpty.forEach(v => valueCounts.set(v, (valueCounts.get(v) || 0) + 1));

    let histogram: { bin: number, count: number }[] | undefined;
    let textStats: TextStats | undefined;
    let q1 = 0, q3 = 0, median = 0, min = 0, max = 0, mean = 0;

    if (columnTypes[h] === 'number' && nums.length > 0) {
        const sorted = [...nums].sort((a, b) => a - b);
        min = sorted[0];
        max = sorted[sorted.length - 1];
        mean = nums.reduce((a, b) => a + b, 0) / nums.length;
        q1 = sorted[Math.floor(sorted.length * 0.25)];
        median = sorted[Math.floor(sorted.length * 0.5)];
        q3 = sorted[Math.floor(sorted.length * 0.75)];

        if (nums.length > 10) {
            const binCount = 20;
            const binWidth = (max - min) / binCount;
            histogram = Array(binCount).fill(0).map((_, j) => {
                const binStart = min + j * binWidth;
                const binEnd = binStart + binWidth;
                const count = nums.filter(n => n >= binStart && (j === binCount - 1 ? n <= binEnd : n < binEnd)).length;
                return { bin: binStart, count };
            });
        }
    } else if (columnTypes[h] === 'text' && nonEmpty.length > 0) {
        const totalLength = nonEmpty.reduce((sum, v) => sum + v.length, 0);
        const totalWords = nonEmpty.reduce((sum, v) => sum + v.split(/\s+/).filter(Boolean).length, 0);
        textStats = {
            avgLength: totalLength / nonEmpty.length,
            avgWords: totalWords / nonEmpty.length,
            sentiment: analyzeSentiment(nonEmpty)
        };
    }

    stats[h] = {
      min, max, mean, median, q1, q3,
      missing: {
        count: missingCount,
        percentage: (missingCount / (values.length || 1)) * 100,
      },
      distinct: valueCounts.size,
      topValues: Array.from(valueCounts.entries()).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([value, count]) => ({ value, count })),
      histogram,
      textStats
    };
  });
  return stats;
}

function pearsonCorrelation(x: number[], y: number[]): number {
    const n = x.length;
    if (n === 0) return 0;
    const sumX = x.reduce((a, b) => a + b, 0);
    const sumY = y.reduce((a, b) => a + b, 0);
    const sumXY = x.reduce((s, val, i) => s + val * y[i], 0);
    const sumX2 = x.reduce((s, val) => s + val * val, 0);
    const sumY2 = y.reduce((s, val) => s + val * val, 0);
    const numerator = n * sumXY - sumX * sumY;
    const denominator = Math.sqrt((n * sumX2 - sumX * sumX) * (n * sumY2 - sumY * sumY));
    return denominator === 0 ? 0 : numerator / denominator;
}

function computeCorrelations(headers: string[], rows: string[][], numericColumns: string[]): { pearson: CorrelationPair[], matrix: number[][], columnOrder: string[] } {
  const numericIndices = numericColumns.map(col => headers.indexOf(col));
  const matrix: number[][] = Array(numericColumns.length).fill(0).map(() => Array(numericColumns.length).fill(0));
  const correlations: CorrelationPair[] = [];

  for (let i = 0; i < numericColumns.length; i++) {
    for (let j = i; j < numericColumns.length; j++) {
      const colI = numericIndices[i];
      const colJ = numericIndices[j];
      const pairs = rows.map(r => [parseFloat(r[colI]), parseFloat(r[colJ])]).filter(([v1, v2]) => !isNaN(v1) && !isNaN(v2));
      if (pairs.length < 2) {
          matrix[i][j] = matrix[j][i] = 0;
          continue;
      }
      const x = pairs.map(p => p[0]);
      const y = pairs.map(p => p[1]);
      const corr = pearsonCorrelation(x, y);
      matrix[i][j] = matrix[j][i] = corr;
      if (i !== j && Math.abs(corr) > 0.7) {
        correlations.push({ columns: [numericColumns[i], numericColumns[j]], correlation: corr, type: 'pearson' });
      }
    }
  }
  return { pearson: correlations.sort((a, b) => Math.abs(b.correlation) - Math.abs(a.correlation)), matrix, columnOrder: numericColumns };
}


async function parseFile(file: File): Promise<FileData> {
  const buf = await file.arrayBuffer();
  const name = file.name.toLowerCase();
  if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
    const workbook = XLSX.read(buf, { type: "array" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const data: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    return { name: file.name, headers: data[0] as string[], rows: data.slice(1) as string[][] };
  } else {
    const str = new TextDecoder().decode(buf);
    const parsed = Papa.parse<string[]>(str.trim(), { skipEmptyLines: true });
    return { name: file.name, headers: parsed.data[0], rows: parsed.data.slice(1) };
  }
}

// --- Main POST Handler ---

export async function POST(req: NextRequest) {
  try {
    const form = await req.formData();
    const files = form.getAll("files") as File[];

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }
    
    const parsedFiles = await Promise.all(files.map(parseFile));

    const analysisPromises = parsedFiles.map(async (file) => {
      const { name, headers, rows } = file;
      if (!headers || headers.length === 0) throw new Error(`File ${name} is empty or has no headers.`);
      
      const columnTypes = Object.fromEntries(headers.map((h, i) => [h, detectType(rows.map(r => r[i]))]));
      const numericColumns = headers.filter(h => columnTypes[h] === 'number');
      const dateColumns = headers.filter(h => columnTypes[h] === 'date');
      
      const stats = computeStats(headers, rows, columnTypes);
      const duplicates = findDuplicates(rows);
      const completeness = 100 * (1 - Object.values(stats).reduce((sum, s) => sum + s.missing.count, 0) / (rows.length * headers.length || 1));
      const correlations = computeCorrelations(headers, rows, numericColumns);
      const outliers = detectOutliers(headers, rows, numericColumns);
      const clusterAnalysis = computeClusters(numericColumns, rows, headers, 3);
      const sampleRows = rows.slice(0, SAMPLE_SIZE); 
      
      const seriesData: SingleFileAnalysis['seriesData'] = [];
      if (dateColumns.length > 0 && numericColumns.length > 0) {
          const dateIdx = headers.indexOf(dateColumns[0]);
          numericColumns.forEach(col => {
              const colIdx = headers.indexOf(col);
              const points = rows.map(r => ({ date: r[dateIdx], value: parseFloat(r[colIdx])}))
                                .filter(p => !isNaN(p.value) && !isNaN(new Date(p.date).getTime()));
              if(points.length > 1) seriesData.push({ column: col, data: points });
          });
      }

      return { name, rows: rows.length, cols: headers.length, completeness, duplicates, columnTypes, stats, numericColumns, dateColumns, correlations, outliers, seriesData, clusterAnalysis, sampleRows };
    });

    const individualAnalyses = await Promise.all(analysisPromises);
    
    // --- Comparison Logic ---
    const allColumns = new Set(individualAnalyses.flatMap(a => Object.keys(a.columnTypes)));
    const commonColumns = [...allColumns].filter(col => individualAnalyses.every(a => Object.keys(a.columnTypes).includes(col)));
    const differingColumns = Object.fromEntries(individualAnalyses.map(a => [a.name, Object.keys(a.columnTypes).filter(c => !commonColumns.includes(c))]));

    const statisticalComparison: AnalysisResult['comparison']['statisticalComparison'] = {};
    commonColumns.forEach(col => {
        statisticalComparison[col] = {};
        individualAnalyses.forEach(a => {
            if(a.stats[col]) {
                statisticalComparison[col][`${a.name}_mean`] = a.stats[col].mean;
                statisticalComparison[col][`${a.name}_distinct`] = a.stats[col].distinct;
            }
        });
    });

    const result: AnalysisResult = {
      files: individualAnalyses,
      comparison: { commonColumns, differingColumns, statisticalComparison },
    };

    return NextResponse.json(result);

  } catch (err: unknown) {
    const errorMessage = err instanceof Error ? err.message : String(err);
    console.error("API Error:", err);
    return NextResponse.json({ error: errorMessage }, { status: 500 });
  }
}

