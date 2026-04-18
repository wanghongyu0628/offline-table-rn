// APK 应用内更新服务 — 从远程 JSON 拉取版本信息
import * as Application from 'expo-application';
import { File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import { APK_VERSION_REMOTE_URL } from '@/constants/apkVersion';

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

/**
 * 从远程 JSON 检查 APK 更新
 *
 * 远程文件 apk-version.json 格式:
 * { "version": "0.0.5", "url": "https://...", "note": "更新说明" }
 *
 * 客户端用 Application.nativeApplicationVersion（APK 原生版本号，OTA 不影响）
 * 与远程 version 比较，判断是否需要下载新 APK。
 */
export const checkApkUpdate = async (): Promise<ApkUpdateInfo> => {
  const currentVersion = Application.nativeApplicationVersion ?? '0.0.0';

  try {
    const response = await fetch(APK_VERSION_REMOTE_URL, {
      cache: 'no-cache',
      headers: { 'Accept': 'application/json' },
    });

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const remote = await response.json();

    const remoteVersion = String(remote.version ?? '');
    const remoteUrl = String(remote.url ?? '');

    const hasUpdate = !!(
      remoteUrl &&
      remoteVersion &&
      isVersionNewer(remoteVersion, currentVersion)
    );

    return {
      hasUpdate,
      version: remoteVersion,
      url: remoteUrl,
      note: String(remote.note ?? ''),
    };
  } catch (e) {
    console.warn('[APK Update] 远程检查失败:', e);
    return { hasUpdate: false, version: '', url: '', note: '' };
  }
};

/** 下载 APK 到缓存目录 */
export const downloadApk = async (
  url: string,
  onProgress?: (progress: number) => void,
): Promise<string> => {
  const fileName = `update_${Date.now()}.apk`;
  const destFile = new File(Paths.cache, fileName);

  const downloaded = await File.downloadFileAsync(url, destFile, {
    idempotent: true,
  });

  return 'file://' + downloaded.uri;
};

/** 调用系统安装器 */
export const installApk = async (fileUri: string): Promise<void> => {
  const file = File.fromUri(fileUri);
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: file.uri,
    flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
    type: 'application/vnd.android.package-archive',
  });
};
