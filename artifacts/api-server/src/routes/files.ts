import { Router, type IRouter } from "express";
import multer from "multer";
import * as XLSX from "xlsx";
import { v4 as uuidv4 } from "uuid";
import {
  GetFileDataParams,
  GetFileDataQueryParams,
  GetFileStatsParams,
  CleanFileParams,
  CleanFileBody,
  ExportFileParams,
  ExportFileBody,
  DownloadFileParams,
  DownloadFileQueryParams,
} from "@workspace/api-zod";
import {
  storeFile,
  getFile,
  storeCleanedVersion,
  storeExportToken,
  computeColumnInfo,
} from "../lib/fileStore";
import { applyCleaningOperations } from "../lib/cleaner";

const router: IRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = [
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "application/vnd.ms-excel",
      "text/csv",
      "application/csv",
    ];
    const allowedExts = [".xlsx", ".xls", ".csv"];
    const ext = "." + file.originalname.split(".").pop()?.toLowerCase();
    if (allowed.includes(file.mimetype) || allowedExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("Only Excel and CSV files are allowed"));
    }
  },
});

router.post("/files/upload", upload.single("file"), async (req, res): Promise<void> => {
  if (!req.file) {
    res.status(400).json({ error: "no_file", message: "No file uploaded" });
    return;
  }

  const stored = storeFile(req.file.buffer, req.file.originalname, req.file.size);
  req.log.info({ fileId: stored.fileId }, "File uploaded");

  res.json({
    fileId: stored.fileId,
    fileName: stored.fileName,
    fileSize: stored.fileSize,
    rowCount: stored.rows.length,
    columnCount: stored.columns.length,
    columns: stored.columns,
    sheets: stored.sheets,
    selectedSheet: stored.selectedSheet,
  });
});

router.get("/files/:fileId", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.fileId) ? req.params.fileId[0] : req.params.fileId;
  const params = GetFileDataParams.safeParse({ fileId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "invalid_params", message: params.error.message });
    return;
  }

  const queryParsed = GetFileDataQueryParams.safeParse(req.query);
  const page = queryParsed.success ? (queryParsed.data.page ?? 1) : 1;
  const pageSize = queryParsed.success ? (queryParsed.data.pageSize ?? 100) : 100;

  const file = getFile(params.data.fileId);
  if (!file) {
    res.status(404).json({ error: "not_found", message: "File not found" });
    return;
  }

  const totalRows = file.rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
  const start = (page - 1) * pageSize;
  const rows = file.rows.slice(start, start + pageSize);

  res.json({
    fileId: file.fileId,
    fileName: file.fileName,
    columns: file.columns,
    rows,
    totalRows,
    page,
    pageSize,
    totalPages,
  });
});

router.get("/files/:fileId/stats", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.fileId) ? req.params.fileId[0] : req.params.fileId;
  const params = GetFileStatsParams.safeParse({ fileId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "invalid_params", message: params.error.message });
    return;
  }

  const file = getFile(params.data.fileId);
  if (!file) {
    res.status(404).json({ error: "not_found", message: "File not found" });
    return;
  }

  const columnInfos = file.columns.map((col) => computeColumnInfo(col, file.rows));

  const duplicateRows = (() => {
    const seen = new Set<string>();
    let count = 0;
    for (const row of file.rows) {
      const key = file.columns.map((c) => String(row[c] ?? "")).join("||");
      if (seen.has(key)) count++;
      else seen.add(key);
    }
    return count;
  })();

  const emptyRows = file.rows.filter((row) =>
    Object.values(row).every((v) => v == null || v === "")
  ).length;

  const totalCells = file.rows.length * file.columns.length;
  const nullCells = columnInfos.reduce((sum, c) => sum + c.nullCount, 0);
  const qualityScore = totalCells > 0
    ? Math.round(100 - (nullCells / totalCells) * 50 - (duplicateRows / Math.max(1, file.rows.length)) * 30 - (emptyRows / Math.max(1, file.rows.length)) * 20)
    : 100;

  res.json({
    fileId: file.fileId,
    fileName: file.fileName,
    totalRows: file.rows.length,
    totalColumns: file.columns.length,
    duplicateRows,
    emptyRows,
    columns: columnInfos,
    qualityScore: Math.max(0, Math.min(100, qualityScore)),
  });
});

