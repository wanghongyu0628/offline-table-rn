// 排序编辑器 - 对应 AppFlowy 的 sort_editor.dart
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field } from '@/types/database';
import { Sort, SortCondition, getSortConditionDisplayName } from './SortTypes';

interface Props {
  visible: boolean;
  onClose: () => void;
  fields: Field[];
  sorts: Sort[];
  onUpdateSorts: (sorts: Sort[]) => void;
}

interface EditingSort {
  id?: string;
  fieldId: string;
  condition: SortCondition;
}

export const SortEditor: React.FC<Props> = ({
  visible,
  onClose,
  fields,
  sorts,
  onUpdateSorts,
}) => {
  const [editingSort, setEditingSort] = useState<EditingSort | null>(null);
  const [showFieldSelector, setShowFieldSelector] = useState(false);
  const [showConditionSelector, setShowConditionSelector] = useState(false);

  // 添加新排序
  const handleAddSort = () => {
    if (fields.length === 0) return;

    const firstField = fields[0];
    setEditingSort({
      fieldId: firstField.id,
      condition: SortCondition.Ascending,
    });
    setShowFieldSelector(true);
  };

  // 选择字段
  const handleSelectField = (fieldId: string) => {
    if (!editingSort) return;

    setEditingSort({
      ...editingSort,
      fieldId,
    });
    setShowFieldSelector(false);
    setShowConditionSelector(true);
  };

  // 选择条件
  const handleSelectCondition = (condition: SortCondition) => {
    if (!editingSort) return;

    saveSort({
      ...editingSort,
      condition,
    });
    setShowConditionSelector(false);
  };

  // 保存排序
  const saveSort = (sort: EditingSort) => {
    const newSort: Sort = {
      id: sort.id || `sort_${Date.now()}`,
      fieldId: sort.fieldId,
      condition: sort.condition,
    };

    const updatedSorts = sort.id
      ? sorts.map(s => s.id === sort.id ? newSort : s)
      : [...sorts, newSort];

    onUpdateSorts(updatedSorts);
    setEditingSort(null);
  };

  // 删除排序
  const handleDeleteSort = (sortId: string) => {
    const updatedSorts = sorts.filter(s => s.id !== sortId);
    onUpdateSorts(updatedSorts);
  };

  // 调整排序优先级
  const handleReorderSort = (fromIndex: number, toIndex: number) => {
    const newSorts = [...sorts];
    const [removed] = newSorts.splice(fromIndex, 1);
    newSorts.splice(toIndex, 0, removed);
    onUpdateSorts(newSorts);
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
            <Text style={styles.title}>排序</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* 说明文本 */}
          <View style={styles.infoContainer}>
            <Text style={styles.infoText}>
              通过添加排序条件来更改行的排列顺序。默认按创建时间排序。
            </Text>
          </View>

          {/* 排序列表 */}
          <ScrollView style={styles.content}>
            {sorts.map((sort, index) => (
              <SortItem
                key={sort.id}
                sort={sort}
                fieldName={getFieldDisplayName(sort.fieldId)}
                index={index}
                onDelete={() => handleDeleteSort(sort.id)}
                onMoveUp={index > 0 ? () => handleReorderSort(index, index - 1) : undefined}
                onMoveDown={index < sorts.length - 1 ? () => handleReorderSort(index, index + 1) : undefined}
              />
            ))}

            {/* 添加排序按钮 */}
            <TouchableOpacity
              style={styles.addButton}
              onPress={handleAddSort}
            >
              <Ionicons name="add" size={20} color="#007AFF" />
              <Text style={styles.addButtonText}>添加排序条件</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </View>

      {/* 字段选择器 */}
      {editingSort && showFieldSelector && (
        <FieldSelector
          visible={showFieldSelector}
          fields={fields}
          selectedFieldId={editingSort.fieldId}
          onSelect={handleSelectField}
          onClose={() => {
            setShowFieldSelector(false);
            setEditingSort(null);
          }}
        />
      )}

      {/* 条件选择器 */}
      {editingSort && showConditionSelector && (
        <ConditionSelector
          visible={showConditionSelector}
          selectedCondition={editingSort.condition}
          onSelect={handleSelectCondition}
          onClose={() => {
            setShowConditionSelector(false);
            setEditingSort(null);
          }}
        />
      )}
    </Modal>
  );
};

