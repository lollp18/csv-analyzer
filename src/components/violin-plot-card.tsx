import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import dynamic from 'next/dynamic';

const Plot = dynamic(() => import('react-plotly.js'), { 
    ssr: false, 
    loading: () => <div className="h-[400px] w-full flex items-center justify-center"><p>Loading chart...</p></div> 
});

export default function ViolinPlotCard({ numericColumns, sampleRows }: { numericColumns: string[], sampleRows: any[] }) {
  const [selectedColumn, setSelectedColumn] = useState<string | undefined>(numericColumns?.[0]);

  useEffect(() => {
    if (!selectedColumn && numericColumns?.length > 0) {
      setSelectedColumn(numericColumns[0]);
    }
     if (selectedColumn && !numericColumns.includes(selectedColumn)) {
        setSelectedColumn(numericColumns?.[0]);
    }
  }, [numericColumns, selectedColumn]);

  if (!numericColumns || numericColumns.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Violin Plot</CardTitle>
        </CardHeader>
        <CardContent>
          <p>No numeric columns available for violin plot.</p>
        </CardContent>
      </Card>
    );
  }

  const columnIndex = selectedColumn ? numericColumns.indexOf(selectedColumn) : -1;

  const plotData = (selectedColumn && columnIndex !== -1) ? [{
    y: sampleRows.map(r => r[columnIndex]).filter(v => v !== null && v !== undefined).map(Number),
    type: 'violin' as const,
    box: {
        visible: true
    },
    meanline: {
        visible: true
    },
    name: selectedColumn,
    marker: {
      color: '#8884d8'
    }
  }] : [];

  return (
    <Card>
      <CardHeader>
        <CardTitle>Violin Plot</CardTitle>
        <CardDescription>Distribution and probability density of numeric columns.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="mb-4">
            <label className="text-sm font-medium">Select Column</label>
            <Select value={selectedColumn} onValueChange={(value) => setSelectedColumn(value)}>
                <SelectTrigger><SelectValue placeholder="Select a column" /></SelectTrigger>
                <SelectContent>
                {numericColumns.map(col => (
                    <SelectItem key={col} value={col}>{col}</SelectItem>
                ))}
                </SelectContent>
            </Select>
        </div>
        {selectedColumn && 
            <Plot
              data={plotData}
              layout={{
                title: `Violin Plot for ${selectedColumn}`,
                yaxis: { title: selectedColumn },
                autosize: true
              }}
              className="w-full"
            />
        }
      </CardContent>
    </Card>
  );
}
