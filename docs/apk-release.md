# APK 发布更新说明

## 日常 JS 更新（不需要新 APK）

```bash
eas update --platform android --channel preview --message "更新说明"
```

## 需要 APK 更新时（改了原生代码）

### 1. 递增版本号

编辑 `app.json`，将 `expo.version` 递增（如 `0.0.4` → `0.0.5`），提交。

### 2. 构建 APK

```bash
eas build --platform android --profile preview --non-interactive --wait
```

### 3. 获取 APK 链接

到 https://expo.dev 查看构建结果，复制 APK 下载链接。

### 4. 更新版本文件

编辑仓库根目录 `apk-version.json`：

```json
{
  "version": "0.0.5",
  "url": "https://expo.dev/artifacts/xxxxx.apk",
  "note": "更新说明"
}
```

提交并推送到 master。客户端启动时会 fetch 这个文件检查更新。

### 5. 推送 OTA

```bash
eas update --platform android --channel preview --message "v0.0.5: 更新说明"
```

## 客户端 APK 更新机制

- 启动时 fetch `apk-version.json`（GitHub Raw）
- 用 `Application.nativeApplicationVersion`（APK 原生版本号）与远程 `version` 比较
- 有更新 → 弹窗提示 → 下载 APK → 调用系统安装器
- OTA（eas update）只负责 JS 热更新，与 APK 更新互不影响
