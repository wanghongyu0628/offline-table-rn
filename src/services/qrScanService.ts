// 二维码扫描服务 — ML Kit (Android) / Vision Framework (iOS)，ZXing 兜底
import ImageCodeScanner, { BarcodeFormat } from 'react-native-image-code-scanner';
import { Camera } from 'expo-camera';

/** 将 file:// URI 转为 native 层可用的原始路径 */
const toNativePath = (uri: string): string => {
  const decoded = decodeURIComponent(uri);
  return decoded.replace(/^file:\/\//, '');
};

/** 扫描单张图片文件中的二维码，返回解码内容或 null */
export const scanImageForQrCode = async (
  imageUri: string,
): Promise<string | null> => {
  // ML Kit / Vision Framework（自动预处理，识别率高）
  try {
    const results = await ImageCodeScanner.scan({
      path: toNativePath(imageUri),
      formats: [BarcodeFormat.QR_CODE],
    });
    if (results?.[0]?.content) return results[0].content;
  } catch {
    // ML Kit 不可用时降级
  }

  // ZXing 兜底
  try {
    const results = await Camera.scanFromURLAsync(imageUri, ['qr']);
    return results?.[0]?.data ?? null;
  } catch {
    return null;
  }
};
