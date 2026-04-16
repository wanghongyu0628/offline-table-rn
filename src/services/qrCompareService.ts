// 二维码对比服务 — 数据库编码提取 + 图片二维码扫描 + 匹配对比 + 标注编排
import * as FileSystem from 'expo-file-system';
import { Paths, File as FsFile, Directory as FsDir } from 'expo-file-system';
import * as db from './databaseService';
import { scanImageForAllQrCodes, QrScanResult } from './qrScanService';

// ── 类型定义 ──

export interface ImageCompareResult {
  imageUri: string;
  annotatedUri: string | null;
  qrCodes: QrCompareItem[];
  totalQrCodes: number;
  matchedCount: number;
  unmatchedCount: number;
  /** 原图像素宽度（用于框选坐标映射） */
  imageWidth: number;
  /** 原图像素高度（用于框选坐标映射） */
  imageHeight: number;
}

export interface QrCompareItem {
  content: string;
  boundingBox?: QrScanResult['boundingBox'];
  matched: boolean;
}

export interface CompareReport {
  images: ImageCompareResult[];
  totalQrCodes: number;
  totalMatched: number;
  totalUnmatched: number;
  /** 数据库编码（保持原始顺序） */
  dbCodes: string[];
  matchedCodes: string[];
  unmatchedCodes: string[];
  dbOnlyCodes: string[];
  dbTotalCount: number;
  /** 图片中每个码出现的次数 */
  imageCodeCounts: Record<string, number>;
  /** 数据库编码集合（用于后续手动框选匹配），不序列化 */
  dbCodeSet?: Set<string>;
}

// ── 编码标准化与匹配 ──

const normalizeCode = (code: string): string => {
  return code.trim().replace(/\.0+$/, '');
};

/** 前缀匹配：判断 scanned 是否匹配某个 dbCode */
const findMatch = (scanned: string, dbCodeSet: Set<string>): string | null => {
  const normalized = normalizeCode(scanned);
  // 精确匹配
  if (dbCodeSet.has(normalized)) return normalized;
  // 前缀匹配：dbCode 是 scanned 的前缀（如 db=ZY2014001120, scanned=ZY2014001120-2）
  for (const dbCode of dbCodeSet) {
    if (normalized.startsWith(dbCode) || dbCode.startsWith(normalized)) {
      return dbCode;
    }
  }
  return null;
};

// ── 核心对比编排 ──

