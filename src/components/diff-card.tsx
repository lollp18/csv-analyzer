import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Copy, Download } from "lucide-react";

type DiffCardProps = {
  title: string;
  items: string[];
  color: "red" | "green";
};

export function DiffCard({ title, items, color }: DiffCardProps) {
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(items.join("\n"));
      // No toast here to avoid coupling to sonner; callers can notify if desired
    } catch (e) {
      console.error("Copy failed", e);
    }
  };

  const handleDownload = () => {
    const csv = items.map((r) => `"${r.replace(/"/g, '""')}"`).join("\n");
    const header = "Row\n";
    const blob = new Blob([header + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    const safeTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, "_");
    a.download = `${safeTitle}_diff.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="flex items-center justify-between gap-4">
        <CardTitle className={`text-lg ${color === "red" ? "text-red-600" : "text-green-600"}`}>
          {title} ({items.length})
        </CardTitle>
        <div className="flex items-center gap-2">
          <Button size="sm" variant="ghost" aria-label={`Kopiere ${title}`} onClick={handleCopy}>
            <Copy className="mr-2" /> Kopieren
          </Button>
          <Button size="sm" variant="ghost" aria-label={`Download ${title} als CSV`} onClick={handleDownload}>
            <Download className="mr-2" /> CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <div className="text-sm text-gray-500">Keine Einträge</div>
        ) : (
          <ScrollArea className="h-[200px]">
            <table className="min-w-full border-collapse text-sm">
  <tbody>
    {items.map((item, i) => (
      <tr key={i} className="border-b last:border-0">
        <td className="py-1 px-2 align-top break-words">{item}</td>
      </tr>
    ))}
  </tbody>
</table>

          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}