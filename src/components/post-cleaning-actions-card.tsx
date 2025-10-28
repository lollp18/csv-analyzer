
"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Download, FileJson, Database, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import Papa from "papaparse";

interface PostCleaningActionsCardProps {
  cleanedFile: File;
  onReset: () => void;
}

// Helper to download a file
const downloadFile = (blob: Blob, fileName: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
};


export function PostCleaningActionsCard({ cleanedFile, onReset }: PostCleaningActionsCardProps) {
    const [isSaving, setIsSaving] = useState(false);

    const handleDownloadCsv = () => {
        downloadFile(cleanedFile, cleanedFile.name);
        toast.success("CSV downloaded!");
    };

    const handleExportJson = async () => {
        toast.info("Converting to JSON...", { duration: 1000 });
        const fileContent = await cleanedFile.text();
        const parsed = Papa.parse(fileContent, { header: true, skipEmptyLines: true });
        
        // Filter out any potential empty rows from parsing
        const cleanedData = parsed.data.filter(row => Object.values(row).some(val => val !== '' && val !== null));

        const jsonString = JSON.stringify(cleanedData, null, 2);
        const jsonBlob = new Blob([jsonString], { type: "application/json" });
        const jsonFileName = cleanedFile.name.replace(/\.[^/.]+$/, "") + ".json";
        
        downloadFile(jsonBlob, jsonFileName);
        toast.success("JSON file exported!");
    };
    
    const handleSaveToDatabase = async () => {
        setIsSaving(true);
        const toastId = toast.loading("Saving to database...");

        const formData = new FormData();
        formData.append("file", cleanedFile);
        formData.append("fileName", cleanedFile.name);

        try {
            const res = await fetch("/api/database/save", {
                method: "POST",
                body: formData,
            });

            if (!res.ok) {
                const errorData = await res.json();
                throw new Error(errorData.error || "Failed to save to database");
            }
            
            const result = await res.json();
            toast.success("Successfully saved to database!", {
                id: toastId,
                description: `Saved as table: ${result.tableName}`,
            });

        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "An unknown error occurred.";
            toast.error("Saving failed", { id: toastId, description: errorMessage });
        } finally {
            setIsSaving(false);
        }
    };


    return (
        <Card className="mt-6 animate-fade-in border-green-500">
            <CardHeader>
                <CardTitle className="text-green-700">Cleaning Complete!</CardTitle>
                <CardDescription>Your data has been cleaned. What would you like to do next?</CardDescription>
            </CardHeader>
            <CardContent>
                <div className="flex flex-wrap gap-4 justify-center items-center">
                    <Button onClick={handleDownloadCsv}>
                        <Download className="w-4 h-4 mr-2" />
                        Download CSV
                    </Button>
                    <Button variant="secondary" onClick={handleExportJson}>
                        <FileJson className="w-4 h-4 mr-2" />
                        Export as JSON
                    </Button>
                    <Button variant="secondary" onClick={handleSaveToDatabase} disabled={isSaving}>
                         <Database className="w-4 h-4 mr-2" />
                        {isSaving ? "Saving..." : "Save to Database"}
                    </Button>
                </div>
                 <div className="mt-6 text-center">
                    <Button variant="link" onClick={onReset}>
                        <RotateCcw className="w-4 h-4 mr-2" />
                        Clean another file
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
