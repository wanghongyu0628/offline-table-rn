#!/bin/bash
# 一键发布：构建 APK → 更新版本配置 → 推送 OTA
#
# 用法:
#   ./scripts/release.sh "更新说明"           # 完整流程（等构建完成后自动 finalize）
#   ./scripts/release.sh prepare "更新说明"   # 仅：递增版本 + 提交 + 触发构建（不等构建完成，可关机）
#   ./scripts/release.sh finalize             # 构建完成后执行：获取 APK 链接 + 更新配置 + 推送 OTA
#
# 示例:
#   ./scripts/release.sh "二维码快速扫描优化"
#   ./scripts/release.sh prepare "二维码快速扫描优化"   # 触发后可关机
#   ./scripts/release.sh finalize                      # 稍后执行

set -e

PROFILE="preview"
CHANNEL="preview"
PLATFORM="android"
VERSION_FILE="src/constants/apkVersion.ts"
STATE_DIR=".eas-release"
BUILD_ID_FILE="$STATE_DIR/build-id"
NEW_VERSION_FILE="$STATE_DIR/new-version"
NOTE_FILE="$STATE_DIR/note"

# ──────────────────────────────────────────────
# 确定执行模式和参数
# ──────────────────────────────────────────────
ACTION="$1"

if [ "$ACTION" = "prepare" ]; then
  NOTE="${2:-新版本发布}"
elif [ "$ACTION" = "finalize" ]; then
  # finalize 不需要额外参数
  :
elif [ -z "$ACTION" ]; then
  echo "用法:"
  echo "  $0 prepare \"更新说明\"  # 递增版本 + 触发构建（可关机）"
  echo "  $0 finalize             # 获取 APK + 更新配置 + 推送 OTA"
  echo "  $0 \"更新说明\"            # 完整流程（等构建完成）"
  exit 1
else
  # 直接传更新说明 → 完整流程
  NOTE="$ACTION"
  ACTION="full"
fi

# ──────────────────────────────────────────────
# Step 1: 递增版本 + 更新 app.json + git commit
# ──────────────────────────────────────────────
prepare() {
  local note="$1"

  echo "=== 1/4 读取当前版本 ==="
  CURRENT_VERSION=$(node -e "console.log(require('./app.json').expo.version)")
  echo "当前版本: $CURRENT_VERSION"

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

  # 保存状态供 finalize 使用
  mkdir -p "$STATE_DIR"
  echo "$NEW_VERSION" > "$NEW_VERSION_FILE"
  echo "$note" > "$NOTE_FILE"

  # 提交版本变更（构建前就提交，避免关机丢失）
  git add app.json
  git commit -m "chore: 发布 v$NEW_VERSION - $note"
  echo "已提交版本变更"

  echo ""
  echo "=== 3/4 触发 APK 构建 (profile: $PROFILE, 不等待完成) ==="
  BUILD_OUTPUT=$(eas build --platform "$PLATFORM" --profile "$PROFILE" --non-interactive --no-wait 2>&1)
  echo "$BUILD_OUTPUT"

  # 提取 Build ID（eas build --no-wait 输出中包含）
  BUILD_ID=$(echo "$BUILD_OUTPUT" | grep -oE '[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}' | head -1)

  if [ -z "$BUILD_ID" ]; then
    echo ""
    echo "⚠️  无法自动提取 Build ID"
    echo "  请手动记录 Build ID，然后运行:"
    echo "  echo 'YOUR_BUILD_ID' > $BUILD_ID_FILE"
    echo "  $0 finalize"
    exit 1
  fi

  echo "$BUILD_ID" > "$BUILD_ID_FILE"

  echo ""
  echo "✅ 构建已触发！Build ID: $BUILD_ID"
  echo "  你现在可以安全关机。"
  echo ""
  echo "  构建完成后（约30-60分钟），执行以下命令完成发布:"
  echo "  $0 finalize"
}

