import test from "node:test";
import assert from "node:assert/strict";
import ExcelJS from "exceljs";
import { extractDocumentText, validateDocumentSignature } from "../src/business-ai/document-extract.ts";

const toArrayBuffer = (value) => {
  const bytes = value instanceof Uint8Array ? value : new Uint8Array(value);
  return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
};

test("extracts UTF-8 CSV and removes a leading BOM", async () => {
  const input = toArrayBuffer(new TextEncoder().encode("\uFEFFname,amount\nAlpha,12"));
  const result = await extractDocumentText("report.csv", input);
  assert.equal(result, "name,amount\nAlpha,12");
});

test("extracts worksheet names and cell values from XLSX", async () => {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Sales");
  sheet.addRow(["Item", "Amount"]);
  sheet.addRow(["Alpha", 12]);
  const result = await extractDocumentText("report.xlsx", toArrayBuffer(await workbook.xlsx.writeBuffer()));
  assert.match(result, /ورقة العمل: Sales/);
  assert.match(result, /Item \| Amount/);
  assert.match(result, /Alpha \| 12/);
});

test("rejects legacy XLS with a clear conversion instruction", async () => {
  await assert.rejects(
    extractDocumentText("legacy.xls", new ArrayBuffer(0)),
    /XLS غير مدعومة/
  );
});

test("rejects unsupported file extensions", async () => {
  await assert.rejects(
    extractDocumentText("notes.docx", new ArrayBuffer(0)),
    /نوع الملف غير مدعوم/
  );
});

test("caps extracted text at the configured preview limit", async () => {
  const input = toArrayBuffer(new TextEncoder().encode("x".repeat(120_001)));
  const result = await extractDocumentText("large.csv", input);
  assert.ok(result.length < 120_100);
  assert.match(result, /تم اقتطاع النص عند الحد الآمن للمعاينة/);
});

test("accepts PDF files with a PDF header", () => {
  validateDocumentSignature("report.pdf", new TextEncoder().encode("%PDF-1.7\\n"));
});

test("rejects a PDF extension when the content is not PDF", () => {
  assert.throws(
    () => validateDocumentSignature("report.pdf", new TextEncoder().encode("not a pdf")),
    /لا يطابق صيغة PDF/
  );
});

test("rejects a PDF marker embedded after a non-PDF file prefix", () => {
  assert.throws(
    () => validateDocumentSignature("report.pdf", new TextEncoder().encode("not-pdf:%PDF-1.7")),
    /لا يطابق صيغة PDF/
  );
});

test("accepts XLSX ZIP signatures and rejects mismatched content", () => {
  validateDocumentSignature("report.xlsx", new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x00]));
  assert.throws(
    () => validateDocumentSignature("report.xlsx", new TextEncoder().encode("plain text")),
    /لا يطابق صيغة Excel XLSX/
  );
});

test("accepts legacy XLS OLE signatures and rejects mismatched content", () => {
  validateDocumentSignature("legacy.xls", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  assert.throws(
    () => validateDocumentSignature("legacy.xls", new TextEncoder().encode("plain text")),
    /لا يطابق صيغة Excel XLS القديمة/
  );
});

test("rejects empty CSV files", () => {
  assert.throws(
    () => validateDocumentSignature("empty.csv", new Uint8Array()),
    /فارغ أو يحتوي بيانات ثنائية/
  );
});

test("rejects binary content uploaded with a CSV extension", () => {
  assert.throws(
    () => validateDocumentSignature("report.csv", new Uint8Array([0x61, 0x00, 0x62])),
    /ثنائية غير صالحة/
  );
});
