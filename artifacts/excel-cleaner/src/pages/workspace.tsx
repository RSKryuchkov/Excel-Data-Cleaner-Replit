import { useState, useMemo } from "react";
import { useParams, useLocation } from "wouter";
import { useGetFileData, getGetFileDataQueryKey, useGetFileStats, useCleanFile, CleaningOperation, CleaningOperationType } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Loader2, Play, Wand2, Plus, X, ArrowRight, LayoutGrid, CheckCircle2 } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import DataTable from "@/components/workspace/data-table";
import ColumnStats from "@/components/workspace/column-stats";
import CleaningOperationsPanel from "@/components/workspace/cleaning-operations-panel";

export default function Workspace() {
  const params = useParams();
  const fileId = params.fileId as string;
  const [, setLocation] = useLocation();

  const [page, setPage] = useState(1);
  const pageSize = 50;

  const [operations, setOperations] = useState<CleaningOperation[]>([]);

  const { data: fileData, isLoading: isLoadingData } = useGetFileData(fileId, { page, pageSize }, {
    query: {
      enabled: !!fileId,
      queryKey: getGetFileDataQueryKey(fileId, { page, pageSize }),
      keepPreviousData: true
    }
  });

  const { data: fileStats, isLoading: isLoadingStats } = useGetFileStats(fileId, {
    query: {
      enabled: !!fileId
    }
  });

  const cleanFile = useCleanFile({
    mutation: {
      onSuccess: (result) => {
        setLocation(`/file/${fileId}/result`, { state: { result } });
      }
    }
  });

  const handleAddOperation = (op: CleaningOperation) => {
    setOperations(prev => [...prev, op]);
  };

  const handleRemoveOperation = (index: number) => {
    setOperations(prev => prev.filter((_, i) => i !== index));
  };

  const handleApplyCleaning = () => {
    if (operations.length === 0) return;
    cleanFile.mutate({
      fileId,
      data: { operations, previewOnly: false }
    });
  };

  if (isLoadingData || isLoadingStats) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[50vh]">
        <Loader2 className="w-10 h-10 animate-spin text-primary mb-4" />
        <p className="text-muted-foreground font-medium">Analyzing dataset...</p>
      </div>
    );
  }

  if (!fileData || !fileStats) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <p className="text-destructive font-medium">Failed to load file data. Please try again.</p>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-muted/20">
      <div className="border-b bg-background px-6 py-3 flex items-center justify-between shrink-0">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-foreground flex items-center gap-2">
            <LayoutGrid className="w-5 h-5 text-primary" />
            {fileData.fileName}
          </h1>
          <div className="flex items-center gap-3 mt-1 text-sm text-muted-foreground">
            <span>{fileStats.totalRows.toLocaleString()} rows</span>
            <Separator orientation="vertical" className="h-4" />
            <span>{fileStats.totalColumns} columns</span>
            <Separator orientation="vertical" className="h-4" />
            <span className="flex items-center gap-1">
              Quality Score:
              <Badge variant={fileStats.qualityScore > 80 ? "default" : fileStats.qualityScore > 50 ? "secondary" : "destructive"} className="ml-1 rounded-sm px-1.5 font-mono">
                {fileStats.qualityScore}%
              </Badge>
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Button 
            variant="outline" 
            onClick={() => setOperations([])}
            disabled={operations.length === 0 || cleanFile.isPending}
            className="text-muted-foreground"
          >
            Clear Pipeline
          </Button>
          <Button 
            onClick={handleApplyCleaning} 
            disabled={operations.length === 0 || cleanFile.isPending}
            className="min-w-[140px] font-semibold transition-all"
          >
            {cleanFile.isPending ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-2" fill="currentColor" />
                Apply ({operations.length})
              </>
            )}
          </Button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {/* Left Panel: Cleaning Operations Pipeline */}
        <div className="w-[320px] flex flex-col border-r bg-background shrink-0 shadow-sm z-10">
          <div className="p-4 border-b font-medium flex items-center gap-2 text-foreground">
            <Wand2 className="w-4 h-4 text-primary" />
            Cleaning Pipeline
          </div>
          <ScrollArea className="flex-1">
            <div className="p-4 space-y-4">
              <CleaningOperationsPanel 
                columns={fileStats.columns} 
                onAddOperation={handleAddOperation} 
              />

              {operations.length > 0 && (
                <div className="mt-8 space-y-3">
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                    Queued Operations
                  </div>
                  <div className="space-y-2 relative before:absolute before:inset-y-0 before:left-[11px] before:w-px before:bg-border">
                    {operations.map((op, idx) => (
                      <div key={idx} className="relative flex gap-3 group">
                        <div className="w-6 h-6 rounded-full bg-background border shadow-sm flex items-center justify-center shrink-0 z-10 text-xs font-mono font-medium text-muted-foreground group-hover:border-primary group-hover:text-primary transition-colors">
                          {idx + 1}
                        </div>
                        <Card className="flex-1 shadow-sm border-muted-foreground/10 group-hover:border-primary/30 transition-colors">
                          <CardContent className="p-3 flex justify-between items-start gap-2">
                            <div className="space-y-1 overflow-hidden">
                              <p className="text-sm font-medium truncate">
                                {formatOperationName(op.type)}
                              </p>
                              {op.options && Object.keys(op.options).length > 0 && (
                                <p className="text-xs text-muted-foreground truncate font-mono bg-muted/50 px-1 py-0.5 rounded">
                                  {formatOperationOptions(op)}
                                </p>
                              )}
                            </div>
                            <Button 
                              variant="ghost" 
                              size="icon" 
                              className="h-6 w-6 text-muted-foreground hover:text-destructive shrink-0 -mt-1 -mr-1 opacity-0 group-hover:opacity-100 transition-opacity"
                              onClick={() => handleRemoveOperation(idx)}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </CardContent>
                        </Card>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </ScrollArea>
        </div>

        {/* Center Panel: Data Preview */}
        <div className="flex-1 flex flex-col min-w-0 bg-background shadow-sm m-4 rounded-lg border overflow-hidden">
          <DataTable 
            data={fileData} 
            isLoading={isLoadingData}
            onPageChange={setPage}
          />
        </div>

        {/* Right Panel: Column Stats */}
        <div className="w-[340px] flex flex-col border-l bg-background shrink-0 shadow-sm z-10">
          <div className="p-4 border-b font-medium text-foreground">
            Column Statistics
          </div>
          <ScrollArea className="flex-1">
            <div className="p-4">
              <ColumnStats columns={fileStats.columns} />
            </div>
          </ScrollArea>
        </div>
      </div>
    </div>
  );
}

function formatOperationName(type: string) {
  return type.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

function formatOperationOptions(op: CleaningOperation) {
  if (!op.options) return '';
  const entries = Object.entries(op.options);
  if (entries.length === 0) return '';
  
  if (op.type === 'remove_columns' || op.type === 'fill_nulls' || op.type === 'trim_whitespace') {
    const cols = op.options.columns as string[];
    if (cols && cols.length > 0) {
      return `Cols: ${cols.length > 2 ? cols.slice(0,2).join(', ') + '...' : cols.join(', ')}`;
    }
  }
  
  if (op.type === 'rename_column') {
    return `${op.options.column} → ${op.options.newName}`;
  }
  
  return Object.entries(op.options)
    .map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.length}]` : v}`)
    .join(', ');
}
