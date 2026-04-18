# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

offline-table-rn 是一个基于 Expo (React Native) 的离线表格应用，以 AppFlowy 的 Grid 视图为参考实现，复刻其移动端表格/数据库编辑体验。支持多数据库管理、Excel 导入导出、多种字段类型、行详情卡片、过滤排序、二维码扫描对比等核心功能。

## Tech Stack

- **Runtime**: Expo 55 + React Native 0.83 + React 19
- **Routing**: expo-router（file-based routing），启用了 `typedRoutes` 和 `reactCompiler` 实验
- **Styling**: NativeWind v4 (Tailwind CSS for RN) + StyleSheet 混用
- **State**: Zustand 5（`src/store/useGridStore.ts`）— 单 store 管理 Grid 列表 + 当前 Grid 数据
- **Persistence**: expo-sqlite（`src/services/databaseService.ts`），数据库名 `offline_grid.db`
- **Excel I/O**: xlsx 库 + expo-file-system + expo-document-picker
- **Language**: TypeScript strict mode
- **Path alias**: `@/*` -> `./src/*`, `@/assets/*` -> `./assets/*`
- **Patches**: `patch-package` 修复 `react-native-image-code-scanner`
- **Custom Native Modules**: `modules/expo-zip-extractor`（ZIP 解压）、`modules/expo-qr-scanner`（二维码扫描）

## Commands

| Command | Description |
|---|---|
| `npm start` | 启动 Expo 开发服务器 |
| `npm run android` | 启动 Android 开发 |
| `npm run ios` | 启动 iOS 开发 |
| `npm run web` | 启动 Web 开发 |
| `npm run lint` | ESLint 检查（`expo lint`） |
| `npm run reset-project` | 将示例代码移至 app-example 目录，清空 app 目录 |
| `eas update --platform android --channel preview --message "说明"` | 推送 OTA 热更新 |
| _(APK 发布流程见 `docs/apk-release.md`)_ | 构建 APK + 更新 `apk-version.json` |

## Architecture

### 路由结构（expo-router）

```
src/app/
  _layout.tsx                -- 根布局：GestureHandlerRootView + Stack，含 APK/OTA 自动更新
  index.tsx                  -- 首页：底部 Tab（首页/搜索/工具），Grid 列表管理
  grid/[id].tsx              -- Grid 编辑页：动态路由，加载指定 Grid 表格视图
  grid/[id]/row-detail.tsx   -- 行详情全屏页
  grid/[id]/new-property.tsx -- 新建属性全屏页
  grid/[id]/edit-property.tsx -- 编辑属性页
  trash.tsx                  -- 回收站页面
  qr-compare.tsx             -- 二维码对比工具页
```

### 核心数据流

```
首页 (index.tsx)
  → useGridStore.grids[] (Grid 列表)
  → router.push('/grid/[id]') (打开某个 Grid)
    → openGrid(gridId) 从 SQLite 加载 fields/rows/cells 到 store
    → MobileGridPage 渲染表格
    → router.push('/grid/[id]/row-detail') (行详情)
```

### 模块职责

**`src/store/useGridStore.ts`** — Zustand 单 store，包含：
- Grid 列表 CRUD（`loadGrids`, `createGrid`, `deleteGrid`, `openGrid`）
- 收藏/回收站（`toggleFavorite`, `softDeleteGrid`, `restoreGrid`, `permanentDeleteGrid`）
- 当前 Grid 的 fields/rows/cells 操作（通过 `currentGridId` 区分）
- 排序/过滤状态（每个 Grid 独立保存，`privateSortFilters` Map）
- 单元格选中状态（`selectedCell`，独立于 rows 避免编辑触发页面重渲染）
- 所有写操作采用乐观更新（先更新内存，再 fire-and-forget 写 SQLite）

**`src/services/`** — 业务服务层：
- `databaseService.ts` — SQLite CRUD（grids, fields, rows, cells 四表）
- `excelService.ts` — Excel 导入导出
- `storageService.ts` — 存储空间统计 + 媒体目录管理（`OfflineTableRn/`）
- `qrScanService.ts` — 图片二维码扫描（优先 ExpoQrScanner，兜底 react-native-image-code-scanner）
- `qrCompareService.ts` — 二维码对比（Excel 编码提取 + 图片扫描 + 匹配标注）
- `apkUpdateService.ts` — APK 应用内更新（版本对比 + 下载 + Intent 安装）

**`src/database/grid/`** — Grid 视图核心 UI（对应 AppFlowy Grid 插件）：
- `presentation/MobileGridPage.tsx` — 横向滚动表格主页
- `presentation/GridScrollController.ts` — 表头/内容联动滚动
- `presentation/widgets/cell/` — 各类型单元格 + CellEditor（BottomSheet Modal）
- `presentation/widgets/header/` — 表头（含拖拽排序 DraggableGridHeader）
- `presentation/widgets/row/` — 行组件（含 DraggableRowList）
- `presentation/widgets/toolbar/` — 工具栏（MoreMenu, FieldListSheet）
- `presentation/detail/` — 行详情页组件族

**`src/mobile/`** — 移动端共享 UI（字段编辑器、过滤/排序 BottomSheet）

**`src/components/`** — 通用组件：
- `home/` — 首页（HomeHeader, HomeTabBar, GridCard, CustomTabBar, CreateGridModal）
- `qr-compare/` — 二维码对比流程（ImageStep, ExcelStep, ProcessingStep, ResultStep）
- `ExcelImporter.tsx` — Excel 导入导出弹窗

