
"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { AlertTriangle, CheckCircle, Zap, Download } from "lucide-react";
import { toast } from "sonner";


type FileAnalysis = {
    name: string;
    file: File;
    duplicates: { count: number; percentage: number };
    stats: Record<string, { missing: { count: number; percentage: number } }>;
    outliers: Array<{ column: string; stats: { totalOutliers: number } }>;
    numericColumns: string[];
}

type DataCleaningCardProps = {
  fileData: FileAnalysis;
  onCleaningDone?: (cleanedFile: File) => void;
}

type ImputeOptions = Record<string, 'mean' | 'median' | 'mode'>;
type OutlierOptions = Record<string, 'remove' | 'cap-iqr'>;


function SuggestionItem({ icon, title, description, actionText, onAction } : {
    icon: React.ReactNode;
    title: string;
    description: string;
    actionText?: string;
    onAction?: () => void;
}) {
    return (
        <div className="flex items-start space-x-4 p-4 rounded-lg bg-gray-50/50 border">
            <div className="flex-shrink-0">{icon}</div>
            <div className="flex-1">
                <h4 className="font-semibold">{title}</h4>
                <p className="text-sm text-gray-600">{description}</p>
            </div>
            {actionText && <Button variant="outline" size="sm" onClick={onAction}><Zap className="w-4 h-4 mr-2"/>{actionText}</Button>}
        </div>
    )
}

