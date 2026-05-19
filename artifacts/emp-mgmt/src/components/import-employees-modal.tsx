import { useRef, useState } from "react";
import { Upload, FileText, CheckCircle2, XCircle, AlertCircle, Download } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { getListEmployeesQueryKey } from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

interface ImportResult {
  inserted: number;
  skipped: number;
  errors: string[];
}

interface ImportEmployeesModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const CSV_TEMPLATE = [
  "fullName,email,phone,departmentId,designation,salary,joiningDate,address,status",
  "Jane Smith,jane@example.com,+1234567890,1,Software Engineer,95000,2024-03-01,,active",
  "Bob Johnson,bob@example.com,,2,Product Manager,110000,2024-02-15,123 Main St,active",
].join("\r\n");

export function ImportEmployeesModal({ open, onOpenChange }: ImportEmployeesModalProps) {
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);

  function handleClose() {
    if (isUploading) return;
    setSelectedFile(null);
    setResult(null);
    onOpenChange(false);
  }

  function handleFile(file: File) {
    if (!file.name.endsWith(".csv")) {
      toast.error("Please upload a .csv file");
      return;
    }
    setSelectedFile(file);
    setResult(null);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }

  async function handleImport() {
    if (!selectedFile) return;
    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const res = await fetch("/api/employees/import", {
        method: "POST",
        credentials: "include",
        body: formData,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ error: "Import failed" }));
        throw new Error(err.error ?? "Import failed");
      }
      const data: ImportResult = await res.json();
      setResult(data);
      if (data.inserted > 0) {
        queryClient.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
        toast.success(`Imported ${data.inserted} employee${data.inserted !== 1 ? "s" : ""}`);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Import failed");
    } finally {
      setIsUploading(false);
    }
  }

  function downloadTemplate() {
    const blob = new Blob([CSV_TEMPLATE], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "employees_template.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Import Employees</DialogTitle>
          <DialogDescription>
            Upload a CSV file to bulk-import employees. Download the template to see the expected format.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Template download */}
          <Button variant="outline" size="sm" onClick={downloadTemplate} className="gap-2">
            <Download className="h-4 w-4" />
            Download CSV Template
          </Button>

          {/* Drop zone */}
          {!result && (
            <div
              className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
                isDragging
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50 hover:bg-muted/40"
              }`}
              onClick={() => fileRef.current?.click()}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <input
                ref={fileRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFile(file);
                  e.target.value = "";
                }}
              />
              {selectedFile ? (
                <div className="flex flex-col items-center gap-2">
                  <FileText className="h-10 w-10 text-primary" />
                  <p className="font-medium text-foreground">{selectedFile.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {(selectedFile.size / 1024).toFixed(1)} KB — click to change
                  </p>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-2">
                  <Upload className="h-10 w-10 text-muted-foreground" />
                  <p className="font-medium text-foreground">Drop your CSV file here</p>
                  <p className="text-xs text-muted-foreground">or click to browse</p>
                </div>
              )}
            </div>
          )}

          {/* Required columns hint */}
          {!result && (
            <p className="text-xs text-muted-foreground">
              Required columns: <span className="font-mono">fullName</span>, <span className="font-mono">email</span>.
              Optional: phone, departmentId, designation, salary, joiningDate, address, status.
            </p>
          )}

          {/* Result summary */}
          {result && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-lg p-3 flex items-center gap-3">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-lg font-bold text-emerald-700 dark:text-emerald-300">{result.inserted}</p>
                    <p className="text-xs text-emerald-600 dark:text-emerald-400">Imported</p>
                  </div>
                </div>
                <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-lg p-3 flex items-center gap-3">
                  <XCircle className="h-5 w-5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div>
                    <p className="text-lg font-bold text-amber-700 dark:text-amber-300">{result.skipped}</p>
                    <p className="text-xs text-amber-600 dark:text-amber-400">Skipped</p>
                  </div>
                </div>
              </div>

              {result.errors.length > 0 && (
                <div className="bg-muted rounded-lg p-3 space-y-1 max-h-36 overflow-y-auto">
                  <p className="text-xs font-semibold text-muted-foreground flex items-center gap-1.5">
                    <AlertCircle className="h-3.5 w-3.5" />
                    Issues
                  </p>
                  {result.errors.map((e, i) => (
                    <p key={i} className="text-xs text-muted-foreground font-mono">{e}</p>
                  ))}
                </div>
              )}

              <Button
                variant="outline"
                size="sm"
                onClick={() => { setSelectedFile(null); setResult(null); }}
                className="w-full"
              >
                Import another file
              </Button>
            </div>
          )}

          {/* Actions */}
          {!result && (
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={handleClose} disabled={isUploading}>
                Cancel
              </Button>
              <Button
                onClick={handleImport}
                disabled={!selectedFile || isUploading}
              >
                {isUploading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    Importing...
                  </span>
                ) : (
                  "Import"
                )}
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
