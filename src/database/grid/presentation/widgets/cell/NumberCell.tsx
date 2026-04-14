// 数字单元格 — Grid 页面纯显示组件
// 所有编辑由 CellEditor Modal 处理
import React from 'react';
import { Text, Pressable } from 'react-native';
import { CellData } from './types';

interface Props {
  data: CellData;
  onPress?: () => void;
  onSelect?: () => void;
  onSave?: (value: number) => void;
  editable?: boolean;
}

export const NumberCell = React.memo<Props>(({ data, onPress, onSelect }) => {
  const rawValue = data.value;
  const displayValue = (rawValue !== null && rawValue !== undefined && rawValue !== '') ? String(rawValue) : '';

  return (
    <Pressable
      onPress={onPress || onSelect}
      style={{ paddingHorizontal: 12, paddingVertical: 9, justifyContent: 'center', height: 46 }}
    >
      <Text className="text-[15px] text-[#333]" numberOfLines={1}>
        {displayValue || ''}
      </Text>
    </Pressable>
  );
});
