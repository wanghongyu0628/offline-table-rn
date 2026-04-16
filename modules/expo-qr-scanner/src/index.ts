// expo-qr-scanner — 原生 ML Kit 二维码扫描模块
const { requireNativeModule } = require('expo-modules-core') as {
  requireNativeModule: <T>(name: string) => T;
};

export interface QrScanResult {
  content: string;
  format: string;
  boundingBox?: {
    left: number;
    top: number;
    right: number;
    bottom: number;
  };
}

export interface QrScanResponse {
  results: QrScanResult[];
  uniqueCount: number;
  duplicates: string[];
  debug: string[];
  imageWidth: number;
  imageHeight: number;
}

type QrScannerNativeType = {
  scanImage(options: { path: string }): Promise<QrScanResponse>;
  quickScan(options: { path: string }): Promise<QrScanResponse>;
  scanRegion(options: { path: string; left: number; top: number; right: number; bottom: number }): Promise<QrScanResponse>;
};

const NativeModule = (() => {
  try {
    return requireNativeModule<QrScannerNativeType>('ExpoQrScanner');
  } catch {
    return null;
  }
})();

export const QrScanner = {
  /** 原生模块是否可用 */
  get isAvailable(): boolean {
    return NativeModule != null;
  },

  /**
   * 快速扫描单个二维码（仅全图+灰度，找到即返回，适合单码识别场景）
   * @param imagePath 图片文件路径（支持 file:// 前缀）
   */
  async quickScan(imagePath: string): Promise<QrScanResponse> {
    if (!NativeModule) throw new Error('ExpoQrScanner native module not available');
    const path = decodeURIComponent(imagePath.replace(/^file:\/\//, ''));
    return NativeModule.quickScan({ path });
  },

  /**
   * 扫描图片中的所有二维码（不压缩原图，最大化识别率）
   * @param imagePath 图片文件路径（支持 file:// 前缀）
   */
  async scanImage(imagePath: string): Promise<QrScanResponse> {
    if (!NativeModule) throw new Error('ExpoQrScanner native module not available');
    const path = decodeURIComponent(imagePath.replace(/^file:\/\//, ''));
    const response = await NativeModule.scanImage({ path });
    // 打印原生模块的调试日志
    if (response.debug?.length) {
      console.log('[ExpoQrScanner] 调试信息:');
      response.debug.forEach((line: string) => console.log(`  ${line}`));
    }
    return response;
  },

  /**
   * 扫描图片指定矩形区域（用户手动框选，放大 4x + 多重预处理）
   */
  async scanRegion(
    imagePath: string,
    region: { left: number; top: number; right: number; bottom: number },
  ): Promise<QrScanResponse> {
    if (!NativeModule) throw new Error('ExpoQrScanner native module not available');
    const path = decodeURIComponent(imagePath.replace(/^file:\/\//, ''));
    const response = await NativeModule.scanRegion({ path, ...region });
    if (response.debug?.length) {
      console.log('[ExpoQrScanner scanRegion] 调试信息:');
      response.debug.forEach((line: string) => console.log(`  ${line}`));
    }
    return response;
  },
};
