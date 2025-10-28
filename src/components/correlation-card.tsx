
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
  onCellClick: (xCol: string, yCol: string) => void;
};

function HeatmapCell({ value, xCol, yCol, onClick }: { value: number, xCol: string, yCol: string, onClick: (x:string, y:string) => void }) {
  const getColor = (correlation: number) => {
    const absCorr = Math.abs(correlation);
    if (correlation > 0) return `rgba(34, 197, 94, ${absCorr})`;
    return `rgba(239, 68, 68, ${absCorr})`; 
  };

  return (
    <div
      className="w-8 h-8 flex items-center justify-center text-xs cursor-pointer hover:ring-2 hover:ring-blue-500 z-10"
      style={{
        backgroundColor: getColor(value),
        color: Math.abs(value) > 0.5 ? 'white' : 'black'
      }}
      onClick={() => onClick(xCol, yCol)}
      title={`Korrelation zwischen ${xCol} & ${yCol}: ${value.toFixed(3)}`}
    >
      {value.toFixed(1)}
    </div>
  );
}

export function CorrelationCard({ correlations, onCellClick }: CorrelationCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">Korrelationsanalyse</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          <div>
            <h4 className="text-sm font-medium mb-2">Starke Korrelationen (|r| &gt; 0.7)</h4>
            <p className="text-xs text-gray-500 mb-2">Klicken Sie auf ein Paar, um das Streudiagramm anzuzeigen.</p>
            {correlations.pearson.length > 0 ? (
              <ScrollArea className="h-[200px]">
                <div className="space-y-2 pr-4">
                  {correlations.pearson.map(({ columns: [col1, col2], correlation }, i) => (
                    <div 
                      key={i} 
                      className="text-sm flex justify-between items-center p-2 rounded-md hover:bg-gray-100 cursor-pointer"
                      onClick={() => onCellClick(col1, col2)}
                    >
                      <span>{col1} ↔ {col2}</span>
                      <span className={correlation > 0 ? 'text-green-600' : 'text-red-600'}>
                        r = {correlation.toFixed(3)}
                      </span>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            ) : (
              <p className="text-sm text-gray-500">Keine starken Korrelationen gefunden.</p>
            )}
          </div>

          <div>
            <h4 className="text-sm font-medium mb-2">Korrelationsmatrix</h4>
            <p className="text-xs text-gray-500 mb-2">Klicken Sie auf eine Zelle für ein Streudiagramm.</p>
            <ScrollArea className="h-[450px]">
              <div className="relative" style={{ minWidth: `${correlations.columnOrder.length * 2}rem`}}>
                <div className="flex sticky top-0 bg-white z-20 pl-24">
                  {correlations.columnOrder.map((col, i) => (
                    <div
                      key={i}
                      className="w-8 h-24 flex items-end justify-center group"
                    >
                      <span className="-rotate-90 origin-bottom-left whitespace-nowrap text-xs group-hover:font-bold">{col}</span>
                    </div>
                  ))}
                </div>

                {correlations.matrix.map((row, i) => (
                  <div key={i} className="flex items-center">
                    <div className="w-24 sticky left-0 bg-white truncate text-xs pr-2 text-right font-medium group-hover:font-bold">{correlations.columnOrder[i]}</div>
                    {row.map((value, j) => (
                      <HeatmapCell 
                        key={j} 
                        value={value} 
                        xCol={correlations.columnOrder[i]}
                        yCol={correlations.columnOrder[j]}
                        onClick={onCellClick}
                      />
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