export function DataCleaningCard({ fileData, onCleaningDone }: DataCleaningCardProps) {
    const [isLoading, setIsLoading] = useState(false);
    const [isImputeModalOpen, setIsImputeModalOpen] = useState(false);
    const [isOutlierModalOpen, setIsOutlierModalOpen] = useState(false);
    const [imputeOptions, setImputeOptions] = useState<ImputeOptions>({});
    const [outlierOptions, setOutlierOptions] = useState<OutlierOptions>({});

    const missingValueCols = Object.entries(fileData.stats)
        .filter(([, s]) => s.missing.count > 0)
        .sort((a, b) => b[1].missing.percentage - a[1].missing.percentage);
        
    const outlierCols = fileData.outliers.filter(o => o.stats.totalOutliers > 0);

    const handleClean = async (actions: any[]) => {
        if (actions.length === 0) {
            toast.info("No cleaning actions selected.");
            return;
        }

        setIsLoading(true);
        const toastId = toast.loading("Cleaning data...", { description: `Applying ${actions.length} action(s).` });

        const formData = new FormData();
        formData.append("file", fileData.file);
        formData.append("actions", JSON.stringify(actions));

        try {
            const res = await fetch("/api/clean", { method: "POST", body: formData });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || `HTTP ${res.status}`);
            }

            const cleanedBlob = await res.blob();
            const cleanedFile = new File([cleanedBlob], `cleaned_${fileData.name}`, { type: 'text/csv' });

            toast.success("Data cleaned successfully!", {
                id: toastId,
                description: "Your cleaned file is ready for download.",
                action: {
                    label: "Download",
                    onClick: () => {
                         const url = URL.createObjectURL(cleanedFile);
                         const a = document.createElement('a');
                         a.href = url;
                         a.download = cleanedFile.name;
                         document.body.appendChild(a);
                         a.click();
                         document.body.removeChild(a);
                         URL.revokeObjectURL(url);
                    }
                }
            });

            onCleaningDone?.(cleanedFile);

        } catch (err) {
             toast.error("Cleaning failed", { id: toastId, description: err.message });
        } finally {
            setIsLoading(false);
        }
    };

    const handleImputeOptionsChange = (col: string, method: 'mean' | 'median' | 'mode') => {
        setImputeOptions(prev => ({ ...prev, [col]: method }));
    };
    
    const handleOutlierOptionChange = (col: string, method: 'remove' | 'cap-iqr') => {
        setOutlierOptions(prev => ({ ...prev, [col]: method }));
    };

    const handleOpenImputeModal = () => {
        const initialOptions: ImputeOptions = {};
        missingValueCols.forEach(([col]) => {
            initialOptions[col] = fileData.numericColumns.includes(col) ? 'mean' : 'mode';
        });
        setImputeOptions(initialOptions);
        setIsImputeModalOpen(true);
    };
    
    const handleOpenOutlierModal = () => {
        const initialOptions: OutlierOptions = {};
        outlierCols.forEach(({ column }) => {
            initialOptions[column] = 'cap-iqr'; // Default to capping
        });
        setOutlierOptions(initialOptions);
        setIsOutlierModalOpen(true);
    };

    const suggestions = [];

    if (fileData.duplicates.count > 0) {
        suggestions.push({
            id: 'duplicates',
            icon: <AlertTriangle className="text-orange-500" />,
            title: `${fileData.duplicates.count} duplicate rows found`,
            description: `(${fileData.duplicates.percentage.toFixed(2)}% of data). Duplicates can skew analysis. It's recommended to remove them.`,
            actionText: "Remove Duplicates",
            onAction: () => handleClean([{ type: 'remove-duplicates' }])
        });
    }

    if (missingValueCols.length > 0) {
        const totalMissing = missingValueCols.reduce((sum, [,s]) => sum + s.missing.count, 0);
        suggestions.push({
            id: 'missing-values',
            icon: <AlertTriangle className="text-yellow-500" />,
            title: `${totalMissing} missing values in ${missingValueCols.length} columns`,
            description: "Missing values can affect analysis. Common strategies are removing rows or imputing values.",
            actionText: "Handle Missing Values",
            onAction: handleOpenImputeModal
        });
    }
    
    if (outlierCols.length > 0) {
        const totalOutliers = outlierCols.reduce((sum, o) => sum + o.stats.totalOutliers, 0);
        suggestions.push({
            id: 'outliers',
            icon: <AlertTriangle className="text-purple-500" />,
            title: `${totalOutliers} outliers detected in ${outlierCols.length} columns`,
            description: "Outliers are extreme values that can distort statistical analyses. You can remove them or cap them to a reasonable range.",
            actionText: "Handle Outliers",
            onAction: handleOpenOutlierModal
        });
    }

    return (
        <>
            <Card>
                <CardHeader>
                    <CardTitle>Data Quality Suggestions</CardTitle>
                    <CardDescription>
                        Based on the analysis, the following potential issues and actions have been identified.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                     <div className="space-y-4">
                        {suggestions.length > 0 ? (
                            suggestions.map(s => <SuggestionItem key={s.id} {...s} />)
                        ) : (
                             <div className="flex flex-col items-center justify-center p-8 text-center border-2 border-dashed rounded-lg">
                                <CheckCircle className="w-12 h-12 text-green-500 mb-4" />
                                <h3 className="font-semibold">Excellent Data Quality!</h3>
                                <p className="text-sm text-gray-600">No common issues like duplicates or missing values were found.</p>
                            </div>
                        )}
                    </div>
                </CardContent>
            </Card>

            {/* Missing Values Modal */}
            <Dialog open={isImputeModalOpen} onOpenChange={setIsImputeModalOpen}>
                <DialogContent className="space-y-4 py-4 bg-white" >
                    <DialogHeader>
                        <DialogTitle>Handle Missing Values</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4 bg-white">
                        <p>Choose an imputation method for each column with missing values.</p>
                        {missingValueCols.map(([col, stats]) => (
                            <div key={col} className="flex items-center justify-between p-4 rounded-lg border bg-white">
                                <div>
                                    <p className="font-medium">{col}</p>
                                    <p className="text-sm text-gray-500">{stats.missing.count} missing ({stats.missing.percentage.toFixed(1)}%)</p>
                                </div>
                                <Select onValueChange={(v: 'mean' | 'median' | 'mode') => handleImputeOptionsChange(col, v)} value={imputeOptions[col]}>
                                    <SelectTrigger className="w-[180px]">
                                        <SelectValue placeholder="Method" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="mean" disabled={!fileData.numericColumns.includes(col)}>Impute with Mean</SelectItem>
                                        <SelectItem value="median" disabled={!fileData.numericColumns.includes(col)}>Impute with Median</SelectItem>
                                        <SelectItem value="mode">Impute with Mode</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        ))}
                    </div>
                    <DialogFooter>
                        <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                        <Button onClick={() => {
                            const actions = Object.entries(imputeOptions).map(([column, method]) => ({ type: 'impute-missing', column, method }));
                            handleClean(actions);
                            setIsImputeModalOpen(false);
                        }} disabled={Object.keys(imputeOptions).length === 0}>
                            <Download className="w-4 h-4 mr-2"/> Apply & Clean
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            
            {/* Outlier Modal */}
            <Dialog open={isOutlierModalOpen} onOpenChange={setIsOutlierModalOpen}>
                 <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Handle Outliers</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <p>Choose a method to handle outliers for each column.</p>
                        {outlierCols.map(({ column, stats }) => (
                            <div key={column} className="flex items-center justify-between p-4 rounded-lg border bg-gray-50/50">
                                <div>
                                    <p className="font-medium">{column}</p>
                                    <p className="text-sm text-gray-500">{stats.totalOutliers} outliers detected</p>
                                </div>
                                <Select onValueChange={(v: 'remove' | 'cap-iqr') => handleOutlierOptionChange(column, v)} value={outlierOptions[column]}>
                                    <SelectTrigger className="w-[180px]">
                                        <SelectValue placeholder="Method" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="cap-iqr">Cap to Range</SelectItem>
                                        <SelectItem value="remove">Remove Rows</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        ))}
                    </div>
                    <DialogFooter>
                        <DialogClose asChild><Button variant="outline">Cancel</Button></DialogClose>
                        <Button onClick={() => {
                            const actions = Object.entries(outlierOptions).map(([column, method]) => ({ type: 'handle-outliers', column, method }));
                            handleClean(actions);
                            setIsOutlierModalOpen(false);
                        }} disabled={Object.keys(outlierOptions).length === 0}>
                            <Download className="w-4 h-4 mr-2"/> Apply & Clean
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </>
    )
}
