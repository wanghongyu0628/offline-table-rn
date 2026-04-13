// 单元格编辑器 - 对应 AppFlowy 的 editable_cell_builder.dart
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  Text,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FieldType } from '@/types/database';
import { CellData } from '../types';

interface Props {
  visible: boolean;
  onClose: () => void;
  cell: CellData;
  fieldType: FieldType;
  onSave: (value: any) => void;
}

export const CellEditor: React.FC<Props> = ({
  visible,
  onClose,
  cell,
  fieldType,
  onSave,
}) => {
  const [value, setValue] = useState(cell.value);

  const handleSave = () => {
    onSave(value);
    onClose();
  };

  const renderEditor = () => {
    switch (fieldType) {
      case FieldType.RichText:
      case FieldType.URL:
      case FieldType.Email:
      case FieldType.PhoneNumber:
        return (
          <TextCellEditor
            value={value}
            onChange={setValue}
            multiline={fieldType === FieldType.RichText}
          />
        );

      case FieldType.Number:
        return (
          <NumberCellEditor
            value={value}
            onChange={setValue}
          />
        );

      case FieldType.Checkbox:
        return (
          <CheckboxCellEditor
            value={value}
            onChange={setValue}
          />
        );

      case FieldType.DateTime:
        return (
          <DateCellEditor
            value={value}
            onChange={setValue}
          />
        );

      case FieldType.SingleSelect:
      case FieldType.MultiSelect:
        return (
          <SelectCellEditor
            value={value}
            onChange={setValue}
            isMulti={fieldType === FieldType.MultiSelect}
          />
        );

      default:
        return (
          <TextCellEditor
            value={value}
            onChange={setValue}
          />
        );
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <View />
        </TouchableOpacity>

        <View style={styles.bottomSheet}>
          {/* 顶部拖拽手柄 */}
          <View style={styles.dragHandle} />

          {/* 标题栏 */}
          <View style={styles.header}>
            <Text style={styles.title}>编辑</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* 编辑器内容 */}
          <ScrollView style={styles.content}>
            {renderEditor()}
          </ScrollView>

          {/* 底部按钮 */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={[styles.button, styles.buttonSecondary]}
              onPress={onClose}
            >
              <Text style={styles.buttonTextSecondary}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.button, styles.buttonPrimary]}
              onPress={handleSave}
            >
              <Text style={styles.buttonTextPrimary}>保存</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// 文本编辑器
const TextCellEditor: React.FC<{
  value: any;
  onChange: (value: string) => void;
  multiline?: boolean;
}> = ({ value, onChange, multiline = false }) => {
  return (
    <View style={styles.editorContainer}>
      <TextInput
        style={[
          styles.textInput,
          multiline && styles.textInputMultiline,
        ]}
        value={typeof value === 'string' ? value : ''}
        onChangeText={onChange}
        placeholder="请输入内容"
        multiline={multiline}
        numberOfLines={multiline ? 4 : 1}
        autoFocus
      />
    </View>
  );
};

// 数字编辑器
const NumberCellEditor: React.FC<{
  value: any;
  onChange: (value: number) => void;
}> = ({ value, onChange }) => {
  return (
    <View style={styles.editorContainer}>
      <TextInput
        style={styles.textInput}
        value={typeof value === 'number' ? String(value) : ''}
        onChangeText={(text) => {
          const num = parseFloat(text);
          onChange(isNaN(num) ? 0 : num);
        }}
        placeholder="请输入数字"
        keyboardType="numeric"
        autoFocus
      />
    </View>
  );
};

// 复选框编辑器
const CheckboxCellEditor: React.FC<{
  value: any;
  onChange: (value: boolean) => void;
}> = ({ value, onChange }) => {
  return (
    <View style={styles.checkboxContainer}>
      <TouchableOpacity
        style={styles.checkboxOption}
        onPress={() => onChange(true)}
      >
        <View style={[
          styles.checkbox,
          value === true && styles.checkboxChecked,
        ]}>
          {value === true && (
            <Ionicons name="checkmark" size={20} color="#fff" />
          )}
        </View>
        <Text style={styles.checkboxText}>已选中</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.checkboxOption}
        onPress={() => onChange(false)}
      >
        <View style={[
          styles.checkbox,
          value === false && styles.checkboxChecked,
        ]}>
          {value === false && (
            <Ionicons name="checkmark" size={20} color="#fff" />
          )}
        </View>
        <Text style={styles.checkboxText}>未选中</Text>
      </TouchableOpacity>
    </View>
  );
};

