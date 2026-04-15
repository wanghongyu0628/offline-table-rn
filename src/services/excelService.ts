// Excel 导入导出服务 — JSZip + OOXML 实现图片嵌入
// 大文件（>100MB）：native ZIP 解压 + 手动 OOXML 解析，避免 OOM
// 小文件（≤100MB）：全量 base64 + JSZip，保持兼容性
import { Cell, Field, FieldType, FieldVisibility, MediaFile, Row } from "@/types/database";
import { File as FsFile, Directory as FsDir, Paths } from "expo-file-system";
import * as XLSX from "xlsx";
import JSZip from "jszip";
import { ZipExtractor } from "../../modules/expo-zip-extractor/src";
import { ensureMediaDir, getImportTempDir } from "./storageService";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
import { scanImageForQrCode } from "./qrScanService";

// 二维码扫描统计：按字段维度
export interface QrFieldStats {
  fieldName: string;
  totalImages: number;
  recognized: number;
}

export interface QrScanStats {
  fields: QrFieldStats[];
}

// 待嵌入的图片信息
interface EmbeddedImage {
  rowIndex: number;
  colIndex: number;
  base64: string;
  ext: string;
  name: string; // 图片文件名，用于 OOXML 绘图对象名
}

// DISPIMG 单元格图片位置（Excel 365 / WPS 单元格内嵌图片）
interface DispImgCell {
  row: number;   // Excel 行索引（1-based，row 1 = 第一行数据）
  col: number;   // Excel 列索引（0-based）
  imgId: string; // DISPIMG 公式中的图片 ID
}

// 展开列映射：媒体字段按最大图片数拆成多列
interface ExpandedCol {
  fieldIndex: number; // 原始字段索引
  imageIndex: number; // -1=非媒体列，-2=QR码列，0+=该列的第几张图
  header: string;
}

// 单张图片尺寸 (EMU) — 约 2.2cm 正方形
const IMG_SIZE = 800000;

// 导入文件大小上限（100MB）— 超过此值 base64 编码后会 OOM
const MAX_IMPORT_SIZE = 100 * 1024 * 1024;

// ---- 导入图片：内部类型 ----

// OOXML 绘图锚点
interface DrawingAnchor {
  row: number;  // Excel 行索引（0-based，含表头）
  col: number;  // Excel 列索引（0-based）
  rId: string;  // 关系 ID
}

// 绘图关系条目
interface DrawingRel {
  rId: string;
  target: string; // 相对路径，如 "../media/image1.png"
}

// 图片映射：key = "excelRow_excelCol" → MediaFile[]
type ImageMap = Map<string, MediaFile[]>;

// ============================================================
// 大文件导入：native ZIP 解压 + OOXML 手动解析（无大块内存分配）
// ============================================================

// OOXML 列字母 → 数字索引（A=0, B=1, …, Z=25, AA=26, …）
const colLetterToIndex = (letters: string): number => {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return idx - 1;
};

// 从解压目录读取 sharedStrings.xml → string[]
const parseSharedStrings = async (extractDir: FsFile | FsDir): Promise<string[]> => {
  const ssFile = new FsFile(extractDir, "xl/sharedStrings.xml");
  if (!ssFile.exists) return [];
  const xml = await ssFile.text();
  const strings: string[] = [];
  const siRegex = /<si>([\s\S]*?)<\/si>/g;
  let m: RegExpExecArray | null;
  while ((m = siRegex.exec(xml)) !== null) {
    // 取 <t> 文本（可能带 xml:space="preserve"）
    const tMatch = m[1].match(/<t[^>]*>([\s\S]*?)<\/t>/);
    strings.push(tMatch ? decodeXmlEntities(tMatch[1]) : "");
  }
  return strings;
};

// 从解压目录读取 sheet1.xml → 二维数组 string[][]
const parseSheetData = async (
  extractDir: FsFile | FsDir,
  sharedStrings: string[],
): Promise<string[][]> => {
  const sheetFile = new FsFile(extractDir, "xl/worksheets/sheet1.xml");
  if (!sheetFile.exists) return [];
  const xml = await sheetFile.text();

  const rows: string[][] = [];
  const rowRegex = /<row[^>]*>([\s\S]*?)<\/row>/g;
  let rowMatch: RegExpExecArray | null;

  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const rowXml = rowMatch[1];
    const cells: { col: number; value: string }[] = [];

    const cellRegex = /<c\s+r="([A-Z]+)(\d+)"([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRegex.exec(rowXml)) !== null) {
      const col = colLetterToIndex(cellMatch[1]);
      const attrs = cellMatch[3];
      const body = cellMatch[4] || "";

      const typeMatch = attrs.match(/t="([^"]+)"/);
      const type = typeMatch ? typeMatch[1] : "n";

      const vMatch = body.match(/<v>([\s\S]*?)<\/v>/);
      const v = vMatch ? vMatch[1] : "";

      let value: string;
      if (type === "s" && v) {
        // 共享字符串
        value = sharedStrings[parseInt(v, 10)] ?? "";
      } else if (type === "b") {
        value = v === "1" ? "TRUE" : "FALSE";
      } else if (type === "str" || type === "inlineStr") {
        // 内联字符串
        const tMatch = body.match(/<t[^>]*>([\s\S]*?)<\/t>/);
        value = tMatch ? decodeXmlEntities(tMatch[1]) : v;
      } else {
        value = v;
      }

      cells.push({ col, value });
    }

    if (cells.length === 0) continue;

    // 展开为稀疏数组
    const maxCol = Math.max(...cells.map((c) => c.col));
    const rowData = new Array(maxCol + 1).fill("");
    for (const c of cells) rowData[c.col] = c.value;
    rows.push(rowData);
  }
  return rows;
};

// 从 sheet1.xml 中提取隐藏列索引集合
// OOXML 格式：<cols><col min="3" max="3" hidden="1" .../></cols>
const parseHiddenColumns = async (
  extractDir: FsFile | FsDir,
): Promise<Set<number>> => {
  const hidden = new Set<number>();
  const sheetFile = new FsFile(extractDir, "xl/worksheets/sheet1.xml");
  if (!sheetFile.exists) return hidden;
  const xml = await sheetFile.text();
  const colsMatch = xml.match(/<cols>([\s\S]*?)<\/cols>/);
  if (!colsMatch) return hidden;
  const colRegex = /<col[^>]*\bhidden="(?:1|true)"[^>]*\/?>/gi;
  let m: RegExpExecArray | null;
  while ((m = colRegex.exec(colsMatch[1])) !== null) {
    const minMatch = m[0].match(/min="(\d+)"/);
    const maxMatch = m[0].match(/max="(\d+)"/);
    if (minMatch && maxMatch) {
      const min = parseInt(minMatch[1], 10);
      const max = parseInt(maxMatch[1], 10);
      for (let c = min; c <= max; c++) hidden.add(c - 1); // OOXML 列号 1-based → 0-based
    }
  }
  return hidden;
};

// 从解压目录解析图片锚点 → ImageMap
// 从 worksheet rels 扫描所有 drawing 引用（大文件路径）
const findDrawingsFromSheetRels = async (extractDir: FsFile | FsDir): Promise<string[]> => {
  const drawings: string[] = [];
  const relsDir = new FsFile(extractDir, "xl/worksheets/_rels");
  try {
    const dir = relsDir as any;
    if (typeof dir.list !== 'function') return drawings;
    const relsFiles = dir.list().filter((n: string) => n.endsWith('.xml.rels'));
    for (const relsName of relsFiles) {
      const relsFile = new FsFile(relsDir, relsName);
      if (!relsFile.exists) continue;
      const xml = await relsFile.text();
      const match = xml.match(
        /Target="([^"]*drawing[^"]*\.xml)"/i,
      );
      if (match) {
        // Target 通常是相对于 worksheet 目录的路径，如 "../drawings/drawing1.xml"
        let target = match[1].replace(/\\/g, '/');
        if (target.startsWith('../')) {
          target = 'xl/' + target.replace('../', '');
        }
        const fileName = target.split('/').pop() || target;
        if (!drawings.includes(fileName)) {
          drawings.push(fileName);
        }
      }
    }
  } catch {}
  return drawings.sort((a, b) => {
    const na = parseInt(a.replace(/\D/g, ''), 10);
    const nb = parseInt(b.replace(/\D/g, ''), 10);
    return na - nb;
  });
};

