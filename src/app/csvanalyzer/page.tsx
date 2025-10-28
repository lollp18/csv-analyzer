
"use client";

import { useState, useEffect } from "react";
import { useSession, signIn } from 'next-auth/react';
import Link from 'next/link';
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, Legend, BarChart, Bar } from "recharts";
import { RefreshCw, ChevronRight, CheckCircle, AlertTriangle, Download, FileJson, FileSpreadsheet, FileText, Clock, Trash2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Header } from "@/components/header";
import FileDropzone from "@/components/file-dropzone";
import { StatisticsCard } from "@/components/statistics-card";
import { DistributionCard } from "@/components/distribution-card";
import { CorrelationCard } from "@/components/correlation-card";
import { OutlierCard } from "@/components/outlier-card";
import { BoxplotCard } from "@/components/boxplot-card";
import { ScatterPlotModal } from "@/components/scatterplot-modal";
import { DataCleaningCard } from "@/components/data-cleaning-card";
import { SentimentCard } from "@/components/sentiment-card";
import ClusterCard from "@/components/cluster-card";
import ViolinPlotCard from "@/components/violin-plot-card";
import PairPlotCard from "@/components/pair-plot-card";
import * as XLSX from 'xlsx';


// Main page component that handles auth
export default function CsvAnalyzerPage() {
  const { data: session, status } = useSession();

  if (status === 'loading') {
    return <div className="flex justify-center items-center h-screen">Loading session...</div>;
  }

  if (status === 'unauthenticated') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <h1 className="text-3xl font-bold mb-4">Access Denied</h1>
        <p className="mb-8">Please sign in to access this page.</p>
        <Button onClick={() => signIn()}>Sign In</Button>
      </div>
    );
  }

  // @ts-ignore
  if (process.env.NODE_ENV !== 'development' && session?.user?.subscriptionTier !== 'PREMIUM') {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen">
        <h1 className="text-3xl font-bold mb-4">Premium Access Required</h1>
        <p className="mb-8">You need a premium subscription to access the CSV analyzer.</p>
        <Button asChild>
          <Link href="/pricing">Upgrade to Premium</Link>
        </Button>
      </div>
    );
  }

  return (
    <>
    <ChatWindow/>
  
  <MultiCsvAnalyzer />
    </>
  )
}


function ChatWindow(){
  const [inputValue, setInputValue] = useState('');
async function SendAIreq(){

fetch("/api/chatai",{ method: "POST", body: JSON.stringify({ message: inputValue }) })

}

return(
<Card className="w-full mt-6" >

<CardContent className="p-6">

<input onChange={(e) => setInputValue(e.target.value)}></input>
<Button onClick={SendAIreq}>Send</Button>
</CardContent>



</Card>
)
}


