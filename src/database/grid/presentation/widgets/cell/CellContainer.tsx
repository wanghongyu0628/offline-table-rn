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

  // 使用 style 替代动态 className（NativeWind 不支持拼接动态值）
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
};
