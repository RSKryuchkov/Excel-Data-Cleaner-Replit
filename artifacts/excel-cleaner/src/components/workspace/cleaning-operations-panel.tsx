import { useState } from "react";
import { CleaningOperation, CleaningOperationType, ColumnInfo } from "@workspace/api-client-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { PlusCircle } from "lucide-react";

interface Props {
  columns: ColumnInfo[];
  onAddOperation: (op: CleaningOperation) => void;
}

const OPERATION_TYPES = [
  { value: "remove_duplicates", label: "Remove Duplicates" },
  { value: "remove_empty_rows", label: "Remove Empty Rows" },
  { value: "fill_nulls", label: "Fill Null Values" },
  { value: "trim_whitespace", label: "Trim Whitespace" },
  { value: "normalize_case", label: "Normalize Casing" },
  { value: "remove_columns", label: "Remove Columns" },
  { value: "rename_column", label: "Rename Column" },
];

export default function CleaningOperationsPanel({ columns, onAddOperation }: Props) {
  const [selectedType, setSelectedType] = useState<CleaningOperationType>("remove_duplicates" as CleaningOperationType);
  
  // Options state
  const [selectedColumns, setSelectedColumns] = useState<string[]>([]);
  const [fillValue, setFillValue] = useState<string>("");
  const [targetColumn, setTargetColumn] = useState<string>("");
  const [newName, setNewName] = useState<string>("");
  const [casingType, setCasingType] = useState<string>("lowercase");

  const handleAdd = () => {
    let options: Record<string, any> = {};

    switch (selectedType) {
      case "remove_duplicates":
        if (selectedColumns.length > 0) options.subset = selectedColumns;
        break;
      case "fill_nulls":
        if (selectedColumns.length > 0) options.columns = selectedColumns;
        options.value = fillValue;
        break;
      case "trim_whitespace":
        if (selectedColumns.length > 0) options.columns = selectedColumns;
        break;
      case "normalize_case":
        if (selectedColumns.length > 0) options.columns = selectedColumns;
        options.case = casingType;
        break;
      case "remove_columns":
        options.columns = selectedColumns;
        break;
      case "rename_column":
        options.column = targetColumn;
        options.newName = newName;
        break;
      case "remove_empty_rows":
        // no extra options usually needed, maybe subset
        break;
    }

    onAddOperation({
      type: selectedType,
      options: Object.keys(options).length > 0 ? options : undefined
    });

    // Reset options
    setSelectedColumns([]);
    setFillValue("");
    setTargetColumn("");
    setNewName("");
  };

  const isFormValid = () => {
    if (selectedType === "remove_columns" && selectedColumns.length === 0) return false;
    if (selectedType === "rename_column" && (!targetColumn || !newName)) return false;
    if (selectedType === "fill_nulls" && !fillValue && fillValue !== "0") return false;
    return true;
  };

  const toggleColumn = (colName: string) => {
    setSelectedColumns(prev => 
      prev.includes(colName) ? prev.filter(c => c !== colName) : [...prev, colName]
    );
  };

  return (
    <div className="space-y-5 bg-muted/10 p-4 rounded-lg border border-border/50">
      <div className="space-y-2">
        <Label className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Select Operation</Label>
        <Select value={selectedType} onValueChange={(v) => {
          setSelectedType(v as CleaningOperationType);
          setSelectedColumns([]);
        }}>
          <SelectTrigger className="bg-background">
            <SelectValue placeholder="Select operation..." />
          </SelectTrigger>
          <SelectContent>
            {OPERATION_TYPES.map(t => (
              <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-4 pt-2">
        {/* Render specific inputs based on selectedType */}
        
        {/* Subsets or specific columns */}
        {["remove_duplicates", "fill_nulls", "trim_whitespace", "normalize_case", "remove_columns"].includes(selectedType) && (
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">Target Columns {selectedType !== "remove_columns" && "(Optional, applies to all if empty)"}</Label>
            <div className="grid grid-cols-1 gap-2 max-h-[160px] overflow-y-auto p-2 border rounded-md bg-background border-input no-scrollbar">
              {columns.map(col => (
                <div key={col.name} className="flex items-center space-x-2">
                  <Checkbox 
                    id={`col-${col.name}`} 
                    checked={selectedColumns.includes(col.name)}
                    onCheckedChange={() => toggleColumn(col.name)}
                  />
                  <label 
                    htmlFor={`col-${col.name}`}
                    className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 truncate cursor-pointer"
                  >
                    {col.name}
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Fill Value */}
        {selectedType === "fill_nulls" && (
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">Fill Value</Label>
            <Input 
              value={fillValue} 
              onChange={e => setFillValue(e.target.value)} 
              placeholder="e.g. 0, Unknown, N/A"
              className="bg-background"
            />
          </div>
        )}

        {/* Rename Column */}
        {selectedType === "rename_column" && (
          <>
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground">Column to Rename</Label>
              <Select value={targetColumn} onValueChange={setTargetColumn}>
                <SelectTrigger className="bg-background">
                  <SelectValue placeholder="Select column..." />
                </SelectTrigger>
                <SelectContent>
                  {columns.map(col => (
                    <SelectItem key={col.name} value={col.name}>{col.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-xs font-medium text-muted-foreground">New Name</Label>
              <Input 
                value={newName} 
                onChange={e => setNewName(e.target.value)} 
                placeholder="Enter new column name"
                className="bg-background"
              />
            </div>
          </>
        )}

        {/* Normalize Casing */}
        {selectedType === "normalize_case" && (
          <div className="space-y-2">
            <Label className="text-xs font-medium text-muted-foreground">Casing Style</Label>
            <Select value={casingType} onValueChange={setCasingType}>
              <SelectTrigger className="bg-background">
                <SelectValue placeholder="Select casing..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="lowercase">lowercase</SelectItem>
                <SelectItem value="uppercase">UPPERCASE</SelectItem>
                <SelectItem value="titlecase">Title Case</SelectItem>
              </SelectContent>
            </Select>
          </div>
        )}
      </div>

      <Button 
        className="w-full font-semibold" 
        onClick={handleAdd}
        disabled={!isFormValid()}
      >
        <PlusCircle className="w-4 h-4 mr-2" />
        Add to Pipeline
      </Button>
    </div>
  );
}
