
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ComposedChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';

type BoxplotData = {
    name: string;
    boxPlot: [number, number, number, number, number]; // min, q1, median, q3, max
}

// Custom shape for the box plot
const BoxPlotShape = (props: any) => {
  const { x, y, width, height, payload } = props;
  const [min, q1, median, q3, max] = payload.boxPlot;

  const yToValue = (value: number) => {
      // This is a simplified linear scale. For a real scenario, you'd use the chart's scale.
      return y + (1 - (value - min) / (max - min)) * height;
  }

  const medianY = yToValue(median);
  const q1Y = yToValue(q1);
  const q3Y = yToValue(q3);

  return (
    <g>
      {/* Whiskers */}
      <line x1={x + width / 2} y1={yToValue(min)} x2={x + width / 2} y2={q1Y} stroke="#6b7280" />
      <line x1={x + width / 2} y1={q3Y} x2={x + width / 2} y2={yToValue(max)} stroke="#6b7280" />
      <line x1={x + width * 0.25} y1={yToValue(min)} x2={x + width * 0.75} y2={yToValue(min)} stroke="#6b7280" />
      <line x1={x + width * 0.25} y1={yToValue(max)} x2={x + width * 0.75} y2={yToValue(max)} stroke="#6b7280" />
      
      {/* Box */}
      <rect x={x} y={q3Y} width={width} height={q1Y - q3Y} fill="#3b82f6" stroke="#1d4ed8" />
      
      {/* Median Line */}
      <line x1={x} y1={medianY} x2={x + width} y2={medianY} stroke="#eff6ff" strokeWidth={2} />
    </g>
  );
};


type BoxplotCardProps = {
  title: string;
  stats: Record<string, { q1: number, q3: number, median: number, min: number, max: number }>;
  numericColumns: string[];
};

export function BoxplotCard({ title, stats, numericColumns }: BoxplotCardProps) {
  const boxplotData: BoxplotData[] = numericColumns.map(col => ({
    name: col,
    boxPlot: [
      stats[col].min,
      stats[col].q1,
      stats[col].median,
      stats[col].q3,
      stats[col].max,
    ]
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={400}>
          <ComposedChart data={boxplotData}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" angle={-45} textAnchor="end" height={70} interval={0} />
            <YAxis type="number" domain={['auto', 'auto']} />
            <Tooltip 
                formatter={(value, name, props) => {
                    const [min, q1, median, q3, max] = props.payload.boxPlot;
                    return [`Min: ${min}, Q1: ${q1}, Median: ${median}, Q3: ${q3}, Max: ${max}`, 'Verteilung'];
                }}
            />
            <Bar dataKey="boxPlot" shape={<BoxPlotShape />} fill="#3b82f6" />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
