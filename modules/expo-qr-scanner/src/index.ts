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

type QrScannerNativeType = {
  scanImage(options: { path: string }): Promise<QrScanResult[]>;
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
   * 扫描图片中的所有二维码（不压缩原图，最大化识别率）
   * @param imagePath 图片文件路径（支持 file:// 前缀）
   */
  async scanImage(imagePath: string): Promise<QrScanResult[]> {
    if (!NativeModule) throw new Error('ExpoQrScanner native module not available');
    const path = decodeURIComponent(imagePath.replace(/^file:\/\//, ''));
    return NativeModule.scanImage({ path });
  },
};
