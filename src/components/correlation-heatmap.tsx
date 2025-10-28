
"use client";

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";

interface CorrelationHeatmapProps {
  matrix: number[][];
  columnOrder: string[];
}

const getColor = (value: number): string => {
  if (value > 0) {
    const intensity = Math.round(255 * Math.min(value, 1));
    return `rgb(255, ${255 - intensity}, ${255 - intensity})`; // Red for positive
  } else {
    const intensity = Math.round(255 * Math.min(Math.abs(value), 1));
    return `rgb(${255 - intensity}, ${255 - intensity}, 255)`; // Blue for negative
  }
};

export function CorrelationHeatmap({ matrix, columnOrder }: CorrelationHeatmapProps) {
  if (!matrix || matrix.length === 0) {
    return null; // Don't render if there's no data
  }

  const size = 50;
  const margin = 60;
  const width = size * columnOrder.length + margin;
  const height = size * columnOrder.length + margin;

  return (
    <Card>
        <CardHeader>
            <CardTitle>Correlation Matrix</CardTitle>
            <CardDescription>
                Visual representation of the correlation between numeric columns. Red indicates a positive correlation, blue a negative one.
            </CardDescription>
        </CardHeader>
        <CardContent className="flex justify-center items-center">
             <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
                {/* Y-axis labels */}
                {columnOrder.map((label, i) => (
                    <text 
                        key={`y-label-${i}`} 
                        x={margin - 10} 
                        y={i * size + size / 2 + margin} 
                        textAnchor="end" 
                        alignmentBaseline="middle"
                        fontSize="12"
                    >
                        {label}
                    </text>
                ))}
                 {/* X-axis labels */}
                {columnOrder.map((label, i) => (
                    <text 
                        key={`x-label-${i}`} 
                        x={i * size + size / 2 + margin} 
                        y={margin - 10} 
                        textAnchor="middle"
                        alignmentBaseline="middle"
                        fontSize="12"
                    >
                        {label}
                    </text>
                ))}

                {matrix.map((row, i) =>
                    row.map((value, j) => (
                    <g key={`${i}-${j}`}>
                        <rect
                            x={j * size + margin}
                            y={i * size + margin}
                            width={size}
                            height={size}
                            fill={getColor(value)}
                            stroke="#fff"
                            strokeWidth="1"
                        />
                         <text 
                            x={j * size + size / 2 + margin}
                            y={i * size + size / 2 + margin}
                            textAnchor="middle"
                            alignmentBaseline="middle"
                            fill="#000" // Black text for contrast
                            fontSize="12"
                        >
                            {value.toFixed(2)}
                        </text>
                    </g>
                    ))
                )}
            </svg>
        </CardContent>
    </Card>
  );
}
