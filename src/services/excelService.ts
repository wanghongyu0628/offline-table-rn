// Excel 导入导出服务 — 支持图片嵌入 Excel
import { Cell, Field, FieldType, Row } from "@/types/database";
import { File, Paths } from "expo-file-system";
import * as XLSX from "xlsx";
import JSZip from "jszip";

// 媒体文件接口
interface MediaFile {
  id: string;
  url: string;
  name: string;
  type: "image" | "file";
}

// 待嵌入的图片信息
interface EmbeddedImage {
  rowIndex: number; // 0-based
  colIndex: number; // 0-based
  base64: string;   // 不含前缀的纯 base64
  ext: string;      // png / jpeg
}

// ============================================================
// 导入
// ============================================================

export const importFromExcel = async (
  filePath: string,
): Promise<{ fields: Field[]; rows: Row[] }> => {
  try {
    const file = new File(filePath);
    const fileData = await file.base64();

    const workbook = XLSX.read(fileData, { type: "base64" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false }) as any[][];
    if (jsonData.length === 0) throw new Error("Excel 文件为空");

    const headers = jsonData[0] as string[];
    const dataRows = jsonData.slice(1);

    const fields: Field[] = headers.map((h, i) => ({
      id: `field_${Date.now()}_${i}`,
      name: h || `Column ${i + 1}`,
      type: FieldType.RichText,
      visibility: 0 as any,
      isPrimary: i === 0,
    }));

    const rows: Row[] = dataRows
      .filter((r) => r && r.length > 0)
      .map((dr, ri) => {
        const cells = new Map<string, Cell>();
        fields.forEach((f, fi) => {
          cells.set(f.id, { fieldId: f.id, value: dr[fi] || "" });
        });
        return {
          id: `row_${Date.now()}_${ri}`,
          cells,
          createdAt: Date.now(),
          modifiedAt: Date.now(),
          height: 52,
          visibility: true,
        };
      });

    return { fields, rows };
  } catch (error) {
    console.error("导入 Excel 失败:", error);
    throw error;
  }
};

// ============================================================
// 导出（含图片嵌入）
// ============================================================