const parseExtractedImages = async (
  extractDir: FsFile | FsDir,
  dbName: string,
  onProgress?: (percent: number, message: string) => void,
  dispImgCells?: DispImgCell[],
): Promise<ImageMap> => {
  const imageMap: ImageMap = new Map();
  const timestamp = Date.now();

  // 1) 扫描所有 drawing 文件（drawing1.xml, drawing2.xml, ...）
  const drawingsDir = new FsDir(extractDir as FsDir, "xl/drawings");
  console.log('[Excel导入] 大文件图片提取: drawingsDir.exists =', drawingsDir.exists);
  let drawingFiles: string[] = [];
  try {
    if (drawingsDir.exists) {
      drawingFiles = drawingsDir.list()
        .filter((n: string) => /^drawing\d+\.xml$/i.test(n))
        .sort((a: string, b: string) => {
          const na = parseInt(a.replace(/\D/g, ''), 10);
          const nb = parseInt(b.replace(/\D/g, ''), 10);
          return na - nb;
        });
    }
  } catch (e) { console.warn('[Excel导入] 扫描 drawings 目录失败:', e); }
  console.log('[Excel导入] 扫描到 drawing 文件:', drawingFiles);
  // 兜底：至少尝试 drawing1.xml
  if (drawingFiles.length === 0) {
    const fallback = new FsFile(new FsFile(extractDir, "xl/drawings"), "drawing1.xml");
    if (fallback.exists) drawingFiles = ["drawing1.xml"];
  }
  if (drawingFiles.length === 0) {
    // 尝试通过 worksheet rels 查找 drawing 引用
    drawingFiles = await findDrawingsFromSheetRels(extractDir);
  }

  // 2) 逐个 drawing 文件提取浮动图片
  const srcMediaDir = new FsDir(extractDir as FsDir, "xl/media");
  let imgIdx = 0;

  for (const drawingName of drawingFiles) {
    const drawingFile = new FsFile(extractDir, `xl/drawings/${drawingName}`);
    if (!drawingFile.exists) continue;

    const drawingXml = await drawingFile.text();
    const anchors = parseDrawingXml(drawingXml);
    if (anchors.length === 0) continue;

    // 解析对应的 rels 文件
    const relsName = `${drawingName}.rels`;
    const relsFile = new FsFile(extractDir, `xl/drawings/_rels/${relsName}`);
    if (!relsFile.exists) continue;

    const relsXml = await relsFile.text();
    const rels = parseDrawingRels(relsXml);

    // rId → 文件名（如 "image1.png"）
    const rIdToName = new Map<string, string>();
    for (const rel of rels) {
      const name = rel.target.split("/").pop() || rel.target;
      rIdToName.set(rel.rId, name);
    }

    const validAnchors = anchors.filter((a) => a.row !== 0);

    for (const anchor of validAnchors) {
      const imgName = rIdToName.get(anchor.rId);
      if (!imgName) continue;

      const srcFile = new FsFile(extractDir, `xl/media/${imgName}`);
      if (!srcFile.exists) continue;

      const ext = imgName.split(".").pop() || "png";
      const destName = `import_${timestamp}_${imgIdx}.${ext}`;

      const uri = await compressAndSaveToMedia(srcFile.uri, dbName, destName);
      if (!uri) continue;

      const key = `${anchor.row}_${anchor.col}`;
      const mf: MediaFile = {
        id: `media_${timestamp}_${imgIdx}`,
        url: uri,
        name: imgName,
        type: "image",
      };
      const existing = imageMap.get(key) || [];
      existing.push(mf);
      imageMap.set(key, existing);
      imgIdx++;

      onProgress?.(Math.min(90, Math.round((imgIdx / Math.max(1, validAnchors.length)) * 40 + 40)),
        `正在压缩图片 ${imgIdx}`);
    }
  }

  // 路径 B：单元格内图片 (xl/cellImages.xml) — Excel 365 "放置在单元格中"
  if (imageMap.size === 0) {
    try {
      const cellImagesFile = new FsFile(extractDir, "xl/cellImages.xml");
      if (cellImagesFile.exists) {
        const cellImagesXml = await cellImagesFile.text();
        const cellAnchors = parseDrawingXml(cellImagesXml);

        if (cellAnchors.length > 0) {
          const cellRelsFile = new FsFile(extractDir, "xl/_rels/cellImages.xml.rels");
          if (cellRelsFile.exists) {
            const cellRelsXml = await cellRelsFile.text();
            const cellRels = parseDrawingRels(cellRelsXml);

            const rIdToName = new Map<string, string>();
            for (const rel of cellRels) {
              const name = rel.target.split("/").pop() || rel.target;
              rIdToName.set(rel.rId, name);
            }

            // 从 worksheet XML 中找到含 cellImage 引用的单元格位置
            const imageCellPositions = await parseWorksheetForImageCellsFS(extractDir);

            for (let i = 0; i < cellAnchors.length; i++) {
              const anchor = cellAnchors[i];
              const imgName = rIdToName.get(anchor.rId);
              if (!imgName) continue;

              const cellPos = imageCellPositions[i];
              if (!cellPos || cellPos.row === 0) continue;

              const srcFile = new FsFile(extractDir, `xl/media/${imgName}`);
              if (!srcFile.exists) continue;

              const ext = imgName.split(".").pop() || "png";
              const destName = `import_${timestamp}_c${imgIdx}.${ext}`;
              const uri = await compressAndSaveToMedia(srcFile.uri, dbName, destName);
              if (!uri) continue;

              const key = `${cellPos.row}_${cellPos.col}`;
              const mf: MediaFile = {
                id: `media_${timestamp}_c${imgIdx}`,
                url: uri,
                name: imgName,
                type: "image",
              };
              const existing = imageMap.get(key) || [];
              existing.push(mf);
              imageMap.set(key, existing);
              imgIdx++;
            }
          }
        }
      }
    } catch (e) {
      console.warn('[Excel导入] 大文件 cellImages 提取失败:', e);
    }
  }

  // 路径 C：DISPIMG 图片提取
  if (imageMap.size === 0 && dispImgCells && dispImgCells.length > 0) {
    try {
      // 优先：通过 WPS cellimages.xml 权威映射（imgId → rId → 图片文件名）
      let imgIdToFileName = new Map<string, string>();
      const ciFile = new FsFile(extractDir, "xl/cellimages.xml");
      const ciFileAlt = new FsFile(extractDir, "xl/cellImages.xml");
      const ciFileToUse = ciFile.exists ? ciFile : (ciFileAlt.exists ? ciFileAlt : null);
      if (ciFileToUse) {
        const ciXml = await ciFileToUse.text();
        const idToRid = parseWpsCellImages(ciXml);
        if (idToRid.size > 0) {
          // 查找 rels 文件（大小写兼容）
          const ciRels = new FsFile(extractDir, "xl/_rels/cellimages.xml.rels");
          const ciRelsAlt = new FsFile(extractDir, "xl/_rels/cellImages.xml.rels");
          const ciRelsToUse = ciRels.exists ? ciRels : (ciRelsAlt.exists ? ciRelsAlt : null);
          if (ciRelsToUse) {
            const relsXml = await ciRelsToUse.text();
            const rels = parseDrawingRels(relsXml);
            const rIdToName = new Map<string, string>();
            for (const rel of rels) {
              rIdToName.set(rel.rId, rel.target.split("/").pop() || rel.target);
            }
            // 组合：imgId → fileName
            for (const [imgId, rId] of idToRid) {
              const fname = rIdToName.get(rId);
              if (fname) imgIdToFileName.set(imgId, fname);
            }
          }
        }
        console.log(`[Excel导入] DISPIMG cellimages.xml 映射: ${imgIdToFileName.size}/${dispImgCells.length}`);
      }

      const timestamp = Date.now();
      let imgIdx = 0;

      for (let i = 0; i < dispImgCells.length; i++) {
        const { row, col, imgId } = dispImgCells[i];
        // 优先用 cellimages.xml 映射的文件名
        const fileName = imgIdToFileName.get(imgId);
        if (!fileName) continue;

        const srcFile = new FsFile(extractDir, `xl/media/${fileName}`);
        if (!srcFile.exists) continue;

        const ext = fileName.split(".").pop() || "png";
        const destName = `import_${timestamp}_di${imgIdx}.${ext}`;
        const uri = await compressAndSaveToMedia(srcFile.uri, dbName, destName);
        if (!uri) continue;

        const key = `${row}_${col}`;
        const mf: MediaFile = {
          id: `media_${timestamp}_di${imgIdx}`,
          url: uri,
          name: fileName,
          type: "image",
        };
        const existing = imageMap.get(key) || [];
        existing.push(mf);
        imageMap.set(key, existing);
        imgIdx++;

        onProgress?.(Math.min(90, Math.round((imgIdx / dispImgCells.length) * 40 + 40)),
          `正在提取图片 ${imgIdx}/${dispImgCells.length}`);
      }

      // 兜底：cellimages.xml 未覆盖的，走文件名匹配
      if (imgIdx === 0 && dispImgCells.length > 0) {
        const srcMediaDir = new FsDir(extractDir as FsDir, "xl/media");
        let mediaNames: string[] = [];
        try {
          if (srcMediaDir.exists) {
            mediaNames = srcMediaDir.list()
              .filter((n: string) => /\.(png|jpg|jpeg|gif|bmp|tiff?|emf|wmf)$/i.test(n))
              .sort((a: string, b: string) => a.localeCompare(b, undefined, { numeric: true }));
          }
        } catch {}
        if (mediaNames.length > 0) {
          const idMap = matchImagesById(mediaNames, dispImgCells);
          const usedFileNames = new Set(Array.from(idMap.values()));
          const unusedFiles = mediaNames.filter(f => !usedFileNames.has(f));
          let unusedIdx = 0;
          for (let i = 0; i < dispImgCells.length; i++) {
            const { row, col } = dispImgCells[i];
            const fn = idMap.get(i) || unusedFiles[unusedIdx++];
            if (!fn) continue;
            const srcFile = new FsFile(extractDir, `xl/media/${fn}`);
            if (!srcFile.exists) continue;
            const ext = fn.split(".").pop() || "png";
            const destName = `import_${timestamp}_di${imgIdx}.${ext}`;
            const uri = await compressAndSaveToMedia(srcFile.uri, dbName, destName);
            if (!uri) continue;
            const key = `${row}_${col}`;
            const mf: MediaFile = {
              id: `media_${timestamp}_di${imgIdx}`,
              url: uri,
              name: fn,
              type: "image",
            };
            const existing = imageMap.get(key) || [];
            existing.push(mf);
            imageMap.set(key, existing);
            imgIdx++;
          }
          console.log(`[Excel导入] DISPIMG 文件名兜底(大文件)：匹配 ${imageMap.size} 张图片`);
        }
      } else {
        console.log(`[Excel导入] DISPIMG cellimages(大文件)：提取 ${imageMap.size} 张图片`);
      }
    } catch (e) {
      console.warn('[Excel导入] DISPIMG 大文件图片提取失败:', e);
    }
  }

  return imageMap;
};

