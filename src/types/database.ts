// 数据类型定义 - 对应 AppFlowy 的 protobuf 定义

export enum FieldType {
  RichText = 0,
  Number = 1,
  DateTime = 2,
  SingleSelect = 3,
  MultiSelect = 4,
  Checkbox = 5,
  URL = 6,
  Email = 7,
  PhoneNumber = 8,
  Checklist = 9,
  Relation = 10,
  Summary = 11,
  Time = 12,
  Media = 13,
  LastEditedTime = 14,
  CreatedTime = 15,
  QRCode = 16,
}

export enum DatabaseLayout {
  Grid = 0,
  Board = 1,
  Calendar = 2,
}

export interface Field {
  id: string;
  name: string;
  type: FieldType;
  visibility: FieldVisibility;
  isPrimary: boolean;
  // 类型专属配置 - 对应 AppFlowy TypeOptionData
  options?: SelectOption[];          // SingleSelect / MultiSelect
  numberFormat?: string;             // Number
  dateFormat?: string;               // DateTime / LastEditedTime / CreatedTime
  timeFormat?: string;               // DateTime / LastEditedTime / CreatedTime
  includeTime?: boolean;             // LastEditedTime / CreatedTime
}

export enum FieldVisibility {
  AlwaysShown = 0,
  AlwaysHidden = 1,
  WhenEmpty = 2,
}

// 选项类型（用于单选/多选）
export interface SelectOption {
  id: string;
  name: string;
  color: string;
}

// 字段可见性扩展方法
export function isFieldVisible(visibility: FieldVisibility): boolean {
  return (
    visibility === FieldVisibility.AlwaysShown ||
    visibility === FieldVisibility.WhenEmpty
  );
}

export function toggleFieldVisibility(
  visibility: FieldVisibility
): FieldVisibility {
  return visibility === FieldVisibility.AlwaysShown
    ? FieldVisibility.AlwaysHidden
    : FieldVisibility.AlwaysShown;
}

export interface Cell {
  fieldId: string;
  value: any; // Media 字段时为 MediaFile[]
}

// 媒体文件 - Media 类型字段的 cell value 单元
export interface MediaFile {
  id: string;
  url: string;
  name: string;
  type: "image" | "file";
  qrData?: string; // 二维码解码内容（图片含二维码时自动填充）
}

// 封面类型 - 对应 AppFlowy RowCoverPB
export interface RowCover {
  data: string;         // URL、颜色值或渐变值
  coverType: 'color' | 'file' | 'gradient';
}

export interface Row {
  id: string;
  cells: Map<string, Cell>;
  createdAt: number;
  modifiedAt: number;
  height: number;
  visibility: boolean;
  cover?: RowCover;
}

// 数据库（Grid）实体
export interface Grid {
  id: string;
  name: string;
  icon: string;
  createdAt: number;
  modifiedAt: number;
  sortOrder: number;
  isFavorite: boolean;
  isDeleted: boolean;
  deletedAt?: number;
}

export interface DatabaseView {
  id: string;
  name: string;
  layoutType: DatabaseLayout;
  fieldIds: string[];
  rowOrders: RowOrder[];
}

export interface RowOrder {
  id: string;
  index: number;
}

export interface GridState {
  view: DatabaseView;
  fields: Field[];
  rows: Row[];
  isLoading: boolean;
}