// 排序项组件
interface SortItemProps {
  sort: Sort;
  fieldName: string;
  index: number;
  onDelete: () => void;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
}

const SortItem: React.FC<SortItemProps> = ({
  sort,
  fieldName,
  index,
  onDelete,
  onMoveUp,
  onMoveDown,
}) => {
  return (
    <View style={styles.sortItem}>
      <View style={styles.sortIndex}>
        <Text style={styles.sortIndexText}>{index + 1}</Text>
      </View>

      <View style={styles.sortContent}>
        <View style={styles.sortHeader}>
          <Text style={styles.fieldName}>{fieldName}</Text>
          <TouchableOpacity onPress={onDelete} style={styles.deleteButton}>
            <Ionicons name="close-circle" size={18} color="#999" />
          </TouchableOpacity>
        </View>

        <View style={styles.sortControls}>
          <TouchableOpacity
            style={styles.conditionButton}
            onPress={() => {}}
          >
            <Text style={styles.conditionText}>
              {getSortConditionDisplayName(sort.condition)}
            </Text>
            <Ionicons name="chevron-down" size={16} color="#666" />
          </TouchableOpacity>

          <View style={styles.moveButtons}>
            <TouchableOpacity
              style={[styles.moveButton, !onMoveUp && styles.moveButtonDisabled]}
              onPress={onMoveUp}
              disabled={!onMoveUp}
            >
              <Ionicons name="chevron-up" size={18} color="#666" />
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.moveButton, !onMoveDown && styles.moveButtonDisabled]}
              onPress={onMoveDown}
              disabled={!onMoveDown}
            >
              <Ionicons name="chevron-down" size={18} color="#666" />
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </View>
  );
};

// 字段选择器
interface FieldSelectorProps {
  visible: boolean;
  fields: Field[];
  selectedFieldId: string;
  onSelect: (fieldId: string) => void;
  onClose: () => void;
}

const FieldSelector: React.FC<FieldSelectorProps> = ({
  visible,
  fields,
  selectedFieldId,
  onSelect,
  onClose,
}) => {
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
          <Text style={styles.selectorTitle}>选择字段</Text>

          <ScrollView style={styles.fieldList}>
            {fields.map(field => (
              <TouchableOpacity
                key={field.id}
                style={[
                  styles.fieldItem,
                  selectedFieldId === field.id && styles.fieldItemSelected,
                ]}
                onPress={() => onSelect(field.id)}
              >
                <Text
                  style={[
                    styles.fieldItemText,
                    selectedFieldId === field.id && styles.fieldItemTextSelected,
                  ]}
                >
                  {field.name}
                </Text>
                {selectedFieldId === field.id && (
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

// 条件选择器
interface ConditionSelectorProps {
  visible: boolean;
  selectedCondition: SortCondition;
  onSelect: (condition: SortCondition) => void;
  onClose: () => void;
}

const ConditionSelector: React.FC<ConditionSelectorProps> = ({
  visible,
  selectedCondition,
  onSelect,
  onClose,
}) => {
  const conditions = [SortCondition.Ascending, SortCondition.Descending];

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
          <Text style={styles.selectorTitle}>选择排序方式</Text>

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
                  {getSortConditionDisplayName(condition)}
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
  infoContainer: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    backgroundColor: '#f5f5f5',
  },
  infoText: {
    fontSize: 13,
    color: '#666',
    lineHeight: 18,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  sortItem: {
    flexDirection: 'row',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
    gap: 12,
  },
  sortIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sortIndexText: {
    fontSize: 12,
    color: '#fff',
    fontWeight: '600',
  },
  sortContent: {
    flex: 1,
    gap: 8,
  },
  sortHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  fieldName: {
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
  deleteButton: {
    padding: 4,
  },
  sortControls: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  conditionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: '#f5f5f5',
    borderRadius: 6,
  },
  conditionText: {
    fontSize: 13,
    color: '#666',
  },
  moveButtons: {
    flexDirection: 'row',
    gap: 4,
  },
  moveButton: {
    padding: 4,
  },
  moveButtonDisabled: {
    opacity: 0.3,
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
  fieldList: {
    paddingHorizontal: 20,
  },
  fieldItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  fieldItemSelected: {
    backgroundColor: '#f0f8ff',
  },
  fieldItemText: {
    fontSize: 15,
    color: '#333',
  },
  fieldItemTextSelected: {
    color: '#007AFF',
    fontWeight: '500',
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
});
