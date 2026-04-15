// 字段图标映射 - 对应 AppFlowy 的 FieldTypeIconX
import { FieldType } from '@/types/database';

const FIELD_ICON_MAP: Record<FieldType, string> = {
  [FieldType.RichText]: 'text-outline',
  [FieldType.Number]: 'calculator-outline',
  [FieldType.DateTime]: 'calendar-outline',
  [FieldType.SingleSelect]: 'chevron-down-circle-outline',
  [FieldType.MultiSelect]: 'checkmark-done-outline',
  [FieldType.Checkbox]: 'square-outline',
  [FieldType.URL]: 'link-outline',
  [FieldType.Email]: 'mail-outline',
  [FieldType.PhoneNumber]: 'call-outline',
  [FieldType.Checklist]: 'list-outline',
  [FieldType.Relation]: 'git-branch-outline',
  [FieldType.Summary]: 'sparkles-outline',
  [FieldType.Time]: 'time-outline',
  [FieldType.Media]: 'image-outline',
  [FieldType.LastEditedTime]: 'time-outline',
  [FieldType.CreatedTime]: 'time-outline',
  [FieldType.QRCode]: 'qr-code-outline',
};

const FIELD_COLOR_MAP: Record<FieldType, string> = {
  [FieldType.RichText]: '#667085',
  [FieldType.Number]: '#2D9CDB',
  [FieldType.DateTime]: '#F2994A',
  [FieldType.SingleSelect]: '#6C5CE7',
  [FieldType.MultiSelect]: '#6C5CE7',
  [FieldType.Checkbox]: '#27AE60',
  [FieldType.URL]: '#007AFF',
  [FieldType.Email]: '#007AFF',
  [FieldType.PhoneNumber]: '#007AFF',
  [FieldType.Checklist]: '#F2994A',
  [FieldType.Relation]: '#8B5CF6',
  [FieldType.Summary]: '#8B5CF6',
  [FieldType.Time]: '#F2994A',
  [FieldType.Media]: '#E91E63',
  [FieldType.LastEditedTime]: '#667085',
  [FieldType.CreatedTime]: '#667085',
  [FieldType.QRCode]: '#FF9800',
};

export function getFieldIcon(type: FieldType): string {
  return FIELD_ICON_MAP[type] ?? 'help-circle-outline';
}

export function getFieldColor(type: FieldType): string {
  return FIELD_COLOR_MAP[type] ?? '#667085';
}
