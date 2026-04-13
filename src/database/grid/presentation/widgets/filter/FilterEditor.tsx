// 过滤器编辑器 - 对应 AppFlowy 的 filter_editor.dart
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType } from '@/types/database';
import { Filter, FilterCondition, getConditionsForFieldType, getConditionDisplayName } from './FilterTypes';

interface Props {
  visible: boolean;
  onClose: () => void;
  fields: Field[];
  filters: Filter[];
  onUpdateFilters: (filters: Filter[]) => void;
}

interface EditingFilter {
  id?: string;
  fieldId: string;
  condition: FilterCondition;
  value: any;
}

export const FilterEditor: React.FC<Props> = ({
  visible,
  onClose,
  fields,
  filters,
  onUpdateFilters,
}) => {
  const [editingFilter, setEditingFilter] = useState<EditingFilter | null>(null);
  const [showConditionSelector, setShowConditionSelector] = useState(false);
  const [showValueInput, setShowValueInput] = useState(false);

  // 添加新过滤器
  const handleAddFilter = () => {
    if (fields.length === 0) return;

    const firstField = fields[0];
    const conditions = getConditionsForFieldType(firstField.type);

    setEditingFilter({
      fieldId: firstField.id,
      condition: conditions[0] || FilterCondition.TextContains,
      value: '',
    });
    setShowConditionSelector(true);
  };

  // 选择字段
  const handleSelectField = (fieldId: string) => {
    if (!editingFilter) return;

    const field = fields.find(f => f.id === fieldId);
    if (!field) return;

    const conditions = getConditionsForFieldType(field.type);
    setEditingFilter({
      ...editingFilter,
      fieldId,
      condition: conditions[0] || FilterCondition.TextContains,
      value: '',
    });
  };

  // 选择条件
  const handleSelectCondition = (condition: FilterCondition) => {
    if (!editingFilter) return;

    setEditingFilter({
      ...editingFilter,
      condition,
    });
    setShowConditionSelector(false);

    // 如果需要输入值，显示值输入框
    if (needsValue(condition)) {
      setShowValueInput(true);
    } else {
      // 保存过滤器
      saveFilter(editingFilter);
    }
  };

  // 检查是否需要输入值
  const needsValue = (condition: FilterCondition): boolean => {
    return !condition.includes('empty');
  };

  // 保存过滤器
  const saveFilter = (filter: EditingFilter) => {
    const newFilter: Filter = {
      id: filter.id || `filter_${Date.now()}`,
      fieldId: filter.fieldId,
      condition: filter.condition,
      value: filter.value,
    };

    const updatedFilters = filter.id
      ? filters.map(f => f.id === filter.id ? newFilter : f)
      : [...filters, newFilter];

    onUpdateFilters(updatedFilters);
    setEditingFilter(null);
    setShowValueInput(false);
  };

  // 删除过滤器
  const handleDeleteFilter = (filterId: string) => {
    const updatedFilters = filters.filter(f => f.id !== filterId);
    onUpdateFilters(updatedFilters);
  };

  const getFieldDisplayName = (fieldId: string): string => {
    const field = fields.find(f => f.id === fieldId);
    return field?.name || '';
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
            <Text style={styles.title}>筛选</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* 过滤器列表 */}
          <ScrollView style={styles.content}>
            {filters.map(filter => (
              <FilterItem
                key={filter.id}
                filter={filter}
                fieldName={getFieldDisplayName(filter.fieldId)}
                onDelete={() => handleDeleteFilter(filter.id)}
              />
            ))}

            {/* 添加过滤器按钮 */}
            <TouchableOpacity
              style={styles.addButton}
              onPress={handleAddFilter}
            >
              <Ionicons name="add" size={20} color="#007AFF" />
              <Text style={styles.addButtonText}>添加筛选条件</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>

      {/* 条件选择器 */}
      {editingFilter && showConditionSelector && (
        <ConditionSelector
          visible={showConditionSelector}
          fieldId={editingFilter.fieldId}
          selectedCondition={editingFilter.condition}
          onSelect={handleSelectCondition}
          onClose={() => {
            setShowConditionSelector(false);
            setEditingFilter(null);
          }}
        />
      )}

      {/* 值输入框 */}
      {editingFilter && showValueInput && (
        <ValueInputDialog
          visible={showValueInput}
          condition={editingFilter.condition}
          value={editingFilter.value}
          onSave={(value) => {
            saveFilter({ ...editingFilter, value });
          }}
          onClose={() => {
            setShowValueInput(false);
            setEditingFilter(null);
          }}
        />
      )}
    </Modal>
  );
};

// 过滤器项组件
interface FilterItemProps {
  filter: Filter;
  fieldName: string;
  onDelete: () => void;
}

