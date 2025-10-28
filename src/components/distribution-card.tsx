
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts";

type DistributionCardProps = {
  title: string;
  columnStats: Record<string, {
    distinct: number;
    topValues: { value: string; count: number }[];
    histogram?: { bin: number; count: number }[];
  }>;
};

export function DistributionCard({ title, columnStats }: DistributionCardProps) {
  const formatNumber = (num: number) => {
    if (Math.abs(num) >= 1e6) return (num / 1e6).toFixed(1) + 'M';
    if (Math.abs(num) >= 1e3) return (num / 1e3).toFixed(1) + 'K';
    return num.toFixed(0);
  };

  const truncateText = (text: string, maxLength: number = 20) => {
      return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[600px] pr-4">
          <div className="space-y-10">
            {Object.entries(columnStats).map(([colName, stats]) => (
              <div key={colName}>
                 <div className="flex justify-between items-baseline mb-2">
                  <h3 className="font-medium truncate" title={colName}>{colName}</h3>
                  <span className="text-sm text-gray-500 whitespace-nowrap">
                    {stats.distinct} Eindeutige Werte
                  </span>
                </div>

                {stats.histogram ? (
                  // Histogram for NUMERIC data
                  <div className="h-[250px]">
                     <h4 className="text-sm font-medium mb-2">Werteverteilung</h4>
                     <ResponsiveContainer width="100%" height="100%">
                       <BarChart data={stats.histogram} margin={{ top: 5, right: 20, left: -10, bottom: 20 }}>
                         <XAxis 
                           dataKey="bin" 
                           tickFormatter={formatNumber}
                           angle={-45}
                           textAnchor="end"
                           height={50}
                           fontSize={12}
                         />
                         <YAxis tickFormatter={formatNumber} fontSize={12} />
                         <Tooltip 
                           formatter={(value: number) => [value, 'Anzahl']}
                           labelFormatter={(label) => `Bereich: ${formatNumber(label)}`}
                         />
                         <Bar dataKey="count" fill="#22c55e" />
                       </BarChart>
                     </ResponsiveContainer>
                  </div>
                ) : (
                  // Bar chart for CATEGORICAL data (top values)
                  <div className="h-[250px]">
                      <h4 className="text-sm font-medium mb-2">Häufigste Werte</h4>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={stats.topValues} layout="vertical" margin={{ top: 5, right: 20, left: 60, bottom: 5 }}>
                            <XAxis type="number" tickFormatter={formatNumber} fontSize={12}/>
                            <YAxis 
                                type="category" 
                                dataKey="value"
                                tickFormatter={truncateText}
                                width={150}
                                fontSize={12}
                            />
                            <Tooltip 
                                formatter={(value: number) => [value, 'Anzahl']}
                                labelFormatter={(label) => `Wert: ${label}`}
                            />
                            <Bar dataKey="count" fill="#3b82f6" />
                        </BarChart>
                      </ResponsiveContainer>
                  </div>
                )}
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