export const exportToExcel = async (
  fields: Field[],
  rows: Row[],
  fileName: string = "export",
): Promise<string> => {
  try {
    // 1) 用 SheetJS 生成基础 xlsx（纯文本）
    const headers = fields.map((f) => f.name);
    const mediaFieldIndices = new Set<number>();
    fields.forEach((f, i) => {
      if (f.type === FieldType.Media) mediaFieldIndices.add(i);
    });

    const dataRows = rows.map((row) =>
      fields.map((field) => {
        const cell = row.cells.get(field.id);
        return cellToText(cell, field.type);
      })
    );

    const wsData = [headers, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // 媒体列加宽，行加高
    for (let c = 0; c < fields.length; c++) {
      if (mediaFieldIndices.has(c)) {
        if (!ws["!cols"]) ws["!cols"] = [];
        ws["!cols"][c] = { wch: 20 };
      }
    }
    for (let r = 1; r <= rows.length; r++) {
      if (!ws["!rows"]) ws["!rows"] = [];
      ws["!rows"][r] = { hpt: 60 };
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const xlsxBase64 = XLSX.write(wb, { bookType: "xlsx", type: "base64" });

    // 2) 收集可嵌入的本地图片
    const images: EmbeddedImage[] = [];
    for (let ri = 0; ri < rows.length; ri++) {
      for (let fi = 0; fi < fields.length; fi++) {
        if (!mediaFieldIndices.has(fi)) continue;
        const cell = rows[ri].cells.get(fields[fi].id);
        if (!cell?.value) continue;
        const files: MediaFile[] = Array.isArray(cell.value) ? cell.value : [];
        // 只嵌入第一张图片
        const img = files.find((f) => f.type === "image" && isLocalUri(f.url));
        if (!img) continue;
        const base64 = await readLocalFileBase64(img.url);
        if (!base64) continue;
        images.push({
          rowIndex: ri + 1, // +1 因为第 0 行是表头
          colIndex: fi,
          base64,
          ext: guessExt(img.name, img.url),
        });
      }
    }

    // 3) 无图片 → 直接输出 xlsx
    if (images.length === 0) {
      const outFile = new File(Paths.cache, `${fileName}.xlsx`);
      outFile.create({ overwrite: true });
      outFile.write(xlsxBase64, { encoding: "base64" });
      return outFile.uri;
    }

    // 4) 有图片 → 打开 xlsx ZIP，注入图片资源
    const xlsxBinary = base64ToUint8Array(xlsxBase64);
    const zip = await JSZip.loadAsync(xlsxBinary);

    // 写入图片文件
    for (let i = 0; i < images.length; i++) {
      zip.file(`xl/media/image${i + 1}.${images[i].ext}`, images[i].base64, { base64: true });
    }

    // 生成 drawing XML
    let drawingXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
    drawingXml += `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">\n`;

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      const col = img.colIndex;
      const row = img.rowIndex;
      const nextCol = col + 1;
      const nextRow = row + 1;
      drawingXml += `  <xdr:twoCellAnchor editAs="oneCell">\n`;
      drawingXml += `    <xdr:from><xdr:col>${col}</xdr:col><xdr:colOff>30000</xdr:colOff><xdr:row>${row}</xdr:row><xdr:rowOff>30000</xdr:rowOff></xdr:from>\n`;
      drawingXml += `    <xdr:to><xdr:col>${nextCol}</xdr:col><xdr:colOff>1200000</xdr:colOff><xdr:row>${nextRow}</xdr:row><xdr:rowOff>3200000</xdr:rowOff></xdr:to>\n`;
      drawingXml += `    <xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 1}" name="Image ${i + 1}"/><xdr:cNvPicPr/><xdr:nvPr/></xdr:nvPicPr>\n`;
      drawingXml += `      <xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>\n`;
      drawingXml += `      <xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1143000" cy="3149600"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>\n`;
      drawingXml += `    </xdr:pic><xdr:clientData/></xdr:twoCellAnchor>\n`;
    }

    drawingXml += `</xdr:wsDr>`;
    zip.file("xl/drawings/drawing1.xml", drawingXml);

    // drawing 关系文件
    let drawingRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
    drawingRels += `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n`;
    for (let i = 0; i < images.length; i++) {
      drawingRels += `  <Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${i + 1}.${images[i].ext}"/>\n`;
    }
    drawingRels += `</Relationships>`;
    zip.file("xl/drawings/_rels/drawing1.xml.rels", drawingRels);

    // sheet1 关系文件（引用 drawing）
    const existingRels = await zip.file("xl/worksheets/_rels/sheet1.xml.rels")?.async("string");
    let sheetRels: string;
    if (existingRels) {
      // 在已有 Relationships 中追加 drawing 关系
      sheetRels = existingRels.replace(
        "</Relationships>",
        `  <Relationship Id="rIdDwg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>\n</Relationships>`
      );
    } else {
      sheetRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n`;
      sheetRels += `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">\n`;
      sheetRels += `  <Relationship Id="rIdDwg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>\n`;
      sheetRels += `</Relationships>`;
    }
    zip.file("xl/worksheets/_rels/sheet1.xml.rels", sheetRels);

    // 更新 [Content_Types].xml — 追加 png/jpeg 默认类型和 drawing override
    const ctXml = await zip.file("[Content_Types].xml")!.async("string");
    let ctModified = ctXml;

    const exts = new Set(images.map((img) => img.ext));
    for (const ext of exts) {
      const mime = ext === "jpg" || ext === "jpeg" ? "image/jpeg" : "image/png";
      if (!ctModified.includes(`Extension="${ext}"`)) {
        ctModified = ctModified.replace(
          "</Types>",
          `  <Default Extension="${ext}" ContentType="${mime}"/>\n</Types>`
        );
      }
    }
    if (!ctModified.includes("drawings/drawing1.xml")) {
      ctModified = ctModified.replace(
        "</Types>",
        `  <Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.spreadsheetDrawing+xml"/>\n</Types>`
      );
    }
    zip.file("[Content_Types].xml", ctModified);

    // 在 sheet1.xml 中添加 drawing 引用
    const sheetXml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    if (!sheetXml.includes("drawing")) {
      const updatedSheet = sheetXml.replace(
        "</worksheet>",
        `  <drawing r:id="rIdDwg1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>\n</worksheet>`
      );
      zip.file("xl/worksheets/sheet1.xml", updatedSheet);
    }

    // 5) 输出最终 xlsx
    const finalBase64 = await zip.generateAsync({ type: "base64" });
    const outFile = new File(Paths.cache, `${fileName}.xlsx`);
    outFile.create({ overwrite: true });
    outFile.write(finalBase64, { encoding: "base64" });
    return outFile.uri;
  } catch (error) {
    console.error("导出 Excel 失败:", error);
    throw error;
  }
};

// ============================================================
// 工具函数
// ============================================================

const cellToText = (cell: Cell | undefined, fieldType: FieldType): string => {
  if (!cell) return "";
  const v = cell.value;
  if (v === null || v === undefined) return "";
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (typeof v === "boolean") return v ? "Yes" : "No";

  if (Array.isArray(v)) {
    if (v.length === 0) return "";
    // 媒体文件 — 写文件名（图片会被嵌入，这里留文件名作参考）
    if (fieldType === FieldType.Media && v[0]?.url !== undefined) {
      return v.map((f: any) => f.name || f.url || "").join(", ");
    }
    // 选择选项
    return v.map((o: any) => (typeof o === "object" ? o.name : o)).join(", ");
  }

  if (typeof v === "object") {
    if (v.name) return v.name;
  }

  return String(v);
};

const isLocalUri = (uri: string) =>
  uri.startsWith("file://") || uri.startsWith("content://") || uri.startsWith("asset://");

const readLocalFileBase64 = async (uri: string): Promise<string | null> => {
  try {
    const file = new File(uri);
    if (!file.exists) return null;
    return await file.base64();
  } catch {
    return null;
  }
};

const guessExt = (name: string, url: string): string => {
  const ext = name?.split(".").pop()?.toLowerCase();
  if (ext && ["png", "jpg", "jpeg", "gif", "bmp", "webp"].includes(ext)) return ext === "jpg" ? "jpeg" : ext;
  const urlExt = url?.split(".").pop()?.split("?")[0]?.toLowerCase();
  if (urlExt && ["png", "jpg", "jpeg", "gif", "bmp", "webp"].includes(urlExt)) return urlExt === "jpg" ? "jpeg" : urlExt;
  return "png";
};

const base64ToUint8Array = (b64: string): Uint8Array => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
};

export const isExcelFile = (fileName: string): boolean => {
  const ext = fileName.split(".").pop()?.toLowerCase();
  return ext === "xlsx" || ext === "xls";
};