const FilterItem: React.FC<FilterItemProps> = ({ filter, fieldName, onDelete }) => {
  return (
    <View style={styles.filterItem}>
      <View style={styles.filterContent}>
        <Text style={styles.fieldName}>{fieldName}</Text>
        <Text style={styles.condition}>{getConditionDisplayName(filter.condition)}</Text>
        {filter.value !== undefined && filter.value !== '' && (
          <Text style={styles.value}>{String(filter.value)}</Text>
        )}
      </View>
      <TouchableOpacity onPress={onDelete} style={styles.deleteButton}>
        <Ionicons name="close-circle" size={20} color="#999" />
      </TouchableOpacity>
    </View>
  );
};

// 条件选择器
interface ConditionSelectorProps {
  visible: boolean;
  fieldId: string;
  selectedCondition: FilterCondition;
  onSelect: (condition: FilterCondition) => void;
  onClose: () => void;
}

const ConditionSelector: React.FC<ConditionSelectorProps> = ({
  visible,
  fieldId,
  selectedCondition,
  onSelect,
  onClose,
}) => {
  // 获取字段类型（需要从外部传入或从 store 获取）
  // 这里简化处理，默认为文本类型
  const conditions = getConditionsForFieldType(0); // RichText

  return (
    <Modal visible={visible} transparent animationType="slide">
      <View style={styles.modalContainer}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <View />
        </TouchableOpacity>

        <View style={styles.bottomSheet}>
          <View style={styles.dragHandle} />
          <Text style={styles.selectorTitle}>选择条件</Text>

          <ScrollView style={styles.conditionList}>
            {conditions.map(condition => (
              <TouchableOpacity
                key={condition}
                style={[
                  styles.conditionItem,
                  selectedCondition === condition && styles.conditionItemSelected,
                ]}
                onPress={() => onSelect(condition)}
              >
                <Text
                  style={[
                    styles.conditionItemText,
                    selectedCondition === condition && styles.conditionItemTextSelected,
                  ]}
                >
                  {getConditionDisplayName(condition)}
                </Text>
                {selectedCondition === condition && (
                  <Ionicons name="checkmark" size={20} color="#007AFF" />
                )}
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// 值输入对话框
interface ValueInputDialogProps {
  visible: boolean;
  condition: FilterCondition;
  value: any;
  onSave: (value: any) => void;
  onClose: () => void;
}

const ValueInputDialog: React.FC<ValueInputDialogProps> = ({
  visible,
  condition,
  value,
  onSave,
  onClose,
}) => {
  const [inputValue, setInputValue] = useState(String(value || ''));

  return (
    <Modal visible={visible} transparent animationType="fade">
      <View style={styles.modalContainer}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <View />
        </TouchableOpacity>

        <View style={styles.dialogContainer}>
          <Text style={styles.dialogTitle}>输入值</Text>
          <TextInput
            style={styles.textInput}
            value={inputValue}
            onChangeText={setInputValue}
            placeholder="请输入值"
            autoFocus
          />

          <View style={styles.dialogButtons}>
            <TouchableOpacity style={styles.dialogButton} onPress={onClose}>
              <Text style={styles.dialogButtonText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.dialogButton, styles.dialogButtonPrimary]}
              onPress={() => onSave(inputValue)}
            >
              <Text style={[styles.dialogButtonText, styles.dialogButtonTextPrimary]}>确定</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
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
    maxHeight: '80%',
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
    paddingTop: 16,
  },
  filterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  filterContent: {
    flex: 1,
    gap: 4,
  },
  fieldName: {
    fontSize: 14,
    color: '#666',
    marginBottom: 2,
  },
  condition: {
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
  value: {
    fontSize: 15,
    color: '#007AFF',
  },
  deleteButton: {
    padding: 8,
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    marginTop: 8,
    gap: 8,
  },
  addButtonText: {
    fontSize: 15,
    color: '#007AFF',
    fontWeight: '500',
  },
  selectorTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
    marginBottom: 16,
  },
  conditionList: {
    paddingHorizontal: 20,
  },
  conditionItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  conditionItemSelected: {
    backgroundColor: '#f0f8ff',
  },
  conditionItemText: {
    fontSize: 15,
    color: '#333',
  },
  conditionItemTextSelected: {
    color: '#007AFF',
    fontWeight: '500',
  },
  dialogContainer: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    margin: 20,
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  textInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    marginBottom: 20,
  },
  dialogButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  dialogButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  dialogButtonPrimary: {
    backgroundColor: '#007AFF',
  },
  dialogButtonText: {
    fontSize: 15,
    color: '#666',
    fontWeight: '500',
  },
  dialogButtonTextPrimary: {
    color: '#fff',
  },
});
