// 二维码扫描服务 — 封装 expo-camera API
import { Camera, CameraView } from 'expo-camera';

export { Camera, CameraView };

/** 扫描单张图片文件中的二维码，返回解码内容或 null */
export const scanImageForQrCode = async (
  imageUri: string,
): Promise<string | null> => {
  try {
    const results = await Camera.scanFromURLAsync(imageUri, ['qr']);
    return results?.[0]?.data ?? null;
  } catch {
    return null;
  }
};
