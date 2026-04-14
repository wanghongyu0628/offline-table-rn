// 数字单元格 — Grid 页面组件
// 支持：显示态（Text）+ 行内编辑态（TextInput）
import React, { useEffect, useRef, useState } from 'react';
import { Text, Pressable, TextInput, View, Keyboard } from 'react-native';
import { CellData } from './types';

interface Props {
  data: CellData;
  onPress?: () => void;
  onSelect?: () => void;
  onSave?: (value: any) => void;
  editable?: boolean;
  isEditing?: boolean;
  onDone?: () => void;
}

export const NumberCell = React.memo<Props>(({
  data,
  onPress,
  onSelect,
  onSave,
  editable = true,
  isEditing = false,
  onDone,
}) => {
  const rawValue = data.value;
  const displayValue = (rawValue !== null && rawValue !== undefined && rawValue !== '') ? String(rawValue) : '';
  const [editValue, setEditValue] = useState(displayValue);
  const inputRef = useRef<TextInput>(null);
  const savedRef = useRef(false);
  const mountReadyRef = useRef(false);

  useEffect(() => {
    if (isEditing) {
      setEditValue(displayValue);
      savedRef.current = false;
      mountReadyRef.current = false;
    }
  }, [isEditing]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleInputLayout = () => {
    setTimeout(() => {
      inputRef.current?.focus();
      setTimeout(() => {
        mountReadyRef.current = true;
      }, 150);
    }, 50);
  };

  const handleSave = () => {
    if (!mountReadyRef.current) return;
    if (savedRef.current) return;
    savedRef.current = true;
    const num = parseFloat(editValue);
    const finalVal = isNaN(num) ? '' : num;
    if (String(finalVal) !== String(rawValue ?? '')) {
      onSave?.(finalVal);
    }
    onDone?.();
  };

  if (isEditing && editable) {
    return (
      <View style={{ paddingHorizontal: 8, justifyContent: 'center', height: 46 }}>
        <TextInput
          ref={inputRef}
          value={editValue}
          onChangeText={setEditValue}
          onBlur={handleSave}
          onSubmitEditing={handleSave}
          onLayout={handleInputLayout}
          keyboardType="numeric"
          style={{
            fontSize: 15,
            color: '#333',
            paddingVertical: 0,
            paddingHorizontal: 4,
            height: 28,
            borderWidth: 1,
            borderColor: '#007AFF',
            borderRadius: 6,
            backgroundColor: '#fff',
          }}
          selectTextOnFocus
        />
      </View>
    );
  }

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