export const runCompare = async (
  gridId: string,
  fieldId: string,
  imageUris: string[],
  onProgress?: (percent: number, message: string) => void,
): Promise<CompareReport> => {
  // 1. 从数据库读取编码集合（保持原始顺序，去重）
  onProgress?.(5, '读取数据库...');
  const rows = await db.getRows(gridId);
  const codeSet = new Set<string>();
  const dbCodes: string[] = [];
  for (const row of rows) {
    const val = row.cells.get(fieldId)?.value;
    if (val != null && String(val).trim() !== '') {
      const code = normalizeCode(String(val));
      if (!codeSet.has(code)) {
        codeSet.add(code);
        dbCodes.push(code);
      }
    }
  }
  console.log('[对比] 数据库行数:', rows.length, '编码集合大小:', codeSet.size);

  const allImageResults: ImageCompareResult[] = [];
  let totalMatched = 0;
  let totalUnmatched = 0;
  const allUnmatchedCodes = new Set<string>();
  const allImageCodes = new Set<string>();
  const imageCodeCounts = new Map<string, number>();

  // 2. 逐张扫描图片
  for (let i = 0; i < imageUris.length; i++) {
    const imageUri = imageUris[i];
    const baseProgress = 10 + (i / imageUris.length) * 85;

    onProgress?.(
      Math.round(baseProgress),
      `扫描图片 ${i + 1}/${imageUris.length}...`,
    );

    const scanFull = await scanImageForAllQrCodes(imageUri);

    const compareItems: QrCompareItem[] = scanFull.results.map((qr) => {
      const matchedDbCode = findMatch(qr.content, codeSet);
      if (matchedDbCode) {
        totalMatched++;
      } else {
        totalUnmatched++;
        allUnmatchedCodes.add(qr.content);
      }
      allImageCodes.add(normalizeCode(qr.content));
      imageCodeCounts.set(qr.content, (imageCodeCounts.get(qr.content) ?? 0) + 1);
      return { content: qr.content, boundingBox: qr.boundingBox, matched: !!matchedDbCode };
    });

    let annotatedUri: string | null = null;
    try {
      annotatedUri = await annotateImage(imageUri, compareItems);
      console.log('[对比] 标注结果:', annotatedUri ?? 'null');
    } catch (e) {
      console.warn('[对比] 标注失败:', e);
    }

    allImageResults.push({
      imageUri,
      annotatedUri,
      qrCodes: compareItems,
      totalQrCodes: compareItems.length,
      matchedCount: compareItems.filter((c) => c.matched).length,
      unmatchedCount: compareItems.filter((c) => !c.matched).length,
      imageWidth: scanFull.imageWidth,
      imageHeight: scanFull.imageHeight,
    });
  }

  // 3. 按数据库顺序判定每个编码的匹配状态
  const dbOnlyCodes: string[] = [];
  const matchedCodes: string[] = [];
  codeSet.forEach((code) => {
    let found = false;
    for (const imgCode of allImageCodes) {
      if (imgCode === code || imgCode.startsWith(code) || code.startsWith(imgCode)) {
        found = true;
        break;
      }
    }
    if (found) {
      matchedCodes.push(code);
    } else {
      dbOnlyCodes.push(code);
    }
  });

  onProgress?.(100, '对比完成');

  return {
    images: allImageResults,
    totalQrCodes: totalMatched + totalUnmatched,
    totalMatched,
    totalUnmatched,
    dbCodes,
    matchedCodes,
    unmatchedCodes: Array.from(allUnmatchedCodes),
    dbOnlyCodes,
    dbTotalCount: codeSet.size,
    imageCodeCounts: Object.fromEntries(imageCodeCounts),
    dbCodeSet: codeSet,
  };
};

// ── 合并手动框选的新结果到已有报告 ──

export const mergeRegionResults = async (
  report: CompareReport,
  imageIndex: number,
  newQrCodes: QrScanResult[],
  codeSet: Set<string>,
): Promise<CompareReport> => {
  const image = report.images[imageIndex];
  if (!image) return report;

  // 新码转为 QrCompareItem，检查匹配
  const newItems: QrCompareItem[] = newQrCodes.map((qr) => ({
    content: qr.content,
    boundingBox: qr.boundingBox,
    matched: !!findMatch(qr.content, codeSet),
  }));

  // 合并到该图片的 qrCodes（去重：位置 50px 内 + 同 content）
  const existingKeys = new Set<string>();
  for (const qr of image.qrCodes) {
    if (qr.boundingBox) {
      const lx = Math.round(qr.boundingBox.left / 50) * 50;
      const ty = Math.round(qr.boundingBox.top / 50) * 50;
      existingKeys.add(`${qr.content}_${lx}_${ty}`);
    } else {
      existingKeys.add(`${qr.content}_no_bbox`);
    }
  }

  const addedItems: QrCompareItem[] = [];
  for (const item of newItems) {
    let key: string;
    if (item.boundingBox) {
      const lx = Math.round(item.boundingBox.left / 50) * 50;
      const ty = Math.round(item.boundingBox.top / 50) * 50;
      key = `${item.content}_${lx}_${ty}`;
    } else {
      key = `${item.content}_no_bbox`;
    }
    if (!existingKeys.has(key)) {
      existingKeys.add(key);
      addedItems.push(item);
    }
  }

  if (addedItems.length === 0) return report;

  // 更新 imageCodeCounts
  const newCounts = { ...report.imageCodeCounts };
  for (const item of addedItems) {
    newCounts[item.content] = (newCounts[item.content] ?? 0) + 1;
  }

  // 合并后的 qrCodes
  const mergedQrCodes = [...image.qrCodes, ...addedItems];

  // 重新标注
  let annotatedUri = image.annotatedUri;
  try {
    const newAnnotated = await annotateImage(image.imageUri, mergedQrCodes);
    if (newAnnotated) annotatedUri = newAnnotated;
  } catch (e) {
    console.warn('[合并] 重新标注失败:', e);
  }

  // 更新该图片
  const newImages = [...report.images];
  newImages[imageIndex] = {
    imageUri: image.imageUri,
    annotatedUri,
    qrCodes: mergedQrCodes,
    totalQrCodes: mergedQrCodes.length,
    matchedCount: mergedQrCodes.filter((c) => c.matched).length,
    unmatchedCount: mergedQrCodes.filter((c) => !c.matched).length,
    imageWidth: image.imageWidth,
    imageHeight: image.imageHeight,
  };

  // 重新计算全局统计
  const allUnmatchedCodes = new Set<string>();
  const allImageCodes = new Set<string>();
  let totalMatched = 0;
  let totalUnmatched = 0;

  for (const img of newImages) {
    for (const qr of img.qrCodes) {
      if (qr.matched) {
        totalMatched++;
      } else {
        totalUnmatched++;
        allUnmatchedCodes.add(qr.content);
      }
      allImageCodes.add(normalizeCode(qr.content));
    }
  }

  // 重新判定 dbOnlyCodes
  const matchedCodes: string[] = [];
  const dbOnlyCodes: string[] = [];
  codeSet.forEach((code) => {
    let found = false;
    for (const imgCode of allImageCodes) {
      if (imgCode === code || imgCode.startsWith(code) || code.startsWith(imgCode)) {
        found = true;
        break;
      }
    }
    if (found) matchedCodes.push(code);
    else dbOnlyCodes.push(code);
  });

  return {
    images: newImages,
    totalQrCodes: totalMatched + totalUnmatched,
    totalMatched,
    totalUnmatched,
    dbCodes: report.dbCodes,
    matchedCodes,
    unmatchedCodes: Array.from(allUnmatchedCodes),
    dbOnlyCodes,
    dbTotalCount: report.dbTotalCount,
    imageCodeCounts: newCounts,
    dbCodeSet: codeSet,
  };
};

