import { useState, useCallback } from "react";
import { useLocation } from "wouter";
import { useUploadFile } from "@workspace/api-client-react";
import { UploadCloud, FileSpreadsheet, Loader2, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

export default function Home() {
  const [, setLocation] = useLocation();
  const [isDragging, setIsDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const uploadFile = useUploadFile({
    mutation: {
      onSuccess: (data) => {
        setLocation(`/file/${data.fileId}`);
      },
      onError: (err: any) => {
        setError(err?.message || "Failed to upload file. Please try again.");
      }
    }
  });

  const onDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const onDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleFile = useCallback((file: File) => {
    setError(null);
    
    // Check file type
    const validTypes = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv"
    ];
    
    const extension = file.name.split('.').pop()?.toLowerCase();
    const validExtensions = ["xlsx", "xls", "csv"];

    if (!validTypes.includes(file.type) && !validExtensions.includes(extension || "")) {
      setError("Invalid file type. Please upload a .xlsx, .xls, or .csv file.");
      return;
    }

    uploadFile.mutate({ data: { file } });
  }, [uploadFile]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFile(e.dataTransfer.files[0]);
    }
  }, [handleFile]);

  const onFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      handleFile(e.target.files[0]);
    }
  }, [handleFile]);

  return (
    <div className="flex-1 flex items-center justify-center p-6 lg:p-12">
      <div className="w-full max-w-3xl space-y-8">
        <div className="text-center space-y-4">
          <h1 className="text-4xl lg:text-5xl font-bold tracking-tight text-foreground">
            Precision Data Cleaning
          </h1>
          <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
            Upload messy spreadsheets. Apply deterministic cleaning operations. Export perfect data. No code required.
          </p>
        </div>

        {error && (
          <Alert variant="destructive" className="max-w-xl mx-auto">
            <AlertCircle className="h-4 w-4" />
            <AlertTitle>Upload Error</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Card className={`transition-all duration-200 border-2 border-dashed ${isDragging ? "border-primary bg-primary/5 scale-[1.02]" : "border-muted-foreground/25 hover:border-primary/50"}`}>
          <CardContent className="p-0">
            <label 
              className="flex flex-col items-center justify-center w-full h-[400px] cursor-pointer p-10 text-center"
              onDragOver={onDragOver}
              onDragLeave={onDragLeave}
              onDrop={onDrop}
            >
              <div className="flex flex-col items-center justify-center space-y-6">
                <div className={`p-6 rounded-full bg-primary/10 transition-colors ${isDragging ? "bg-primary/20" : ""}`}>
                  {uploadFile.isPending ? (
                    <Loader2 className="w-12 h-12 text-primary animate-spin" />
                  ) : (
                    <UploadCloud className="w-12 h-12 text-primary" />
                  )}
                </div>
                
                <div className="space-y-2">
                  <p className="text-2xl font-semibold text-foreground">
                    {uploadFile.isPending ? "Uploading and analyzing..." : "Drop your dataset here"}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    Supports Excel (.xlsx, .xls) and CSV files up to 50MB
                  </p>
                </div>

                <div className="pt-4">
                  <Button size="lg" disabled={uploadFile.isPending} className="font-semibold px-8" type="button" onClick={(e) => {
                    // Prevent label click if button is clicked to allow custom styling,
                    // but label will trigger the input anyway
                  }}>
                    Browse Files
                  </Button>
                </div>
              </div>
              <input 
                type="file" 
                className="hidden" 
                accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" 
                onChange={onFileInputChange}
                disabled={uploadFile.isPending}
              />
            </label>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-8">
          {[
            { title: "Fast Analysis", desc: "Instant statistical profiling of every column" },
            { title: "Deterministic Cleaning", desc: "Predictable operations with immediate previews" },
            { title: "Secure Processing", desc: "Files are processed in memory and never stored permanently" }
          ].map((feature, i) => (
            <Card key={i} className="bg-background/50 border-none shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base font-semibold text-primary">{feature.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm">{feature.desc}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