// XML 实体解码
const decodeXmlEntities = (s: string): string =>
  s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");

// URI → 纯文件路径（Java File() 不认 file:// 前缀）
const toNativePath = (uri: string): string => {
  if (uri.startsWith('file:///')) return uri.substring(7);
  if (uri.startsWith('file://')) return uri.substring(6);
  if (uri.startsWith('file:/')) return uri.substring(5);
  return uri;
};

// 日期格式检测：采样列数据判断是否为日期列
// 常见日期格式：yyyy-MM-dd, yyyy/MM/dd, yyyy.MM.dd, dd/MM/yyyy, MM/dd/yyyy
// 以及含时间的变体
const DATE_PATTERNS = [
  /^\d{4}[-/.]\d{1,2}[-/.]\d{1,2}(\s\d{1,2}:\d{2}(:\d{2})?)?$/,  // yyyy-MM-dd / yyyy/MM/dd / yyyy.MM.dd
  /^\d{1,2}[-/.]\d{1,2}[-/.]\d{4}(\s\d{1,2}:\d{2}(:\d{2})?)?$/,  // dd-MM-yyyy / MM-dd-yyyy
  /^\d{4}年\d{1,2}月\d{1,2}日?(\s?\d{1,2}:\d{2}(:\d{2})?)?$/,      // yyyy年MM月dd日
];

const isDateString = (v: string): boolean => {
  if (!v || v.trim().length < 6) return false;
  return DATE_PATTERNS.some((p) => p.test(v.trim()));
};

// 采样行数据，返回需要标记为 DateTime 的列索引集合
const detectDateColumns = (
  headers: string[],
  bodyRows: any[][],
  sampleSize: number = 20,
): Set<number> => {
  const dateCols = new Set<number>();

  for (let ci = 0; ci < headers.length; ci++) {
    let dateCount = 0;
    let nonEmptyCount = 0;
    const limit = Math.min(sampleSize, bodyRows.length);

    for (let ri = 0; ri < limit; ri++) {
      const val = bodyRows[ri]?.[ci];
      if (val === undefined || val === null || val === '') continue;
      nonEmptyCount++;
      if (typeof val === 'string' && isDateString(val)) {
        dateCount++;
      } else if (typeof val === 'number') {
        // Excel 序列号日期（整数 1-2958465 对应 1900-9999 年）
        if (val > 1000 && val < 2958466) {
          dateCount++;
        }
      }
    }

    // 超过 60% 的非空值符合日期格式，判定为日期列
    if (nonEmptyCount > 0 && dateCount / nonEmptyCount > 0.6) {
      dateCols.add(ci);
    }
  }

  return dateCols;
};

