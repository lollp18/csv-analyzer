
"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { CorrelationHeatmap } from "@/components/correlation-heatmap";
import { ColumnDetailCard } from "@/components/column-detail-card";
import { Button } from "@/components/ui/button";

import { toast } from "sonner";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";

type SingleFileAnalysis = {
    name: string;
    rows: number;
    cols: number;
    duplicates: { count: number; percentage: number };
    stats: Record<string, any>;
    numericColumns: string[];
    correlations: {
        matrix: number[][];
        columnOrder: string[];
    };
    columnTypes: Record<string, string>;
};


export function FileAnalysisCard({ fileData }: { fileData: SingleFileAnalysis }) {
    const [selectedColumn, setSelectedColumn] = useState<string | null>(null);

    if (!fileData) return null;
    
    const { name, rows, cols, duplicates, stats, correlations, columnTypes } = fileData;

    const handleRowClick = (columnName: string) => {
        setSelectedColumn(prev => prev === columnName ? null : columnName);
    };

    

    return (
        <Card className="w-full">
            <CardHeader>
                <div>
                    <CardTitle>Analysis for: {name}</CardTitle>
                    <CardDescription>
                        A comprehensive overview of the uploaded file's structure and content.
                    </CardDescription>
                </div>
            </CardHeader>
            <CardContent>
                 <Tabs defaultValue="overview" className="w-full">
                    <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="overview">Overview & Stats</TabsTrigger>
                        <TabsTrigger value="correlations">Correlations</TabsTrigger>
                       
                    </TabsList>
                    <TabsContent value="overview" className="mt-4">
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6 text-center">
                            <div className="p-4 bg-gray-50 rounded-lg">
                                <p className="text-sm text-gray-500">Rows</p>
                                <p className="text-2xl font-bold">{rows}</p>
                            </div>
                            <div className="p-4 bg-gray-50 rounded-lg">
                                <p className="text-sm text-gray-500">Columns</p>
                                <p className="text-2xl font-bold">{cols}</p>
                            </div>
                            <div className="p-4 bg-gray-50 rounded-lg">
                                <p className="text-sm text-gray-500">Duplicates</p>
                                <p className="text-2xl font-bold">{duplicates.count}</p>
                            </div>
                            <div className="p-4 bg-gray-50 rounded-lg">
                                <p className="text-sm text-gray-500">Completeness</p>
                                <p className="text-2xl font-bold">{ (100 - (Object.values(stats).reduce((acc, s) => acc + s.missing.percentage, 0) / (cols || 1))).toFixed(1) }%</p>
                            </div>
                        </div>

                        <h4 className="text-lg font-semibold mb-2">Column Statistics</h4>
                        <p className="text-sm text-gray-500 mb-4">Click on a row to see detailed visualizations.</p>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Column</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Mean</TableHead>
                                    <TableHead>Median</TableHead>
                                    <TableHead>Std Dev</TableHead>
                                    <TableHead>Missing</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {Object.entries(stats).map(([col, s]) => (
                                    <TableRow key={col} onClick={() => handleRowClick(col)} className="cursor-pointer hover:bg-gray-50">
                                        <TableCell className="font-medium">{col}</TableCell>
                                        <TableCell><Badge variant="outline">{columnTypes[col]}</Badge></TableCell>
                                        <TableCell>{s.mean?.toFixed(2) ?? 'N/A'}</TableCell>
                                        <TableCell>{s.median?.toFixed(2) ?? 'N/A'}</TableCell>
                                        <TableCell>{s.stddev?.toFixed(2) ?? 'N/A'}</TableCell>
                                        <TableCell>{s.missing.count} ({s.missing.percentage.toFixed(1)}%)</TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>

                        {selectedColumn && stats[selectedColumn] && (
                            <ColumnDetailCard 
                                columnName={selectedColumn} 
                                columnStats={stats[selectedColumn]} 
                                columnType={columnTypes[selectedColumn]} 
                            />
                        )}
                    </TabsContent>
                    <TabsContent value="correlations">
                         {correlations && correlations.matrix && correlations.matrix.length > 0 ? (
                            <div className="mt-4">
                                <CorrelationHeatmap matrix={correlations.matrix} columnOrder={correlations.columnOrder} />
                            </div>
                        ) : (
                            <div className="text-center text-gray-500 p-8 mt-4">No numeric columns available for correlation analysis.</div>
                        )}
                    </TabsContent>
                   
                </Tabs>
            </CardContent>
        </Card>
    );
}
