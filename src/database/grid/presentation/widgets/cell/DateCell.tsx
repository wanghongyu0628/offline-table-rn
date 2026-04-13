// 日期单元格 - 对应 AppFlowy 的 mobile_grid_date_cell.dart
import React from 'react';
import { Text, View } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData } from './types';

interface Props {
  data: CellData;
  onPress?: () => void;
}

export const DateCell: React.FC<Props> = ({ data, onPress }) => {
  const value = data.value as string || '';

  // 格式化日期显示
  const formatDate = (dateStr: string): string => {
    if (!dateStr) return '';
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
    } catch {
      return dateStr;
    }
  };

  return (
    <View className="flex-1 px-3 py-[9px] justify-center">
      <Text className="text-[15px] text-[#333]" numberOfLines={1}>
        {formatDate(value)}
      </Text>
    </View>
  );
};
