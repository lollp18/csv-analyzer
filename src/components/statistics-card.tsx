
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Smile, Frown, Meh } from 'lucide-react'; // IMPORTED

type StatisticsCardProps = {
  title: string;
  stats: Record<string, any>;
  columnTypes: Record<string, string>;
};

// MODIFIED: Added SentimentDisplay
const SentimentDisplay = ({ sentiment }: { sentiment: { label: string, score: number }}) => {
    const getSentimentStyle = () => {
        switch(sentiment.label) {
            case 'Positiv':
                return { Icon: Smile, color: 'text-green-500', bgColor: 'bg-green-100' };
            case 'Negativ':
                return { Icon: Frown, color: 'text-red-500', bgColor: 'bg-red-100' };
            default:
                return { Icon: Meh, color: 'text-gray-500', bgColor: 'bg-gray-100' };
        }
    }
    const { Icon, color, bgColor } = getSentimentStyle();

    return (
        <Badge variant="outline" className={`flex items-center space-x-2 ${bgColor}`}>
            <Icon className={`w-4 h-4 ${color}`} />
            <span className={color}>{sentiment.label}</span>
            <span className="text-gray-500">({sentiment.score.toFixed(2)})</span>
        </Badge>
    )
}

export function StatisticsCard({ title, stats, columnTypes }: StatisticsCardProps) {
  const headers = Object.keys(stats);

  const renderStat = (header: string, statKey: string) => {
    const value = stats[header][statKey];
    if (value === undefined || value === null) return "-";
    if (typeof value === 'number') {
       if (statKey.includes('percentage')) return `${value.toFixed(1)}%`;
       return value.toFixed(2);
    } 
    return value;
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <ScrollArea className="h-[400px] w-full">
          <Table className="w-full">
            <TableHeader className="sticky top-0 bg-white z-10">
              <TableRow>
                <TableHead className="w-[200px]">Spalte</TableHead>
                <TableHead>Typ</TableHead>
                <TableHead>Fehlend (%)</TableHead>
                <TableHead>Eindeutig</TableHead>
                <TableHead>Min</TableHead>
                <TableHead>Max</TableHead>
                <TableHead>Mittelwert</TableHead>
                <TableHead>Median</TableHead>
                <TableHead>Ø Wörter</TableHead>
                <TableHead>Sentiment</TableHead> 
              </TableRow>
            </TableHeader>
            <TableBody>
              {headers.map((h) => (
                <TableRow key={h}>
                  <TableCell className="font-medium truncate max-w-[200px]" title={h}>{h}</TableCell>
                  <TableCell><Badge variant="secondary">{columnTypes[h]}</Badge></TableCell>
                  <TableCell>{renderStat(h, 'missing') ? `${stats[h].missing.count} (${stats[h].missing.percentage.toFixed(1)}%)` : '-'}</TableCell>
                  <TableCell>{stats[h].distinct}</TableCell>
                  
                  {/* Numeric Stats */}
                  {columnTypes[h] === 'number' ? (
                    <>
                      <TableCell>{renderStat(h, 'min')}</TableCell>
                      <TableCell>{renderStat(h, 'max')}</TableCell>
                      <TableCell>{renderStat(h, 'mean')}</TableCell>
                      <TableCell>{renderStat(h, 'median')}</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                    </>
                  ) : columnTypes[h] === 'text' ? (
                    <>
                       <TableCell>-</TableCell>
                       <TableCell>-</TableCell>
                       <TableCell>-</TableCell>
                       <TableCell>-</TableCell>
                       <TableCell>{stats[h].textStats?.avgWords.toFixed(1)}</TableCell>
                       <TableCell><SentimentDisplay sentiment={stats[h].textStats.sentiment} /></TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                      <TableCell>-</TableCell>
                       <TableCell>-</TableCell>
                    </>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
