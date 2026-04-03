import { ColumnInfo } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Hash, Type, Calendar, ToggleLeft, AlertTriangle } from "lucide-react";

interface ColumnStatsProps {
  columns: ColumnInfo[];
}

export default function ColumnStats({ columns }: ColumnStatsProps) {
  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'number': return <Hash className="w-3.5 h-3.5 text-blue-500" />;
      case 'text': return <Type className="w-3.5 h-3.5 text-green-500" />;
      case 'date': return <Calendar className="w-3.5 h-3.5 text-orange-500" />;
      case 'boolean': return <ToggleLeft className="w-3.5 h-3.5 text-purple-500" />;
      default: return <Type className="w-3.5 h-3.5 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-4">
      {columns.map((col) => (
        <Card key={col.name} className="overflow-hidden border-muted-foreground/15 shadow-sm">
          <div className="p-3 bg-muted/30 border-b flex items-center justify-between gap-2">
            <div className="font-semibold text-sm truncate flex items-center gap-2 text-foreground">
              {getTypeIcon(col.type)}
              <span className="truncate" title={col.name}>{col.name}</span>
            </div>
            <Badge variant="outline" className="text-[10px] uppercase font-mono px-1.5 h-5 bg-background">
              {col.type}
            </Badge>
          </div>
          <div className="p-3 space-y-3">
            <div className="grid grid-cols-2 gap-x-2 gap-y-3 text-xs">
              <div className="space-y-1">
                <span className="text-muted-foreground">Distinct</span>
                <p className="font-mono text-foreground font-medium">{col.distinctCount.toLocaleString()}</p>
              </div>
              <div className="space-y-1">
                <span className="text-muted-foreground flex items-center gap-1">
                  Nulls
                  {col.nullPercent > 10 && <AlertTriangle className="w-3 h-3 text-destructive" />}
                </span>
                <p className={`font-mono font-medium ${col.nullPercent > 0 ? 'text-destructive' : 'text-foreground'}`}>
                  {col.nullCount.toLocaleString()} ({col.nullPercent.toFixed(1)}%)
                </p>
              </div>
            </div>
            
            {col.sample && col.sample.length > 0 && (
              <div className="pt-2 border-t border-border/50">
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground font-medium block mb-1.5">Top Sample</span>
                <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  {col.sample.slice(0, 3).map((val, i) => (
                    <Badge key={i} variant="secondary" className="font-mono text-[10px] whitespace-nowrap bg-muted/50 text-muted-foreground font-normal hover:bg-muted/80 transition-colors">
                      {val === null ? 'null' : String(val)}
                    </Badge>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
      ))}
    </div>
  );
}
