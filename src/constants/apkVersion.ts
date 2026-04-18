// APK 更新配置
// 注意：version/url/note 不再硬编码，由 checkApkUpdate() 从远程拉取
// KEEP_VERSION 用于远程不可用时兜底，始终为最早支持的版本
export const APK_LATEST = {
  version: '0.0.0',
  url: '',
  note: '',
} as const;

// 远程版本信息地址（GitHub Raw / 任何静态托管均可）
export const APK_VERSION_REMOTE_URL =
  'https://raw.githubusercontent.com/wanghongyu0628/offline-table-rn/master/apk-version.json';
