
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Smile, Frown, Meh } from "lucide-react";

interface SentimentCardProps {
  title: string;
  columnStats: any; 
}

export function SentimentCard({ title, columnStats }: SentimentCardProps) {
  const textColumns = Object.entries(columnStats).filter(([_, stats]: [string, any]) => stats.textStats?.sentiment);

  if (textColumns.length === 0) {
    return null; // Don't render the card if no text columns with sentiment are found
  }

  const getSentimentStyle = (label: string) => {
    switch (label) {
      case 'Positive':
        return { icon: <Smile className="text-green-500" />, color: "bg-green-100 text-green-800" };
      case 'Negative':
        return { icon: <Frown className="text-red-500" />, color: "bg-red-100 text-red-800" };
      default:
        return { icon: <Meh className="text-gray-500" />, color: "bg-gray-100 text-gray-800" };
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {textColumns.map(([column, stats]: [string, any]) => {
          const { label, score } = stats.textStats.sentiment;
          const { icon, color } = getSentimentStyle(label);
          return (
            <div key={column} className="p-4 border rounded-lg flex flex-col items-center justify-center space-y-2">
                <h3 className="text-lg font-semibold">{column}</h3>
                <div className="flex items-center space-x-2">
                    {icon}
                    <Badge className={color}>{label}</Badge>
                </div>
                <p className="text-sm text-gray-500">Confidence: {Math.abs(score).toFixed(2)}</p>
            </div>
          );
        })}
      </CardContent>
    </Card>
  );
}
