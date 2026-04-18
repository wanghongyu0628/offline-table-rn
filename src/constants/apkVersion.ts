// APK 更新配置 — 远程版本信息地址
// 客户端启动时 fetch 此地址获取 apk-version.json，与本机 APK 版本比较
//
// GitHub Raw 格式: https://raw.githubusercontent.com/用户/仓库/分支/apk-version.json
// Gitee  Raw 格式: https://gitee.com/用户/仓库/raw/分支/apk-version.json
//                    注意: Gitee 必须用 /raw/ 路径，/blob/ 返回的是网页 HTML
export const APK_VERSION_REMOTE_URL =
  "https://raw.gitcode.com/wanghongyu0628/offline-table-rn/raw/master/apk-version.json";
