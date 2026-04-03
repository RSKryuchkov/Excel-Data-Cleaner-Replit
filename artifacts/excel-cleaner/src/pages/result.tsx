import { useLocation, useParams } from "wouter";
import { useState, useEffect } from "react";
import { CleanResult, ExportConfigFormat, useExportFile, useDownloadFile, getDownloadFileQueryOptions } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Download, ArrowLeft, ArrowRight, FileSpreadsheet, FileText, Loader2 } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function Result() {
  const params = useParams();
  const fileId = params.fileId as string;
  const [location, setLocation] = useLocation();
  const queryClient = useQueryClient();
  
  // Try to get result from location state, if not we could technically fetch it but for this flow it should be passed
  const [result, setResult] = useState<CleanResult | null>(null);

  useEffect(() => {
    const state = window.history.state as { result?: CleanResult };
    if (state?.result) {
      setResult(state.result);
    } else {
      // Fallback redirect if no result in state
      setLocation(`/file/${fileId}`);
    }
  }, [fileId, setLocation]);

  const exportFile = useExportFile();
  const [exportToken, setExportToken] = useState<string | null>(null);
  
  // Pre-fetch download url when token is available
  const handleExport = (format: ExportConfigFormat) => {
    if (!result?.cleanedFileId) return;
    
    exportFile.mutate({
      fileId: result.cleanedFileId, // Need to export the cleaned file ID
      data: {
        format,
        cleanedFileId: result.cleanedFileId
      }
    }, {
      onSuccess: (data) => {
        // Option 1: Use the downloadUrl directly
        if (data.downloadUrl) {
          window.location.href = data.downloadUrl;
        }
      }
    });
  };

  if (!result) {
    return null; // Will redirect
  }

  const percentRemoved = ((result.rowsRemoved / result.rowsBefore) * 100).toFixed(1);

  return (
    <div className="flex-1 flex flex-col items-center bg-muted/20 py-12 px-6">
      <div className="w-full max-w-5xl space-y-8">
        <div className="flex items-center justify-between">
          <Button variant="ghost" onClick={() => setLocation(`/file/${fileId}`)} className="text-muted-foreground">
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to Workspace
          </Button>
          <div className="flex gap-3">
            <Button 
              variant="outline" 
              className="bg-background"
              onClick={() => handleExport("csv")}
              disabled={exportFile.isPending}
            >
              {exportFile.isPending && exportFile.variables?.data.format === "csv" ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <FileText className="w-4 h-4 mr-2" />
              )}
              Export CSV
            </Button>
            <Button 
              onClick={() => handleExport("xlsx")}
              disabled={exportFile.isPending}
              className="font-semibold"
            >
              {exportFile.isPending && exportFile.variables?.data.format === "xlsx" ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : (
                <FileSpreadsheet className="w-4 h-4 mr-2" />
              )}
              Export Excel
            </Button>
          </div>
        </div>

        <Card className="border-2 border-primary/20 shadow-lg bg-background overflow-hidden">
          <div className="bg-primary/5 p-8 text-center border-b">
            <div className="mx-auto w-16 h-16 bg-primary/20 text-primary rounded-full flex items-center justify-center mb-6">
              <CheckCircle className="w-8 h-8" />
            </div>
            <h1 className="text-3xl font-bold text-foreground mb-2">Cleaning Complete</h1>
            <p className="text-muted-foreground max-w-lg mx-auto">
              Applied {result.operationsApplied} operations successfully. Your data is now ready for export.
            </p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x border-b bg-background">
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Rows Before</p>
              <p className="text-4xl font-mono font-light text-foreground">{result.rowsBefore.toLocaleString()}</p>
            </div>
            <div className="p-6 text-center bg-primary/5 relative">
              <p className="text-sm font-medium text-primary uppercase tracking-wider mb-2">Rows Removed</p>
              <p className="text-4xl font-mono font-bold text-primary">-{result.rowsRemoved.toLocaleString()}</p>
              <div className="absolute top-1/2 -right-3 transform -translate-y-1/2 w-6 h-6 bg-background rounded-full border hidden md:flex items-center justify-center z-10 text-muted-foreground">
                <ArrowRight className="w-3 h-3" />
              </div>
            </div>
            <div className="p-6 text-center">
              <p className="text-sm font-medium text-muted-foreground uppercase tracking-wider mb-2">Rows After</p>
              <p className="text-4xl font-mono font-light text-foreground">{result.rowsAfter.toLocaleString()}</p>
            </div>
          </div>

          <CardContent className="p-8">
            <h3 className="text-lg font-semibold mb-4 text-foreground flex items-center">
              Summary of Changes
            </h3>
            <ul className="space-y-3">
              {result.changesSummary.map((change, i) => (
                <li key={i} className="flex items-start gap-3 text-muted-foreground">
                  <span className="w-6 h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 text-sm font-medium mt-0.5">
                    {i + 1}
                  </span>
                  <span className="pt-0.5 leading-relaxed">{change}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {result.preview && result.preview.length > 0 && (
          <Card className="shadow-sm border-muted-foreground/20">
            <CardHeader>
              <CardTitle className="text-lg font-medium">Cleaned Data Preview</CardTitle>
              <CardDescription>First 5 rows of the resulting dataset</CardDescription>
            </CardHeader>
            <CardContent className="p-0 border-t">
              <div className="overflow-x-auto max-w-[calc(100vw-3rem)] lg:max-w-5xl">
                <Table>
                  <TableHeader className="bg-muted/50">
                    <TableRow>
                      {result.columns.map((col, i) => (
                        <TableHead key={i} className="whitespace-nowrap font-semibold text-xs uppercase tracking-wider text-muted-foreground h-10">
                          {col}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {result.preview.map((row, i) => (
                      <TableRow key={i}>
                        {result.columns.map((col, j) => {
                          const val = row[col];
                          return (
                            <TableCell key={j} className="whitespace-nowrap max-w-[200px] truncate text-sm">
                              {val === null || val === undefined ? (
                                <span className="text-muted-foreground/50 italic">null</span>
                              ) : (
                                String(val)
                              )}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
