import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";

type MissingDataCardProps = {
  title: string;
  completeness: number;
  rowsWithMostMissing: { rowIndex: number; missingCount: number }[];
  columnStats: Record<string, { missing: { count: number; percentage: number } }>;
};

export function MissingDataCard({ title, completeness, rowsWithMostMissing, columnStats }: MissingDataCardProps) {
  // Sort columns by missing percentage
  const sortedColumns = Object.entries(columnStats)
    .map(([name, stats]) => ({
      name,
      percentage: stats.missing.percentage,
      count: stats.missing.count
    }))
    .sort((a, b) => b.percentage - a.percentage);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg flex items-center justify-between">
          {title}
          <span className="text-sm font-normal">
            Gesamtvollständigkeit: {completeness.toFixed(1)}%
          </span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Columns with missing data */}
          <div>
            <h4 className="text-sm font-medium mb-2">Fehlende Werte pro Spalte:</h4>
            <div className="space-y-2">
              {sortedColumns.map(col => col.percentage > 0 && (
                <div key={col.name} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span>{col.name}</span>
                    <span className="text-gray-500">
                      {col.count} ({col.percentage.toFixed(1)}%)
                    </span>
                  </div>
                  <Progress value={100 - col.percentage} className="h-2" />
                </div>
              ))}
            </div>
          </div>

          {/* Rows with most missing values */}
          {rowsWithMostMissing.length > 0 && (
            <div>
              <h4 className="text-sm font-medium mb-2">Zeilen mit den meisten fehlenden Werten:</h4>
              <ul className="space-y-1 text-sm">
                {rowsWithMostMissing.map(({ rowIndex, missingCount }) => (
                  <li key={rowIndex} className="flex justify-between">
                    <span>Zeile {rowIndex + 1}</span>
                    <span className="text-gray-500">{missingCount} fehlend</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}