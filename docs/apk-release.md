# APK 发布更新说明

## 日常 JS 更新（不需要新 APK）

```bash
eas update --platform android --channel preview --message "更新说明"
```

## 发布新 APK 版本

### 1. 递增版本号

编辑 `app.json`，将 `expo.version` 递增（如 `0.0.4` → `0.0.5`），提交推送。

### 2. 构建 APK

**本地构建（推荐）：**

```bash
# 在项目根目录执行
eas build --platform android --profile preview --local --output offline-table-v0.0.5.apk
```

**云端构建：**

```bash
eas build --platform android --profile preview --non-interactive --wait
```

### 3. 上传 APK

将构建好的 APK 上传到 GitCode Release：
1. 打开 GitCode 仓库 → Releases → 新建 Release
2. Tag 填 `v0.0.5`
3. 上传 APK 作为附件
4. 获取下载链接（格式：`https://gitcode.com/用户/仓库/releases/download/v0.0.5/文件名.apk`）

### 4. 更新远程版本信息

编辑 GitCode 仓库的 `apk-version.json`：

```json
{
  "version": "0.0.5",
  "url": "https://gitcode.com/用户/仓库/releases/download/v0.0.5/offline-table-v0.0.5.apk",
  "note": "更新说明"
}
```

提交并推送到 GitCode master 分支。客户端启动时会 fetch 这个文件检查更新。

### 5. 推送 OTA（可选）

```bash
eas update --platform android --channel preview --message "v0.0.5: 更新说明"
```

## 客户端 APK 更新机制

- 启动时 fetch GitCode 上的 `apk-version.json`
- 用 `Application.nativeApplicationVersion`（APK 原生版本号）与远程 `version` 比较
- 有更新 → 弹窗提示 → 下载 APK → 系统分享安装
- 也可在 工具 → 检查更新 手动触发
