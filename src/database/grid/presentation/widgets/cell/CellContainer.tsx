// 单元格容器 - Grid 页面统一容器
// 文本/数字类型支持行内编辑（isEditing → TextInput），其他类型走 Modal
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

// 支持行内编辑的字段类型
const INLINE_EDITABLE = new Set<FieldType>([
  FieldType.RichText,
  FieldType.Number,
  FieldType.URL,
  FieldType.Email,
  FieldType.PhoneNumber,
]);

export const isInlineEditableType = (type: FieldType): boolean =>
  INLINE_EDITABLE.has(type);

interface Props {
  data: CellData;
  fieldType: FieldType;
  isPrimary?: boolean;
  isSelected?: boolean;
  onPress?: () => void;
  onSelect?: () => void;
  width?: number;
  /** 行内编辑态 */
  isEditing?: boolean;
  onInlineSave?: (value: any) => void;
  onInlineDone?: () => void;
}

export const CellContainer = React.memo<Props>(({
  data,
  fieldType,
  isPrimary = false,
  isSelected = false,
  onPress,
  onSelect,
  width = 200,
  isEditing = false,
  onInlineSave,
  onInlineDone,
}) => {
  const isInline = isInlineEditableType(fieldType);

  const renderCell = () => {
    switch (fieldType) {
      case FieldType.RichText:
      case FieldType.URL:
      case FieldType.Email:
      case FieldType.PhoneNumber:
        return (
          <TextCell
            data={data}
            isPrimary={isPrimary}
            fieldType={fieldType}
            onPress={onPress}
            onSelect={onSelect}
            onSave={onInlineSave}
            isEditing={isEditing && isInline}
            onDone={onInlineDone}
          />
        );
      case FieldType.Number:
        return (
          <NumberCell
            data={data}
            onPress={onPress}
            onSelect={onSelect}
            onSave={onInlineSave}
            isEditing={isEditing && isInline}
            onDone={onInlineDone}
          />
        );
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
      case FieldType.QRCode:
        return <TextCell data={data} onPress={onPress} />;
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
    backgroundColor: isSelected ? '#E3F2FD' : 'transparent',
  };

  // 主字段点击整行进入详情
  if (isPrimary) {
    return (
      <View style={cellStyle}>
        {renderCell()}
      </View>
    );
  }

  // 编辑态不包裹 TouchableOpacity，让 TextInput 直接接收触摸事件
  if (isEditing) {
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
});
