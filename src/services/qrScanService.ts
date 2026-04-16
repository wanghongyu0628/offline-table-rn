// 二维码扫描服务 — 优先使用自建 ExpoQrScanner（不压缩原图），第三方库兜底
import { QrScanner } from '../../modules/expo-qr-scanner/src';
import ImageCodeScanner, { BarcodeFormat } from 'react-native-image-code-scanner';
import { Camera } from 'expo-camera';

/** 二维码扫描结果（含位置信息） */
export interface QrScanResult {
  content: string;
  /** 像素坐标（基于原图尺寸），原生模块未返回时为 undefined */
  boundingBox?: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
}

/** 扫描图片返回的完整信息（含图片尺寸） */
export interface QrScanFullResult {
  results: QrScanResult[];
  /** 原图像素宽度 */
  imageWidth: number;
  /** 原图像素高度 */
  imageHeight: number;
}

/** 将 file:// URI 转为 native 层可用的原始路径 */
const toNativePath = (uri: string): string => {
  const decoded = decodeURIComponent(uri);
  return decoded.replace(/^file:\/\//, '');
};

/** 扫描单张图片文件中的二维码，返回解码内容或 null */
export const scanImageForQrCode = async (
  imageUri: string,
): Promise<string | null> => {
  // 优先使用快速扫描（仅全图+灰度，找到即返回）
  if (QrScanner.isAvailable) {
    try {
      const response = await QrScanner.quickScan(imageUri);
      const results = response.results ?? [];
      if (results.length > 0 && results[0]?.content) {
        console.log('[QR扫描] quickScan 命中:', results[0].content.substring(0, 30));
        return results[0].content;
      }
    } catch (e) {
      console.warn('[QR扫描] quickScan 失败，降级到完整扫描:', e);
    }
  }

  // 降级：完整扫描兜底
  const { results } = await scanImageForAllQrCodes(imageUri);
  return results[0]?.content ?? null;
};

/** 扫描单张图片中的所有二维码，返回完整结果（含坐标和图片尺寸） */
export const scanImageForAllQrCodes = async (
  imageUri: string,
): Promise<QrScanFullResult> => {
  // 1. 优先使用自建 ExpoQrScanner — 不压缩原图，分块放大扫描
  if (QrScanner.isAvailable) {
    try {
      const response = await QrScanner.scanImage(imageUri);
      const results = response.results ?? [];
      console.log('[QR扫描] ExpoQrScanner 检测:', results.length, '唯一:', response.uniqueCount);
      if (response.duplicates?.length > 0) {
        console.log('[QR扫描] 重复码:', response.duplicates.join(', '));
      }
      if (results.length > 0) {
        return {
          results: results.filter((r) => !!r.content).map((r) => ({
            content: r.content,
            boundingBox: r.boundingBox,
          })),
          imageWidth: response.imageWidth ?? 0,
          imageHeight: response.imageHeight ?? 0,
        };
      }
      // 无结果时仍返回图片尺寸
      if (response.imageWidth && response.imageHeight) {
        return { results: [], imageWidth: response.imageWidth, imageHeight: response.imageHeight };
      }
    } catch (e) {
      console.warn('[QR扫描] ExpoQrScanner 失败:', e);
    }
  }

  // 2. 第三方 ImageCodeScanner 兜底
  try {
    const results = await ImageCodeScanner.scan({
      path: toNativePath(imageUri),
      formats: [BarcodeFormat.QR_CODE],
    });
    console.log('[QR扫描] ImageCodeScanner 结果数:', results?.length);
    if (results && results.length > 0) {
      return {
        results: results
          .filter((r) => !!r.content)
          .map((r) => ({
            content: r.content,
            boundingBox: r.boundingBox,
          })),
        imageWidth: 0,
        imageHeight: 0,
      };
    }
  } catch (e) {
    console.warn('[QR扫描] ImageCodeScanner 失败:', e);
  }

  // 3. ZXing 兜底 — 无坐标信息
  try {
    const results = await Camera.scanFromURLAsync(imageUri, ['qr']);
    console.log('[QR扫描] ZXing 结果数:', results?.length);
    if (results && results.length > 0) {
      return {
        results: results.map((r: { data: string }) => ({ content: r.data })),
        imageWidth: 0,
        imageHeight: 0,
      };
    }
  } catch (e) {
    console.warn('[QR扫描] ZXing 失败:', e);
  }

  return { results: [], imageWidth: 0, imageHeight: 0 };
};

/** 扫描图片指定矩形区域（放大 4x + 重度预处理，用于手动框选补扫） */
export const scanImageRegion = async (
  imageUri: string,
  region: { left: number; top: number; right: number; bottom: number },
): Promise<QrScanResult[]> => {
  if (QrScanner.isAvailable) {
    try {
      const response = await QrScanner.scanRegion(imageUri, region);
      const results = response.results ?? [];
      console.log('[QR扫描] scanRegion 检测:', results.length);
      if (results.length > 0) {
        return results.filter((r) => !!r.content).map((r) => ({
          content: r.content,
          boundingBox: r.boundingBox,
        }));
      }
    } catch (e) {
      console.warn('[QR扫描] scanRegion 失败:', e);
    }
  }
  return [];
};