// Core component for the CSV analyzer functionality
function MultiCsvAnalyzer() {
  const [files, setFiles] = useState<File[]>([]);
  const [activeAnalysis, setActiveAnalysis] = useState<any | null>(null);
  const [analysisHistory, setAnalysisHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("comparison");
  const [scatterModal, setScatterModal] = useState({ isOpen: false, fileIndex: -1, xCol: undefined, yCol: undefined });

  // Load history and set the last active analysis on initial render
  useEffect(() => {
    try {
      const savedHistoryJson = localStorage.getItem('csvAnalysisHistory');
      if (savedHistoryJson) {
        const savedHistory = JSON.parse(savedHistoryJson);
        if (savedHistory && savedHistory.length > 0) {
          setAnalysisHistory(savedHistory);
          // Set the most recent analysis as the active one
          const lastAnalysis = savedHistory[0];
          setActiveAnalysis(lastAnalysis);
          // Restore the correct tab
          setActiveTab(lastAnalysis.analysis.comparison ? "comparison" : lastAnalysis.analysis.files[0]?.name || "Export");
        }
      }
    } catch (error) {
      console.error("Failed to load history from localStorage", error);
      toast.error("Could not load analysis history.");
    }
  }, []);

  // Save history to localStorage whenever it changes
  useEffect(() => {
    // Don't save on the initial render when history is still empty
    if (analysisHistory.length > 0) {
      try {
        localStorage.setItem('csvAnalysisHistory', JSON.stringify(analysisHistory));
      } catch (error) {
        console.error("Failed to save history to localStorage", error);
        toast.error("Could not save analysis history.");
      }
    }
  }, [analysisHistory]);

  const handleFilesSelected = (selectedFiles: File[]) => {
    setFiles(selectedFiles);
    setActiveAnalysis(null); // Clear previous results when new files are selected
  };

  const handleAnalyze = async (filesToAnalyze = files) => {
    if (filesToAnalyze.length === 0) return toast.error('Please select at least one CSV file.');
    setLoading(true);
    setActiveAnalysis(null);

    const formData = new FormData();
    filesToAnalyze.forEach(file => formData.append("files", file));

    try {
      const res = await fetch("/api/analyze", { method: "POST", body: formData });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || `HTTP error ${res.status}`);
      }
      const data = await res.json();

      const newHistoryEntry = {
        id: Date.now(),
        timestamp: new Date().toISOString(),
        fileNames: filesToAnalyze.map(f => f.name),
        analysis: data,
      };

      setAnalysisHistory(prev => [newHistoryEntry, ...prev]);
      setActiveAnalysis(newHistoryEntry);
      setActiveTab(data.comparison ? "comparison" : data.files[0]?.name || "Export");

    } catch (err: any) {
      console.error("Analysis failed:", err);
      toast.error(`Analysis failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectHistory = (historyEntry: any) => {
    setActiveAnalysis(historyEntry);
    setFiles([]); // Clear file input as we are viewing a past analysis
    setActiveTab(historyEntry.analysis.comparison ? "comparison" : historyEntry.analysis.files[0]?.name || "Export");
    toast.info(`Loaded analysis from ${new Date(historyEntry.timestamp).toLocaleString()}`)
  };

  const handleClearHistory = () => {
    if (confirm("Are you sure you want to clear the entire analysis history?")) {
        setAnalysisHistory([]);
        setActiveAnalysis(null);
        localStorage.removeItem('csvAnalysisHistory'); // Also clear from storage
        toast.success("Analysis history cleared.");
    }
  };

  const handleCleaningDone = (cleanedFile: File, originalFileName: string) => {
    const newFiles = files.map(f => f.name === originalFileName ? cleanedFile : f);
    setFiles(newFiles);
    handleAnalyze([cleanedFile]);
    toast.info("Re-analyzing cleaned file...");
  };

  const clearFileInputs = () => {
    setFiles([]);
    setActiveAnalysis(null);
    toast('Inputs cleared');
  };

  const handleScatterOpen = (fileIndex: number, xCol: string, yCol: string) => {
    if (xCol === yCol) return;
    // @ts-ignore
    setScatterModal({ isOpen: true, fileIndex, xCol, yCol });
  };
  
  const analysisResult = activeAnalysis?.analysis;
  // A view is from history if there is an active analysis but no matching file in the file input.
  const isHistoryView = activeAnalysis ? !files.some(f => activeAnalysis.fileNames.includes(f.name)) : false;





  return (
    <main className="p-4 md:p-10 flex flex-col items-center space-y-6">
      <div className="w-full max-w-7xl">
    
        <Header onClear={clearFileInputs} onRefresh={() => window.location.reload()} />

       
        {analysisHistory.length > 0 && (
            <HistoryCard 
                history={analysisHistory}
                activeId={activeAnalysis?.id}
                onSelect={handleSelectHistory}
                onClear={handleClearHistory}
            />
        )}

        <FileDropzone onFilesSelected={handleFilesSelected} files={files} />
       
        <div className="p-6 w-full max-w-7xl flex justify-center">
          <Button onClick={() => handleAnalyze()} disabled={loading || files.length === 0} className="min-w-[240px]">
            {loading ? <><RefreshCw className="animate-spin mr-2" /> Analyzing...</> : <><ChevronRight className="mr-2" /> Analyze Files</>}
          </Button>
        </div>

        {analysisResult && (
          <Card className="w-full mt-6">
            <CardContent className="p-6">
               {analysisResult.cached && <p className="text-sm text-green-600 mb-4">⚡ These are cached results from a previous analysis.</p>}
               {isHistoryView && <p className="text-sm text-blue-600 mb-4">📜 Viewing an analysis from history. Upload new files to start a new analysis.</p>}
              <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-1 md:grid-cols-2 lg:grid-cols-none lg:flex lg:flex-wrap">
                  {analysisResult.comparison && <TabsTrigger value="comparison">Comparison</TabsTrigger>}
                  <TabsTrigger value="Export">Export</TabsTrigger>
                  {analysisResult.files.map((file: any) => (
                    <TabsTrigger key={file.name} value={file.name}>{file.name}</TabsTrigger>
                  ))}
                </TabsList>

                {analysisResult.comparison && 
                    <TabsContent value="comparison" className="mt-4">
                        <ComparisonView data={analysisResult.comparison} fileNames={analysisResult.files.map((f:any) => f.name)} />
                    </TabsContent>
                }
                <TabsContent value="Export" className="mt-4">
                  <Export analysisData={analysisResult} />
                </TabsContent>
                {analysisResult.files.map((fileData: any, index: number) => {
                  const originalFile = files.find(f => f.name === fileData.name);
                  return (
                  <TabsContent key={fileData.name} value={fileData.name} className="mt-4">
                    <SingleFileView 
                      fileData={{...fileData, file: originalFile}}
                      isHistoryView={isHistoryView}
                      onScatterOpen={(xCol: string, yCol: string) => handleScatterOpen(index, xCol, yCol)} 
                      onCleaningDone={(cleanedFile) => handleCleaningDone(cleanedFile, fileData.name)}
                    />
                  </TabsContent>
                )})}\
              </Tabs>
            </CardContent>
          </Card>
        )}

        {scatterModal.isOpen && scatterModal.xCol && scatterModal.yCol && (
            <ScatterPlotModal 
                isOpen={scatterModal.isOpen}
                onClose={() => setScatterModal({ isOpen: false, fileIndex: -1, xCol: undefined, yCol: undefined })}
                data={analysisResult.files[scatterModal.fileIndex].sampleRows}
                xCol={scatterModal.xCol}
                yCol={scatterModal.yCol}
            />
        )}\
      </div>
    </main>
  );
}

type HistoryEntry = {
  id: number;
  fileNames: string[];
  timestamp: string | number | Date;
};

 function HistoryCard({
  history,
  activeId,
  onSelect,
  onClear,
}: {
  history: HistoryEntry[];
  activeId?: number;
  onSelect: (entry: HistoryEntry) => void;
  onClear: () => void;
}) {
  const formatDate = (ts: number | string | Date) =>
    new Date(ts).toLocaleString();

  return (
    <Card className="w-full shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between">
        <div className="flex items-center">
          <Clock className="w-5 h-5 mr-2 text-gray-600" />
          <CardTitle>Analysis History</CardTitle>
        </div>
        <Button variant="outline" size="sm" onClick={onClear}>
          <Trash2 className="w-4 h-4 mr-2" /> Clear History
        </Button>
      </CardHeader>

      <CardContent>
        <ScrollArea className="h-[150px]">
          <div className="space-y-2">
            {history.length === 0 ? (
              <p className="text-sm text-gray-500 italic">No history yet.</p>
            ) : (
              history.map(entry => (
                <div
                  key={entry.id}
                  onClick={() => onSelect(entry)}
                  aria-selected={activeId === entry.id}
                  className={`p-3 rounded-md cursor-pointer border transition-colors ${
                    activeId === entry.id
                      ? 'bg-blue-50 border-blue-500'
                      : 'bg-white hover:bg-gray-100'
                  }`}
                >
                  <p className="font-semibold text-sm">
                    {entry.fileNames.join(', ')}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatDate(entry.timestamp)}
                  </p>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}



function Export({ analysisData }: { analysisData: any }) {

    const triggerDownload = (blob: Blob, fileName: string) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    const handleExportJson = () => {
        if (!analysisData) return toast.error("No analysis data to export.");
        try {
            const jsonString = JSON.stringify(analysisData, null, 2);
            const blob = new Blob([jsonString], { type: "application/json" });
            triggerDownload(blob, "multi_file_analysis.json");
            toast.success("Full analysis exported as JSON!");
        } catch (error) {
            toast.error("Failed to export JSON.");
            console.error("JSON Export error:", error);
        }
    };

    const handleExportExcel = () => {
        if (!analysisData) return toast.error("No analysis data to export.");
        try {
            const wb = XLSX.utils.book_new();

            if (analysisData.comparison) {
                const compData = [
                    ["Comparison Type", "Details"],
                    ["Common Columns", analysisData.comparison.commonColumns.join(", ")],
                    ...Object.entries(analysisData.comparison.differingColumns).map(([file, cols]: [string, any]) => [`Differing in ${file}`, cols.join(", ")])
                ];
                const ws = XLSX.utils.aoa_to_sheet(compData);
                XLSX.utils.book_append_sheet(wb, ws, "Comparison");
            }

            analysisData.files.forEach((file: any) => {
                const statsData = Object.entries(file.stats).map(([col, s]: [string, any]) => ({
                    Column: col,
                    Type: file.columnTypes[col],
                    Mean: s.mean ?? 'N/A',
                    Median: s.median ?? 'N/A',
                    StdDev: s.stddev ?? 'N/A',
                    Min: s.min ?? 'N/A',
                    Max: s.max ?? 'N/A',
                    Missing: s.missing.count,
                    'Missing %': s.missing.percentage,
                    'Unique Values': s.cardinality
                }));
                const ws = XLSX.utils.json_to_sheet(statsData);
                const sheetName = file.name.substring(0, 31);
                XLSX.utils.book_append_sheet(wb, ws, sheetName);
            });
            
            const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
            const blob = new Blob([wbout], {type: "application/octet-stream"});
            triggerDownload(blob, "analysis_report.xlsx");
            toast.success("Analysis report exported as Excel!");

        } catch (error) {
            toast.error("Failed to export Excel.");
            console.error("Excel Export error:", error);
        }
    };

    const handleExportCsv = () => {
        if (!analysisData || !analysisData.files || analysisData.files.length === 0) {
            return toast.error("No analysis data to export.");
        }
        try {
            const firstFile = analysisData.files[0];
            const statsData = Object.entries(firstFile.stats).map(([col, s]: [string, any]) => ({
                Column: col,
                Type: firstFile.columnTypes[col],
                Mean: s.mean ?? '',
                Median: s.median ?? '',
                StdDev: s.stddev ?? '',
                Min: s.min ?? '',
                Max: s.max ?? '',
                Missing: s.missing.count,
                'Missing %': s.missing.percentage,
                'Unique Values': s.cardinality
            }));

            const csv = XLSX.utils.sheet_to_csv(XLSX.utils.json_to_sheet(statsData));
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            triggerDownload(blob, `analysis_summary_${firstFile.name}.csv`);
            toast.success(`Stats for ${firstFile.name} exported as CSV!`);

        } catch (error) {
            toast.error("Failed to export CSV.");
            console.error("CSV Export error:", error);
        }
    };

    return (
        <div className="p-8 flex flex-col items-center justify-center bg-gray-50/50 rounded-lg mt-4">
            <h4 className="text-lg font-semibold mb-2">Export Analysis Report</h4>
            <p className="text-sm text-gray-500 mb-6 max-w-md text-center">
                Download the complete analysis data in your preferred format. 
                Excel provides a multi-sheet report, while JSON contains all raw data.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Button onClick={handleExportJson} variant="outline"><FileJson className="w-4 h-4 mr-2" /> Export as JSON</Button>
                <Button onClick={handleExportExcel} variant="outline"><FileSpreadsheet className="w-4 h-4 mr-2" /> Export as Excel</Button>
                <Button onClick={handleExportCsv} variant="outline"><FileText className="w-4 h-4 mr-2" /> Export as CSV</Button>
            </div>
        </div>
    )
}

function ComparisonView({ data, fileNames }: { data: any, fileNames: string[] }) {
  if (!data) return <p>No comparison data available.</p>;

  return (
    <div className="space-y-8">
      <Card>
        <CardHeader>
          <CardTitle>Schema Comparison</CardTitle>
          <CardDescription>Comparing column structures across all files.</CardDescription>
        </CardHeader>
        <CardContent className="grid md:grid-cols-2 gap-6">
          <div>
            <h3 className="font-semibold flex items-center"><CheckCircle className="text-green-500 mr-2" /> Common Columns</h3>
            <ul className="list-disc list-inside mt-2 text-sm">{data.commonColumns.map((col: string) => <li key={col}>{col}</li>)}</ul>
          </div>
          <div>
            <h3 className="font-semibold flex items-center"><AlertTriangle className="text-orange-500 mr-2" /> Differing Columns</h3>
            {Object.entries(data.differingColumns).map(([fileName, columns]: [string, any]) => (
              columns.length > 0 && (
                 <div key={fileName} className="mt-2">
                    <p className="font-medium text-sm">{fileName}</p>
                    <ul className="list-disc list-inside ml-4 text-xs">{columns.map((col: string) => <li key={col}>{col}</li>)}</ul>
                 </div>
              )
            ))}\
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Statistical Comparison</CardTitle>
          <CardDescription>Comparing basic statistics for common numeric columns.</CardDescription>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-[400px]">
            <div className="space-y-4">
            {Object.entries(data.statisticalComparison).map(([column, stats]: [string, any]) => (
              <div key={column} >
                <h4 className="font-semibold">{column}</h4>
                  <ResponsiveContainer width="100%" height={100 + fileNames.length * 20}>
                    <BarChart data={Object.entries(stats).map(([key, value]) => ({ name: key.replace('_', ' '), value }))} layout="vertical">
                        <XAxis type="number" />
                        <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Bar dataKey="value" fill="#8884d8" />
                    </BarChart>
                 </ResponsiveContainer>
              </div>
            ))}\
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}

function SingleFileView({ fileData, isHistoryView, onScatterOpen, onCleaningDone }: { 
    fileData: any, 
    isHistoryView: boolean,
    onScatterOpen: (xCol: string, yCol: string) => void, 
    onCleaningDone: (cleanedFile: File) => void
}) {
  const [activeTab, setActiveTab] = useState("overview");
  const hasSentimentData = Object.values(fileData.stats).some((s: any) => s.textStats?.sentiment);

  // When fileData changes, reset to overview tab
  useEffect(() => {
    setActiveTab("overview");
  }, [fileData.name]);

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            {!isHistoryView && <TabsTrigger value="data-quality">Data Quality</TabsTrigger>}
            <TabsTrigger value="distributions">Distributions</TabsTrigger>
            <TabsTrigger value="boxplots">Boxplots</TabsTrigger>
            <TabsTrigger value="correlations">Correlations</TabsTrigger>
            <TabsTrigger value="outliers">Outliers</TabsTrigger>
            <TabsTrigger value="cluster">Cluster</TabsTrigger>
            <TabsTrigger value="advanced-plots">Advanced Plots</TabsTrigger>
            {hasSentimentData && <TabsTrigger value="sentiment">Sentiment</TabsTrigger>}
            {fileData.seriesData.length > 0 && <TabsTrigger value="timeseries">Time Series</TabsTrigger>}
        </TabsList>

        <TabsContent value="overview">
             <div className="grid md:grid-cols-2 gap-6 mt-4">
                <Card>
                  <CardHeader><CardTitle>File Info</CardTitle></CardHeader>
                  <CardContent>
                    <p>Rows: {fileData.rows}</p>
                    <p>Cols: {fileData.cols}</p>
                    <p>Completeness: {fileData.completeness.toFixed(2)}%</p>
                    <p>Duplicate Rows: {fileData.duplicates.count} ({fileData.duplicates.percentage.toFixed(2)}%)</p>
                  </CardContent>
                </Card>
                 <Card>
                  <CardHeader><CardTitle>Column Types</CardTitle></CardHeader>
                  <CardContent>
                    <ScrollArea className="h-[200px]">
                        <ul className="text-sm">
                        {Object.entries(fileData.columnTypes).map(([col, type]) => <li key={col}><strong>{col}:</strong> {type}</li>)}
                        </ul>
                    </ScrollArea>
                  </CardContent>
                </Card>
            </div>
            <div className="mt-6">
                 <StatisticsCard title="Column Statistics" stats={fileData.stats} columnTypes={fileData.columnTypes} />
            </div>
        </TabsContent>

        <TabsContent value="cluster">
          <ClusterCard analysis={fileData} />
        </TabsContent>

        <TabsContent value="advanced-plots">
          <div className="grid md:grid-cols-2 gap-6 mt-4">
            <ViolinPlotCard stats={fileData.stats} numericColumns={fileData.numericColumns} sampleRows={fileData.sampleRows} />
            <PairPlotCard numericColumns={fileData.numericColumns} sampleRows={fileData.sampleRows} />
          </div>
        </TabsContent>

        {!isHistoryView && 
            <TabsContent value="data-quality">
                <DataCleaningCard fileData={fileData} onCleaningDone={onCleaningDone} />
            </TabsContent>
        }
        
        <TabsContent value="distributions">
            <DistributionCard title="Value Distributions" columnStats={fileData.stats} />
        </TabsContent>

        <TabsContent value="boxplots">
            <BoxplotCard title="Boxplot Comparison" stats={fileData.stats} numericColumns={fileData.numericColumns} />
        </TabsContent>

        <TabsContent value="correlations">
            <CorrelationCard correlations={fileData.correlations} onCellClick={onScatterOpen}/>
        </TabsContent>
        
        <TabsContent value="outliers">
            <OutlierCard title="Outlier Detection" outliers={fileData.outliers} />
        </TabsContent>

        {hasSentimentData && (
            <TabsContent value="sentiment">
                <SentimentCard title="Sentiment Analysis" columnStats={fileData.stats} />
            </TabsContent>
        )}

        {fileData.seriesData.length > 0 && (
            <TabsContent value="timeseries">
                <h2 className="text-xl font-bold mb-4">Time Series Analysis</h2>
                {fileData.seriesData.map((s: any) => (
                  <Card key={s.column} className="mt-4">
                    <CardHeader><CardTitle>{s.column}</CardTitle></CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <LineChart data={s.data.map((p:any) => ({...p, date: new Date(p.date)}))}>
                          <XAxis dataKey="date" tickFormatter={(d) => new Date(d).toLocaleDateString()} />
                          <YAxis />
                          <Tooltip />
                          <Legend />
                          <Line type="monotone" dataKey="value" stroke="#8884d8" dot={false} />
                        </LineChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                ))}\
            </TabsContent>
        )}\

    </Tabs>
  );
}