// 将 Excel 序列号日期转为 ISO 字符串（yyyy-MM-dd）
const excelSerialToDate = (serial: number): string => {
  // Excel 以 1900-01-01 为序号 1（含 1900 闰年 bug：序号 60 = 1900-02-29 不存在）
  const epoch = new Date(1899, 11, 30); // 1899-12-30
  const ms = epoch.getTime() + serial * 86400000;
  const d = new Date(ms);
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// 大文件导入主函数
const importFromLargeExcel = async (
  filePath: string,
  dbName: string,
  onProgress?: (percent: number, message: string) => void,
  options?: { scanQrCode?: boolean },
): Promise<{ fields: Field[]; rows: Row[]; qrScanStats?: QrScanStats }> => {
  // 1) Native 流式解压到外部存储临时目录（用户可见）
  const tempRoot = getImportTempDir();
  const extractDir = new FsDir(tempRoot, `xlsx_extract_${Date.now()}`);
  extractDir.create({ intermediates: true, overwrite: true });

  let qrScanStats: QrScanStats | undefined;

  try {
    onProgress?.(5, '正在解压文件...');
    await ZipExtractor.extractZip(toNativePath(filePath), toNativePath(extractDir.uri));

    // 2) 手动解析 OOXML
    onProgress?.(20, '正在解析表格数据...');
    const sharedStrings = await parseSharedStrings(extractDir);
    const dataRows = await parseSheetData(extractDir, sharedStrings);

    if (dataRows.length === 0) throw new Error("Excel 文件为空");

    const headers = dataRows[0];
    const bodyRows = dataRows.slice(1);

    // 检测 DISPIMG 单元格（在图片提取前检测，用于兜底映射）
    const dispImgColumns = new Set<number>();
    const dispImgCells: DispImgCell[] = [];
    for (let ri = 0; ri < bodyRows.length; ri++) {
      bodyRows[ri].forEach((v, ci) => {
        if (isDispImg(v)) {
          dispImgColumns.add(ci);
          const imgId = parseDispImg(v);
          if (imgId) dispImgCells.push({ row: ri + 1, col: ci, imgId });
        }
      });
    }

    // 3) 解析图片
    onProgress?.(40, '正在提取图片...');
    const imageMap = await parseExtractedImages(extractDir, dbName, onProgress,
      dispImgCells.length > 0 ? dispImgCells : undefined
    );
    const mediaColumns = detectMediaColumns(imageMap);

    // 4) 检测日期列
    const dateColumns = detectDateColumns(headers, bodyRows);

    // 4.5) 检测隐藏列
    const hiddenColumns = await parseHiddenColumns(extractDir);
    console.log('[Excel导入-大文件] 隐藏列:', Array.from(hiddenColumns));

    // 5) 构建 Field[]
    const ts = Date.now();
    const fields: Field[] = headers.map((h, i) => ({
      id: `field_${ts}_${i}`,
      name: h || `Column ${i + 1}`,
      type: (mediaColumns.has(i) || dispImgColumns.has(i))
        ? FieldType.Media
        : dateColumns.has(i)
          ? FieldType.DateTime
          : FieldType.RichText,
      visibility: hiddenColumns.has(i)
        ? FieldVisibility.AlwaysHidden
        : FieldVisibility.AlwaysShown,
      isPrimary: i === 0,
    }));

    // 5.5) 二维码识别：仅对列名含"编码"或"二维码"的图片列扫描
    if (options?.scanQrCode) {
      const qrColumns = new Set<number>();
      fields.forEach((f, i) => {
        if (f.type !== FieldType.Media) return;
        const name = f.name.toLowerCase();
        if (name.includes('编码') || name.includes('二维码')) {
          qrColumns.add(i);
        }
      });

      if (qrColumns.size > 0) {
        onProgress?.(85, '正在识别二维码...');
        // 按列分组收集图片
        const imagesByCol = new Map<number, { files: MediaFile[]; recognized: number }>();
        for (const col of qrColumns) {
          imagesByCol.set(col, { files: [], recognized: 0 });
        }
        const allEntries = Array.from(imageMap.entries());
        const qrEntries = allEntries.filter(([key, files]) => {
          const col = parseInt(key.split('_')[1], 10);
          if (!qrColumns.has(col)) return false;
          imagesByCol.get(col)!.files.push(...files);
          return true;
        });

        let scanned = 0;
        for (const [key, files] of qrEntries) {
          const col = parseInt(key.split('_')[1], 10);
          const stats = imagesByCol.get(col)!;
          for (const mf of files) {
            try {
              const qrData = await scanImageForQrCode(mf.url);
              if (qrData) {
                mf.qrData = qrData;
                stats.recognized++;
              }
            } catch { /* 忽略单张扫描失败 */ }
          }
          scanned++;
          if (scanned % 5 === 0 || scanned === qrEntries.length) {
            onProgress?.(85 + Math.round((scanned / qrEntries.length) * 10),
              `正在识别二维码 ${scanned}/${qrEntries.length}`);
          }
        }

        // 收集统计
        const fieldStats: QrFieldStats[] = [];
        for (const col of qrColumns) {
          const s = imagesByCol.get(col)!;
          if (s.files.length > 0) {
            fieldStats.push({ fieldName: fields[col].name, totalImages: s.files.length, recognized: s.recognized });
          }
        }
        if (fieldStats.length > 0) qrScanStats = { fields: fieldStats };
        console.log(`[Excel导入-大文件] 二维码识别完成：`, JSON.stringify(fieldStats));
      }
    }

    // 6) 构建 Row[]
    const rows: Row[] = bodyRows
      .filter((r) => r && r.some((v) => v !== ""))
      .map((dr, ri) => {
        const cells = new Map<string, Cell>();
        const excelRow = ri + 1;
        const hasImage = fields.some((_, fi) => imageMap.has(`${excelRow}_${fi}`));

        fields.forEach((f, fi) => {
          const key = `${excelRow}_${fi}`;
          const images = imageMap.get(key);
          if (images && images.length > 0) {
            cells.set(f.id, { fieldId: f.id, value: images });
          } else {
            const raw = dr[fi] ?? '';
            // 日期列：序列号数字转 ISO 字符串
            const val = (f.type === FieldType.DateTime && typeof raw === 'number' && raw > 1000)
              ? excelSerialToDate(raw)
              : cleanCellValue(String(raw));
            cells.set(f.id, { fieldId: f.id, value: val });
          }
        });

        return {
          id: `row_${ts}_${ri}`,
          cells,
          createdAt: ts,
          modifiedAt: ts,
          height: hasImage ? 80 : 52,
          visibility: true,
        };
      });

    return { fields, rows, qrScanStats };
  } finally {
    // 6) 清理临时解压目录
    await ZipExtractor.deleteDir(toNativePath(extractDir.uri)).catch(() => {});
  }
};

// ============================================================
// 导入（入口 — 按文件大小分发）
// ============================================================

export const importFromExcel = async (
  filePath: string,
  dbName: string,
  onProgress?: (percent: number, message: string) => void,
  options?: { scanQrCode?: boolean },
): Promise<{ fields: Field[]; rows: Row[]; qrScanStats?: QrScanStats }> => {
  try {
    const file = new FsFile(filePath);
    const info = file.info() as any;
    const fileSize = info?.size ?? 0;

    // 大文件（>100MB）且 native 模块可用 → 走 native 解压路径
    console.log('[Excel导入] fileSize:', fileSize, 'ZipExtractor.isAvailable:', ZipExtractor.isAvailable);
    if (fileSize > MAX_IMPORT_SIZE && ZipExtractor.isAvailable) {
      return await importFromLargeExcel(filePath, dbName, onProgress, options);
    }

    // 小文件或 native 不可用 → 原有 in-memory 路径（仍做大小保护）
    if (fileSize > MAX_IMPORT_SIZE) {
      const mb = (fileSize / 1024 / 1024).toFixed(1);
      throw new Error(
        `文件过大 (${mb}MB)，大文件导入仅支持 Android 设备。\n` +
        `请在 Android 真机上导入，或选择小于 100MB 的文件。`
      );
    }

    const fileData = await file.base64();

    // === 文本解析 ===
    onProgress?.(20, '正在解析表格数据...');
    const workbook = XLSX.read(fileData, { type: "base64" });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    const jsonData = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false }) as any[][];
    if (jsonData.length === 0) throw new Error("Excel 文件为空");

    const headers = jsonData[0] as string[];
    const dataRows = jsonData.slice(1);

    // 检测 DISPIMG 单元格（在图片提取前检测，用于兜底映射）
    const dispImgColumns = new Set<number>();
    const dispImgCells: DispImgCell[] = [];
    for (let ri = 0; ri < dataRows.length; ri++) {
      const dr = dataRows[ri];
      if (!Array.isArray(dr)) continue;
      dr.forEach((v: any, ci: number) => {
        if (typeof v === 'string' && isDispImg(v)) {
          dispImgColumns.add(ci);
          const imgId = parseDispImg(v);
          if (imgId) dispImgCells.push({ row: ri + 1, col: ci, imgId });
        }
      });
    }

    // === 图片提取 ===
    onProgress?.(40, '正在提取图片...');
    const imageMap = await extractImagesFromXlsx(fileData, dbName, onProgress,
      dispImgCells.length > 0 ? dispImgCells : undefined
    );
    const mediaColumns = detectMediaColumns(imageMap);

    // === 检测日期列 ===
    const dateColumns = detectDateColumns(headers, dataRows);

    // === 检测隐藏列（从 ZIP 中直接解析 sheet1.xml 的 <cols>，xlsx 库不保证返回 hidden）===
    const hiddenColumns = new Set<number>();
    try {
      const zipBin = base64ToUint8Array(fileData);
      const zip = await JSZip.loadAsync(zipBin);
      const sheetXmlFile = zip.file("xl/worksheets/sheet1.xml");
      if (sheetXmlFile) {
        const sheetXml = await sheetXmlFile.async("string");
        const colsMatch = sheetXml.match(/<cols>([\s\S]*?)<\/cols>/);
        if (colsMatch) {
          const colRegex = /<col[^>]*\bhidden="(?:1|true)"[^>]*\/?>/gi;
          let m: RegExpExecArray | null;
          while ((m = colRegex.exec(colsMatch[1])) !== null) {
            const minMatch = m[0].match(/min="(\d+)"/);
            const maxMatch = m[0].match(/max="(\d+)"/);
            if (minMatch && maxMatch) {
              const min = parseInt(minMatch[1], 10);
              const max = parseInt(maxMatch[1], 10);
              for (let c = min; c <= max; c++) hiddenColumns.add(c - 1);
            }
          }
        }
      }
    } catch (e) {
      console.warn('[Excel导入] 检测隐藏列失败:', e);
    }
    console.log('[Excel导入] 隐藏列:', Array.from(hiddenColumns));

    // === 字段创建：图片 → Media，日期 → DateTime，其余 → RichText ===
    const fields: Field[] = headers.map((h, i) => ({
      id: `field_${Date.now()}_${i}`,
      name: h || `Column ${i + 1}`,
      type: (mediaColumns.has(i) || dispImgColumns.has(i))
        ? FieldType.Media
        : dateColumns.has(i)
          ? FieldType.DateTime
          : FieldType.RichText,
      visibility: hiddenColumns.has(i)
        ? FieldVisibility.AlwaysHidden
        : FieldVisibility.AlwaysShown,
      isPrimary: i === 0,
    }));

    // === 二维码识别：仅对列名含"编码"或"二维码"的图片列扫描 ===
    let qrScanStats: QrScanStats | undefined;
    if (options?.scanQrCode) {
      const qrColumns = new Set<number>();
      fields.forEach((f, i) => {
        if (f.type !== FieldType.Media) return;
        const name = f.name.toLowerCase();
        if (name.includes('编码') || name.includes('二维码')) {
          qrColumns.add(i);
        }
      });

      if (qrColumns.size > 0) {
        onProgress?.(85, '正在识别二维码...');
        // 按列分组收集图片
        const imagesByCol = new Map<number, { files: MediaFile[]; recognized: number }>();
        for (const col of qrColumns) {
          imagesByCol.set(col, { files: [], recognized: 0 });
        }
        const allEntries = Array.from(imageMap.entries());
        const qrEntries = allEntries.filter(([key, files]) => {
          const col = parseInt(key.split('_')[1], 10);
          if (!qrColumns.has(col)) return false;
          imagesByCol.get(col)!.files.push(...files);
          return true;
        });

        let scanned = 0;
        for (const [key, files] of qrEntries) {
          const col = parseInt(key.split('_')[1], 10);
          const stats = imagesByCol.get(col)!;
          for (const mf of files) {
            try {
              const qrData = await scanImageForQrCode(mf.url);
              if (qrData) {
                mf.qrData = qrData;
                stats.recognized++;
              }
            } catch { /* 忽略单张扫描失败 */ }
          }
          scanned++;
          if (scanned % 5 === 0 || scanned === qrEntries.length) {
            onProgress?.(85 + Math.round((scanned / qrEntries.length) * 10),
              `正在识别二维码 ${scanned}/${qrEntries.length}`);
          }
        }

        // 收集统计
        const fieldStats: QrFieldStats[] = [];
        for (const col of qrColumns) {
          const s = imagesByCol.get(col)!;
          if (s.files.length > 0) {
            fieldStats.push({ fieldName: fields[col].name, totalImages: s.files.length, recognized: s.recognized });
          }
        }
        if (fieldStats.length > 0) qrScanStats = { fields: fieldStats };
        console.log(`[Excel导入] 二维码识别完成：`, JSON.stringify(fieldStats));
      }
    }

    // === 行创建：合并文本 + 图片数据 ===
    const timestamp = Date.now();
    const rows: Row[] = dataRows
      .filter((r) => r && r.length > 0)
      .map((dr, ri) => {
        const cells = new Map<string, Cell>();
        // ri+1 = Excel 行号（row 0 是表头，row 1 起是数据）
        const excelRow = ri + 1;
        const hasImage = fields.some((_, fi) => imageMap.has(`${excelRow}_${fi}`));

        fields.forEach((f, fi) => {
          const key = `${excelRow}_${fi}`;
          const images = imageMap.get(key);
          if (images && images.length > 0) {
            cells.set(f.id, { fieldId: f.id, value: images });
          } else {
            const raw = dr[fi] ?? '';
            // 日期列：序列号数字转 ISO 字符串
            const val = (f.type === FieldType.DateTime && typeof raw === 'number' && raw > 1000)
              ? excelSerialToDate(raw)
              : cleanCellValue(String(raw));
            cells.set(f.id, { fieldId: f.id, value: val });
          }
        });

        return {
          id: `row_${timestamp}_${ri}`,
          cells,
          createdAt: timestamp,
          modifiedAt: timestamp,
          height: hasImage ? 80 : 52,
          visibility: true,
        };
      });

    return { fields, rows, qrScanStats };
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
  onProgress?: (percent: number, message: string) => void,
): Promise<string> => {
  try {
    // 1) 统计每个媒体字段的最大图片数 → 构建展开列映射
    onProgress?.(5, '正在准备导出...');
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

    // 为每个媒体字段追加一个 QR 码列（导出图片中识别到的二维码内容）
    for (let fi = 0; fi < fields.length; fi++) {
      if (fields[fi].type !== FieldType.Media) continue;
      expandedCols.push({
        fieldIndex: fi,
        imageIndex: -2,
        header: `${fields[fi].name} QR`,
      });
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
        if (col.imageIndex === -2) {
          // QR 码列：提取该媒体字段中所有识别到的二维码内容
          if (!cell?.value || !Array.isArray(cell.value)) return "";
          const qrCodes = cell.value
            .filter((f: MediaFile) => !!f.qrData)
            .map((f: MediaFile) => f.qrData!);
          return qrCodes.join(", ");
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
    onProgress?.(15, '正在生成表格...');
    // 使用 binary 输出避免 base64 膨胀（800MB → 1.1GB）
    const xlsxBinary = XLSX.write(wb, { bookType: "xlsx", type: "array" }) as ArrayBuffer;

    // 3) 收集图片 — 每张图对应展开后的独立列
    onProgress?.(20, '正在收集图片...');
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
      outFile.write(new Uint8Array(xlsxBinary));
      onProgress?.(100, '导出完成');
      return outFile.uri;
    }

    // 4) 有图片 → JSZip 注入 OOXML 资源
    onProgress?.(30, '正在打包图片...');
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

    // 5) 输出最终 xlsx（使用 uint8array 避免 base64 1.33x 内存膨胀）
    const finalBinary = await zip.generateAsync(
      { type: "uint8array" },
      (metadata) => {
        onProgress?.(Math.round(metadata.percent * 0.4 + 50), '正在打包文件...');
      }
    );
    const outFile = new FsFile(Paths.cache, `${fileName}.xlsx`);
    outFile.create({ overwrite: true });
    outFile.write(finalBinary);
    onProgress?.(100, '导出完成');
    return outFile.uri;
  } catch (error) {
    console.error("导出 Excel 失败:", error);
    throw error;
  }
};

// ============================================================
// 导入图片：从 xlsx ZIP 提取嵌入图片
// ============================================================

// 将 OOXML 相对路径解析为 ZIP 内绝对路径
// 例: resolveZipPath("xl/drawings", "../media/image1.png") → "xl/media/image1.png"
const resolveZipPath = (baseDir: string, relTarget: string): string => {
  const parts = baseDir.split("/");
  const targetParts = relTarget.split("/");
  let upCount = 0;
  while (upCount < targetParts.length && targetParts[upCount] === "..") upCount++;
  const basePath = parts.slice(0, parts.length - upCount);
  return [...basePath, ...targetParts.slice(upCount)].join("/");
};

// 查找 sheet1 对应的 drawing XML 路径
const resolveDrawingPath = async (zip: JSZip): Promise<string | null> => {
  // 策略 1：通过 sheet rels 文件找到 drawing 引用
  // 兼容不同 sheet 命名（sheet1.xml, sheet1.xml, 等）
  const relsCandidates = [
    "xl/worksheets/_rels/sheet1.xml.rels",
    "xl/worksheets/_rels/sheet1.xml.rels",
  ];
  // 也扫描 ZIP 中实际的 rels 文件
  const allFiles = Object.keys(zip.files);
  for (const f of allFiles) {
    if (f.includes("worksheets/_rels") && f.endsWith(".xml.rels") && !relsCandidates.includes(f)) {
      relsCandidates.push(f);
    }
  }

  for (const relsPath of relsCandidates) {
    const relsFile = zip.file(relsPath);
    if (!relsFile) continue;

    const xml = await relsFile.async("string");
    // 匹配 drawing 关系（Type 和 Target 属性顺序不固定）
    const match = xml.match(
      /<Relationship\s[^>]*(?:Target="([^"]+)"[^>]*Type="[^"]*drawing"|Type="[^"]*drawing"[^>]*Target="([^"]+)")/,
    );
    if (match) {
      const target = match[1] || match[2];
      const baseDir = relsPath.replace("/_rels/", "/").replace(/\/[^/]+\.xml\.rels$/, "");
      return resolveZipPath(baseDir, target);
    }
  }

  // 策略 2：直接扫描 xl/drawings/ 目录
  const drawingFiles = allFiles.filter(
    (f) => f.startsWith("xl/drawings/") && f.endsWith(".xml") && !f.includes("_rels"),
  );
  if (drawingFiles.length > 0) {
    console.log("[Excel导入] 未通过 rels 找到 drawing，直接使用:", drawingFiles[0]);
    return drawingFiles[0];
  }

  return null;
};

// 解析 drawing XML，提取所有锚点（支持 oneCellAnchor 和 twoCellAnchor）
const parseDrawingXml = (xml: string): DrawingAnchor[] => {
  const anchors: DrawingAnchor[] = [];
  const anchorRegex =
    /<xdr:(oneCellAnchor|twoCellAnchor)[^>]*>([\s\S]*?)<\/xdr:(?:oneCellAnchor|twoCellAnchor)>/g;

  let match: RegExpExecArray | null;
  while ((match = anchorRegex.exec(xml)) !== null) {
    const block = match[2];
    // 从 <xdr:from> 中取 col/row（两种锚点都有 from）
    const colMatch = block.match(
      /<xdr:from>[\s\S]*?<xdr:col>(\d+)<\/xdr:col>/,
    );
    const rowMatch = block.match(
      /<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/,
    );
    const rIdMatch = block.match(/<a:blip[^>]+r:embed="([^"]+)"/);

    if (colMatch && rowMatch && rIdMatch) {
      anchors.push({
        col: parseInt(colMatch[1], 10),
        row: parseInt(rowMatch[1], 10),
        rId: rIdMatch[1],
      });
    }
  }
  return anchors;
};

