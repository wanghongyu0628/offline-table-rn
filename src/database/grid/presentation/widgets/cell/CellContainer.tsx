// 单元格容器 - 对应 AppFlowy 的 MobileCellContainer
import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData } from './types';
import { TextCell } from './TextCell';
import { NumberCell } from './NumberCell';
import { DateCell } from './DateCell';
import { SelectOptionCell } from './SelectOptionCell';
import { CheckboxCell } from './CheckboxCell';
import { MediaCell } from './MediaCell';

interface Props {
  data: CellData;
  fieldType: FieldType;
  isPrimary?: boolean;
  isFocused?: boolean;
  onPress?: () => void;
  width?: number;
}

export const CellContainer: React.FC<Props> = ({
  data,
  fieldType,
  isPrimary = false,
  isFocused = false,
  onPress,
  width = 200,
}) => {
  const renderCell = () => {
    switch (fieldType) {
      case FieldType.RichText:
        return <TextCell data={data} isPrimary={isPrimary} onPress={onPress} />;
      case FieldType.Number:
        return <NumberCell data={data} onPress={onPress} />;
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
      case FieldType.Media:
        return <MediaCell data={data} onPress={onPress} />;
      case FieldType.URL:
      case FieldType.Email:
      case FieldType.PhoneNumber:
        return <TextCell data={data} onPress={onPress} />;
      case FieldType.Relation:
      case FieldType.Summary:
        return <TextCell data={data} onPress={onPress} />;
      default:
        return <TextCell data={data} onPress={onPress} />;
    }
  };

  const baseCellClass = `w-[${width}px] min-w-[${width}px] border-r border-b border-[#E0E0E0] justify-center ${isPrimary ? 'border-l border-[#E0E0E0]' : ''}`;
  const focusedClass = isFocused ? 'border-2 border-[#007AFF]' : '';

  // 主字段不响应点击（点击整行打开详情）
  if (isPrimary) {
    return (
      <View className={`${baseCellClass} ${focusedClass}`}>
        {renderCell()}
      </View>
    );
  }

  return (
    <TouchableOpacity
      className={`${baseCellClass} ${focusedClass}`}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {renderCell()}
    </TouchableOpacity>
  );
};
