import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer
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
  // Format number for axis
  const formatNumber = (num: number) => {
    if (Math.abs(num) >= 1000000) {
      return (num / 1000000).toFixed(1) + 'M';
    }
    if (Math.abs(num) >= 1000) {
      return (num / 1000).toFixed(1) + 'K';
    }
    return num.toFixed(1);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[600px]">
          <div className="space-y-8">
            {Object.entries(columnStats).map(([colName, stats]) => (
              <div key={colName} className="space-y-4">
                <div className="flex justify-between items-baseline">
                  <h3 className="font-medium">{colName}</h3>
                  <span className="text-sm text-gray-500">
                    {stats.distinct} eindeutige Werte
                  </span>
                </div>

                {/* Show histogram for numeric columns with histogram data */}
                {stats.histogram && (
                  <div className="h-[200px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={stats.histogram}>
                        <XAxis 
                          dataKey="bin" 
                          tickFormatter={formatNumber}
                          fontSize={12}
                        />
                        <YAxis 
                          tickFormatter={formatNumber}
                          fontSize={12}
                        />
                        <Tooltip 
                          formatter={(value: number) => [value, 'Anzahl']}
                          labelFormatter={(label) => `Wert: ${formatNumber(label)}`}
                        />
                        <Bar dataKey="count" fill="#22c55e" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                {/* Show top values */}
                <div>
                  <h4 className="text-sm font-medium mb-2">Häufigste Werte:</h4>
                  <div className="grid grid-cols-1 gap-2">
                    {stats.topValues.map(({ value, count }, i) => (
                      <div key={i} className="flex justify-between text-sm">
                        <span className="truncate flex-1 mr-4">{value}</span>
                        <span className="text-gray-500 whitespace-nowrap">
                          {count}× ({((count / stats.distinct) * 100).toFixed(1)}%)
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}