// 文本单元格 - 对应 AppFlowy 的 mobile_grid_text_cell.dart
// 支持行内直接编辑：点击后变为 TextInput，失焦自动保存
import React, { useState, useRef, useEffect } from 'react';
import { Text, View, TextInput } from 'react-native';
import { FieldType } from '@/types/database';
import { CellData } from './types';

interface Props {
  data: CellData;
  isPrimary?: boolean;
  fieldType?: FieldType;
  onPress?: () => void;
  onSave?: (value: string) => void;
  editable?: boolean;
}

export const TextCell: React.FC<Props> = ({ data, isPrimary = false, fieldType, onPress, onSave, editable = true }) => {
  const value = data.value as string || '';
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(value);
  const inputRef = useRef<TextInput>(null);

  // 数据变化时同步
  useEffect(() => {
    if (!isEditing) setEditValue(value);
  }, [value, isEditing]);

  const isUrlStyle = fieldType === FieldType.URL || fieldType === FieldType.Email;

  const startEdit = () => {
    if (!editable || !onSave) {
      if (onPress) onPress();
      return;
    }
    setEditValue(value);
    setIsEditing(true);
    setTimeout(() => inputRef.current?.focus(), 50);
  };

  const finishEdit = () => {
    setIsEditing(false);
    if (editValue !== value && onSave) {
      onSave(editValue);
    }
  };

  const keyboardType =
    fieldType === FieldType.Email ? 'email-address' :
    fieldType === FieldType.PhoneNumber ? 'phone-pad' :
    'default';

  if (isEditing) {
    return (
      <View className="px-3 py-[9px] justify-center h-[46px]">
        <TextInput
          ref={inputRef}
          className={isPrimary ? "text-[15px] text-[#333] font-semibold" : "text-[15px] text-[#333]"}
          value={editValue}
          onChangeText={setEditValue}
          onBlur={finishEdit}
          onSubmitEditing={finishEdit}
          autoFocus
          numberOfLines={1}
          keyboardType={keyboardType}
          style={{ padding: 0, margin: 0 }}
        />
      </View>
    );
  }

  return (
    <View className="px-3 py-[9px] justify-center h-[46px]" onStartShouldSetResponder={() => true} onResponderRelease={startEdit}>
      <Text
        className={isPrimary ? "text-[15px] text-[#333] font-semibold" : "text-[15px] text-[#333]"}
        numberOfLines={1}
        style={isUrlStyle ? { color: '#007AFF', textDecorationLine: 'underline' } : undefined}
      >
        {value || ''}
      </Text>
    </View>
  );
};
