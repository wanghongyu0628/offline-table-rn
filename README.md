# Offline Table RN

基于 Expo (React Native) 的离线表格应用，以 [AppFlowy](https://github.com/AppFlowy-IO/AppFlowy) 的 Grid 视图为参考实现，复刻其移动端表格/数据库编辑体验。

## 功能特性

- **多数据库管理** — 创建、收藏、回收站、Excel 导入导出
- **丰富字段类型** — 文本、数字、日期、单选/多选、复选框、URL、清单、媒体、二维码等 17 种类型
- **行详情卡片** — 全屏查看/编辑行数据
- **过滤排序** — 多条件筛选与字段排序
- **二维码扫描对比** — 图片扫描 + Excel 数据匹配标注
- **数据备份恢复** — 本地数据完整备份与恢复
- **APK 应用内更新** — 版本检测 + 自动下载安装
- **OTA 热更新** — 基于 EAS Update 的 JS 层热更新

## 技术栈

| 技术                        | 说明                |
| --------------------------- | ------------------- |
| Expo 55 + React Native 0.83 | 运行时              |
| React 19                    | UI 框架             |
| expo-router                 | 文件路由            |
| NativeWind v4               | Tailwind CSS for RN |
| Zustand 5                   | 状态管理            |
| expo-sqlite                 | 本地持久化          |
| xlsx                        | Excel 导入导出      |
| TypeScript                  | 严格模式            |

## 快速开始

```bash
# 克隆项目
git clone https://github.com/wanghongyu0628/offline-table-rn.git
cd offline-table-rn

# 安装依赖
npx expo install

# 启动开发服务器
npx expo start

# Android
npx expo run:android

# iOS
npx expo run:ios
```

## 项目结构

```
src/
├── app/                    # 路由页面（expo-router）
│   ├── _layout.tsx         # 根布局
│   ├── index.tsx           # 首页（Grid 列表）
│   └── grid/[id]/          # Grid 编辑页 + 行详情
├── store/
│   └── useGridStore.ts     # Zustand 单 store
├── services/               # 业务服务层
│   ├── databaseService.ts  # SQLite CRUD
│   ├── excelService.ts     # Excel 导入导出
│   ├── apkUpdateService.ts # APK 更新
│   └── ...
├── database/grid/          # Grid 视图核心 UI（对应 AppFlowy Grid 插件）
│   └── presentation/
│       ├── MobileGridPage.tsx
│       └── widgets/        # 单元格、表头、行、工具栏
├── components/             # 通用组件
└── mobile/                 # 移动端共享 UI（字段编辑器、过滤/排序）
```

## 数据库结构

SQLite 四表设计：

- **grids** — 表格列表（名称、图标、收藏、回收站）
- **fields** — 字段定义（类型、排序、可见性、选项 JSON）
- **rows** — 行记录（高度、排序、封面）
- **cells** — 单元格数据（关联 row_id + field_id，支持 text/number/boolean/json）

## 开发路线

- [x] Grid 横向滚动表格 + 拖拽排序
- [x] 多种单元格编辑器
- [x] 行详情页
- [x] 过滤/排序 UI
- [x] 二维码扫描对比
- [x] 数据备份恢复

## 许可证

[MIT](LICENSE)
