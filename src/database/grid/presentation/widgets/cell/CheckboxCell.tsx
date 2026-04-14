// 复选框单元格 - 对应 AppFlowy 的 checkbox cell
import React from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FieldType } from '@/types/database';
import { CellData } from './types';

interface Props {
  data: CellData;
  onPress?: () => void;
}

export const CheckboxCell = React.memo<Props>(({ data, onPress }) => {
  const isChecked = data.value as boolean || false;

  return (
    <View className="flex-1 px-3 py-[9px] justify-center items-start">
      {isChecked ? (
        <Ionicons name="checkbox" size={24} color="#007AFF" />
      ) : (
        <Ionicons name="square-outline" size={24} color="#999" />
      )}
    </View>
  );
});
