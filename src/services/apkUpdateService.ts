// APK 应用内更新服务 — 从远程 JSON 拉取版本信息
import * as Application from 'expo-application';
import * as FileSystem from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Alert, Platform } from 'react-native';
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
  console.log('[APK Update] 当前版本:', currentVersion);
  console.log('[APK Update] 远程地址:', APK_VERSION_REMOTE_URL);

  try {
    const response = await fetch(APK_VERSION_REMOTE_URL, {
      cache: 'no-cache',
      headers: { 'Accept': 'application/json' },
    });

    console.log('[APK Update] 响应状态:', response.status);

    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const remote = await response.json();
    console.log('[APK Update] 远程数据:', JSON.stringify(remote));

    const remoteVersion = String(remote.version ?? '');
    const remoteUrl = String(remote.url ?? '');

    const hasUpdate = !!(
      remoteUrl &&
      remoteVersion &&
      isVersionNewer(remoteVersion, currentVersion)
    );

    console.log('[APK Update] 比较结果:', remoteVersion, '>', currentVersion, '=', hasUpdate);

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
  _onProgress?: (progress: number) => void,
): Promise<string> => {
  console.log('[APK Update] 开始下载:', url);
  const fileName = `update_${Date.now()}.apk`;
  const downloadPath = FileSystem.cacheDirectory + fileName;
  console.log('[APK Update] 下载路径:', downloadPath);
  const result = await FileSystem.downloadAsync(url, downloadPath);
  console.log('[APK Update] 下载完成:', result.uri);
  return result.uri;
};

/**
 * 调用系统安装器
 *
 * Android 8+ 的 REQUEST_INSTALL_PACKAGES 是特殊系统权限，
 * PermissionsAndroid.check/request 底层用 checkSelfPermission 无法正确检测。
 * 直接发起安装 Intent，Android 系统会自行处理权限引导。
 */
export const installApk = async (fileUri: string): Promise<void> => {
  if (Platform.OS !== 'android') return;

  try {
    console.log('[APK Update] 安装文件:', fileUri);
    const contentUri = await FileSystem.getContentUriAsync(fileUri);
    console.log('[APK Update] Content URI:', contentUri);

    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
      data: contentUri,
      flags: 1 | 0x10000000, // FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK
      type: 'application/vnd.android.package-archive',
    });
    console.log('[APK Update] 安装 Intent 已发送');
  } catch (e) {
    console.warn('[APK Update] 安装失败:', e);
    Alert.alert(
      '安装失败',
      '无法直接安装，请到系统设置中允许本应用安装未知来源应用后重试。',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '去设置',
          onPress: () => {
            IntentLauncher.startActivityAsync(
              'android.settings.APPLICATION_DETAILS_SETTINGS',
              {
                flags: 0x10000000,
                data: `package:${Application.applicationId}`,
              }
            );
          },
        },
      ]
    );
  }
};
