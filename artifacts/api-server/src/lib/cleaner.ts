import type { StoredFile } from "./fileStore";

export interface CleaningOperation {
  type:
    | "remove_duplicates"
    | "fill_nulls"
    | "remove_empty_rows"
    | "trim_whitespace"
    | "normalize_case"
    | "remove_columns"
    | "rename_column"
    | "filter_rows"
    | "replace_values"
    | "format_dates";
  options?: Record<string, unknown>;
}

export interface CleanResult {
  rows: Record<string, unknown>[];
  columns: string[];
  changesSummary: string[];
}

function isEmptyRow(row: Record<string, unknown>): boolean {
  return Object.values(row).every((v) => v == null || v === "");
}

export function applyCleaningOperations(
  file: StoredFile,
  operations: CleaningOperation[]
): CleanResult {
  let rows = [...file.rows].map((r) => ({ ...r }));
  let columns = [...file.columns];
  const changesSummary: string[] = [];

  for (const op of operations) {
    switch (op.type) {
      case "remove_duplicates": {
        const subset = (op.options?.columns as string[]) || columns;
        const seen = new Set<string>();
        const before = rows.length;
        rows = rows.filter((row) => {
          const key = subset.map((c) => String(row[c] ?? "")).join("||");
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        const removed = before - rows.length;
        changesSummary.push(`Removed ${removed} duplicate row${removed !== 1 ? "s" : ""}`);
        break;
      }

      case "fill_nulls": {
        const fillValue = (op.options?.value as string) ?? "";
        const targetCols = (op.options?.columns as string[]) || columns;
        let filled = 0;
        rows = rows.map((row) => {
          const newRow = { ...row };
          for (const col of targetCols) {
            if (newRow[col] == null || newRow[col] === "") {
              newRow[col] = fillValue;
              filled++;
            }
          }
          return newRow;
        });
        changesSummary.push(`Filled ${filled} empty cell${filled !== 1 ? "s" : ""} with "${fillValue}"`);
        break;
      }

      case "remove_empty_rows": {
        const before = rows.length;
        rows = rows.filter((row) => !isEmptyRow(row));
        const removed = before - rows.length;
        changesSummary.push(`Removed ${removed} empty row${removed !== 1 ? "s" : ""}`);
        break;
      }

      case "trim_whitespace": {
        const targetCols = (op.options?.columns as string[]) || columns;
        let trimmed = 0;
        rows = rows.map((row) => {
          const newRow = { ...row };
          for (const col of targetCols) {
            if (typeof newRow[col] === "string") {
              const trimmedVal = (newRow[col] as string).trim();
              if (trimmedVal !== newRow[col]) {
                trimmed++;
                newRow[col] = trimmedVal;
              }
            }
          }
          return newRow;
        });
        changesSummary.push(`Trimmed whitespace in ${trimmed} cell${trimmed !== 1 ? "s" : ""}`);
        break;
      }

      case "normalize_case": {
        const caseType = (op.options?.case as string) ?? "lower";
        const targetCols = (op.options?.columns as string[]) || columns;
        let changed = 0;
        rows = rows.map((row) => {
          const newRow = { ...row };
          for (const col of targetCols) {
            if (typeof newRow[col] === "string") {
              const original = newRow[col] as string;
              let normalized = original;
              if (caseType === "lower") normalized = original.toLowerCase();
              else if (caseType === "upper") normalized = original.toUpperCase();
              else if (caseType === "title") {
                normalized = original.replace(/\w\S*/g, (txt) => txt.charAt(0).toUpperCase() + txt.slice(1).toLowerCase());
              }
              if (normalized !== original) {
                changed++;
                newRow[col] = normalized;
              }
            }
          }
          return newRow;
        });
        changesSummary.push(`Normalized case (${caseType}) in ${changed} cell${changed !== 1 ? "s" : ""}`);
        break;
      }

      case "remove_columns": {
        const colsToRemove = (op.options?.columns as string[]) ?? [];
        columns = columns.filter((c) => !colsToRemove.includes(c));
        rows = rows.map((row) => {
          const newRow = { ...row };
          for (const col of colsToRemove) {
            delete newRow[col];
          }
          return newRow;
        });
        changesSummary.push(`Removed ${colsToRemove.length} column${colsToRemove.length !== 1 ? "s" : ""}: ${colsToRemove.join(", ")}`);
        break;
      }

      case "rename_column": {
        const from = op.options?.from as string;
        const to = op.options?.to as string;
        if (from && to) {
          columns = columns.map((c) => (c === from ? to : c));
          rows = rows.map((row) => {
            const newRow = { ...row };
            if (from in newRow) {
              newRow[to] = newRow[from];
              delete newRow[from];
            }
            return newRow;
          });
          changesSummary.push(`Renamed column "${from}" to "${to}"`);
        }
        break;
      }

      case "filter_rows": {
        const col = op.options?.column as string;
        const operator = (op.options?.operator as string) ?? "not_empty";
        const value = op.options?.value as string;
        const before = rows.length;
        rows = rows.filter((row) => {
          const cellVal = String(row[col] ?? "").trim();
          switch (operator) {
            case "not_empty": return cellVal !== "";
            case "equals": return cellVal === value;
            case "not_equals": return cellVal !== value;
            case "contains": return cellVal.includes(value ?? "");
            case "starts_with": return cellVal.startsWith(value ?? "");
            case "ends_with": return cellVal.endsWith(value ?? "");
            default: return true;
          }
        });
        const removed = before - rows.length;
        changesSummary.push(`Filtered rows: removed ${removed} row${removed !== 1 ? "s" : ""} where "${col}" ${operator.replace("_", " ")} "${value ?? ""}"`);
        break;
      }

      case "replace_values": {
        const col = op.options?.column as string;
        const find = op.options?.find as string;
        const replace = (op.options?.replace as string) ?? "";
        let replaced = 0;
        rows = rows.map((row) => {
          const newRow = { ...row };
          if (col && col in newRow) {
            const cellStr = String(newRow[col] ?? "");
            if (cellStr === find || cellStr.includes(find)) {
              newRow[col] = cellStr.replaceAll(find, replace);
              replaced++;
            }
          }
          return newRow;
        });
        changesSummary.push(`Replaced ${replaced} occurrence${replaced !== 1 ? "s" : ""} of "${find}" with "${replace}" in column "${col}"`);
        break;
      }

      case "format_dates": {
        const targetCols = (op.options?.columns as string[]) || columns;
        const format = (op.options?.format as string) ?? "YYYY-MM-DD";
        let formatted = 0;
        rows = rows.map((row) => {
          const newRow = { ...row };
          for (const col of targetCols) {
            const val = newRow[col];
            if (val != null && val !== "") {
              const d = new Date(String(val));
              if (!isNaN(d.getTime())) {
                let formatted_val = "";
                if (format === "YYYY-MM-DD") {
                  formatted_val = d.toISOString().split("T")[0];
                } else if (format === "DD/MM/YYYY") {
                  formatted_val = `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
                } else if (format === "MM/DD/YYYY") {
                  formatted_val = `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
                } else {
                  formatted_val = d.toLocaleDateString();
                }
                if (formatted_val !== String(val)) {
                  newRow[col] = formatted_val;
                  formatted++;
                }
              }
            }
          }
          return newRow;
        });
        changesSummary.push(`Formatted ${formatted} date value${formatted !== 1 ? "s" : ""} to ${format}`);
        break;
      }
    }
  }

  return { rows, columns, changesSummary };
}
