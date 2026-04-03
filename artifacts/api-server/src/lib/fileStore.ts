import * as XLSX from "xlsx";
import { v4 as uuidv4 } from "uuid";
import { logger } from "./logger";

export interface ColumnInfo {
  name: string;
  type: "text" | "number" | "date" | "boolean" | "mixed";
  nullCount: number;
  distinctCount: number;
  duplicateCount: number;
  nullPercent: number;
  sample: unknown[];
}

export interface StoredFile {
  fileId: string;
  fileName: string;
  fileSize: number;
  sheets: string[];
  selectedSheet: string;
  workbook: XLSX.WorkBook;
  rows: Record<string, unknown>[];
  columns: string[];
  createdAt: Date;
  cleanedVersions: Map<string, { rows: Record<string, unknown>[]; columns: string[] }>;
  exportTokens: Map<string, { cleanedFileId: string; format: string; fileName: string }>;
}

const fileStore = new Map<string, StoredFile>();

export function detectType(values: unknown[]): "text" | "number" | "date" | "boolean" | "mixed" {
  const nonNull = values.filter((v) => v != null && v !== "");
  if (nonNull.length === 0) return "text";

  const types = new Set<string>();
  for (const v of nonNull) {
    if (typeof v === "boolean") {
      types.add("boolean");
    } else if (typeof v === "number") {
      types.add("number");
    } else if (v instanceof Date) {
      types.add("date");
    } else if (typeof v === "string") {
      const trimmed = v.trim();
      if (!isNaN(Number(trimmed)) && trimmed !== "") {
        types.add("number");
      } else if (!isNaN(Date.parse(trimmed)) && trimmed.length > 4) {
        types.add("date");
      } else if (["true", "false", "yes", "no", "1", "0"].includes(trimmed.toLowerCase())) {
        types.add("boolean");
      } else {
        types.add("text");
      }
    } else {
      types.add("text");
    }
  }

  if (types.size === 1) return [...types][0] as "text" | "number" | "date" | "boolean";
  return "mixed";
}

export function computeColumnInfo(column: string, rows: Record<string, unknown>[]): ColumnInfo {
  const values = rows.map((r) => r[column]);
  const nonNull = values.filter((v) => v != null && v !== "");
  const nullCount = values.length - nonNull.length;
  const nullPercent = values.length > 0 ? (nullCount / values.length) * 100 : 0;

  const strValues = nonNull.map((v) => String(v).trim());
  const distinctSet = new Set(strValues);
  const distinctCount = distinctSet.size;

  const valueCounts = new Map<string, number>();
  for (const v of strValues) {
    valueCounts.set(v, (valueCounts.get(v) ?? 0) + 1);
  }
  let duplicateCount = 0;
  for (const count of valueCounts.values()) {
    if (count > 1) duplicateCount += count - 1;
  }

  const sample = nonNull.slice(0, 5);
  const type = detectType(values);

  return {
    name: column,
    type,
    nullCount,
    distinctCount,
    duplicateCount,
    nullPercent,
    sample,
  };
}

export function storeFile(
  buffer: Buffer,
  fileName: string,
  fileSize: number
): StoredFile {
  const workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
  const sheets = workbook.SheetNames;
  const selectedSheet = sheets[0];
  const worksheet = workbook.Sheets[selectedSheet];

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(worksheet, {
    defval: null,
    raw: false,
  });

  const columns = rawRows.length > 0 ? Object.keys(rawRows[0]) : [];

  const fileId = uuidv4();
  const stored: StoredFile = {
    fileId,
    fileName,
    fileSize,
    sheets,
    selectedSheet,
    workbook,
    rows: rawRows,
    columns,
    createdAt: new Date(),
    cleanedVersions: new Map(),
    exportTokens: new Map(),
  };

  fileStore.set(fileId, stored);
  logger.info({ fileId, fileName, rowCount: rawRows.length, columnCount: columns.length }, "File stored");
  return stored;
}

export function getFile(fileId: string): StoredFile | undefined {
  return fileStore.get(fileId);
}

export function storeCleanedVersion(
  fileId: string,
  cleanedFileId: string,
  rows: Record<string, unknown>[],
  columns: string[]
): void {
  const file = fileStore.get(fileId);
  if (file) {
    file.cleanedVersions.set(cleanedFileId, { rows, columns });
  }
}

export function storeExportToken(
  fileId: string,
  token: string,
  cleanedFileId: string,
  format: string,
  fileName: string
): void {
  const file = fileStore.get(fileId);
  if (file) {
    file.exportTokens.set(token, { cleanedFileId, format, fileName });
  }
}
