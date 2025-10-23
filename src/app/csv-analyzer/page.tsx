"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line, Legend } from "recharts";
import { Loading } from "@/components/loading";
import { Upload, RefreshCw, Database, ChevronRight, AlertCircle, Download, Trash2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Header } from "@/components/header";
import FileDropzone from "@/components/file-dropzone";
import { MissingDataCard } from "@/components/missing-data-card";
import { StatisticsCard } from "@/components/statistics-card";
import { DiffCard } from "@/components/diff-card";
import { DistributionCard } from "@/components/distribution-card";
import { CorrelationCard } from "@/components/correlation-card";
import { OutlierCard } from "@/components/outlier-card";

export default function Home() {
  const [fileA, setFileA] = useState<File | null>(null);
  const [fileB, setFileB] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [uploadProgress, setUploadProgress] = useState(0);
  const [diffQuery, setDiffQuery] = useState("");
  const [numericOnly, setNumericOnly] = useState(false);
  
  type AnalysisResult = {
    fileA: { rows: number; cols: number };
    fileB: { rows: number; cols: number };
    diff: { added: string[]; removed: string[] };
    diffCSV: string;
    statsA: Record<string, { min: number; max: number; mean: number }>;
    statsB: Record<string, { min: number; max: number; mean: number }>;
    columnTypesA: Record<string, string>;
    columnTypesB: Record<string, string>;
    dateColumns: string[];
    numericColumns: string[];
    seriesData: Array<{
      column: string;
      data: Array<{ date: string; value: number; column: string }>;
    }>;
    cached: boolean;
  };

  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
console.log(result);
  const handleAnalyze = async () => {
    if (!fileA || !fileB) {
      toast.error("Bitte wähle zwei Dateien aus (.csv/.xlsx)");
      return;
    }

    // Validate files
    const validateFile = (file: File) => {
      const ext = '.' + file.name.split('.').pop()?.toLowerCase();
      if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
        return `${file.name}: Ungültiger Dateityp. Erlaubt sind: CSV, XLSX, XLS`;
      }
      if (file.size > 100 * 1024 * 1024) { // 100MB
        return `${file.name}: Datei zu groß (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum ist 100 MB.`;
      }
      return null;
    };

    const errorA = validateFile(fileA);
    const errorB = validateFile(fileB);
    if (errorA || errorB) {
      const errors = [errorA, errorB].filter(Boolean).join('\n');
      toast.error(errors);
      return;
    }

    // Verify files are different
    if (fileA.name === fileB.name && fileA.size === fileB.size) {
      toast.error("Bitte wähle zwei verschiedene Dateien aus.");
      return;
    }

    // Reset state
    setLoading(true);
    setUploadProgress(0);
    setResult(null);

    const formData = new FormData();
    formData.append("fileA", fileA);
    formData.append("fileB", fileB);

    const maxRetries = 3; // Increase max retries
    const timeoutMs = 45000; // 45s timeout
    const baseDelay = 1000; // Base delay for exponential backoff

    const healthCheck = async () => {
      try {
        const res = await fetch("/api/analyze", { method: "GET" });
        return res.ok;
      } catch {
        return false;
      }
    };

    // First check if the API is reachable
    const isHealthy = await healthCheck();
    if (!isHealthy) {
      setLoading(false);
      toast.error("API nicht erreichbar. Bitte prüfe deine Internetverbindung.", { duration: 8000 });
      return;
    }

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

      try {
        if (attempt > 0) {
          toast.info(`Versuch ${attempt + 1}/${maxRetries + 1}...`, { duration: 3000 });
        }

        const res = await fetch("/api/analyze", {
          method: "POST",
          body: formData,
          signal: controller.signal,
          // Add headers to help debug
          headers: {
            'X-Request-ID': Math.random().toString(36).substring(7),
            'X-Retry-Count': attempt.toString()
          }
        });
        clearTimeout(timeoutId);

        if (!res.ok) {
          const errorText = await res.text();
          console.error("Server error response:", {
            status: res.status,
            statusText: res.statusText,
            headers: Object.fromEntries(res.headers.entries()),
            body: errorText
          });
          throw new Error(`HTTP ${res.status}: ${errorText}`);
        }

        const text = await res.text();
        if (!text) {
          throw new Error("Empty response from server");
        }

        try {
          const data = JSON.parse(text);
          setResult(data);
          setLoading(false);
          if (attempt > 0) {
            toast.success("Analyse erfolgreich nach Wiederholung");
          }
          return;
        } catch (parseError) {
          console.error("JSON parse error:", { text, error: parseError });
          throw new Error("Ungültige JSON-Antwort vom Server");
        }
      } catch (err: unknown) {
        clearTimeout(timeoutId);

        // Log detailed error info
        console.error("Request failed:", {
          attempt,
          error: err,
          errorName: err instanceof Error ? err.name : typeof err,
          errorMessage: err instanceof Error ? err.message : String(err),
          stack: err instanceof Error ? err.stack : undefined
        });

        const isLastAttempt = attempt === maxRetries;

        if (err instanceof DOMException && err.name === 'AbortError') {
          if (isLastAttempt) {
            setLoading(false);
            toast.error('Zeitüberschreitung bei der Analyse. Bitte versuche es erneut oder teile die Datei in kleinere Teile.', 
              { duration: 8000 });
            return;
          }
          console.warn(`Request timed out (attempt ${attempt + 1}/${maxRetries + 1})`);
        } 
        else if (err instanceof Error && (
          err.message === 'Failed to fetch' || 
          err.message.includes('NetworkError') ||
          err.message.includes('network')
        )) {
          if (isLastAttempt) {
            setLoading(false);
            toast.error(
              'Netzwerkfehler: Server nicht erreichbar. Bitte prüfe deine Internetverbindung.', 
              { duration: 8000 }
            );
            return;
          }
          console.warn(`Network error (attempt ${attempt + 1}/${maxRetries + 1})`);
        } 
        else {
          setLoading(false);
          const errorMessage = err instanceof Error ? err.message : 'Unbekannter Fehler';
          toast.error(`Fehler bei der Analyse: ${errorMessage}`, { duration: 8000 });
          return;
        }

        // Exponential backoff with jitter
        const delay = Math.min(baseDelay * Math.pow(2, attempt) + Math.random() * 1000, 10000);
        await new Promise(r => setTimeout(r, delay));
      }
    }

  };

  const clearFiles = () => {
    setFileA(null);
    setFileB(null);
    setResult(null);
    toast("Dateien wurden zurückgesetzt");
  };

  const refreshPage = () => {
    // small convenience to reset UI without losing state if needed
    setResult(null);
    toast("UI aktualisiert");
  };

  const handleDownload = () => {
    if (!result?.diffCSV) return;
    const blob = new Blob([result.diffCSV], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "csv_diff.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="p-10 flex flex-col items-center space-y-6">
      <div className="w-full max-w-6xl">
        <Header onClear={clearFiles} onRefresh={refreshPage} />

           <div className="p-10 w-full max-w-6xl flex justify-center">

        <Button onClick={handleAnalyze} disabled={loading || !fileA || !fileB} className="min-w-[220px]">
          {loading ? (
            <span className="flex items-center">
              <RefreshCw className="animate-spin mr-2" /> Analysiere...
            </span>
          ) : (
            <span className="flex items-center">
              <ChevronRight className="mr-2" /> Analysieren & Vergleichen
            </span>
          )}
        </Button>
      </div>

        <div className="grid md:grid-cols-2 gap-6 mt-6">
          <FileDropzone label="Datei A" onFileSelected={setFileA} file={fileA} />
          <FileDropzone label="Datei B" onFileSelected={setFileB} file={fileB} />
        </div>
      </div>

   

      {result && (
        <Card className="w-full  mt-6">
          <CardContent>
            {result.cached && <p className="text-green-600 mb-2">⚡ Daten aus Cache geladen</p>}

            <Tabs defaultValue="overview" className="w-full ">
              <TabsList className="p-10">
                <TabsTrigger value="overview">Überblick</TabsTrigger>
                <TabsTrigger value="quality">Datenqualität</TabsTrigger>
                <TabsTrigger value="distribution">Verteilungen</TabsTrigger>
                <TabsTrigger value="correlations">Korrelationen</TabsTrigger>
                <TabsTrigger value="diffs">Unterschiede</TabsTrigger>
                {result.seriesData.length > 0 && (
                  <TabsTrigger value="timeseries">Zeitreihen</TabsTrigger>
                )}
              </TabsList>

              <TabsContent value="overview">
                <div className="space-y-6">
                  <h2 className="text-xl font-semibold pl-5">Überblick</h2>
                  <div className="grid md:grid-cols-2 gap-6">
                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Datei A</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm border-collapse mb-4">
                            <tbody>
                              <tr>
                                <td className="font-medium py-1 pr-2">Zeilen</td>
                                <td className="py-1">{result.fileA.rows}</td>
                              </tr>
                              <tr>
                                <td className="font-medium py-1 pr-2">Spalten</td>
                                <td className="py-1">{result.fileA.cols}</td>
                              </tr>
                            </tbody>
                          </table>
                          <div className="mb-1 font-medium">Spaltentypen:</div>
                          <table className="w-full text-xs border-collapse">
                            <thead>
                              <tr className="bg-gray-50">
                                <th className="text-left py-1 px-2 font-medium">Spalte</th>
                                <th className="text-left py-1 px-2 font-medium">Typ</th>
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(result.columnTypesA).map(([col, type]) => (
                                <tr key={col} className="border-b last:border-0">
                                  <td className="py-1 px-2">{col}</td>
                                  <td className="py-1 px-2">{type}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle className="text-lg">Datei B</CardTitle>
                      </CardHeader>
                      <CardContent>
                        <div className="overflow-x-auto">
                          <table className="w-full text-sm border-collapse mb-4">
                            <tbody>
                              <tr>
                                <td className="font-medium py-1 pr-2">Zeilen</td>
                                <td className="py-1">{result.fileB.rows}</td>
                              </tr>
                              <tr>
                                <td className="font-medium py-1 pr-2">Spalten</td>
                                <td className="py-1">{result.fileB.cols}</td>
                              </tr>
                            </tbody>
                          </table>
                          <div className="mb-1 font-medium">Spaltentypen:</div>
                          <table className="w-full text-xs border-collapse">
                            <thead>
                              <tr className="bg-gray-50">
                                <th className="text-left py-1 px-2 font-medium">Spalte</th>
                                <th className="text-left py-1 px-2 font-medium">Typ</th>
                              </tr>
                            </thead>
                            <tbody>
                              {Object.entries(result.columnTypesB).map(([col, type]) => (
                                <tr key={col} className="border-b last:border-0">
                                  <td className="py-1 px-2">{col}</td>
                                  <td className="py-1 px-2">{type}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  </div>

                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-lg font-semibold p-5 pl-5">Statistische Auswertung</h3>
                      <div className="flex items-center gap-4">
                        <label className="flex items-center gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={numericOnly}
                            onChange={(e) => setNumericOnly(e.target.checked)}
                          />
                          Nur numerische Spalten
                        </label>
                      </div>
                    </div>
                    <div className="grid md:grid-cols-2 gap-6">
                      <StatisticsCard
                        title={`Datei A - Statistiken`}
                        stats={
                          numericOnly
                            ? Object.fromEntries(
                                Object.entries(result.statsA).filter(([k]) =>
                                  result.numericColumns.includes(k)
                                )
                              )
                            : result.statsA
                        }
                      />
                      <StatisticsCard
                        title={`Datei B - Statistiken`}
                        stats={
                          numericOnly
                            ? Object.fromEntries(
                                Object.entries(result.statsB).filter(([k]) =>
                                  result.numericColumns.includes(k)
                                )
                              )
                            : result.statsB
                        }
                      />
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="quality">
                <div className="space-y-6">
                  <h2 className="text-xl font-semibold pl-5">Datenqualität</h2>
                  <div className="grid md:grid-cols-2 gap-6">
                    <MissingDataCard
                      title="Datei A - Fehlende Werte"
                      completeness={result.fileA.completeness}
                      rowsWithMostMissing={result.fileA.rowsWithMostMissing}
                      columnStats={result.statsA}
                    />
                    <MissingDataCard
                      title="Datei B - Fehlende Werte"
                      completeness={result.fileB.completeness}
                      rowsWithMostMissing={result.fileB.rowsWithMostMissing}
                      columnStats={result.statsB}
                    />
                  </div>

                  <h3 className="text-lg font-semibold p-5 pl-5">Ausreißer-Analyse</h3>
                  <div className="grid md:grid-cols-2 gap-6">
                    <OutlierCard
                      title="Datei A - Ausreißer"
                      outliers={result.outliers.fileA}
                    />
                    <OutlierCard
                      title="Datei B - Ausreißer"
                      outliers={result.outliers.fileB}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="distribution">
                <div className="space-y-6">
                  <h2 className="text-xl font-semibold p-5 pl-5">Werteverteilungen</h2>
                  <div className="grid md:grid-cols-2 gap-6">
                    <DistributionCard
                      title="Datei A - Verteilungen"
                      columnStats={result.statsA}
                    />
                    <DistributionCard
                      title="Datei B - Verteilungen"
                      columnStats={result.statsB}
                    />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="correlations">
                <div className="space-y-6">
                  <h2 className="text-xl font-semibold p-5 pl-5">Korrelationsanalyse</h2>
                  <div className="grid md:grid-cols-1 gap-6">
                    <CorrelationCard correlations={result.correlations} />
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="diffs">
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-semibold pl-5">Unterschiede</h2>
                    <div className="flex items-center gap-2">
                      <input
                        type="search"
                        placeholder="Suche Unterschiede..."
                        value={diffQuery}
                        onChange={(e) => setDiffQuery(e.target.value)}
                        className="rounded border px-2 py-1 text-sm"
                      />
                    </div>
                  </div>
                  <div className="grid md:grid-cols-2 gap-6">
                    <DiffCard
                      title="Neue Zeilen"
                      items={result.diff.added.filter((s) =>
                        s.toLowerCase().includes(diffQuery.toLowerCase())
                      )}
                      color="green"
                    />
                    <DiffCard
                      title="Entfernte Zeilen"
                      items={result.diff.removed.filter((s) =>
                        s.toLowerCase().includes(diffQuery.toLowerCase())
                      )}
                      color="red"
                    />
                  </div>
                  <div className="flex justify-end">
                    <Button onClick={handleDownload}>
                      Differenz als CSV herunterladen
                    </Button>
                  </div>
                </div>
              </TabsContent>

              {result.seriesData.length > 0 && (
                <TabsContent value="timeseries">
                  <div className="space-y-6">
                    <h2 className="text-xl font-semibold">Zeitreihenanalyse</h2>
                    {result.seriesData.map((s) => (
                      <div key={s.column} className="mt-4">
                        <Card>
                          <CardHeader>
                            <CardTitle>{s.column}</CardTitle>
                          </CardHeader>
                          <CardContent>
                            <ResponsiveContainer width="100%" height={300}>
                              <LineChart data={s.data}>
                                <XAxis dataKey="date" />
                                <YAxis />
                                <Tooltip />
                                <Legend />
                                <Line
                                  type="monotone"
                                  dataKey="value"
                                  stroke="#22c55e"
                                  dot={false}
                                />
                              </LineChart>
                            </ResponsiveContainer>
                          </CardContent>
                        </Card>
                      </div>
                    ))}
                  </div>
                </TabsContent>
              )}
            </Tabs>
          </CardContent>
        </Card>
      )}
    </main>
  );
}
