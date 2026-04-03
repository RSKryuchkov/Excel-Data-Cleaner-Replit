import { FileData } from "@workspace/api-client-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface DataTableProps {
  data: FileData | undefined;
  isLoading: boolean;
  onPageChange: (page: number) => void;
}

export default function DataTable({ data, isLoading, onPageChange }: DataTableProps) {
  if (isLoading && !data) {
    return (
      <div className="flex-1 p-4 space-y-4">
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-8 w-full" />
      </div>
    );
  }

  if (!data) return null;

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="flex-1 overflow-hidden relative">
        <ScrollArea className="h-full border-b">
          <div className="min-w-max">
            <Table>
              <TableHeader className="bg-muted/80 sticky top-0 z-10 shadow-sm">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[60px] font-mono text-xs text-center border-r bg-muted/80">#</TableHead>
                  {data.columns.map((col, i) => (
                    <TableHead key={i} className="whitespace-nowrap font-semibold text-xs uppercase tracking-wider text-foreground bg-muted/80">
                      {col}
                    </TableHead>
                  ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((row, rowIndex) => (
                  <TableRow key={rowIndex} className="group hover:bg-muted/30">
                    <TableCell className="w-[60px] font-mono text-xs text-center text-muted-foreground border-r group-hover:text-foreground transition-colors bg-background">
                      {((data.page - 1) * data.pageSize) + rowIndex + 1}
                    </TableCell>
                    {data.columns.map((col, colIndex) => {
                      const val = row[col];
                      const isNull = val === null || val === undefined || val === '';
                      return (
                        <TableCell 
                          key={colIndex} 
                          className="whitespace-nowrap max-w-[300px] truncate text-sm"
                        >
                          {isNull ? (
                            <span className="text-muted-foreground/40 font-mono text-xs">null</span>
                          ) : (
                            <span className="text-foreground/90">{String(val)}</span>
                          )}
                        </TableCell>
                      );
                    })}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </div>
      
      <div className="h-12 px-4 flex items-center justify-between shrink-0 bg-muted/20 text-sm border-t">
        <div className="text-muted-foreground">
          Showing <span className="font-medium text-foreground">{((data.page - 1) * data.pageSize) + 1}</span> to{' '}
          <span className="font-medium text-foreground">{Math.min(data.page * data.pageSize, data.totalRows)}</span> of{' '}
          <span className="font-medium text-foreground">{data.totalRows.toLocaleString()}</span> rows
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => onPageChange(data.page - 1)}
            disabled={data.page <= 1 || isLoading}
          >
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <span className="font-mono text-xs px-2">
            Page {data.page} / {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 p-0"
            onClick={() => onPageChange(data.page + 1)}
            disabled={data.page >= data.totalPages || isLoading}
          >
            <ChevronRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
