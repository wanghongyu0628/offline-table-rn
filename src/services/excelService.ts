// Excel 导入导出服务 — JSZip + OOXML 实现图片嵌入
import { Cell, Field, FieldType, Row } from "@/types/database";
import { File as FsFile, Paths } from "expo-file-system";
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
  rowIndex: number;
  colIndex: number;
  base64: string;
  ext: string;
  name: string; // 图片文件名，用于 OOXML 绘图对象名
}

// 展开列映射：媒体字段按最大图片数拆成多列
interface ExpandedCol {
  fieldIndex: number; // 原始字段索引
  imageIndex: number; // -1=非媒体列，0+=该列的第几张图
  header: string;
}

// 单张图片尺寸 (EMU) — 约 2.2cm 正方形
const IMG_SIZE = 800000;

// ============================================================
// 导入
// ============================================================

export const importFromExcel = async (
  filePath: string,
): Promise<{ fields: Field[]; rows: Row[] }> => {
  try {
    const file = new FsFile(filePath);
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
// 导出（JSZip + OOXML 图片嵌入）
// ============================================================

export const exportToExcel = async (
  fields: Field[],
  rows: Row[],
  fileName: string = "export",
): Promise<string> => {
  try {
    // 1) 统计每个媒体字段的最大图片数 → 构建展开列映射
    const maxImagesPerField = new Map<number, number>();
    for (let fi = 0; fi < fields.length; fi++) {
      if (fields[fi].type !== FieldType.Media) continue;
      let maxCount = 0;
      for (const row of rows) {
        const cell = row.cells.get(fields[fi].id);
        if (!cell?.value) continue;
        const files: MediaFile[] = Array.isArray(cell.value) ? cell.value : [];
        const imgCount = files.filter((f) => f.type === "image" && isLocalUri(f.url)).length;
        if (imgCount > maxCount) maxCount = imgCount;
      }
      maxImagesPerField.set(fi, Math.max(maxCount, 1));
    }

    // 构建展开列数组：非媒体列 1:1，媒体列按 maxCount 展开
    const expandedCols: ExpandedCol[] = [];
    for (let fi = 0; fi < fields.length; fi++) {
      if (fields[fi].type === FieldType.Media) {
        const count = maxImagesPerField.get(fi) || 1;
        for (let idx = 0; idx < count; idx++) {
          expandedCols.push({
            fieldIndex: fi,
            imageIndex: idx,
            header: count === 1 ? fields[fi].name : `${fields[fi].name} (${idx + 1})`,
          });
        }
      } else {
        expandedCols.push({
          fieldIndex: fi,
          imageIndex: -1,
          header: fields[fi].name,
        });
      }
    }

    // 2) 用展开列生成 xlsx
    const headers = expandedCols.map((col) => col.header);
    const dataRows = rows.map((row) =>
      expandedCols.map((col) => {
        const cell = row.cells.get(fields[col.fieldIndex].id);
        if (col.imageIndex >= 0) {
          // 媒体列：图片以浮动方式嵌入，单元格留空
          return "";
        }
        return cellToText(cell, fields[col.fieldIndex].type);
      })
    );

    const wsData = [headers, ...dataRows];
    const ws = XLSX.utils.aoa_to_sheet(wsData);

    // 媒体列加宽、行加高
    expandedCols.forEach((col, c) => {
      if (col.imageIndex >= 0) {
        if (!ws["!cols"]) ws["!cols"] = [];
        ws["!cols"][c] = { wch: 20 };
      }
    });
    for (let r = 1; r <= rows.length; r++) {
      if (!ws["!rows"]) ws["!rows"] = [];
      ws["!rows"][r] = { hpt: 36 };
    }

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Sheet1");
    const xlsxBase64 = XLSX.write(wb, { bookType: "xlsx", type: "base64" });

    // 3) 收集图片 — 每张图对应展开后的独立列
    const images: EmbeddedImage[] = [];
    const imageTasks: Promise<void>[] = [];
    for (let ri = 0; ri < rows.length; ri++) {
      for (let ci = 0; ci < expandedCols.length; ci++) {
        const col = expandedCols[ci];
        if (col.imageIndex < 0) continue;
        imageTasks.push((async () => {
          const cell = rows[ri].cells.get(fields[col.fieldIndex].id);
          if (!cell?.value) return;
          const files: MediaFile[] = Array.isArray(cell.value) ? cell.value : [];
          const imgs = files.filter((f) => f.type === "image" && isLocalUri(f.url));
          if (col.imageIndex >= imgs.length) return;
          const img = imgs[col.imageIndex];
          const base64 = await readLocalFileBase64(img.url);
          if (!base64) return;
          images.push({
            rowIndex: ri + 1,
            colIndex: ci,
            base64,
            ext: guessExt(img.name, img.url),
            name: sanitizeImageName(img.name, ri + 1, col.imageIndex + 1),
          });
        })());
      }
    }
    await Promise.all(imageTasks);

    // 3) 无图片 → 直接输出 xlsx
    if (images.length === 0) {
      const outFile = new FsFile(Paths.cache, `${fileName}.xlsx`);
      outFile.create({ overwrite: true });
      outFile.write(xlsxBase64, { encoding: "base64" });
      return outFile.uri;
    }

    // 4) 有图片 → JSZip 注入 OOXML 资源
    const xlsxBinary = base64ToUint8Array(xlsxBase64);
    const zip = await JSZip.loadAsync(xlsxBinary);

    // 写入图片文件到 xl/media/
    for (let i = 0; i < images.length; i++) {
      zip.file(`xl/media/image${i + 1}.${images[i].ext}`, images[i].base64, { base64: true });
    }

    // drawing1.xml — 图片定位（每张图独占一列）
    let drawing = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
    drawing += `<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing"`;
    drawing += ` xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"`;
    drawing += ` xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">`;

    for (let i = 0; i < images.length; i++) {
      const { colIndex: c, rowIndex: r, name: imgName } = images[i];
      drawing += `<xdr:oneCellAnchor>`;
      drawing += `<xdr:from><xdr:col>${c}</xdr:col><xdr:colOff>5000</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>5000</xdr:rowOff></xdr:from>`;
      drawing += `<xdr:ext cx="${IMG_SIZE}" cy="${IMG_SIZE}"/>`;
      drawing += `<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${i + 1}" name="${escapeXml(imgName)}"/><xdr:cNvPicPr/><xdr:nvPr/></xdr:nvPicPr>`;
      drawing += `<xdr:blipFill><a:blip r:embed="rId${i + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>`;
      drawing += `<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${IMG_SIZE}" cy="${IMG_SIZE}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr>`;
      drawing += `</xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`;
    }
    drawing += `</xdr:wsDr>`;
    zip.file("xl/drawings/drawing1.xml", drawing);

    // drawing 关系文件
    let drels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
    drels += `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`;
    for (let i = 0; i < images.length; i++) {
      drels += `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${i + 1}.${images[i].ext}"/>`;
    }
    drels += `</Relationships>`;
    zip.file("xl/drawings/_rels/drawing1.xml.rels", drels);

    // sheet1 关系文件
    const existingSheetRels = await zip.file("xl/worksheets/_rels/sheet1.xml.rels")?.async("string");
    let sheetRels: string;
    if (existingSheetRels) {
      sheetRels = existingSheetRels.replace(
        "</Relationships>",
        `<Relationship Id="rIdDwg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>\n</Relationships>`
      );
    } else {
      sheetRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>`;
      sheetRels += `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`;
      sheetRels += `<Relationship Id="rIdDwg1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>`;
      sheetRels += `</Relationships>`;
    }
    zip.file("xl/worksheets/_rels/sheet1.xml.rels", sheetRels);

    // 更新 [Content_Types].xml
    const ctXml = await zip.file("[Content_Types].xml")!.async("string");
    let ctMod = ctXml;
    const exts = new Set(images.map((img) => img.ext));
    for (const ext of exts) {
      const mime = ext === "jpeg" ? "image/jpeg" : "image/png";
      if (!ctMod.includes(`Extension="${ext}"`)) {
        ctMod = ctMod.replace("</Types>", `<Default Extension="${ext}" ContentType="${mime}"/>\n</Types>`);
      }
    }
    if (!ctMod.includes("drawings/drawing1.xml")) {
      ctMod = ctMod.replace("</Types>", `<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawingml.spreadsheetDrawing+xml"/>\n</Types>`);
    }
    zip.file("[Content_Types].xml", ctMod);

    // sheet1.xml 添加 drawing 引用
    const sheetXml = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    if (!sheetXml.includes("drawing")) {
      zip.file("xl/worksheets/sheet1.xml", sheetXml.replace(
        "</worksheet>",
        `<drawing r:id="rIdDwg1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/>\n</worksheet>`
      ));
    }

    // 5) 输出最终 xlsx
    const finalBase64 = await zip.generateAsync({ type: "base64" });
    const outFile = new FsFile(Paths.cache, `${fileName}.xlsx`);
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
    if (fieldType === FieldType.Media && v[0]?.url !== undefined) {
      return v.map((f: any) => f.name || "").join(", ");
    }
    return v.map((o: any) => (typeof o === "object" ? o.name : o)).join(", ");
  }

  if (typeof v === "object" && v.name) return v.name;
  return String(v);
};

const isLocalUri = (uri: string) =>
  uri.startsWith("file://") || uri.startsWith("content://") || uri.startsWith("asset://");

// 生成干净的图片名称：优先用原始文件名，去掉扩展名中的特殊字符
const sanitizeImageName = (rawName: string, row: number, imgIdx: number): string => {
  if (rawName) {
    // 去掉扩展名，只保留主文件名
    const base = rawName.replace(/\.[^.]+$/, "");
    // 替换特殊字符为下划线
    const clean = base.replace(/[\\/:*?"<>|]/g, "_").trim();
    if (clean) return clean;
  }
  return `Row${row}_Img${imgIdx}`;
};

// XML 属性值转义
const escapeXml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const readLocalFileBase64 = async (uri: string): Promise<string | null> => {
  try {
    const file = new FsFile(uri);
    if (!file.exists) return null;
    return await file.base64();
  } catch {
    return null;
  }
};

const guessExt = (name: string, url: string): string => {
  const ext = name?.split(".").pop()?.toLowerCase();
  if (ext && ["png", "jpg", "jpeg", "gif"].includes(ext)) return ext === "jpg" ? "jpeg" : ext;
  const urlExt = url?.split(".").pop()?.split("?")[0]?.toLowerCase();
  if (urlExt && ["png", "jpg", "jpeg", "gif"].includes(urlExt)) return urlExt === "jpg" ? "jpeg" : urlExt;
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