**自定义原生模块** (`modules/`)：
- `expo-zip-extractor` — Android ZIP 解压（Kotlin）
- `expo-qr-scanner` — 二维码扫描（封装 Camera API，不压缩原图）

## Key Design Decisions

1. **AppFlowy 对照**: 组件命名直接对应 AppFlowy 的 Dart 类名。代码注释中引用 AppFlowy 源码路径。修改 UI 时应参考 `../AppFlowy/frontend/appflowy_flutter/lib/` 的布局结构。

2. **多 Grid 管理**: Store 管理 Grid 列表，每个 Grid 独立拥有 fields/rows/cells。切换 Grid 时调用 `openGrid(gridId)` 从 SQLite 加载数据。排序/过滤状态通过 `privateSortFilters` Map 按 Grid ID 隔离。

3. **平台适配**: 存在 `.web.tsx` 平台分支文件。`theme.ts` 中有 `Platform.select` 处理字体差异。

4. **更新机制**: 双层更新 — APK 原生更新（`apkUpdateService`）优先，OTA JS 热更新兜底。版本配置在 `src/constants/apkVersion.ts`，由 `scripts/release.sh` 自动更新。

5. **无测试**: 项目当前没有任何测试文件或测试框架配置。

## NativeWind / Tailwind Notes

- NativeWind v4 通过 `babel-preset-expo` 的 `jsxImportSource: "nativewind"` 和 `nativewind/babel` preset 集成
- Metro 通过 `withNativeWind(config, { input: "./src/global.css" })` 集成
- 组件中混用 `className`（NativeWind）和 `style`（RN StyleSheet），这是项目现有模式

## Database Schema (SQLite)

四表结构：
- **grids**: id, name, icon, is_favorite, is_deleted, deleted_at, created_at, updated_at
- **fields**: id, grid_id(FK), name, type, is_primary, visibility, field_order, options(JSON), number_format, date_format, time_format, include_time
- **rows**: id, grid_id(FK), created_at, modified_at, height, visibility, row_order, cover_type, cover_data
- **cells**: id, row_id(FK), field_id(FK), value(TEXT), data_type(text|number|boolean|json)

## Field Types

FieldType enum 定义了 17 种类型（0-16），已实现 UI 编辑器的类型：RichText, Number, DateTime, SingleSelect, MultiSelect, Checkbox, URL, Checklist, LastEditedTime, CreatedTime, Media, QRCode。

## UI Replication Roadmap

参照 AppFlowy (`../AppFlowy/frontend/appflowy_flutter/lib/`) 逐步复刻其 Database 移动端 UI。

### 参考路径
- AppFlowy 共享 Database 插件: `../AppFlowy/.../plugins/database/`
- AppFlowy 移动端专用 UI: `../AppFlowy/.../mobile/presentation/database/`
- AppFlowy Board 视图: `../AppFlowy/.../plugins/database/board/`
- AppFlowy Calendar 视图: `../AppFlowy/.../plugins/database/calendar/`
- AppFlowy Grid 视图: `../AppFlowy/.../plugins/database/grid/`

### Phase 1 - Grid 基础完善
- [x] MobileGridPage 横向滚动表格
- [x] GridHeader 列头渲染 + 拖拽排序
- [x] GridRow 行渲染 + 拖拽排序
- [x] 基础单元格编辑器（Text/Number/Date/Select/Checkbox）
- [x] 新建行按钮
- [ ] GridHeader 列头宽度调整（拖拽分隔线）
- [ ] GridHeader 右键/长按菜单（编辑字段、隐藏字段、排序）
- [ ] GridRow 行选中高亮
- [ ] GridRow 左滑删除/复制操作

### Phase 2 - 行详情页
- [x] MobileRowDetailPage 基础布局
- [x] 字段类型编辑器（RichText/Number/Date/SingleSelect/MultiSelect/Checkbox）
- [x] 新建属性编辑器（NewPropertyEditor）
- [ ] 行详情横向翻页（对应 AppFlowy PageView，FlatList horizontal paging）
- [ ] 行详情底部翻页指示器
- [ ] 行详情内文档编辑（对应 AppFlowy RowDocument）
- [ ] 行封面（CoverPicker）图片选择
- [ ] 行 Banner 操作按钮完善

### Phase 3 - 过滤与排序
- [x] FilterTypes 类型定义
- [x] SortTypes 类型定义
- [x] MobileFilterBottomSheet 基础结构
- [x] MobileSortBottomSheet 基础结构
- [ ] 过滤器完整逻辑（对应 AppFlowy filter_editor_bloc）
- [ ] 排序完整逻辑（对应 AppFlowy sort_editor_bloc）
- [ ] 过滤/排序与 Zustand store 联动
- [ ] 过滤/排序持久化到 SQLite

### Phase 4 - 高级视图
- [ ] Board 看板视图（对应 AppFlowy BoardBloc + AppFlowyBoard）
  - [ ] 分组逻辑（GroupController）
  - [ ] 拖拽排序卡片
  - [ ] 分组列管理（新增/删除/重命名）
- [ ] Calendar 日历视图（对应 AppFlowy CalendarBloc）
  - [ ] 月视图渲染
  - [ ] 日期事件卡片
  - [ ] 新建/编辑日程
- [ ] Tab Bar 多视图切换（对应 AppFlowy DatabaseTabBarBloc）

### Phase 5 - 数据增强
- [ ] 字段计算（对应 AppFlowy CalculationsController）
- [ ] 关联字段（Relation field type）
- [ ] 摘要/翻译字段（对应 AppFlowy AI 集成）
- [ ] Excel 导入字段类型自动映射优化
