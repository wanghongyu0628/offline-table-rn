// 字段编辑器 - 用于新建/编辑字段，支持完整选项配置
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FieldType } from '@/types/database';

interface SelectOption {
  id: string;
  name: string;
  color: string;
}

interface Props {
  visible: boolean;
  fieldType: FieldType;
  fieldName: string;
  fieldOptions?: SelectOption[];
  onClose: () => void;
  onSave: (name: string, options?: SelectOption[]) => void;
}

export const MobileFieldEditor: React.FC<Props> = ({
  visible,
  fieldType,
  fieldName,
  fieldOptions = [],
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(fieldName);
  const [options, setOptions] = useState<SelectOption[]>(fieldOptions);
  const [newOptionName, setNewOptionName] = useState('');
  const [selectedColorIndex, setSelectedColorIndex] = useState(0);

  // 预设颜色
  const presetColors = [
    '#E0E0E0', // 灰色
    '#FFCDD2', // 红色
    '#F8BBD0', // 粉色
    '#E1BEE7', // 紫色
    '#D1C4E9', // 深紫
    '#C5CAE9', // 靛青
    '#BBDEFB', // 蓝色
    '#B3E5FC', // 浅蓝
    '#B2EBF2', // 青色
    '#B2DFDB', // 蓝绿
    '#C8E6C9', // 绿色
    '#DCEDC8', // 浅绿
    '#F0F4C3', // 黄绿
    '#FFF9C4', // 黄色
    '#FFECB3', // 琥珀
    '#FFE0B2', // 橙色
    '#FFCCBC', // 深橙
  ];

  const getFieldTypeDisplayName = (type: FieldType): string => {
    const names: Record<FieldType, string> = {
      [FieldType.RichText]: '文本',
      [FieldType.Number]: '数字',
      [FieldType.DateTime]: '日期',
      [FieldType.SingleSelect]: '单选',
      [FieldType.MultiSelect]: '多选',
      [FieldType.Checkbox]: '复选框',
      [FieldType.URL]: 'URL',
      [FieldType.Email]: '邮箱',
      [FieldType.PhoneNumber]: '电话',
      [FieldType.Checklist]: '检查清单',
      [FieldType.Relation]: '关联',
      [FieldType.Summary]: '汇总',
      [FieldType.Time]: '时间',
      [FieldType.Media]: '媒体',
      [FieldType.LastEditedTime]: '最后编辑时间',
      [FieldType.CreatedTime]: '创建时间',
      [FieldType.QRCode]: '二维码',
    };
    return names[type] || '未知';
  };

  const handleSave = () => {
    if (name.trim()) {
      const isSelectField =
        fieldType === FieldType.SingleSelect ||
        fieldType === FieldType.MultiSelect;

      onSave(
        name.trim(),
        isSelectField ? options : undefined
      );
    }
  };

  const handleAddOption = () => {
    if (!newOptionName.trim()) return;

    const newOption: SelectOption = {
      id: `option_${Date.now()}`,
      name: newOptionName.trim(),
      color: presetColors[selectedColorIndex],
    };

    setOptions([...options, newOption]);
    setNewOptionName('');
    setSelectedColorIndex(0);
  };

  const handleDeleteOption = (optionId: string) => {
    setOptions(options.filter(opt => opt.id !== optionId));
  };

  const handleUpdateOption = (optionId: string, newName: string) => {
    setOptions(
      options.map(opt =>
        opt.id === optionId ? { ...opt, name: newName } : opt
      )
    );
  };

  const handleUpdateOptionColor = (optionId: string, color: string) => {
    setOptions(
      options.map(opt =>
        opt.id === optionId ? { ...opt, color } : opt
      )
    );
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          style={styles.content}
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
        >
          {/* 标题栏 */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.headerButton}>
              <Text style={styles.cancelButton}>取消</Text>
            </TouchableOpacity>
            <Text style={styles.title}>新建属性</Text>
            <TouchableOpacity
              onPress={handleSave}
              style={styles.headerButton}
              disabled={!name.trim()}
            >
              <Text
                style={[
                  styles.saveButton,
                  !name.trim() && styles.saveButtonDisabled,
                ]}
              >
                保存
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.form}>
            {/* 字段名称输入 */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>名称</Text>
              <TextInput
                style={styles.input}
                value={name}
                onChangeText={setName}
                placeholder="输入字段名称"
                placeholderTextColor="#999"
                autoFocus
              />
            </View>

            {/* 字段类型显示 */}
            <View style={styles.formGroup}>
              <Text style={styles.label}>类型</Text>
              <View style={styles.typeDisplay}>
                <Text style={styles.typeText}>
                  {getFieldTypeDisplayName(fieldType)}
                </Text>
              </View>
            </View>

            {/* 类型特定选项 */}
            {fieldType === FieldType.SingleSelect ||
            fieldType === FieldType.MultiSelect ? (
              <View style={styles.formGroup}>
                <Text style={styles.label}>选项</Text>

                {/* 已有选项列表 */}
                {options.map((option, index) => (
                  <View key={option.id} style={styles.optionItem}>
                    <TouchableOpacity
                      style={[
                        styles.colorDot,
                        { backgroundColor: option.color },
                      ]}
                      onPress={() => {
                        // TODO: 显示颜色选择器
                      }}
                    />

                    <TextInput
                      style={styles.optionInput}
                      value={option.name}
                      onChangeText={(text) => handleUpdateOption(option.id, text)}
                      placeholder="选项名称"
                    />

                    <TouchableOpacity
                      style={styles.deleteOptionButton}
                      onPress={() => handleDeleteOption(option.id)}
                    >
                      <Ionicons name="close-circle" size={20} color="#999" />
                    </TouchableOpacity>
                  </View>
                ))}

                {/* 添加新选项 */}
                <View style={styles.addOptionContainer}>
                  <TouchableOpacity
                    style={[
                      styles.colorDot,
                      { backgroundColor: presetColors[selectedColorIndex] },
                    ]}
                    onPress={() => {
                      setSelectedColorIndex(
                        (selectedColorIndex + 1) % presetColors.length
                      );
                    }}
                  >
                    <Ionicons name="chevron-down" size={14} color="#666" />
                  </TouchableOpacity>

                  <TextInput
                    style={styles.optionInput}
                    value={newOptionName}
                    onChangeText={setNewOptionName}
                    placeholder="添加新选项"
                    onSubmitEditing={handleAddOption}
                  />

                  <TouchableOpacity
                    style={styles.addOptionButton}
                    onPress={handleAddOption}
                    disabled={!newOptionName.trim()}
                  >
                    <Ionicons
                      name="add"
                      size={20}
                      color={newOptionName.trim() ? '#007AFF' : '#ccc'}
                    />
                  </TouchableOpacity>
                </View>

                {/* 颜色选择器 */}
                <View style={styles.colorPalette}>
                  {presetColors.map((color, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.colorPaletteItem,
                        selectedColorIndex === index &&
                          styles.colorPaletteItemSelected,
                        { backgroundColor: color },
                      ]}
                      onPress={() => setSelectedColorIndex(index)}
                    />
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 34,
    maxHeight: '80%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  headerButton: {
    padding: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  cancelButton: {
    fontSize: 16,
    color: '#007AFF',
  },
  saveButton: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
  saveButtonDisabled: {
    color: '#999',
  },
  form: {
    padding: 20,
  },
  formGroup: {
    marginBottom: 24,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 8,
    fontWeight: '500',
  },
  input: {
    fontSize: 17,
    color: '#333',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
  },
  typeDisplay: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    borderRadius: 8,
    backgroundColor: '#F5F5F5',
  },
  typeText: {
    fontSize: 16,
    color: '#666',
  },
  addOptionContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  colorDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E0E0E0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F0F0F0',
  },
  optionInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    paddingVertical: 8,
    paddingHorizontal: 0,
  },
  deleteOptionButton: {
    padding: 4,
  },
  addOptionButton: {
    padding: 8,
  },
  colorPalette: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  colorPaletteItem: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorPaletteItemSelected: {
    borderColor: '#007AFF',
  },
});
