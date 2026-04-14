// 数字单元格 - 对应 AppFlowy 的 mobile_grid_number_cell.dart
// 支持行内直接编辑：点击后变为数字键盘输入框，失焦自动保存
import React, { useState, useRef, useEffect } from 'react';
import { Text, View, TextInput } from 'react-native';
import { CellData } from './types';

interface Props {
  data: CellData;
  onPress?: () => void;
  onSave?: (value: number) => void;
  editable?: boolean;
}

export const NumberCell: React.FC<Props> = ({ data, onPress, onSave, editable = true }) => {
  const rawValue = data.value;
  const displayValue = (rawValue !== null && rawValue !== undefined && rawValue !== '') ? String(rawValue) : '';
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(displayValue);
  const inputRef = useRef<TextInput>(null);

  useEffect(() => {
    if (!isEditing) setEditValue(displayValue);
  }, [displayValue, isEditing]);

  const startEdit = () => {
    if (!editable || !onSave) {
      if (onPress) onPress();
      return;
    }
    setEditValue(displayValue);
    setIsEditing(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const finishEdit = () => {
    setIsEditing(false);
    const num = parseFloat(editValue);
    const newValue = isNaN(num) ? 0 : num;
    if (editValue !== displayValue && onSave) {
      onSave(newValue);
    }
  };

  if (isEditing) {
    return (
      <View className="px-3 py-[9px] justify-center h-[46px]">
        <TextInput
          ref={inputRef}
          className="text-[15px] text-[#333]"
          value={editValue}
          onChangeText={setEditValue}
          onBlur={finishEdit}
          onSubmitEditing={finishEdit}
          keyboardType="numeric"
          autoFocus
          numberOfLines={1}
          style={{ padding: 0, margin: 0 }}
        />
      </View>
    );
  }

  return (
    <View className="flex-1 px-3 py-[9px] justify-center" onStartShouldSetResponder={() => true} onResponderRelease={startEdit}>
      <Text className="text-[15px] text-[#333]" numberOfLines={1}>
        {displayValue}
      </Text>
    </View>
  );
};
