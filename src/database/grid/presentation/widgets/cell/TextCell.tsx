// 文本单元格 — Grid 页面纯显示组件
// 所有编辑由 CellEditor Modal 处理，彻底避免：
// 1. autoFocus 在嵌套 ScrollView 中不可靠（双击问题）
// 2. TextInput 获焦触发 Android auto-scroll-to-focus（表格跳动）
// 3. 大量 TextInput 实例造成滚动拖影
import React from 'react';
import { Text, Pressable } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData } from './types';

interface Props {
  data: CellData;
  isPrimary?: boolean;
  fieldType?: FieldType;
  onPress?: () => void;
  onSelect?: () => void;
  onSave?: (value: string) => void;
  editable?: boolean;
}

export const TextCell = React.memo<Props>(({ data, isPrimary = false, fieldType, onPress, onSelect, onSave, editable = true }) => {
  const value = data.value as string || '';
  const isUrlStyle = fieldType === FieldType.URL || fieldType === FieldType.Email;

  return (
    <Pressable
      onPress={onPress || onSelect}
      style={{ paddingHorizontal: 12, paddingVertical: 9, justifyContent: 'center', height: 46 }}
    >
      <Text
        className={isPrimary ? "text-[15px] text-[#333] font-semibold" : "text-[15px] text-[#333]"}
        numberOfLines={1}
        style={isUrlStyle ? { color: '#007AFF', textDecorationLine: 'underline' } : undefined}
      >
        {value || ''}
      </Text>
    </Pressable>
  );
});
