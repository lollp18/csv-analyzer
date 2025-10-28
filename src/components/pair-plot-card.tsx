import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import dynamic from 'next/dynamic';

const Plot = dynamic(() => import('react-plotly.js'), { 
    ssr: false, 
    loading: () => <div className="h-[400px] w-full flex items-center justify-center"><p>Loading chart...</p></div> 
});

export default function PairPlotCard({ numericColumns, sampleRows }: { numericColumns: string[], sampleRows: any[] }) {
  if (!numericColumns || numericColumns.length < 2) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Pair Plot</CardTitle>
        </CardHeader>
        <CardContent>
          <p>Not enough numeric columns available for a pair plot. A minimum of two is required.</p>
        </CardContent>
      </Card>
    );
  }

  const plotData = [{
    type: 'splom' as const,
    dimensions: numericColumns.map(col => ({
      label: col,
      values: sampleRows.map(r => r[numericColumns.indexOf(col)]).filter(v => v !== null && v !== undefined).map(Number),
    })),
    diagonal: {
      visible: false
    },
    marker: {
      color: '#8884d8',
      size: 5,
      line: {
        color: 'white',
        width: 0.5
      }
    }
  }];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Pair Plot</CardTitle>
        <CardDescription>Scatterplot matrix of all numeric columns to spot relationships.</CardDescription>
      </CardHeader>
      <CardContent>
        <Plot
          data={plotData}
          layout={{
            title: 'Pair Plot of Numeric Columns',
            autosize: true,
          }}
          className="w-full"
        />
      </CardContent>
    </Card>
  );
}
