import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

type StatisticsCardProps = {
  title: string;
  stats: Record<string, { min: number; max: number; mean: number }>;
};

export function StatisticsCard({ title, stats }: StatisticsCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg text-primary">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="max-h-[500px]">
          <div className="w-full">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b">
                  <th className="py-2 px-3 text-left font-medium">Spalte</th>
                  <th className="py-2 px-3 text-right font-medium">Minimum</th>
                  <th className="py-2 px-3 text-right font-medium">Maximum</th>
                  <th className="py-2 px-3 text-right font-medium">Durchschnitt</th>
                  <th className="py-2 px-3 text-right font-medium">Spanne</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {Object.entries(stats).map(([col, data]) => {
                  const range = data.max - data.min;
                  return (
                    <tr key={col} className="hover:bg-gray-50">
                      <td className="py-2 px-3 font-medium">{col}</td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {data.min.toLocaleString("de-DE", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {data.max.toLocaleString("de-DE", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {data.mean.toLocaleString("de-DE", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {range.toLocaleString("de-DE", {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}