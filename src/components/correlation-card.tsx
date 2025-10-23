import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";

type CorrelationCardProps = {
  correlations: {
    pearson: Array<{
      columns: [string, string];
      correlation: number;
      type: 'pearson' | 'spearman';
    }>;
    matrix: number[][];
    columnOrder: string[];
  };
};

function HeatmapCell({ value }: { value: number }) {
  // Color scale from red (negative) through white (0) to green (positive)
  const getColor = (correlation: number) => {
    const absCorr = Math.abs(correlation);
    if (correlation > 0) {
      return `rgba(34, 197, 94, ${absCorr})`; // green-500 with opacity
    }
    return `rgba(239, 68, 68, ${absCorr})`; // red-500 with opacity
  };

  return (
    <div
      className="w-6 h-6 flex items-center justify-center text-xs"
      style={{
        backgroundColor: getColor(value),
        color: Math.abs(value) > 0.5 ? 'white' : 'black'
      }}
    >
      {value.toFixed(2)}
    </div>
  );
}

export function CorrelationCard({ correlations }: CorrelationCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Korrelationsanalyse</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          {/* High correlation pairs */}
          <div>
            <h4 className="text-sm font-medium mb-2">Starke Korrelationen (|r| {'>'} 0.8):</h4>
            {correlations.pearson.length > 0 ? (
              <ScrollArea className="h-[200px]">
                <div className="space-y-2">
                  {correlations.pearson.map(({ columns: [col1, col2], correlation }, i) => (
                    <div key={i} className="text-sm flex justify-between items-center">
                      <span>
                        {col1} ↔ {col2}
                      </span>
                      <span className={correlation > 0 ? 'text-green-600' : 'text-red-600'}>
                        r = {correlation.toFixed(3)}
                      </span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <p className="text-sm text-gray-500">Keine starken Korrelationen gefunden</p>
            )}
          </div>

          {/* Correlation matrix */}
          <div>
            <h4 className="text-sm font-medium mb-2">Korrelationsmatrix:</h4>
            <ScrollArea className="h-[400px]">
              <div className="inline-block">
                {/* Column headers */}
                <div className="flex ml-24">
                  {correlations.columnOrder.map((col, i) => (
                    <div
                      key={i}
                      className="w-6 h-24 flex items-center justify-center"
                      style={{ writingMode: 'vertical-rl' }}
                    >
                      <span className="text-xs truncate max-w-24">{col}</span>
                    </div>
                  ))}
                </div>

                {/* Matrix rows */}
                {correlations.matrix.map((row, i) => (
                  <div key={i} className="flex items-center">
                    <div className="w-24 truncate text-xs pr-2">
                      {correlations.columnOrder[i]}
                    </div>
                    {row.map((value, j) => (
                      <HeatmapCell key={j} value={value} />
                    ))}
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}