# ──────────────────────────────────────────────
# Step 2: 获取构建结果 + 更新版本配置 + 推送 OTA
# ──────────────────────────────────────────────
finalize() {
  # 恢复状态
  if [ ! -d "$STATE_DIR" ]; then
    echo "❌ 未找到发布状态，请先运行: $0 prepare \"更新说明\""
    exit 1
  fi

  NEW_VERSION=$(cat "$NEW_VERSION_FILE")
  NOTE=$(cat "$NOTE_FILE")

  if [ -f "$BUILD_ID_FILE" ]; then
    BUILD_ID=$(cat "$BUILD_ID_FILE")
  fi

  echo "=== 恢复发布状态 ==="
  echo "版本: $NEW_VERSION"
  echo "说明: $NOTE"
  [ -n "$BUILD_ID" ] && echo "Build ID: $BUILD_ID"

  echo ""
  echo "=== 4/4 获取构建结果 ==="

  APK_URL=""

  # 方式1: 通过 Build ID 查询
  if [ -n "$BUILD_ID" ]; then
    echo "查询 Build ID: $BUILD_ID ..."
    BUILD_VIEW=$(eas build:view "$BUILD_ID" --json 2>/dev/null || true)

    if [ -n "$BUILD_VIEW" ]; then
      # 尝试从 JSON 中提取 artifacts URL
      APK_URL=$(echo "$BUILD_VIEW" | node -e "
        let data = '';
        process.stdin.on('data', c => data += c);
        process.stdin.on('end', () => {
          try {
            const obj = JSON.parse(data);
            // eas build:view --json 可能返回数组或对象
            const build = Array.isArray(obj) ? obj[0] : obj;
            const url = build?.artifacts?.buildUrl || build?.artifacts?.androidApkPermalink || '';
            console.log(url);
          } catch(e) { console.log(''); }
        });
      " 2>/dev/null || true)
    fi
  fi

  # 方式2: 从最近构建列表中查找
  if [ -z "$APK_URL" ]; then
    echo "从构建列表中查找..."
    BUILD_LIST=$(eas build:list --platform "$PLATFORM" --limit 3 --json 2>/dev/null || true)
    APK_URL=$(echo "$BUILD_LIST" | node -e "
      let data = '';
      process.stdin.on('data', c => data += c);
      process.stdin.on('end', () => {
        try {
          const builds = JSON.parse(data);
          const match = builds.find(b =>
            b.status === 'FINISHED' &&
            b.buildProfile === '$PROFILE' &&
            b.appVersion === 'v$NEW_VERSION'
          );
          const url = match?.artifacts?.buildUrl || match?.artifacts?.androidApkPermalink || '';
          console.log(url);
        } catch(e) { console.log(''); }
      });
    " 2>/dev/null || true)
  fi

  # 方式3: 备选正则提取
  if [ -z "$APK_URL" ] && [ -n "$BUILD_VIEW" ]; then
    APK_URL=$(echo "$BUILD_VIEW" | grep -oE 'https://expo\.dev/artifacts/[^ "]+' | head -1)
  fi

  if [ -z "$APK_URL" ]; then
    echo ""
    echo "⚠️  无法自动获取 APK 链接，请手动操作："
    echo "  1. 访问 https://expo.dev 查看构建结果"
    echo "  2. 编辑 $VERSION_FILE 填入 url"
    echo "  3. 运行: eas update --platform $PLATFORM --channel $CHANNEL --message \"v$NEW_VERSION: $NOTE\""
    echo ""
    echo "  或直接提供链接:"
    echo "  $0 finalize-url <APK_URL>"
    exit 1
  fi

  echo "APK 链接: $APK_URL"

  # 更新版本配置文件
  update_version_file "$NEW_VERSION" "$APK_URL" "$NOTE"

  # 推送 OTA 更新
  push_ota "$NEW_VERSION" "$NOTE"

  # 清理状态
  rm -rf "$STATE_DIR"

  echo ""
  echo "✅ 发布完成！"
  echo "  版本: $NEW_VERSION"
  echo "  APK:  $APK_URL"
  echo "  已推送到 $CHANNEL 频道"
}

# ──────────────────────────────────────────────
# finalize-url: 手动提供 APK URL 完成发布
# ──────────────────────────────────────────────
finalize_url() {
  if [ ! -d "$STATE_DIR" ]; then
    echo "❌ 未找到发布状态，请先运行: $0 prepare \"更新说明\""
    exit 1
  fi

  local apk_url="$1"
  NEW_VERSION=$(cat "$NEW_VERSION_FILE")
  NOTE=$(cat "$NOTE_FILE")

  echo "=== 手动完成发布 ==="
  echo "版本: $NEW_VERSION"
  echo "APK:  $apk_url"

  update_version_file "$NEW_VERSION" "$apk_url" "$NOTE"
  push_ota "$NEW_VERSION" "$NOTE"

  rm -rf "$STATE_DIR"

  echo ""
  echo "✅ 发布完成！"
}

# ──────────────────────────────────────────────
# 完整流程：prepare + 等待构建 + finalize
# ──────────────────────────────────────────────
full() {
  local note="$1"

  echo "=== 1/4 读取当前版本 ==="
  CURRENT_VERSION=$(node -e "console.log(require('./app.json').expo.version)")
  echo "当前版本: $CURRENT_VERSION"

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

  # 保存状态
  mkdir -p "$STATE_DIR"
  echo "$NEW_VERSION" > "$NEW_VERSION_FILE"
  echo "$note" > "$NOTE_FILE"

  git add app.json
  git commit -m "chore: 发布 v$NEW_VERSION - $note"

  echo ""
  echo "=== 3/4 构建 APK (profile: $PROFILE, 等待完成) ==="
  BUILD_OUTPUT=$(eas build --platform "$PLATFORM" --profile "$PROFILE" --non-interactive --wait 2>&1)
  echo "$BUILD_OUTPUT"

  # 提取 APK 下载链接
  APK_URL=$(echo "$BUILD_OUTPUT" | grep -oE 'https://expo\.dev/artifacts/[^ "]+' | head -1)

  if [ -z "$APK_URL" ]; then
    APK_URL=$(echo "$BUILD_OUTPUT" | grep -oE 'https://[^ "]+\.apk' | head -1)
  fi

  if [ -z "$APK_URL" ]; then
    echo ""
    echo "⚠️  无法自动提取下载链接"
    echo "  已保存状态，稍后可手动完成:"
    echo "  $0 finalize-url <APK_URL>"
    exit 0
  fi

  echo "APK 链接: $APK_URL"

  echo ""
  echo "=== 4/4 更新版本配置 + 推送 OTA ==="
  update_version_file "$NEW_VERSION" "$APK_URL" "$note"
  push_ota "$NEW_VERSION" "$note"

  rm -rf "$STATE_DIR"

  echo ""
  echo "✅ 发布完成！"
  echo "  版本: $NEW_VERSION"
  echo "  APK:  $APK_URL"
  echo "  已推送到 $CHANNEL 频道"
}

# ──────────────────────────────────────────────
# 公共函数
# ──────────────────────────────────────────────
update_version_file() {
  local version="$1"
  local url="$2"
  local note="$3"

  cat > "$VERSION_FILE" << EOF
// APK 更新配置 — 版本信息随 OTA 分发
// 每次 eas build 后由 scripts/release.sh 自动更新
export const APK_LATEST = {
  version: '$version',
  url: '$url',
  note: '$note',
} as const;
EOF
  echo "$VERSION_FILE 已更新"

  git add "$VERSION_FILE"
  git commit -m "chore: 更新 APK 下载链接 v$version"
}

push_ota() {
  local version="$1"
  local note="$2"

  echo ""
  echo "推送 OTA 更新..."
  eas update --platform "$PLATFORM" --channel "$CHANNEL" --message "v$version: $note"
}

# ──────────────────────────────────────────────
# 入口分发
# ──────────────────────────────────────────────
case "$ACTION" in
  prepare)     prepare "$NOTE" ;;
  finalize)    finalize ;;
  finalize-url) finalize_url "$2" ;;
  full)        full "$NOTE" ;;
  *)
    echo "❌ 未知操作: $ACTION"
    echo "用法: $0 [prepare|finalize|finalize-url] [参数]"
    exit 1
    ;;
esac
