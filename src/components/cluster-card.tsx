import { useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import {
  ResponsiveContainer,
  ScatterChart,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  Scatter,
  ZAxis
} from "recharts";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CLUSTER_COLORS = [
  "#8884d8",
  "#82ca9d",
  "#ffc658",
  "#ff8042",
  "#00C49F",
  "#FFBB28",
  "#FF8042",
];

export default function ClusterCard({ analysis }: { analysis: any }) {
  if (!analysis?.clusterAnalysis) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Cluster Analysis</CardTitle>
        </CardHeader>
        <CardContent>
          <p>No cluster analysis data available. This requires at least two numeric columns and 3 data points.</p>
        </CardContent>
      </Card>
    );
  }

  const { k, points, columnOrder, centroids } = analysis.clusterAnalysis;
  const [xAxis, setXAxis] = useState(columnOrder[0]);
  const [yAxis, setYAxis] = useState(columnOrder[1]);

  const clusterData = Array.from({ length: k }, (_, i) => ({
    name: `Cluster ${i + 1}`,
    data: points.filter((p: any) => p.cluster === i),
  }));

  return (
    <Card>
      <CardHeader>
        <CardTitle>Cluster Analysis</CardTitle>
        <CardDescription>
          Data points grouped into {k} clusters based on their numeric properties.
          Each point is colored by its assigned cluster.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid md:grid-cols-4 gap-4 mb-6">
            <div className='col-span-1'>
                <label className="text-sm font-medium">X-Axis</label>
                <Select value={xAxis} onValueChange={setXAxis}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                    {columnOrder.map((col: string) => (
                        <SelectItem key={col} value={col}>{col}</SelectItem>
                    ))}
                    </SelectContent>
                </Select>
            </div>
            <div className='col-span-1'>
                <label className="text-sm font-medium">Y-Axis</label>
                <Select value={yAxis} onValueChange={setYAxis}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                    {columnOrder.map((col: string) => (
                         <SelectItem key={col} value={col}>{col}</SelectItem>
                    ))}
                    </SelectContent>
                </Select>
            </div>
        </div>

        <ResponsiveContainer width="100%" height={400}>
          <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
            <XAxis dataKey={xAxis} type="number" name={xAxis} />
            <YAxis dataKey={yAxis} type="number" name={yAxis} />
            <ZAxis type="number" range={[100, 101]} />
            <Tooltip cursor={{ strokeDasharray: "3 3" }} />
            <Legend />
            {clusterData.map((cluster, i) => (
              <Scatter
                key={cluster.name}
                name={cluster.name}
                data={cluster.data}
                fill={CLUSTER_COLORS[i % CLUSTER_COLORS.length]}
              />
            ))}
             <Scatter name="Centroids" data={centroids.map(c => ({[xAxis]: c[columnOrder.indexOf(xAxis)], [yAxis]: c[columnOrder.indexOf(yAxis)]}))} fill="#ff0000" shape="star" />
          </ScatterChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
