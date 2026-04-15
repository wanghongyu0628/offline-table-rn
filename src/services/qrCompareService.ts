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
  unmatchedCodes: string[];
  dbOnlyCodes: string[];
}

// ── 编码标准化 ──

const normalizeCode = (code: string): string => {
  return code.trim().replace(/\.0+$/, '');
};

// ── 核心对比编排 ──

export const runCompare = async (
  gridId: string,
  fieldId: string,
  imageUris: string[],
  onProgress?: (percent: number, message: string) => void,
): Promise<CompareReport> => {
  // 1. 从数据库读取编码集合
  onProgress?.(5, '读取数据库...');
  const rows = await db.getRows(gridId);
  const codeSet = new Set<string>();
  for (const row of rows) {
    const val = row.cells.get(fieldId)?.value;
    if (val != null && String(val).trim() !== '') {
      codeSet.add(normalizeCode(String(val)));
    }
  }
  console.log('[对比] 数据库行数:', rows.length, '编码集合大小:', codeSet.size);
  if (codeSet.size > 0) {
    console.log('[对比] 编码示例:', Array.from(codeSet).slice(0, 3));
  }

  const allImageResults: ImageCompareResult[] = [];
  let totalMatched = 0;
  let totalUnmatched = 0;
  const allUnmatchedCodes = new Set<string>();
  const allImageCodes = new Set<string>();

  // 2. 逐张扫描图片
  for (let i = 0; i < imageUris.length; i++) {
    const imageUri = imageUris[i];
    const baseProgress = 10 + (i / imageUris.length) * 85;

    onProgress?.(
      Math.round(baseProgress),
      `扫描图片 ${i + 1}/${imageUris.length}...`,
    );

    const scanResults = await scanImageForAllQrCodes(imageUri);

    const compareItems: QrCompareItem[] = scanResults.map((qr) => {
      const matched = codeSet.has(normalizeCode(qr.content));
      if (matched) {
        totalMatched++;
      } else {
        totalUnmatched++;
        allUnmatchedCodes.add(qr.content);
      }
      allImageCodes.add(normalizeCode(qr.content));
      return { content: qr.content, boundingBox: qr.boundingBox, matched };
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
    });
  }

  // 3. 数据库中有但图片中没有的编码
  const dbOnlyCodes: string[] = [];
  codeSet.forEach((code) => {
    if (!allImageCodes.has(code)) {
      dbOnlyCodes.push(code);
    }
  });

  onProgress?.(100, '对比完成');

  return {
    images: allImageResults,
    totalQrCodes: totalMatched + totalUnmatched,
    totalMatched,
    totalUnmatched,
    unmatchedCodes: Array.from(allUnmatchedCodes),
    dbOnlyCodes,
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

    const annotations = withBbox.map((item) => ({
      x: item.boundingBox!.left,
      y: item.boundingBox!.top,
      width: item.boundingBox!.right - item.boundingBox!.left,
      height: item.boundingBox!.bottom - item.boundingBox!.top,
      color: item.matched ? '#00CC00' : '#FF0000',
      label: item.content.length > 20 ? item.content.substring(0, 20) + '...' : item.content,
      strokeWidth: 4,
    }));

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
