"use client";

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableRow } from "@/components/ui/table";

// A simple SVG bar chart component for reuse
const BarChart = ({ data, title }: { data: { label: string, value: number }[], title: string }) => {
    if (!data || data.length === 0) return (
        <div className="text-center text-gray-500 p-4">{`No data for ${title}`}</div>
    );

    const maxValue = Math.max(...data.map(d => d.value));
    const chartHeight = 200;
    const barWidth = 30;
    const gap = 10;
    const y_axis_width = 50;
    const width = Math.min(data.length * (barWidth + gap), 400); // Max width

    return (
        <div>
            <h5 className="font-semibold text-center mb-2">{title}</h5>
            <svg width={width + y_axis_width} height={chartHeight + 40} viewBox={`0 0 ${width + y_axis_width} ${chartHeight + 40}`}>
                {/* Y-axis Lines and Labels */}
                {[0, 0.5, 1].map(multiple => (
                     <g key={multiple}>
                        <text x={y_axis_width - 10} y={chartHeight - (chartHeight * multiple) + 5} textAnchor="end" fontSize="12">{Math.round(maxValue * multiple)}</text>
                        <line x1={y_axis_width} y1={chartHeight - (chartHeight * multiple)} x2={width + y_axis_width} y2={chartHeight - (chartHeight * multiple)} stroke={multiple === 0 ? "#666" : "#e0e0e0"} />
                    </g>
                ))}

                {/* Bars and X-axis Labels */}
                {data.slice(0, Math.floor(400 / (barWidth + gap))).map((d, i) => { // Render only visible bars
                    const barHeight = maxValue > 0 ? (d.value / maxValue) * chartHeight : 0;
                    return (
                        <g key={i}>
                            <rect
                                x={i * (barWidth + gap) + y_axis_width}
                                y={chartHeight - barHeight}
                                width={barWidth}
                                height={barHeight}
                                fill="rgb(59 130 246)"
                            />
                             <text
                                x={i * (barWidth + gap) + barWidth / 2 + y_axis_width}
                                y={chartHeight + 15}
                                textAnchor="middle"
                                fontSize="10"
                            >
                                {String(d.label).length > 8 ? String(d.label).substring(0,5) + '...' : d.label}
                            </text>
                             <text
                                x={i * (barWidth + gap) + barWidth / 2 + y_axis_width}
                                y={chartHeight - barHeight - 5}
                                textAnchor="middle"
                                fontSize="10"
                                fill="#333"
                            >
                                {d.value}
                            </text>
                        </g>
                    );
                })}
            </svg>
        </div>
    );
};


export function ColumnDetailCard({ columnName, columnStats, columnType }: { columnName: string, columnStats: any, columnType: string }) {
    const isNumeric = columnType === 'number';

    const summaryStats = isNumeric ? [
        { label: 'Mean', value: columnStats.mean.toFixed(2) },
        { label: 'Median', value: columnStats.median.toFixed(2) },
        { label: 'Min', value: columnStats.min.toFixed(2) },
        { label: 'Max', value: columnStats.max.toFixed(2) },
        { label: 'Std. Dev.', value: columnStats.stddev?.toFixed(2) ?? 'N/A' },
        { label: 'Q1', value: columnStats.q1.toFixed(2) },
        { label: 'Q3', value: columnStats.q3.toFixed(2) },
    ] : [
        { label: 'Avg. Length', value: columnStats.textStats?.avgLength.toFixed(2) },
        { label: 'Avg. Words', value: columnStats.textStats?.avgWords.toFixed(2) },
        { label: 'Sentiment', value: `${columnStats.textStats?.sentiment.label} (${columnStats.textStats?.sentiment.score.toFixed(2)})`},
    ];
    
    const histogramData = columnStats.histogram?.map((h: any) => ({ label: h.bin.toFixed(1), value: h.count })) || [];
    const topValuesData = columnStats.topValues?.map((tv: any) => ({ label: String(tv.value), value: tv.count })) || [];


    return (
        <Card className="mt-6 w-full bg-white shadow-md animate-fade-in">
            <CardHeader>
                <CardTitle>Detailed View: {columnName}</CardTitle>
                <CardDescription>A closer look at the distribution and key statistics of this column.</CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 bg-gray-50/50 rounded-lg overflow-x-auto">
                   {isNumeric ? (
                       <BarChart data={histogramData} title="Value Distribution (Histogram)" />
                   ) : (
                       <BarChart data={topValuesData} title="Top Values (Frequency)" />
                   )}
                </div>
                <div className="p-4">
                     <h4 className="font-semibold mb-2">Summary Statistics</h4>
                     <Table>
                        <TableBody>
                            {summaryStats.map(stat => (
                                <TableRow key={stat.label}>
                                    <TableCell className="font-medium">{stat.label}</TableCell>
                                    <TableCell>{stat.value}</TableCell>
                                </TableRow>
                            ))}
                             <TableRow>
                                <TableCell className="font-medium">Distinct Values</TableCell>
                                <TableCell>{columnStats.distinct}</TableCell>
                            </TableRow>
                        </TableBody>
                     </Table>
                </div>
            </CardContent>
        </Card>
    );
}