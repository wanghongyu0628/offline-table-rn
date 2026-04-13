# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

offline-table-rn 是一个基于 Expo (React Native) 的离线表格应用，以 AppFlowy 的 Grid 视图为参考实现，目标是复刻其移动端表格/数据库编辑体验。支持 Excel 导入导出、多种字段类型、行详情卡片、过滤排序等核心功能。

## Tech Stack

- **Runtime**: Expo 55 + React Native 0.83 + React 19
- **Routing**: expo-router（file-based routing），启用了 `typedRoutes` 和 `reactCompiler` 实验
- **Styling**: NativeWind v4 (Tailwind CSS for RN) + StyleSheet 混用
- **State**: Zustand 5（`src/store/useGridStore.ts`）
- **Persistence**: expo-sqlite（`src/services/databaseService.ts`），数据库名 `offline_grid.db`
- **Excel I/O**: xlsx 库 + expo-file-system + expo-document-picker
- **Language**: TypeScript strict mode
- **Path alias**: `@/*` -> `./src/*`, `@/assets/*` -> `./assets/*`

## Commands

| Command | Description |
|---|---|
| `npm start` | 启动 Expo 开发服务器 |
| `npm run android` | 启动 Android 开发 |
| `npm run ios` | 启动 iOS 开发 |
| `npm run web` | 启动 Web 开发 |
| `npm run lint` | ESLint 检查（`expo lint`） |
| `npm run reset-project` | 将示例代码移至 app-example 目录，清空 app 目录 |

## Architecture

```
src/
  app/              -- expo-router 页面（file-based routing）
      _layout.tsx   -- 根布局（Stack，无 header）
      index.tsx     -- 入口页，重定向到 /test
      test.tsx      -- 主功能页：Grid 表格视图
      row-detail.tsx    -- 行详情全屏页
      new-property.tsx  -- 新建属性全屏页
      explore.tsx       -- Expo 模板示例页（未使用）

  types/
      database.ts   -- 核心类型定义（Field, Row, Cell, FieldType enum 等）

  store/
      useGridStore.ts  -- Zustand store，管理 Grid 状态（fields, rows, view）

  services/
      databaseService.ts  -- SQLite CRUD（fields, rows, cells 三表）
      excelService.ts     -- Excel 导入导出（xlsx 解析 + expo-file-system）

  hooks/
      useDatabase.ts      -- 持久化 Hook，桥接 SQLite 和 Zustand store
      use-color-scheme.ts -- 主题色 hook（支持 web/platform 分支）
      use-theme.ts        -- 主题 token 访问

  constants/
      theme.ts    -- 颜色/字体/间距常量

  database/
    grid/
      index.ts    -- 模块导出
      layout/
        sizes.ts  -- Grid 布局尺寸常量（对应 AppFlowy sizes.dart）
      presentation/
        MobileGridPage.tsx       -- Grid 主页面（横向滚动表格）
        GridScrollController.ts  -- 表头/内容联动滚动控制器
        widgets/
          cell/                  -- 单元格组件（TextCell, NumberCell, DateCell, CheckboxCell, SelectOptionCell）
            edit/CellEditor.tsx  -- 单元格编辑器（BottomSheet Modal）
            fieldIcon.ts         -- 字段类型图标映射
          header/MobileGridHeader.tsx
          row/MobileGridRow.tsx
          fab/MobileGridFab.tsx
          toolbar/GridToolbar.tsx
          filter/                -- 过滤器编辑器 + FilterTypes
          sort/                  -- 排序编辑器 + SortTypes
        detail/
          MobileRowDetailPage.tsx  -- 行详情页（FlatList 横向翻页，对应 AppFlowy PageView）
          RowDetailContent.tsx
          RowDetailAppBar.tsx
          RowDetailFab.tsx
          CoverPicker.tsx         -- 封面颜色选择器
          FieldTypeGrid.tsx       -- 字段类型网格选择器
          NewPropertyEditor.tsx   -- 新建属性编辑器（含类型配置：数字格式/日期格式/选项列表等）
          PropertyRow.tsx

  mobile/
    presentation/
      widgets/LoadingStates.tsx
      database/
        field/    -- 字段编辑器（MobileFieldEditor, MobileQuickFieldEditor, MobileFieldBottomSheets, MobileFieldTypeGrid）
        filter/   -- 过滤/排序 BottomSheet（MobileFilterBottomSheet, MobileSortBottomSheet）

  components/
      ExcelImporter.tsx   -- Excel 导入导出弹窗
      app-tabs.tsx        -- Tab 导航（有 .web.tsx 平台分支）
      themed-text.tsx / themed-view.tsx
      hint-row.tsx / external-link.tsx / web-badge.tsx
      ui/collapsible.tsx
      animated-icon.tsx   -- 有 .web.tsx 和 .module.css 平台分支
```

## Key Design Decisions

1. **AppFlowy 对照**: 代码注释中大量引用 AppFlowy 源码路径（如 `mobile_grid_page.dart`, `sizes.dart`），组件命名直接对应 AppFlowy 的 Dart 类名。修改 UI 时应参考 AppFlowy 的布局结构。

2. **数据流**: Zustand store 为单一数据源；`useDatabase` hook 提供持久化桥接（SQLite <-> Store）。当前 `useGridStore.initialize()` 生成 mock 数据；`useDatabaseInit()` 从 SQLite 加载数据。二者并存，需要注意切换。

3. **路由**: 使用 expo-router 的 Stack 模式，行详情和新建属性通过 `router.push` 跳转到独立页面。`index.tsx` 当前重定向到 `/test`。

4. **平台适配**: 存在 `.web.tsx` 平台分支文件（animated-icon, app-tabs, use-color-scheme）。`theme.ts` 中有 `Platform.select` 处理字体差异。

5. **无测试**: 项目当前没有任何测试文件或测试框架配置。

## NativeWind / Tailwind Notes

- NativeWind v4 通过 `babel-preset-expo` 的 `jsxImportSource: "nativewind"` 和 `nativewind/babel` preset 集成
- Metro 通过 `withNativeWind(config, { input: "./src/global.css" })` 集成
- 组件中混用 `className`（NativeWind）和 `style`（RN StyleSheet），这是项目现有模式

## Database Schema (SQLite)

三表结构：
- **fields**: id, name, type, is_primary, visibility, field_order
- **rows**: id, created_at, modified_at, height, visibility, row_order
- **cells**: id, row_id(FK), field_id(FK), value(TEXT), data_type(text|number|boolean|json)

## Field Types

FieldType enum 定义了 16 种类型（0-15），其中 UI 层已实现的类型编辑器：RichText, Number, DateTime, SingleSelect, MultiSelect, Checkbox, URL, Checklist, LastEditedTime, CreatedTime。