// 解析 drawing 关系文件，提取 rId → 图片路径映射
const parseDrawingRels = (xml: string): DrawingRel[] => {
  const rels: DrawingRel[] = [];
  // 关系标签中 Id 和 Target 属性顺序不固定
  const relRegex =
    /<Relationship\s+[^>]*(?:Id="([^"]+)"[^>]*Target="([^"]+)"|Target="([^"]+)"[^>]*Id="([^"]+)")[^>]*\/>/g;

  let match: RegExpExecArray | null;
  while ((match = relRegex.exec(xml)) !== null) {
    const rId = match[1] || match[4];
    const target = match[2] || match[3];
    if (rId && target) {
      rels.push({ rId, target });
    }
  }
  return rels;
};

// 压缩图片并保存到统一媒体目录（降级时保存原图）
const compressAndSaveToMedia = async (
  sourceUri: string,
  dbName: string,
  destName: string,
): Promise<string | null> => {
  try {
    // 压缩到最大 1200px，质量 0.7，统一输出 JPEG
    const result = await manipulateAsync(
      sourceUri,
      [{ resize: { width: 1200 } }],
      { compress: 0.7, format: SaveFormat.JPEG },
    );
    const mediaDir = ensureMediaDir(dbName);
    const finalName = destName.replace(/\.[^.]+$/, '.jpg');
    const destFile = new FsFile(mediaDir, finalName);
    destFile.create({ overwrite: true });
    const compressedFile = new FsFile(result.uri);
    const data = await compressedFile.base64();
    destFile.write(data, { encoding: 'base64' });
    return destFile.uri;
  } catch (e) {
    console.warn('图片压缩失败，使用原图:', e);
    // 降级：直接复制原图到媒体目录
    try {
      const mediaDir = ensureMediaDir(dbName);
      const destFile = new FsFile(mediaDir, destName);
      destFile.create({ overwrite: true });
      const srcFile = new FsFile(sourceUri);
      const data = await srcFile.base64();
      destFile.write(data, { encoding: 'base64' });
      saveToSystemAlbum(destFile.uri).catch(() => {});
      return destFile.uri;
    } catch {
      return null;
    }
  }
};

