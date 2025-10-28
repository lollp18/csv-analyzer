import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import Papa from 'papaparse';
import * as XLSX from 'xlsx';

type PreviewData = {
  headers: string[];
  rows: string[][];
  totalRows: number;
  fileType: 'csv' | 'excel';
  isValid: boolean;
  issues: string[];
};

export function FilePreview({
  file,
  maxPreviewRows = 50
}: {
  file: File | null;
  maxPreviewRows?: number;
}) {
  const [previewData, setPreviewData] = React.useState<PreviewData | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!file) {
      setPreviewData(null);
      setError(null);
      return;
    }

    const preview = async () => {
      setLoading(true);
      setError(null);

      try {
        const fileType = file.name.toLowerCase().endsWith('.csv') ? 'csv' : 'excel';
        const buffer = await file.arrayBuffer();
        let headers: string[] = [];
        let rows: string[][] = [];
        let totalRows = 0;
        const issues: string[] = [];

        if (fileType === 'csv') {
          // Parse CSV
          const text = new TextDecoder().decode(buffer);
          const result = Papa.parse(text, {
            preview: maxPreviewRows + 1, // +1 for headers
            skipEmptyLines: true,
          });

          if (result.errors.length > 0) {
            issues.push(
              ...result.errors.map(err => 
                `Zeile ${err.row + 1}: ${err.message || 'Unbekannter Fehler'}`
              )
            );
          }

          [headers, ...rows] = result.data;
          totalRows = result.data.length - 1;
        } else {
          // Parse Excel
          try {
            const workbook = XLSX.read(buffer, { type: 'array' });
            const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
            
            if (!firstSheet) {
              throw new Error('Keine Arbeitsblätter in der Excel-Datei gefunden');
            }

            const data = XLSX.utils.sheet_to_json(firstSheet, { header: 1 });
            [headers, ...rows] = data as string[][];
            totalRows = data.length - 1;

            // Validate Excel structure
            if (!headers || headers.length === 0) {
              issues.push('Keine Spaltenüberschriften gefunden');
            }
          } catch (e) {
            throw new Error(`Excel-Datei konnte nicht gelesen werden: ${e instanceof Error ? e.message : String(e)}`);
          }
        }

        // Validate structure
        if (!headers || headers.length === 0) {
          issues.push('Keine gültigen Spaltenüberschriften gefunden');
        }

        // Check for duplicate headers
        const duplicateHeaders = headers.filter(
          (h, i) => headers.indexOf(h) !== i
        );
        if (duplicateHeaders.length > 0) {
          issues.push(`Doppelte Spaltenüberschriften gefunden: ${duplicateHeaders.join(', ')}`);
        }

        // Check for empty headers
        const emptyHeaders = headers.filter(h => !h || h.trim() === '');
        if (emptyHeaders.length > 0) {
          issues.push(`Leere Spaltenüberschriften gefunden (${emptyHeaders.length}x)`);
        }

        // Sample first few rows for consistency
        const rowLengths = rows.slice(0, maxPreviewRows).map(r => r.length);
        const inconsistentRows = rowLengths.filter(len => len !== headers.length);
        if (inconsistentRows.length > 0) {
          issues.push(`${inconsistentRows.length} Zeilen haben eine abweichende Spaltenanzahl`);
        }

        setPreviewData({
          headers,
          rows: rows.slice(0, maxPreviewRows),
          totalRows,
          fileType,
          isValid: issues.length === 0,
          issues
        });
      } catch (e) {
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        setLoading(false);
      }
    };

    preview();
  }, [file, maxPreviewRows]);

  if (!file) return null;
  if (loading) return <div className="text-sm text-gray-500">Lade Vorschau...</div>;
  if (error) return <div className="text-sm text-red-500">Fehler: {error}</div>;
  if (!previewData) return null;

  return (
    <Card className="mt-2">
      <CardHeader>
        <CardTitle className="text-sm font-medium">
          <span className={previewData.isValid ? 'text-green-600' : 'text-amber-600'}>
            {previewData.isValid ? '✓' : '⚠'} Dateivorschau
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-3">
          {/* File Info */}
          <div className="text-xs text-gray-500">
            {previewData.totalRows} Zeilen • {previewData.headers.length} Spalten
          </div>

          {/* Issues */}
          {previewData.issues.length > 0 && (
            <div className="text-xs text-amber-600 space-y-1">
              {previewData.issues.map((issue, i) => (
                <div key={i}>⚠ {issue}</div>
              ))}
            </div>
          )}

          {/* Headers */}
          <div className="text-xs">
            <div className="font-medium mb-1">Spalten:</div>
            <div className="flex flex-wrap gap-1">
              {previewData.headers.map((header, i) => (
                <span
                  key={i}
                  className={`inline-block px-2 py-1 rounded-md ${
                    header && header.trim()
                      ? 'bg-gray-100'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {header || '(Leer)'}
                </span>
              ))}
            </div>
          </div>

          {/* Preview Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="bg-gray-50">
                  <th className="px-2 py-1 font-medium text-left">#</th>
                  {previewData.headers.map((h, i) => (
                    <th key={i} className="px-2 py-1 font-medium text-left">
                      {h || '(Leer)'}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y">
                {previewData.rows.map((row, i) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className="px-2 py-1 text-gray-500">{i + 1}</td>
                    {row.map((cell, j) => (
                      <td key={j} className="px-2 py-1 truncate max-w-xs">
                        {cell || <span className="text-gray-400">(Leer)</span>}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {previewData.totalRows > maxPreviewRows && (
            <div className="text-xs text-gray-500 mt-2">
              + {previewData.totalRows - maxPreviewRows} weitere Zeilen
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}