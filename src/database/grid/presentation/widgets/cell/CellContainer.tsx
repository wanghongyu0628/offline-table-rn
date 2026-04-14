// 单元格容器 - 对应 AppFlowy 的 MobileCellContainer
// 文本/数字类型支持行内编辑（点击即编辑），其他类型走 onPress 弹编辑器
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData } from './types';
import { TextCell } from './TextCell';
import { NumberCell } from './NumberCell';
import { DateCell } from './DateCell';
import { SelectOptionCell } from './SelectOptionCell';
import { CheckboxCell } from './CheckboxCell';
import { ChecklistCell } from './ChecklistCell';
import { MediaCell } from './MediaCell';

// 行内编辑类型（点击直接编辑，不弹 Modal）
const INLINE_EDIT_TYPES = new Set([
  FieldType.RichText,
  FieldType.Number,
  FieldType.URL,
  FieldType.Email,
  FieldType.PhoneNumber,
]);

interface Props {
  data: CellData;
  fieldType: FieldType;
  isPrimary?: boolean;
  isFocused?: boolean;
  onPress?: () => void;
  /** 行内编辑保存回调，仅文本/数字类型使用 */
  onInlineSave?: (value: any) => void;
  width?: number;
}

export const CellContainer: React.FC<Props> = ({
  data,
  fieldType,
  isPrimary = false,
  isFocused = false,
  onPress,
  onInlineSave,
  width = 200,
}) => {
  const isInlineEdit = INLINE_EDIT_TYPES.has(fieldType);

  const renderCell = () => {
    switch (fieldType) {
      case FieldType.RichText:
        return <TextCell data={data} isPrimary={isPrimary} fieldType={fieldType} onPress={onPress} onSave={onInlineSave} />;
      case FieldType.Number:
        return <NumberCell data={data} onPress={onPress} onSave={onInlineSave} />;
      case FieldType.DateTime:
      case FieldType.LastEditedTime:
      case FieldType.CreatedTime:
        return <DateCell data={data} onPress={onPress} />;
      case FieldType.SingleSelect:
        return <SelectOptionCell data={data} isMulti={false} onPress={onPress} />;
      case FieldType.MultiSelect:
        return <SelectOptionCell data={data} isMulti={true} onPress={onPress} />;
      case FieldType.Checkbox:
        return <CheckboxCell data={data} onPress={onPress} />;
      case FieldType.Checklist:
        return <ChecklistCell data={data} onPress={onPress} />;
      case FieldType.Media:
        return <MediaCell data={data} onPress={onPress} />;
      case FieldType.URL:
      case FieldType.Email:
      case FieldType.PhoneNumber:
        return <TextCell data={data} fieldType={fieldType} onPress={onPress} onSave={onInlineSave} />;
      case FieldType.Relation:
      case FieldType.Summary:
        return <TextCell data={data} onPress={onPress} />;
      default:
        return <TextCell data={data} onPress={onPress} />;
    }
  };

  const cellStyle = {
    width,
    minWidth: width,
    borderRightWidth: 1,
    borderRightColor: '#E0E0E0',
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
    borderLeftWidth: isPrimary ? 1 : 0,
    borderLeftColor: '#E0E0E0',
    justifyContent: 'center' as const,
    ...(isFocused ? {
      borderWidth: 2,
      borderColor: '#007AFF',
    } : {}),
  };

  // 行内编辑类型不需要外层 TouchableOpacity（组件内部自行处理点击）
  if (isInlineEdit || isPrimary) {
    return (
      <View style={cellStyle}>
        {renderCell()}
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={cellStyle}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {renderCell()}
    </TouchableOpacity>
  );
};