// 从 ZIP 提取图片 → 先写临时文件 → 压缩 → 保存到统一媒体目录
const saveImageToFileSystem = async (
  zip: JSZip,
  imagePath: string,
  fileName: string,
  dbName: string,
): Promise<string | null> => {
  try {
    const imageFile = zip.file(imagePath);
    if (!imageFile) return null;

    const base64Data = await imageFile.async("base64");

    // 先写入临时文件（manipulateAsync 需要 URI）
    const tempName = `_temp_${Date.now()}_${fileName}`;
    const tempDir = new FsDir(Paths.cache, 'img_compress');
    if (!tempDir.exists) tempDir.create({ intermediates: true });
    const tempFile = new FsFile(tempDir, tempName);
    tempFile.create({ overwrite: true });
    tempFile.write(base64Data, { encoding: 'base64' });

    // 压缩并保存到媒体目录
    const uri = await compressAndSaveToMedia(tempFile.uri, dbName, fileName);

    // 清理临时文件
    try { tempFile.delete(); } catch {}

    return uri;
  } catch (e) {
    console.warn("保存导入图片失败:", e);
    return null;
  }
};

// 检测哪些列包含图片
const detectMediaColumns = (imageMap: ImageMap): Set<number> => {
  const cols = new Set<number>();
  for (const key of imageMap.keys()) {
    const parts = key.split("_");
    if (parts.length === 2) cols.add(parseInt(parts[1], 10));
  }
  return cols;
};