// ── 图片标注 ──

const annotateImage = async (
  imageUri: string,
  items: QrCompareItem[],
): Promise<string | null> => {
  const withBbox = items.filter((item) => item.boundingBox);
  console.log('[标注] 总二维码:', items.length, '有坐标:', withBbox.length);
  if (withBbox.length === 0) {
    console.warn('[标注] 没有坐标信息，跳过标注');
    return null;
  }

  try {
    const { requireNativeModule } = require('expo-modules-core') as {
      requireNativeModule: <T>(name: string) => T;
    };
    const ImageAnnotator = requireNativeModule<{
      annotateImage: (options: any) => Promise<string>;
    }>('ExpoImageAnnotator');
    console.log('[标注] 原生模块加载成功');

    const inputPath = imageUri.replace(/^file:\/\//, '');
    const outputFile = new FsFile(Paths.cache, `qr_annotated_${Date.now()}.jpg`);
    const outputPath = outputFile.uri;

    // 统计每个 content 出现次数
    const contentCounts = new Map<string, number>();
    for (const item of items) {
      contentCounts.set(item.content, (contentCounts.get(item.content) ?? 0) + 1);
    }

    const annotations = withBbox.map((item) => {
      const count = contentCounts.get(item.content) ?? 1;
      const suffix = count > 1 ? ` x${count}` : '';
      const rawLabel = item.content.length > 16 ? item.content.substring(0, 16) + '...' : item.content;
      return {
        x: item.boundingBox!.left,
        y: item.boundingBox!.top,
        width: item.boundingBox!.right - item.boundingBox!.left,
        height: item.boundingBox!.bottom - item.boundingBox!.top,
        color: item.matched ? '#00CC00' : '#FF0000',
        label: rawLabel + suffix,
        strokeWidth: 4,
      };
    });

    console.log('[标注] inputPath:', inputPath);
    console.log('[标注] outputPath:', outputPath);
    console.log('[标注] annotations:', JSON.stringify(annotations));

    const result = await ImageAnnotator.annotateImage({
      inputPath,
      outputPath: outputPath.replace(/^file:\/\//, ''),
      annotations,
      fontSize: 24,
    });
    console.log('[标注] 原生返回:', result);

    return outputPath;
  } catch (e) {
    console.warn('[标注] 失败:', e);
    return null;
  }
};
