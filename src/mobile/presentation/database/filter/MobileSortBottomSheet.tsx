// 移动端排序界面 - 对应 AppFlowy 的 sort_menu.dart
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType } from '@/types/database';

interface SortInfo {
  id: string;
  fieldId: string;
  fieldType: FieldType;
  ascending: boolean;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  fields: Field[];
  sorts: SortInfo[];
  onAddSort: (sort: Omit<SortInfo, 'id'>) => void;
  onRemoveSort: (sortId: string) => void;
  onClearAll: () => void;
}

export const SortBottomSheet: React.FC<Props> = ({
  visible,
  onClose,
  fields,
  sorts,
  onAddSort,
  onRemoveSort,
  onClearAll,
}) => {
  const [showAddSort, setShowAddSort] = useState(false);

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
            <View style={styles.headerActions}>
              {sorts.length > 0 && (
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

          {/* 排序列表 */}
          <ScrollView style={styles.content}>
            {sorts.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="swap-vertical-outline" size={48} color="#ccc" />
                <Text style={styles.emptyStateText}>添加排序条件</Text>
                <Text style={styles.emptyStateSubtext}>
                  对数据进行排序
                </Text>
              </View>
            ) : (
              sorts.map((sort, index) => {
                const field = fields.find((f) => f.id === sort.fieldId);
                return (
                  <SortItem
                    key={sort.id}
                    index={index}
                    field={field}
                    ascending={sort.ascending}
                    onToggle={() => {
                      // TODO: 实现切换排序方向
                      console.log('Toggle sort:', sort.id);
                    }}
                    onRemove={() => onRemoveSort(sort.id)}
                  />
                );
              })
            )}

            {/* 添加排序按钮 */}
            {!showAddSort ? (
              <TouchableOpacity
                style={styles.addSortButton}
                onPress={() => setShowAddSort(true)}
              >
                <Ionicons name="add" size={20} color="#007AFF" />
                <Text style={styles.addSortButtonText}>添加排序条件</Text>
              </TouchableOpacity>
            ) : (
              <AddSortForm
                fields={fields}
                onAdd={(fieldId, ascending) => {
                  onAddSort({
                    fieldId,
                    fieldType:
                      fields.find((f) => f.id === fieldId)?.type ||
                      FieldType.RichText,
                    ascending,
                  });
                  setShowAddSort(false);
                }}
                onCancel={() => setShowAddSort(false)}
              />
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// 排序项组件
interface SortItemProps {
  index: number;
  field?: Field;
  ascending: boolean;
  onToggle: () => void;
  onRemove: () => void;
}

const SortItem: React.FC<SortItemProps> = ({
  index,
  field,
  ascending,
  onToggle,
  onRemove,
}) => {
  return (
    <View style={styles.sortItem}>
      {/* 序号 */}
      <View style={styles.sortIndex}>
        <Text style={styles.sortIndexText}>{index + 1}</Text>
      </View>

      <View style={styles.sortItemContent}>
        <Text style={styles.sortFieldName}>{field?.name || '未知字段'}</Text>
      </View>

      {/* 切换排序方向 */}
      <TouchableOpacity style={styles.sortToggleButton} onPress={onToggle}>
        <Ionicons
          name={ascending ? 'arrow-up' : 'arrow-down'}
          size={20}
          color="#666"
        />
      </TouchableOpacity>

      {/* 删除按钮 */}
      <TouchableOpacity style={styles.removeButton} onPress={onRemove}>
        <Ionicons name="close-circle" size={24} color="#999" />
      </TouchableOpacity>
    </View>
  );
};

// 添加排序表单
interface AddSortFormProps {
  fields: Field[];
  onAdd: (fieldId: string, ascending: boolean) => void;
  onCancel: () => void;
}

const AddSortForm: React.FC<AddSortFormProps> = ({ fields, onAdd, onCancel }) => {
  const [selectedFieldId, setSelectedFieldId] = useState(fields[0]?.id || '');
  const [ascending, setAscending] = useState(true);

  return (
    <View style={styles.addSortForm}>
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

      {/* 排序方向选择 */}
      <View style={styles.formRow}>
        <Text style={styles.formLabel}>排序</Text>
        <View style={styles.sortDirectionContainer}>
          <TouchableOpacity
            style={[
              styles.sortDirectionButton,
              ascending && styles.sortDirectionButtonActive,
            ]}
            onPress={() => setAscending(true)}
          >
            <Ionicons
              name="arrow-up"
              size={20}
              color={ascending ? '#007AFF' : '#666'}
            />
            <Text
              style={[
                styles.sortDirectionText,
                ascending && styles.sortDirectionTextActive,
              ]}
            >
              升序
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.sortDirectionButton,
              !ascending && styles.sortDirectionButtonActive,
            ]}
            onPress={() => setAscending(false)}
          >
            <Ionicons
              name="arrow-down"
              size={20}
              color={!ascending ? '#007AFF' : '#666'}
            />
            <Text
              style={[
                styles.sortDirectionText,
                !ascending && styles.sortDirectionTextActive,
              ]}
            >
              降序
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 操作按钮 */}
      <View style={styles.formActions}>
        <TouchableOpacity style={styles.cancelFormButton} onPress={onCancel}>
          <Text style={styles.cancelFormButtonText}>取消</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.addFormButton}
          onPress={() => onAdd(selectedFieldId, ascending)}
        >
          <Text style={styles.addFormButtonText}>添加</Text>
        </TouchableOpacity>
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
  sortItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    gap: 12,
  },
  sortIndex: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sortIndexText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  sortItemContent: {
    flex: 1,
  },
  sortFieldName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  sortToggleButton: {
    padding: 8,
    marginRight: 4,
  },
  removeButton: {
    padding: 4,
  },
  addSortButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: '#007AFF',
    borderRadius: 12,
    gap: 8,
  },
  addSortButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#007AFF',
  },
  addSortForm: {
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
  sortDirectionContainer: {
    flexDirection: 'row',
    gap: 12,
  },
  sortDirectionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    backgroundColor: '#fff',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e0e0e0',
    gap: 8,
  },
  sortDirectionButtonActive: {
    borderColor: '#007AFF',
    backgroundColor: '#E3F2FD',
  },
  sortDirectionText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#666',
  },
  sortDirectionTextActive: {
    color: '#007AFF',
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