// 主编排：从 xlsx ZIP 提取所有嵌入图片
// 优先浮动图片 (xl/drawings/)，其次单元格内图片 (xl/cellImages.xml)
const extractImagesFromXlsx = async (
  fileData: string,
  dbName: string,
  onProgress?: (percent: number, message: string) => void,
  dispImgCells?: DispImgCell[],
): Promise<ImageMap> => {
  const imageMap: ImageMap = new Map();

  try {
    const binary = base64ToUint8Array(fileData);
    const zip = await JSZip.loadAsync(binary);

    // === 路径 A：浮动图片 (xl/drawings/drawing1.xml) ===
    const drawingPath = await resolveDrawingPath(zip);
    console.log('[Excel导入] drawingPath:', drawingPath);
    if (drawingPath) {
      const drawingFile = zip.file(drawingPath);
      if (drawingFile) {
        const drawingXml = await drawingFile.async("string");
        console.log('[Excel导入] drawingXml 前500字符:', drawingXml.substring(0, 500));
        const anchors = parseDrawingXml(drawingXml);
        console.log('[Excel导入] 解析到 anchors:', anchors.length);

        if (anchors.length > 0) {
          const drawingDir = drawingPath.substring(0, drawingPath.lastIndexOf("/"));
          const drawingName = drawingPath.substring(drawingPath.lastIndexOf("/") + 1);
          const relsPath = `${drawingDir}/_rels/${drawingName}.rels`;
          const relsFile = zip.file(relsPath);

          if (relsFile) {
            const relsXml = await relsFile.async("string");
            const rels = parseDrawingRels(relsXml);
            console.log('[Excel导入] drawing rels:', rels.length, rels.map(r => `${r.rId}→${r.target}`));

            const rIdToPath = new Map<string, string>();
            for (const rel of rels) {
              rIdToPath.set(rel.rId, resolveZipPath(drawingDir, rel.target));
            }

            const timestamp = Date.now();
            const validAnchors = anchors.filter((a) => a.row !== 0);
            for (let i = 0; i < anchors.length; i++) {
              const anchor = anchors[i];
              if (anchor.row === 0) continue; // 跳过表头

              const zipPath = rIdToPath.get(anchor.rId);
              if (!zipPath) continue;

              const ext = zipPath.split(".").pop() || "png";
              const safeName = `import_${timestamp}_d${i}.${ext}`;
              const uri = await saveImageToFileSystem(zip, zipPath, safeName, dbName);
              if (!uri) continue;

              const key = `${anchor.row}_${anchor.col}`;
              const mediaFile: MediaFile = {
                id: `media_${timestamp}_d${i}`,
                url: uri,
                name: zipPath.split("/").pop() || safeName,
                type: "image",
              };

              const existing = imageMap.get(key) || [];
              existing.push(mediaFile);
              imageMap.set(key, existing);

              if (validAnchors.length > 0) {
                onProgress?.(Math.min(80, Math.round((i / validAnchors.length) * 40 + 40)), `正在提取图片 ${i + 1}/${validAnchors.length}`);
              }
            }
          }
        }
      }
    }

    // === 路径 B：单元格内图片 (xl/cellImages.xml) — Excel 365 "放置在单元格中" ===
    if (imageMap.size === 0) {
      const cellImagesFile = zip.file("xl/cellImages.xml");
      if (cellImagesFile) {
        const cellImagesXml = await cellImagesFile.async("string");
        const cellAnchors = parseDrawingXml(cellImagesXml);

        if (cellAnchors.length > 0) {
          // 解析 cellImages 关系文件
          const cellRelsFile = zip.file("xl/_rels/cellImages.xml.rels");
          if (cellRelsFile) {
            const cellRelsXml = await cellRelsFile.async("string");
            const cellRels = parseDrawingRels(cellRelsXml);

            const rIdToPath = new Map<string, string>();
            for (const rel of cellRels) {
              rIdToPath.set(rel.rId, resolveZipPath("xl", rel.target));
            }

            // 从 worksheet XML 中找到含 cellImage 引用的单元格位置
            const imageCellPositions = await parseWorksheetForImageCells(zip);

            const timestamp = Date.now();
            for (let i = 0; i < cellAnchors.length; i++) {
              const anchor = cellAnchors[i];
              const zipPath = rIdToPath.get(anchor.rId);
              if (!zipPath) continue;

              // 单元格内图片的 anchor from 始终是 row=0,col=0，
              // 真实位置来自 worksheet 中的 cellImage 引用
              const cellPos = imageCellPositions[i];
              // 跳过无法定位的图片或表头行
              if (!cellPos || cellPos.row === 0) continue;

              const ext = zipPath.split(".").pop() || "png";
              const safeName = `import_${timestamp}_c${i}.${ext}`;
              const uri = await saveImageToFileSystem(zip, zipPath, safeName, dbName);
              if (!uri) continue;

              const key = `${cellPos.row}_${cellPos.col}`;
              const mediaFile: MediaFile = {
                id: `media_${timestamp}_c${i}`,
                url: uri,
                name: zipPath.split("/").pop() || safeName,
                type: "image",
              };

              const existing = imageMap.get(key) || [];
              existing.push(mediaFile);
              imageMap.set(key, existing);
            }
          }
        }
      }
    }

    // === 路径 C：DISPIMG 单元格图片 ===
    if (imageMap.size === 0 && dispImgCells && dispImgCells.length > 0) {
      // 优先：通过 WPS cellimages.xml 权威映射
      let imgIdToFileName = new Map<string, string>();
      const ciFile = zip.file("xl/cellimages.xml") || zip.file("xl/cellImages.xml");
      if (ciFile) {
        const ciXml = await ciFile.async("string");
        const idToRid = parseWpsCellImages(ciXml);
        if (idToRid.size > 0) {
          const ciRels = zip.file("xl/_rels/cellimages.xml.rels") || zip.file("xl/_rels/cellImages.xml.rels");
          if (ciRels) {
            const relsXml = await ciRels.async("string");
            const rels = parseDrawingRels(relsXml);
            const rIdToName = new Map<string, string>();
            for (const rel of rels) {
              rIdToName.set(rel.rId, rel.target.split("/").pop() || rel.target);
            }
            for (const [imgId, rId] of idToRid) {
              const fname = rIdToName.get(rId);
              if (fname) imgIdToFileName.set(imgId, fname);
            }
          }
        }
        console.log(`[Excel导入] DISPIMG cellimages.xml 映射: ${imgIdToFileName.size}/${dispImgCells.length}`);
      }

      const timestamp = Date.now();
      let imgIdx = 0;

      // 使用 cellimages.xml 映射
      if (imgIdToFileName.size > 0) {
        for (let i = 0; i < dispImgCells.length; i++) {
          const { row, col, imgId } = dispImgCells[i];
          const fileName = imgIdToFileName.get(imgId);
          if (!fileName) continue;
          const zipPath = `xl/media/${fileName}`;
          const ext = fileName.split(".").pop() || "png";
          const safeName = `import_${timestamp}_di${imgIdx}.${ext}`;
          const uri = await saveImageToFileSystem(zip, zipPath, safeName, dbName);
          if (!uri) continue;
          const key = `${row}_${col}`;
          const mediaFile: MediaFile = {
            id: `media_${timestamp}_di${imgIdx}`,
            url: uri,
            name: fileName,
            type: "image",
          };
          const existing = imageMap.get(key) || [];
          existing.push(mediaFile);
          imageMap.set(key, existing);
          imgIdx++;
          onProgress?.(Math.min(90, Math.round((imgIdx / dispImgCells.length) * 40 + 40)),
            `正在提取图片 ${imgIdx}/${dispImgCells.length}`);
        }
        console.log(`[Excel导入] DISPIMG cellimages：提取 ${imageMap.size} 张图片`);
      }

      // 兜底：无 cellimages.xml 或映射不完整时，走文件名匹配
      if (imgIdx === 0) {
        const allZipFiles = Object.keys(zip.files);
        const mediaFiles = allZipFiles
          .filter((f) => f.startsWith("xl/media/") && !zip.files[f].dir)
          .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

        if (mediaFiles.length > 0) {
          const fileNames = mediaFiles.map(f => f.replace("xl/media/", ""));
          const idMap = matchImagesById(fileNames, dispImgCells);
          const usedFileNames = new Set(Array.from(idMap.values()));
          const unusedFiles = fileNames.filter(f => !usedFileNames.has(f));
          let unusedIdx = 0;

          for (let i = 0; i < dispImgCells.length; i++) {
            const { row, col } = dispImgCells[i];
            const matchedName = idMap.get(i) || unusedFiles[unusedIdx++];
            if (!matchedName) continue;
            const zipPath = `xl/media/${matchedName}`;
            const ext = matchedName.split(".").pop() || "png";
            const safeName = `import_${timestamp}_di${imgIdx}.${ext}`;
            const uri = await saveImageToFileSystem(zip, zipPath, safeName, dbName);
            if (!uri) continue;
            const key = `${row}_${col}`;
            const mediaFile: MediaFile = {
              id: `media_${timestamp}_di${imgIdx}`,
              url: uri,
              name: matchedName,
              type: "image",
            };
            const existing = imageMap.get(key) || [];
            existing.push(mediaFile);
            imageMap.set(key, existing);
            imgIdx++;
          }
          console.log(`[Excel导入] DISPIMG 文件名兜底：匹配 ${imageMap.size} 张图片`);
        }
      }
    } else if (imageMap.size === 0) {
      const allZipFiles = Object.keys(zip.files);
      const drawingRelated = allZipFiles.filter(f => f.includes('drawing') || f.includes('media') || f.includes('vml'));
      console.warn('[Excel导入] 路径A/B均未提取到图片。ZIP中相关文件:', drawingRelated);
      const mediaFiles = allZipFiles.filter(
        (f) => f.startsWith("xl/media/") && !zip.files[f].dir,
      );
      if (mediaFiles.length > 0) {
        console.warn(`发现 ${mediaFiles.length} 个 xl/media/ 图片但无定位信息，跳过图片导入`);
      }
    }
  } catch (e) {
    console.warn("提取 Excel 图片失败，将以纯文本方式导入:", e);
  }

  return imageMap;
};

