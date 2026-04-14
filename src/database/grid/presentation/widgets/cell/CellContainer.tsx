// 单元格容器 - Grid 页面所有类型统一由 CellEditor Modal 编辑
// 无行内 TextInput，显示态只用 Text（轻量，零原生输入框开销）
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

interface Props {
  data: CellData;
  fieldType: FieldType;
  isPrimary?: boolean;
  /** 当前单元格被选中 — 蓝色背景高亮 */
  isSelected?: boolean;
  onPress?: () => void;
  onSelect?: () => void;
  width?: number;
}

export const CellContainer = React.memo<Props>(({
  data,
  fieldType,
  isPrimary = false,
  isSelected = false,
  onPress,
  onSelect,
  width = 200,
}) => {
  const renderCell = () => {
    switch (fieldType) {
      case FieldType.RichText:
        return <TextCell data={data} isPrimary={isPrimary} fieldType={fieldType} onPress={onPress} onSelect={onSelect} />;
      case FieldType.Number:
        return <NumberCell data={data} onPress={onPress} onSelect={onSelect} />;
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
        return <TextCell data={data} fieldType={fieldType} onPress={onPress} onSelect={onSelect} />;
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

  // 主字段点击整行进入详情，其他类型走 onPress 弹 Modal
  if (isPrimary) {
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
