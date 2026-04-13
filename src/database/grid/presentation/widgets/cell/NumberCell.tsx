// 数字单元格 - 对应 AppFlowy 的 mobile_grid_number_cell.dart
import React from 'react';
import { Text, View } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData } from './types';

interface Props {
  data: CellData;
  onPress?: () => void;
}

export const NumberCell: React.FC<Props> = ({ data, onPress }) => {
  const value = data.value as number || 0;

  return (
    <View className="flex-1 px-3 py-[9px] justify-center">
      <Text className="text-[15px] text-[#333]" numberOfLines={1}>
        {value.toString()}
      </Text>
    </View>
  );
};
