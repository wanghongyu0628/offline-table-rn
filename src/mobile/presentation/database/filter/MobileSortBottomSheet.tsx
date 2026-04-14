// 移动端排序编辑器 - 对应 AppFlowy MobileSortEditor
// 结构: BottomSheet 内 2 页 PageView（概览页 + 详情页），条件渲染模拟
// 概览页: 卡片 "Sort by" + 两个并排按钮(字段/条件) + 垃圾桶删除
// 详情页: SegmentedControl 方向切换 + "SORT BY" 分区 + 字段列表
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Sort, SortCondition } from '@/database/grid/presentation/widgets/sort/SortTypes';
import { useGridStore } from '@/store/useGridStore';
import { getFieldIcon, getFieldColor } from '@/database/grid/presentation/widgets/cell/fieldIcon';

// 页面类型
type Page = 'overview' | 'detail';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const SortBottomSheet: React.FC<Props> = ({ visible, onClose }) => {
  const sorts = useGridStore((s) => s.sorts);
  const fields = useGridStore((s) => s.fields);
  const addSort = useGridStore((s) => s.addSort);
  const removeSort = useGridStore((s) => s.removeSort);
  const updateSort = useGridStore((s) => s.updateSort);

  // 页面状态
  const [page, setPage] = useState<Page>('overview');
  const [editingSortId, setEditingSortId] = useState<string | null>(null);

  // 创建状态
  const [newFieldId, setNewFieldId] = useState<string | null>(null);
  const [newCondition, setNewCondition] = useState<SortCondition>(SortCondition.Ascending);

  const isCreating = page === 'detail' && editingSortId === null;
  const isEditing = page === 'detail' && editingSortId !== null;

  // 当前编辑的 sort
  const editingSort = isEditing ? sorts.find((s) => s.id === editingSortId) : null;

  // 详情页当前方向
  const detailCondition = isEditing
    ? (editingSort?.condition ?? SortCondition.Ascending)
    : newCondition;
  const detailFieldId = isEditing
    ? (editingSort?.fieldId ?? '')
    : (newFieldId ?? '');

  // 开始创建
  const handleStartCreate = useCallback(() => {
    setEditingSortId(null);
    setNewFieldId(null);
    setNewCondition(SortCondition.Ascending);
    setPage('detail');
  }, []);

  // 开始编辑 — 点击整个卡片
  const handleStartEdit = useCallback((sortId: string) => {
    setEditingSortId(sortId);
    setPage('detail');
  }, []);

  // 返回概览
  const handleBack = useCallback(() => {
    setEditingSortId(null);
    setNewFieldId(null);
    setPage('overview');
  }, []);

  // 保存（仅创建时）
  const handleSave = useCallback(() => {
    if (newFieldId) {
      addSort({ fieldId: newFieldId, condition: newCondition });
    }
    handleBack();
  }, [newFieldId, newCondition, addSort, handleBack]);

  // 方向切换
  const handleDirectionChange = useCallback((condition: SortCondition) => {
    if (isEditing && editingSortId) {
      updateSort(editingSortId, { condition });
    } else {
      setNewCondition(condition);
    }
  }, [isEditing, editingSortId, updateSort]);

  // 字段选择
  const handleFieldSelect = useCallback((fieldId: string) => {
    if (isEditing && editingSortId) {
      updateSort(editingSortId, { fieldId });
      // 编辑时选择后立即返回概览
      handleBack();
    } else {
      setNewFieldId(fieldId);
    }
  }, [isEditing, editingSortId, updateSort, handleBack]);

  // 已排序字段 ID 集合（用于禁用其他排序中已使用的字段）
  const sortedFieldIds = new Set(sorts.map((s) => s.fieldId));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={s.overlay}>
        <TouchableOpacity
          style={s.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={s.sheet}>
          <View style={s.dragHandle} />

          {/* 标题栏 — 对应 AppFlowy _Header (height 44, Stack) */}
          <View style={s.header}>
            {page !== 'overview' ? (
              <TouchableOpacity onPress={handleBack} style={s.headerBackBtn}>
                <Ionicons name="chevron-back" size={22} color="#333" />
              </TouchableOpacity>
            ) : null}
            <Text style={s.headerTitle}>Sort</Text>
            {isCreating && (
              <TouchableOpacity
                style={[s.headerSaveBtn, !newFieldId && s.headerSaveBtnDisabled]}
                onPress={handleSave}
                disabled={!newFieldId}
              >
                <Text style={[s.headerSaveText, !newFieldId && s.headerSaveTextDisabled]}>
                  Save
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* ===== 概览页 ===== */}
          {page === 'overview' && (
            <ScrollView style={s.overviewPage} showsVerticalScrollIndicator={false}>
              {sorts.length === 0 ? (
                // 空状态 — 对应 AppFlowy Center(sort_icon + "No sorts")
                <View style={s.emptyState}>
                  <Ionicons name="swap-vertical" size={60} color="#ccc" />
                  <Text style={s.emptyText}>No sorts</Text>
                </View>
              ) : (
                // 排序列表 — 对应 AppFlowy ReorderableListView
                sorts.map((sort) => {
                  const field = fields.find((f) => f.id === sort.fieldId);
                  const iconName = getFieldIcon(field?.type ?? 0);
                  const iconColor = getFieldColor(field?.type ?? 0);
                  const conditionLabel = sort.condition === SortCondition.Ascending
                    ? 'Ascending' : 'Descending';

                  return (
                    // 对应 AppFlowy _SortItem
                    <View key={sort.id} style={s.sortCard}>
                      {/* 删除按钮 — Positioned(right:8, top:6, 34x34, trash icon 18px) */}
                      <TouchableOpacity
                        style={s.cardDeleteBtn}
                        onPress={() => removeSort(sort.id)}
                      >
                        <Ionicons name="trash-outline" size={18} color="#999" />
                      </TouchableOpacity>

                      {/* 卡片主体 — GestureDetector 包裹，点击进入详情 */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => handleStartEdit(sort.id)}
                        style={s.cardBody}
                      >
                        {/* "Sort by" 标签 — FlowyText.medium(15px) + padding h12 */}
                        <Text style={s.cardLabel}>Sort by</Text>

                        {/* 两个并排按钮 — Row(Expanded + HSpace(6) + Expanded) */}
                        <View style={s.cardButtonRow}>
                          {/* 字段按钮 — h44, border 0.5, radius 10, surface bg */}
                          <View style={s.innerButton}>
                            <View style={s.innerButtonContent}>
                              <Ionicons name={iconName as any} size={16} color={iconColor} />
                              <Text style={s.innerButtonText} numberOfLines={1}>
                                {field?.name || '未知字段'}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={14} color="#999" />
                          </View>

                          <View style={s.cardButtonGap} />

                          {/* 条件按钮 */}
                          <View style={s.innerButton}>
                            <View style={s.innerButtonContent}>
                              <Text style={s.innerButtonText}>
                                {conditionLabel}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={14} color="#999" />
                          </View>
                        </View>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}

              {/* 添加排序按钮 — 对应 AppFlowy _CreateSortButton */}
              <TouchableOpacity style={s.addBtn} onPress={handleStartCreate}>
                <Ionicons name="add" size={16} color="#333" />
                <Text style={s.addBtnText}>Add sort</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* ===== 详情页 ===== */}
          {page === 'detail' && (
            <View style={s.detailPage}>
              {/* 方向 SegmentedControl — 对应 AppFlowy DefaultTabController(TabBar) */}
              <View style={s.segmentContainer}>
                <View style={s.segmentRow}>
                  <TouchableOpacity
                    style={[
                      s.segment,
                      detailCondition === SortCondition.Ascending && s.segmentActive,
                    ]}
                    onPress={() => handleDirectionChange(SortCondition.Ascending)}
                  >
                    <Text style={[
                      s.segmentText,
                      detailCondition === SortCondition.Ascending && s.segmentTextActive,
                    ]}>
                      Ascending
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      s.segment,
                      detailCondition === SortCondition.Descending && s.segmentActive,
                    ]}
                    onPress={() => handleDirectionChange(SortCondition.Descending)}
                  >
                    <Text style={[
                      s.segmentText,
                      detailCondition === SortCondition.Descending && s.segmentTextActive,
                    ]}>
                      Descending
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* "SORT BY" 分区标题 */}
              <View style={s.sectionHeader}>
                <Text style={s.sectionHeaderText}>SORT BY</Text>
              </View>
              <View style={s.sectionDivider} />

              {/* 字段列表 — 对应 AppFlowy FlowyOptionTile.checkbox */}
              <FlatList
                data={fields}
                keyExtractor={(f) => f.id}
                renderItem={({ item: field }) => {
                  const isSelected = field.id === detailFieldId;
                  const isUsedInOtherSort = sortedFieldIds.has(field.id) && field.id !== detailFieldId;
                  const disabled = isUsedInOtherSort;

                  return (
                    <TouchableOpacity
                      style={s.fieldOption}
                      onPress={() => !disabled && handleFieldSelect(field.id)}
                      disabled={disabled}
                    >
                      <Ionicons
                        name={getFieldIcon(field.type) as any}
                        size={20}
                        color={getFieldColor(field.type)}
                      />
                      <Text style={[s.fieldOptionText, disabled && s.fieldOptionTextDisabled]}>
                        {field.name}
                      </Text>
                      {isSelected && (
                        <Ionicons name="checkmark" size={20} color="#007AFF" />
                      )}
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 34,
    height: '75%',
  },
  dragHandle: {
    width: 36,
    height: 4,
    backgroundColor: '#c0c0c0',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },

  // === Header (height 44, Stack) ===
  header: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  headerBackBtn: {
    position: 'absolute',
    left: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  headerSaveBtn: {
    position: 'absolute',
    right: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  headerSaveBtnDisabled: {
    opacity: 0.4,
  },
  headerSaveText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#007AFF',
  },
  headerSaveTextDisabled: {
    color: '#999',
  },

  // === Overview Page ===
  overviewPage: {
    flex: 1,
    paddingHorizontal: 16,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    gap: 8,
  },
  emptyText: {
    fontSize: 15,
    color: '#999',
  },

  // === Sort Card — 对应 _SortItem ===
  sortCard: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    marginVertical: 4,
  },
  cardDeleteBtn: {
    position: 'absolute',
    right: 8,
    top: 6,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  cardBody: {
    paddingVertical: 14,
    paddingHorizontal: 8,
  },
  cardLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  cardButtonRow: {
    flexDirection: 'row',
    paddingHorizontal: 4,
  },
  cardButtonGap: {
    width: 6,
  },

  // === Inner Button (h44, border 0.5, radius 10, surface) ===
  innerButton: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#fff',
    borderWidth: 0.5,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
  },
  innerButtonContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  innerButtonText: {
    fontSize: 15,
    color: '#333',
    flex: 1,
  },

  // === Add Button (h44, border 0.5, radius 10) ===
  addBtn: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 0.5,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    marginHorizontal: 14,
    marginVertical: 8,
  },
  addBtnText: {
    fontSize: 15,
    color: '#333',
  },

  // === Detail Page ===
  detailPage: {
    flex: 1,
  },

  // === Segmented Control — 对应 AppFlowy DefaultTabController(TabBar) ===
  segmentContainer: {
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 20,
  },
  segmentRow: {
    flexDirection: 'row',
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    padding: 3,
  },
  segment: {
    flex: 1,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
  },
  segmentActive: {
    backgroundColor: '#fff',
  },
  segmentText: {
    fontSize: 14,
    color: '#999',
  },
  segmentTextActive: {
    color: '#333',
    fontWeight: '500',
  },

  // === Section Header ===
  sectionHeader: {
    paddingHorizontal: 16,
    paddingBottom: 4,
  },
  sectionHeaderText: {
    fontSize: 13,
    color: '#999',
  },
  sectionDivider: {
    height: 0.5,
    backgroundColor: '#E0E0E0',
  },

  // === Field Option — 对应 FlowyOptionTile.checkbox ===
  fieldOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E0E0E0',
  },
  fieldOptionText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  fieldOptionTextDisabled: {
    color: '#B0B0B0',
  },
});
