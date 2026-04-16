// APK 应用内更新服务 — 版本对比、下载、安装
import * as FileSystem from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Constants from 'expo-constants';
import { APK_LATEST } from '@/constants/apkVersion';

export interface ApkUpdateInfo {
  hasUpdate: boolean;
  version: string;
  url: string;
  note: string;
}

/** 比较语义版本号 a > b */
const isVersionNewer = (a: string, b: string): boolean => {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  const len = Math.max(pa.length, pb.length);
  for (let i = 0; i < len; i++) {
    const na = pa[i] ?? 0;
    const nb = pb[i] ?? 0;
    if (na > nb) return true;
    if (na < nb) return false;
  }
  return false;
};

/** 检查 APK 版本（读取随 OTA 分发的 APK_LATEST 常量） */
export const checkApkUpdate = (): ApkUpdateInfo => {
  const currentVersion = Constants.expoConfig?.version ?? '0.0.0';
  const hasUpdate = !!(
    APK_LATEST.url &&
    APK_LATEST.version &&
    isVersionNewer(APK_LATEST.version, currentVersion)
  );
  return {
    hasUpdate,
    version: APK_LATEST.version,
    url: APK_LATEST.url,
    note: APK_LATEST.note,
  };
};

/** 下载 APK 到缓存目录 */
export const downloadApk = async (
  url: string,
  onProgress?: (progress: number) => void,
): Promise<string> => {
  const fileName = `update_${Date.now()}.apk`;
  const localUri = `${FileSystem.cacheDirectory}${fileName}`;

  const downloadable = FileSystem.createDownloadResumable(
    url,
    localUri,
    {},
    (progress) => {
      const percent = progress.totalBytesExpectedToWrite > 0
        ? progress.totalBytesWritten / progress.totalBytesExpectedToWrite
        : 0;
      onProgress?.(Math.round(percent * 100));
    },
  );

  const result = await downloadable.downloadAsync();
  if (!result?.uri) throw new Error('APK 下载失败');
  return result.uri;
};

/** 调用系统安装器 */
export const installApk = async (fileUri: string): Promise<void> => {
  const contentUri = await FileSystem.getContentUriAsync(fileUri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: contentUri,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
};
