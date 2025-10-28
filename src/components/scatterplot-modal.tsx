
"use client";

import { ScatterChart, Scatter, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend } from 'recharts';

interface ScatterPlotModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: any[];
  xCol: string;
  yCol: string;
}

export function ScatterPlotModal({ isOpen, onClose, data, xCol, yCol }: ScatterPlotModalProps) {
  if (!isOpen) return null;

  const plotData = data.map(row => ({
    x: parseFloat(row[xCol]),
    y: parseFloat(row[yCol]),
  })).filter(p => !isNaN(p.x) && !isNaN(p.y));

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 z-50 flex justify-center items-center" onClick={onClose}> 
      <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-3xl" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Streudiagramm: {yCol} vs. {xCol}</h2>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-800">&times;</button>
        </div>
        <div style={{ width: '100%', height: 400 }}>
            <ResponsiveContainer>
                <ScatterChart margin={{ top: 20, right: 20, bottom: 40, left: 40 }}>
                    <CartesianGrid />
                    <XAxis type="number" dataKey="x" name={xCol} label={{ value: xCol, position: 'insideBottom', offset: -20 }} />
                    <YAxis type="number" dataKey="y" name={yCol} label={{ value: yCol, angle: -90, position: 'insideLeft' }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(value, name) => [value, name === 'x' ? xCol : yCol]} />
                    <Legend verticalAlign="top" height={36}/>
                    <Scatter name="Datenpunkte" data={plotData} fill="#3b82f6" />
                </ScatterChart>
            </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
