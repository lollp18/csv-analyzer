
import { NextRequest, NextResponse } from "next/server";
import Papa from "papaparse";
import * as XLSX from "xlsx";

// --- Type Definitions ---
type CleaningAction = 
    | { type: 'remove-duplicates' } 
    | { type: 'impute-missing'; column: string; method: 'mean' | 'median' | 'mode' }
    | { type: 'handle-outliers'; column: string; method: 'remove' | 'cap-iqr' };


type FileData = {
  name: string;
  headers: string[];
  rows: (string | number)[][];
};

// --- Helper Functions ---

async function parseFile(file: File): Promise<FileData> {
    const buffer = await file.arrayBuffer();
    const name = file.name.toLowerCase();
    let data: any[][];

    if (name.endsWith(".xlsx") || name.endsWith(".xls")) {
        const workbook = XLSX.read(buffer, { type: "array" });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        data = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    } else {
        const text = new TextDecoder().decode(buffer);
        data = Papa.parse(text.trim(), { skipEmptyLines: true }).data as string[][];
    }

    const headers = data[0] as string[];
    let rows = data.slice(1);

    // Attempt to convert to numbers where appropriate
    const numericColumns = headers.map((h, i) => {
        const isNumeric = rows.every(r => r[i] === '' || r[i] === null || !isNaN(Number(r[i])));
        return isNumeric ? i : -1;
    }).filter(i => i !== -1);

    rows = rows.map(row => 
        row.map((cell, i) => 
            numericColumns.includes(i) && cell !== '' && cell !== null ? Number(cell) : cell
        )
    );

    return { name: file.name, headers, rows };
}

function removeDuplicates(rows: (string | number)[][]): (string | number)[][] {
    const seen = new Set<string>();
    return rows.filter(row => {
        const rowString = JSON.stringify(row);
        if (seen.has(rowString)) {
            return false;
        }
        seen.add(rowString);
        return true;
    });
}

function imputeMissing(rows: (string | number)[][], headers: string[], column: string, method: 'mean' | 'median' | 'mode') {
    const colIndex = headers.indexOf(column);
    if (colIndex === -1) return rows; // Column not found

    let imputationValue: string | number;

    // For mean/median, we only consider numeric values
    const numericValues = rows.map(r => r[colIndex]).filter(v => v !== null && v !== '' && !isNaN(Number(v))) as number[];

    if (method === 'mean') {
        if (numericValues.length === 0) return rows; // Can't calculate mean without numbers
        imputationValue = numericValues.reduce((a, b) => a + b, 0) / numericValues.length;
    } else if (method === 'median') {
        if (numericValues.length === 0) return rows; // Can't calculate median without numbers
        const sorted = [...numericValues].sort((a, b) => a - b);
        const mid = Math.floor(sorted.length / 2);
        imputationValue = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    } else { // mode
        const counts = new Map<string | number, number>();
        rows.forEach(r => {
            const val = r[colIndex];
            if (val !== null && val !== '') { // Consider all non-empty values for mode
                counts.set(val, (counts.get(val) || 0) + 1);
            }
        });

        if (counts.size === 0) return rows; // If all values are missing, can't determine mode

        // Find the value with the highest count
        let mode: string | number = '';
        let maxCount = 0;
        for (const [val, count] of counts.entries()) {
            if (count > maxCount) {
                maxCount = count;
                mode = val;
            }
        }
        imputationValue = mode;
    }

    // Impute the missing values
    return rows.map(row => {
        if (row[colIndex] === null || row[colIndex] === '') {
            const newRow = [...row];
            newRow[colIndex] = imputationValue;
            return newRow;
        }
        return row;
    });
}

function handleOutliers(rows: (string | number)[][], headers: string[], column: string, method: 'remove' | 'cap-iqr') {
    const colIndex = headers.indexOf(column);
    if (colIndex === -1) return rows;

    const values = rows.map(r => r[colIndex]).filter(v => typeof v === 'number') as number[];
    if (values.length < 4) return rows; // Not enough data to calculate quartiles reliably

    const sorted = [...values].sort((a, b) => a - b);
    const q1 = sorted[Math.floor(sorted.length / 4)];
    const q3 = sorted[Math.floor(sorted.length * 3 / 4)];
    const iqr = q3 - q1;
    const lowerBound = q1 - 1.5 * iqr;
    const upperBound = q3 + 1.5 * iqr;

    if (method === 'remove') {
        return rows.filter(row => {
            const val = row[colIndex];
            if (typeof val !== 'number') return true; // Keep rows with non-numeric data
            return val >= lowerBound && val <= upperBound;
        });
    } else { // cap-iqr
        return rows.map(row => {
            const val = row[colIndex];
            if (typeof val !== 'number') return row; // Don't change non-numeric data

            const newRow = [...row];
            if (val < lowerBound) {
                newRow[colIndex] = lowerBound;
            } else if (val > upperBound) {
                newRow[colIndex] = upperBound;
            }
            return newRow;
        });
    }
}


// --- Main POST Handler ---

export async function POST(req: NextRequest) {
    try {
        const formData = await req.formData();
        const file = formData.get("file") as File;
        const actionsJSON = formData.get("actions") as string;

        if (!file || !actionsJSON) {
            return NextResponse.json({ error: "Missing file or cleaning actions" }, { status: 400 });
        }

        let { name, headers, rows } = await parseFile(file);
        const actions = JSON.parse(actionsJSON) as CleaningAction[];

        // Process actions
        for (const action of actions) {
            switch (action.type) {
                case 'remove-duplicates':
                    rows = removeDuplicates(rows);
                    break;
                case 'impute-missing':
                    rows = imputeMissing(rows, headers, action.column, action.method);
                    break;
                case 'handle-outliers':
                    rows = handleOutliers(rows, headers, action.column, action.method);
                    break;
            }
        }

        // Convert back to CSV string
        const cleanedCsv = Papa.unparse({ fields: headers, data: rows });

        return new NextResponse(cleanedCsv, {
            status: 200,
            headers: {
                'Content-Type': 'text/csv',
                'Content-Disposition': `attachment; filename="cleaned_${name}"`,
            },
        });

    } catch (err: unknown) {
        const errorMessage = err instanceof Error ? err.message : String(err);
        console.error("Cleaning API Error:", err);
        return NextResponse.json({ error: errorMessage }, { status: 500 });
    }
}
