// 文本单元格 — Grid 页面组件
// 支持：显示态（Text）+ 行内编辑态（TextInput）
// 仅选中态 + 文本类字段时切换为 TextInput，避免大量输入框实例
import React, { useEffect, useRef, useState } from 'react';
import { Text, Pressable, TextInput, View, Keyboard } from 'react-native';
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
  isEditing?: boolean;
  onDone?: () => void;
}

export const TextCell = React.memo<Props>(({
  data,
  isPrimary = false,
  fieldType,
  onPress,
  onSelect,
  onSave,
  editable = true,
  isEditing = false,
  onDone,
}) => {
  const value = data.value as string || '';
  const isUrlStyle = fieldType === FieldType.URL || fieldType === FieldType.Email;
  const [editValue, setEditValue] = useState(value);
  const inputRef = useRef<TextInput>(null);
  const savedRef = useRef(false);
  const mountReadyRef = useRef(false); // 挂载保护：focus 稳定前忽略 blur

  // 进入编辑态：同步最新值
  useEffect(() => {
    if (isEditing) {
      setEditValue(value);
      savedRef.current = false;
      mountReadyRef.current = false;
    }
  }, [isEditing]); // eslint-disable-line react-hooks/exhaustive-deps

  // TextInput 挂载后聚焦并弹出键盘
  const handleInputLayout = () => {
    setTimeout(() => {
      inputRef.current?.focus();
      // 延迟标记挂载完成，防止 focus 过程中的 blur 触发保存
      setTimeout(() => {
        mountReadyRef.current = true;
      }, 150);
    }, 50);
  };

  const handleSave = () => {
    // 挂载期保护：focus 稳定前的 blur 忽略
    if (!mountReadyRef.current) return;
    if (savedRef.current) return;
    savedRef.current = true;
    if (editValue !== value) {
      onSave?.(editValue);
    }
    onDone?.();
  };

  // ---- 行内编辑态 ----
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

  // ---- 显示态 ----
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
