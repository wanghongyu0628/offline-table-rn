#!/bin/bash
# 一键发布：构建 APK → 更新版本配置 → 推送 OTA
# 用法: ./scripts/release.sh "更新说明"
# 示例: ./scripts/release.sh "二维码快速扫描优化"

set -e

NOTE="${1:-新版本发布}"
PROFILE="preview"
CHANNEL="preview"
PLATFORM="android"
VERSION_FILE="src/constants/apkVersion.ts"

echo "=== 1/4 读取当前版本 ==="
CURRENT_VERSION=$(node -e "console.log(require('./app.json').expo.version)")
echo "当前版本: $CURRENT_VERSION"

# 自动递增补丁版本
IFS='.' read -r MAJOR MINOR PATCH <<< "$CURRENT_VERSION"
NEW_VERSION="$MAJOR.$MINOR.$((PATCH + 1))"
echo "新版本: $NEW_VERSION"

echo ""
echo "=== 2/4 更新 app.json 版本号 ==="
node -e "
const fs = require('fs');
const app = JSON.parse(fs.readFileSync('app.json', 'utf8'));
app.expo.version = '$NEW_VERSION';
fs.writeFileSync('app.json', JSON.stringify(app, null, 2) + '\n');
"
echo "app.json 版本已更新为 $NEW_VERSION"

echo ""
echo "=== 3/4 构建 APK (profile: $PROFILE) ==="
BUILD_OUTPUT=$(eas build --platform $PLATFORM --profile $PROFILE --non-interactive --wait 2>&1)
echo "$BUILD_OUTPUT"

# 从构建输出中提取 APK 下载链接
APK_URL=$(echo "$BUILD_OUTPUT" | grep -oE 'https://expo\.dev/artifacts/[^ ]+' | head -1)

if [ -z "$APK_URL" ]; then
  # 备选：从 build status 获取
  APK_URL=$(echo "$BUILD_OUTPUT" | grep -oE 'https://[^ ]+\.apk' | head -1)
fi

if [ -z "$APK_URL" ]; then
  echo ""
  echo "⚠️  无法自动提取下载链接，请手动操作："
  echo "  1. 访问 https://expo.dev 查看构建结果，复制 APK 下载链接"
  echo "  2. 编辑 $VERSION_FILE 填入 url"
  echo "  3. 运行: eas update --platform $PLATFORM --channel $CHANNEL --message \"v$NEW_VERSION\""
  exit 0
fi

echo "APK 链接: $APK_URL"

echo ""
echo "=== 4/4 更新版本配置 + 推送 OTA ==="
cat > "$VERSION_FILE" << EOF
// APK 更新配置 — 版本信息随 OTA 分发
// 每次 eas build 后由 scripts/release.sh 自动更新
export const APK_LATEST = {
  version: '$NEW_VERSION',
  url: '$APK_URL',
  note: '$NOTE',
} as const;
EOF
echo "$VERSION_FILE 已更新"

# 提交版本变更
git add app.json "$VERSION_FILE"
git commit -m "chore: 发布 v$NEW_VERSION - $NOTE"

# 推送 OTA 更新
echo ""
echo "推送 OTA 更新..."
eas update --platform $PLATFORM --channel $CHANNEL --message "v$NEW_VERSION: $NOTE"

echo ""
echo "✅ 发布完成！"
echo "  版本: $NEW_VERSION"
echo "  APK: $APK_URL"
echo "  已推送到 $CHANNEL 频道"
