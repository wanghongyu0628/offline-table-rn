// 文本单元格 - 对应 AppFlowy 的 mobile_grid_text_cell.dart
import React from 'react';
import { Text, View } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData } from './types';

interface Props {
  data: CellData;
  isPrimary?: boolean;
  onPress?: () => void;
}

export const TextCell: React.FC<Props> = ({ data, isPrimary = false, onPress }) => {
  const value = data.value as string || '';

  return (
    <View className="px-3 py-[9px] justify-center h-[46px]">
      <Text
        className={isPrimary ? "text-[15px] text-[#333] font-semibold" : "text-[15px] text-[#333]"}
        numberOfLines={1}
      >
        {value || '(empty)'}
      </Text>
    </View>
  );
};
