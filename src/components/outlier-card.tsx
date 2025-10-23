import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";

type OutlierCardProps = {
  title: string;
  outliers: Array<{
    column: string;
    outliers: Array<{
      rowIndex: number;
      value: number;
      zscore: number;
      isIQROutlier: boolean;
    }>;
    stats: {
      mean: number;
      stdDev: number;
      q1: number;
      q3: number;
      iqr: number;
      totalOutliers: number;
    };
  }>;
};

export function OutlierCard({ title, outliers }: OutlierCardProps) {
  const handleDownload = (column: string, outliers: OutlierCardProps["outliers"][0]["outliers"]) => {
    const csv = [
      "Row,Value,Z-Score,IQR_Outlier",
      ...outliers.map(o => 
        `${o.rowIndex + 1},${o.value},${o.zscore.toFixed(2)},${o.isIQROutlier ? "Yes" : "No"}`
      )
    ].join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `outliers_${column}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[500px]">
          <div className="space-y-6">
            {outliers.map(({ column, outliers, stats }) => (
              <div key={column} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-medium">{column}</h3>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => handleDownload(column, outliers)}
                  >
                    <Download className="w-4 h-4 mr-2" />
                    CSV
                  </Button>
                </div>

                {/* Column stats */}
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p>Mittelwert: {stats.mean.toFixed(2)}</p>
                    <p>Standardabweichung: {stats.stdDev.toFixed(2)}</p>
                  </div>
                  <div>
                    <p>Q1: {stats.q1.toFixed(2)}</p>
                    <p>Q3: {stats.q3.toFixed(2)}</p>
                    <p>IQR: {stats.iqr.toFixed(2)}</p>
                  </div>
                </div>

                {/* Outliers table */}
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-4 py-2 text-left">Zeile</th>
                        <th className="px-4 py-2 text-left">Wert</th>
                        <th className="px-4 py-2 text-left">Z-Score</th>
                        <th className="px-4 py-2 text-left">IQR</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {outliers.map((o, i) => (
                        <tr key={i} className="hover:bg-gray-50">
                          <td className="px-4 py-2">{o.rowIndex + 1}</td>
                          <td className="px-4 py-2">{o.value.toFixed(2)}</td>
                          <td className="px-4 py-2" title="Standardabweichungen vom Mittelwert">
                            {o.zscore.toFixed(2)}σ
                          </td>
                          <td className="px-4 py-2">
                            {o.isIQROutlier ? "✓" : ""}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}