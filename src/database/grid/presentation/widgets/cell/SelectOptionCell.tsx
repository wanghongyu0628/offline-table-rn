// 单选/多选单元格 - 对应 AppFlowy 的 mobile_grid_select_option_cell.dart
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData, SelectOption } from './types';

interface Props {
  data: CellData;
  isMulti?: boolean;
  onPress?: () => void;
}

export const SelectOptionCell = React.memo<Props>(({ data, isMulti = false, onPress }) => {
  // 安全地获取选项数组
  const options = Array.isArray(data.value)
    ? (data.value as SelectOption[])
    : [];

  if (options.length === 0) {
    return (
      <View className="px-3 py-[9px] flex-row items-center">
        <Text className="text-[15px] text-[#999]" numberOfLines={1}>
          {isMulti ? '选择选项' : '选择选项'}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      horizontal
      contentContainerClassName="px-3 py-[9px] flex-row items-center"
      showsHorizontalScrollIndicator={false}
      scrollEnabled={options.length > 2}
    >
      {options.map((option, index) => (
        <View
          key={option.id || index}
          className="px-3 py-[6px] rounded-[6px] mr-2 min-w-[40px] items-center"
          style={{ backgroundColor: option.color || '#E0E0E0' }}
        >
          <Text className="text-[14px] text-[#333] font-medium" numberOfLines={1}>
            {option.name}
          </Text>
        </View>
      ))}
    </ScrollView>
  );
});
