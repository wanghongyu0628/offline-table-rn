// 移动端过滤界面 - 对应 AppFlowy 的 filter_popup.dart
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType } from '@/types/database';

interface FilterInfo {
  id: string;
  fieldId: string;
  fieldType: FieldType;
  condition: string;
  value: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  fields: Field[];
  filters: FilterInfo[];
  onAddFilter: (filter: Omit<FilterInfo, 'id'>) => void;
  onRemoveFilter: (filterId: string) => void;
  onClearAll: () => void;
}

export const FilterBottomSheet: React.FC<Props> = ({
  visible,
  onClose,
  fields,
  filters,
  onAddFilter,
  onRemoveFilter,
  onClearAll,
}) => {
  const [showAddFilter, setShowAddFilter] = useState(false);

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
            <Text style={styles.title}>过滤</Text>
            <View style={styles.headerActions}>
              {filters.length > 0 && (
                <TouchableOpacity
                  style={styles.clearButton}
                  onPress={onClearAll}
                >
                  <Text style={styles.clearButtonText}>清除全部</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity style={styles.closeButton} onPress={onClose}>
                <Ionicons name="close" size={24} color="#666" />
              </TouchableOpacity>
            </View>
          </View>

          {/* 过滤器列表 */}
          <ScrollView style={styles.content}>
            {filters.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="funnel-outline" size={48} color="#ccc" />
                <Text style={styles.emptyStateText}>添加过滤条件</Text>
                <Text style={styles.emptyStateSubtext}>
                  筛选符合条件的行
                </Text>
              </View>
            ) : (
              filters.map((filter) => {
                const field = fields.find((f) => f.id === filter.fieldId);
                return (
                  <FilterItem
                    key={filter.id}
                    field={field}
                    condition={filter.condition}
                    value={filter.value}
                    onRemove={() => onRemoveFilter(filter.id)}
                  />
                );
              })
            )}

            {/* 添加过滤按钮 */}
            {!showAddFilter ? (
              <TouchableOpacity
                style={styles.addFilterButton}
                onPress={() => setShowAddFilter(true)}
              >
                <Ionicons name="add" size={20} color="#007AFF" />
                <Text style={styles.addFilterButtonText}>添加过滤条件</Text>
              </TouchableOpacity>
            ) : (
              <AddFilterForm
                fields={fields}
                onAdd={(fieldId, condition, value) => {
                  onAddFilter({
                    fieldId,
                    fieldType:
                      fields.find((f) => f.id === fieldId)?.type ||
                      FieldType.RichText,
                    condition,
                    value,
                  });
                  setShowAddFilter(false);
                }}
                onCancel={() => setShowAddFilter(false)}
              />
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// 过滤项组件
interface FilterItemProps {
  field?: Field;
  condition: string;
  value: string;
  onRemove: () => void;
}

const FilterItem: React.FC<FilterItemProps> = ({
  field,
  condition,
  value,
  onRemove,
}) => {
  return (
    <View style={styles.filterItem}>
      <View style={styles.filterItemContent}>
        <View style={styles.filterField}>
          <Text style={styles.filterFieldName}>{field?.name || '未知字段'}</Text>
          <Ionicons name="chevron-down" size={14} color="#666" />
        </View>
        <View style={styles.filterCondition}>
          <Text style={styles.filterConditionText}>{condition}</Text>
          <Ionicons name="chevron-down" size={14} color="#666" />
        </View>
        <Text style={styles.filterValue} numberOfLines={1}>
          {value}
        </Text>
      </View>
      <TouchableOpacity style={styles.removeButton} onPress={onRemove}>
        <Ionicons name="close-circle" size={24} color="#999" />
      </TouchableOpacity>
    </View>
  );
};

// 添加过滤表单
interface AddFilterFormProps {
  fields: Field[];
  onAdd: (fieldId: string, condition: string, value: string) => void;
  onCancel: () => void;
}

const AddFilterForm: React.FC<AddFilterFormProps> = ({
  fields,
  onAdd,
  onCancel,
}) => {
  const [selectedFieldId, setSelectedFieldId] = useState(fields[0]?.id || '');
  const [condition, setCondition] = useState('包含');
  const [value, setValue] = useState('');

  const conditions = ['包含', '不包含', '是', '不是', '为空', '不为空'];

  return (
    <View style={styles.addFilterForm}>
      {/* 字段选择 */}
      <View style={styles.formRow}>
        <Text style={styles.formLabel}>字段</Text>
        <View style={styles.formValue}>
          <Text style={styles.formValueText}>
            {fields.find((f) => f.id === selectedFieldId)?.name}
          </Text>
          <Ionicons name="chevron-down" size={16} color="#666" />
        </View>
      </View>

      {/* 条件选择 */}
      <View style={styles.formRow}>
        <Text style={styles.formLabel}>条件</Text>
        <View style={styles.formValue}>
          <Text style={styles.formValueText}>{condition}</Text>
          <Ionicons name="chevron-down" size={16} color="#666" />
        </View>
      </View>

      {/* 值输入 */}
      <View style={styles.formRow}>
        <Text style={styles.formLabel}>值</Text>
        <TextInput
          style={styles.textInput}
          value={value}
          onChangeText={setValue}
          placeholder="输入值"
        />
      </View>

      {/* 操作按钮 */}
      <View style={styles.formActions}>
        <TouchableOpacity style={styles.cancelFormButton} onPress={onCancel}>
          <Text style={styles.cancelFormButtonText}>取消</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.addFormButton}
          onPress={() => onAdd(selectedFieldId, condition, value)}
        >
          <Text style={styles.addFormButtonText}>添加</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const CustomTextInput: React.FC<any> = (props) => {
  return (
    <View style={props.style}>
      <Text>{props.value || props.placeholder}</Text>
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
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  clearButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
  },
  clearButtonText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#007AFF',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 12,
  },
  emptyStateText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  emptyStateSubtext: {
    fontSize: 14,
    color: '#999',
  },
  filterItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 12,
  },
  filterItemContent: {
    flex: 1,
    gap: 4,
  },
  filterField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterFieldName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
  },
  filterCondition: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  filterConditionText: {
    fontSize: 13,
    color: '#666',
  },
  filterValue: {
    fontSize: 15,
    color: '#333',
    marginTop: 4,
  },
  removeButton: {
    padding: 4,
  },
  addFilterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#007AFF',
    borderRadius: 12,
    gap: 8,
  },
  addFilterButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#007AFF',
  },
  addFilterForm: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    gap: 16,
  },
  formRow: {
    gap: 8,
  },
  formLabel: {
    fontSize: 13,
    color: '#666',
  },
  formValue: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  formValueText: {
    fontSize: 15,
    color: '#333',
  },
  textInput: {
    backgroundColor: '#fff',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    fontSize: 15,
    color: '#333',
  },
  formActions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelFormButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelFormButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  addFormButton: {
    flex: 1,
    paddingVertical: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    alignItems: 'center',
  },
  addFormButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});