router.post("/files/:fileId/clean", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.fileId) ? req.params.fileId[0] : req.params.fileId;
  const params = CleanFileParams.safeParse({ fileId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "invalid_params", message: params.error.message });
    return;
  }

  const file = getFile(params.data.fileId);
  if (!file) {
    res.status(404).json({ error: "not_found", message: "File not found" });
    return;
  }

  const bodyParsed = CleanFileBody.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({ error: "invalid_body", message: bodyParsed.error.message });
    return;
  }

  const { operations, previewOnly } = bodyParsed.data;

  const result = applyCleaningOperations(file, operations as Parameters<typeof applyCleaningOperations>[1]);

  let cleanedFileId: string | undefined;
  if (!previewOnly) {
    cleanedFileId = uuidv4();
    storeCleanedVersion(file.fileId, cleanedFileId, result.rows, result.columns);
  }

  res.json({
    fileId: file.fileId,
    operationsApplied: operations.length,
    rowsBefore: file.rows.length,
    rowsAfter: result.rows.length,
    rowsRemoved: file.rows.length - result.rows.length,
    changesSummary: result.changesSummary,
    preview: result.rows.slice(0, 50),
    columns: result.columns,
    ...(cleanedFileId ? { cleanedFileId } : {}),
  });
});

router.post("/files/:fileId/export", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.fileId) ? req.params.fileId[0] : req.params.fileId;
  const params = ExportFileParams.safeParse({ fileId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "invalid_params", message: params.error.message });
    return;
  }

  const file = getFile(params.data.fileId);
  if (!file) {
    res.status(404).json({ error: "not_found", message: "File not found" });
    return;
  }

  const bodyParsed = ExportFileBody.safeParse(req.body);
  if (!bodyParsed.success) {
    res.status(400).json({ error: "invalid_body", message: bodyParsed.error.message });
    return;
  }

  const { cleanedFileId, format, fileName } = bodyParsed.data;

  const token = uuidv4();
  const exportFileName = fileName ?? `cleaned_${file.fileName.replace(/\.(xlsx|xls|csv)$/i, "")}.${format}`;

  storeExportToken(file.fileId, token, cleanedFileId ?? "", format, exportFileName);

  res.json({
    downloadUrl: `/api/files/${file.fileId}/download?token=${token}`,
    fileName: exportFileName,
    token,
  });
});

router.get("/files/:fileId/download", async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.fileId) ? req.params.fileId[0] : req.params.fileId;
  const params = DownloadFileParams.safeParse({ fileId: rawId });
  if (!params.success) {
    res.status(400).json({ error: "invalid_params", message: params.error.message });
    return;
  }

  const queryParsed = DownloadFileQueryParams.safeParse(req.query);
  if (!queryParsed.success) {
    res.status(400).json({ error: "invalid_token", message: "Token required" });
    return;
  }

  const file = getFile(params.data.fileId);
  if (!file) {
    res.status(404).json({ error: "not_found", message: "File not found" });
    return;
  }

  const tokenData = file.exportTokens.get(queryParsed.data.token);
  if (!tokenData) {
    res.status(400).json({ error: "invalid_token", message: "Invalid or expired token" });
    return;
  }

  let rows: Record<string, unknown>[];
  let columns: string[];

  if (tokenData.cleanedFileId && file.cleanedVersions.has(tokenData.cleanedFileId)) {
    const cleaned = file.cleanedVersions.get(tokenData.cleanedFileId)!;
    rows = cleaned.rows;
    columns = cleaned.columns;
  } else {
    rows = file.rows;
    columns = file.columns;
  }

  if (tokenData.format === "csv") {
    const csvRows = [columns.join(",")];
    for (const row of rows) {
      csvRows.push(
        columns.map((col) => {
          const val = String(row[col] ?? "");
          return val.includes(",") || val.includes('"') || val.includes("\n")
            ? `"${val.replaceAll('"', '""')}"`
            : val;
        }).join(",")
      );
    }
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${tokenData.fileName}"`);
    res.send(csvRows.join("\n"));
  } else {
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows, { header: columns });
    XLSX.utils.book_append_sheet(wb, ws, "Cleaned Data");
    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${tokenData.fileName}"`);
    res.send(buffer);
  }
});

export default router;
