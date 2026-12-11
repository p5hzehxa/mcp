const MAX_EXTRACTED_CHARS = 120_000;
const MAX_PDF_PAGES = 60;
const MAX_SHEET_ROWS = 1_000;

function limitText(value: string): string {
  return value.length > MAX_EXTRACTED_CHARS
    ? value.slice(0, MAX_EXTRACTED_CHARS) + "\n\n[تم اقتطاع النص عند الحد الآمن للمعاينة]"
    : value;
}

export async function extractDocumentText(
  filename: string,
  data: ArrayBuffer
): Promise<string> {
  const extension = filename.split(".").pop()?.toLowerCase();

  if (extension === "pdf") {
    const pdfjs = await import("pdfjs-dist");
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url
    ).toString();
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(data) }).promise;
    const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
    const pages: string[] = [];
    let hasExtractableText = false;
    for (let pageNumber = 1; pageNumber <= pageCount; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const text = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean)
        .join(" ");
      if (text.trim()) hasExtractableText = true;
      pages.push(`[الصفحة ${pageNumber}]\n${text}`);
    }
    if (!hasExtractableText) {
      throw new Error("لم يُعثر على نص قابل للاستخراج. قد يكون PDF ممسوحاً ضوئياً ويحتاج OCR.");
    }
    if (pdf.numPages > MAX_PDF_PAGES) {
      pages.push(`[تمت معالجة أول ${MAX_PDF_PAGES} صفحة فقط من أصل ${pdf.numPages}]`);
    }
    return limitText(pages.join("\n\n"));
  }

  if (extension === "xlsx") {
    const { default: ExcelJS } = await import("exceljs");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(data);
    const sheets: string[] = [];
    workbook.eachSheet((worksheet) => {
      const rows: string[] = [];
      const lastRow = Math.min(worksheet.rowCount, MAX_SHEET_ROWS);
      for (let rowNumber = 1; rowNumber <= lastRow; rowNumber += 1) {
        const row = worksheet.getRow(rowNumber);
        if (!row.hasValues) continue;
        const cells = row.values as unknown[];
        rows.push(cells.slice(1).map((cell) => {
          if (cell === null || cell === undefined) return "";
          if (typeof cell === "object" && "text" in cell) return String(cell.text ?? "");
          if (typeof cell === "object" && "result" in cell) return String(cell.result ?? "");
          return String(cell);
        }).join(" | "));
      }
      sheets.push(`[ورقة العمل: ${worksheet.name}]\n${rows.join("\n")}`);
    });
    const result = limitText(sheets.join("\n\n"));
    if (!result.trim()) throw new Error("ملف Excel لا يحتوي على بيانات قابلة للاستخراج.");
    return result;
  }

  if (extension === "csv") {
    const text = new TextDecoder("utf-8", { fatal: false }).decode(data);
    return limitText(text.replace(/^\uFEFF/, ""));
  }

  if (extension === "xls") {
    throw new Error("ملفات Excel القديمة XLS غير مدعومة في المعالجة المحلية حالياً. احفظ الملف بصيغة XLSX ثم أعد رفعه.");
  }

  throw new Error("نوع الملف غير مدعوم للاستخراج.");
}

const PDF_SIGNATURE = new TextEncoder().encode("%PDF-");
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];
const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

function startsWithBytes(data: Uint8Array, signature: number[]): boolean {
  return signature.every((byte, index) => data[index] === byte);
}

/**
 * Lightweight file-format validation before storage. This is not malware
 * scanning and must not be treated as proof that a document is safe.
 */
export function validateDocumentSignature(filename: string, data: Uint8Array): void {
  const extension = filename.split(".").pop()?.toLowerCase();
  const sample = data.subarray(0, Math.min(data.length, 4096));

  if (extension === "pdf") {
    if (!startsWithBytes(data, Array.from(PDF_SIGNATURE))) {
      throw new Error("محتوى الملف لا يطابق صيغة PDF.");
    }
    return;
  }

  if (extension === "xlsx") {
    if (!startsWithBytes(sample, ZIP_SIGNATURE)) {
      throw new Error("محتوى الملف لا يطابق صيغة Excel XLSX.");
    }
    return;
  }

  if (extension === "xls") {
    if (!startsWithBytes(sample, OLE_SIGNATURE)) {
      throw new Error("محتوى الملف لا يطابق صيغة Excel XLS القديمة.");
    }
    return;
  }

  if (extension === "csv") {
    if (sample.length === 0 || sample.includes(0)) {
      throw new Error("ملف CSV فارغ أو يحتوي بيانات ثنائية غير صالحة.");
    }
    if (
      startsWithBytes(sample, ZIP_SIGNATURE) ||
      startsWithBytes(sample, OLE_SIGNATURE) ||
      new TextDecoder().decode(sample.subarray(0, 1024)).includes("%PDF-")
    ) {
      throw new Error("محتوى الملف لا يطابق صيغة CSV.");
    }
    return;
  }

  throw new Error("نوع الملف غير مدعوم للتحقق.");
}