// 日期编辑器
const DateCellEditor: React.FC<{
  value: any;
  onChange: (value: string) => void;
}> = ({ value, onChange }) => {
  const [inputValue, setInputValue] = useState(
    typeof value === 'string' ? value : ''
  );

  return (
    <View style={styles.editorContainer}>
      <Text style={styles.hint}>格式：YYYY-MM-DD</Text>
      <TextInput
        style={styles.textInput}
        value={inputValue}
        onChangeText={setInputValue}
        placeholder="2024-01-01"
        onBlur={() => onChange(inputValue)}
        autoFocus
      />
    </View>
  );
};

// 选项编辑器
const SelectCellEditor: React.FC<{
  value: any;
  onChange: (value: any) => void;
  isMulti?: boolean;
}> = ({ value, onChange, isMulti = false }) => {
  const [newOption, setNewOption] = useState('');
  const options = Array.isArray(value) ? value : [];

  const handleAddOption = () => {
    if (!newOption.trim()) return;

    const newOptionData = {
      id: `option_${Date.now()}`,
      name: newOption,
      color: '#E0E0E0',
    };

    if (isMulti) {
      onChange([...options, newOptionData]);
    } else {
      onChange([newOptionData]);
    }

    setNewOption('');
  };

  const handleRemoveOption = (optionId: string) => {
    if (isMulti) {
      onChange(options.filter((opt: any) => opt.id !== optionId));
    } else {
      onChange([]);
    }
  };

  return (
    <View style={styles.editorContainer}>
      {/* 已选选项 */}
      {options.length > 0 && (
        <View style={styles.optionsContainer}>
          {options.map((option: any) => (
            <View
              key={option.id}
              style={[styles.optionTag, { backgroundColor: option.color || '#E0E0E0' }]}
            >
              <Text style={styles.optionText}>{option.name}</Text>
              <TouchableOpacity
                style={styles.optionRemove}
                onPress={() => handleRemoveOption(option.id)}
              >
                <Ionicons name="close" size={14} color="#666" />
              </TouchableOpacity>
            </View>
          ))}
        </View>
      )}

      {/* 添加新选项 */}
      <View style={styles.addOptionContainer}>
        <TextInput
          style={styles.optionInput}
          value={newOption}
          onChangeText={setNewOption}
          placeholder="添加新选项"
          onSubmitEditing={handleAddOption}
        />
        <TouchableOpacity
          style={styles.addOptionButton}
          onPress={handleAddOption}
        >
          <Ionicons name="add" size={20} color="#007AFF" />
        </TouchableOpacity>
      </View>

      {/* 预设选项 */}
      <View style={styles.presetOptions}>
        <Text style={styles.presetTitle}>常用选项</Text>
        <View style={styles.presetOptionsGrid}>
          {['进行中', '已完成', '待处理'].map(preset => (
            <TouchableOpacity
              key={preset}
              style={styles.presetOption}
              onPress={() => {
                const newOptionData = {
                  id: `option_${Date.now()}`,
                  name: preset,
                  color: preset === '已完成' ? '#C8E6C9' : preset === '进行中' ? '#BBDEFB' : '#FFE0B2',
                };

                if (isMulti) {
                  onChange([...options, newOptionData]);
                } else {
                  onChange([newOptionData]);
                }
              }}
            >
              <Text style={styles.presetOptionText}>{preset}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalOverlay: {
    flex: 1,
  },
  bottomSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 34,
  },
  dragHandle: {
    width: 36,
    height: 4,
    backgroundColor: '#c0c0c0',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
    maxHeight: 400,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#e0e0e0',
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonSecondary: {
    backgroundColor: '#f5f5f5',
  },
  buttonPrimary: {
    backgroundColor: '#007AFF',
  },
  buttonTextSecondary: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  buttonTextPrimary: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  editorContainer: {
    gap: 12,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  textInputMultiline: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  hint: {
    fontSize: 13,
    color: '#999',
  },
  checkboxContainer: {
    flexDirection: 'row',
    gap: 16,
  },
  checkboxOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  checkboxText: {
    fontSize: 15,
    color: '#333',
  },
  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  optionTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    gap: 6,
  },
  optionText: {
    fontSize: 14,
    color: '#333',
  },
  optionRemove: {
    padding: 2,
  },
  addOptionContainer: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  optionInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  addOptionButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#f5f5f5',
    justifyContent: 'center',
    alignItems: 'center',
  },
  presetOptions: {
    marginTop: 16,
  },
  presetTitle: {
    fontSize: 13,
    color: '#666',
    marginBottom: 8,
  },
  presetOptionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  presetOption: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  presetOptionText: {
    fontSize: 14,
    color: '#333',
  },
});