// 从 worksheet XML 文件中提取含 cellImage 引用的单元格位置（大文件路径，基于文件系统）
const parseWorksheetForImageCellsFS = async (
  extractDir: FsFile | FsDir,
): Promise<Array<{ row: number; col: number }>> => {
  const positions: Array<{ row: number; col: number }> = [];
  const sheetFile = new FsFile(extractDir, "xl/worksheets/sheet1.xml");
  if (!sheetFile.exists) return positions;

  const xml = await sheetFile.text();
  const cellRegex = /<c\s+r="([A-Z]+)(\d+)"[^>]*>([\s\S]*?)<\/c>/g;
  let match: RegExpExecArray | null;
  while ((match = cellRegex.exec(xml)) !== null) {
    const colLetters = match[1];
    const rowNum = parseInt(match[2], 10);
    const cellContent = match[3];

    if (cellContent.includes("cellImage") || cellContent.includes("CellImage")) {
      positions.push({
        col: colLetterToIndex(colLetters),
        row: rowNum - 1,
      });
    }
  }
  return positions;
};

// 从 worksheet XML 中提取含 cellImage 引用的单元格位置
// 返回数组按在 worksheet 中出现的顺序排列，与 cellImages.xml 条目顺序对应
const parseWorksheetForImageCells = async (
  zip: JSZip,
): Promise<Array<{ row: number; col: number }>> => {
  const positions: Array<{ row: number; col: number }> = [];

  const sheetFile = zip.file("xl/worksheets/sheet1.xml");
  if (!sheetFile) return positions;

  const xml = await sheetFile.async("string");

  // 匹配 <c r="XX" ...> ... </c>，检查内容是否包含 cellImage 引用
  // 支持多种格式: x15:cellImage, <mc:AlternateContent>...cellImage...
  const cellRegex = /<c\s+r="([A-Z]+)(\d+)"[^>]*>([\s\S]*?)<\/c>/g;
  let match: RegExpExecArray | null;
  while ((match = cellRegex.exec(xml)) !== null) {
    const colLetters = match[1];
    const rowNum = parseInt(match[2], 10);
    const cellContent = match[3];

    if (cellContent.includes("cellImage") || cellContent.includes("CellImage")) {
      positions.push({
        col: colLetterToIndex(colLetters),
        row: rowNum - 1, // Excel 行号 1-based → 0-based
      });
    }
  }

  return positions;
};

// ============================================================
// 工具函数
// ============================================================

// 解析 WPS cellimages.xml — 提取 imgId → rId 映射
// 格式：<etc:cellImage><xdr:pic>...<xdr:cNvPr name="ID_xxx"/>...<a:blip r:embed="rIdN"/>...</etc:cellImage>
const parseWpsCellImages = (xml: string): Map<string, string> => {
  const idToRid = new Map<string, string>();
  const blockRegex = /<etc:cellImage>([\s\S]*?)<\/etc:cellImage>/g;
  let blockMatch: RegExpExecArray | null;
  while ((blockMatch = blockRegex.exec(xml)) !== null) {
    const block = blockMatch[1];
    const nameMatch = block.match(/<xdr:cNvPr[^>]+name="([^"]+)"/);
    const rIdMatch = block.match(/<a:blip[^>]+r:embed="([^"]+)"/);
    if (nameMatch && rIdMatch) {
      idToRid.set(nameMatch[1], rIdMatch[1]);
    }
  }
  return idToRid;
};

// 清理 Excel 特殊公式（=DISPIMG 等单元格内图片公式）
const isDispImg = (v: string) => /^=DISPIMG\s*\(/i.test(v);
const cleanCellValue = (v: string): string => isDispImg(v) ? "" : v;

// 从 DISPIMG 公式提取图片 ID：=DISPIMG("ID_xxx", "alt") → "ID_xxx"
const parseDispImg = (v: string): string | null => {
  const m = v.match(/^=DISPIMG\s*\(\s*"([^"]+)"/i);
  return m ? m[1] : null;
};

// 将 DISPIMG 公式 ID 与 xl/media/ 文件名智能匹配
// 策略 1：ID 与文件名（去扩展名）精确匹配
// 策略 2：ID 中提取数字，与 imageN 匹配
// 未匹配的单元格按顺序分配未使用的图片
const matchImagesById = (
  mediaFiles: string[], // 排序后的文件名列表（不含路径）
  cells: DispImgCell[],
): Map<number, string> => {
  const result = new Map<number, string>();
  const usedFiles = new Set<string>();

  for (let i = 0; i < cells.length; i++) {
    const { imgId } = cells[i];

    // 策略 1：完整匹配 ID 与文件名（去扩展名）
    for (const f of mediaFiles) {
      if (usedFiles.has(f)) continue;
      const baseName = f.replace(/\.[^.]+$/, '');
      if (baseName === imgId || baseName.toLowerCase() === imgId.toLowerCase()) {
        result.set(i, f);
        usedFiles.add(f);
        break;
      }
    }
    if (result.has(i)) continue;

    // 策略 2：ID 中提取数字，匹配 imageN.ext
    const numMatch = imgId.match(/(\d+)/);
    if (numMatch) {
      const num = parseInt(numMatch[1], 10);
      for (const f of mediaFiles) {
        if (usedFiles.has(f)) continue;
        const baseName = f.replace(/\.[^.]+$/, '');
        const fNum = baseName.match(/(\d+)/);
        if (fNum && parseInt(fNum[1], 10) === num) {
          result.set(i, f);
          usedFiles.add(f);
          break;
        }
      }
    }
  }

  return result;
};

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
