// 移动端过滤器 - 对应 AppFlowy MobileFilterEditor
// 结构: BottomSheet 内多页导航（概览页 + 字段选择页 + 条件选择页）
// 概览页: 卡片 "Where" + 两个并排按钮(字段/条件) + 内嵌值输入 + 垃圾桶删除
// 字段选择: 点击字段 = 自动创建过滤（单步）
// 条件选择: 点击条件 = 即时更新 + 返回概览
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType } from '@/types/database';
import {
  FilterCondition,
  getConditionsForFieldType,
  getConditionDisplayName,
} from '@/database/grid/presentation/widgets/filter/FilterTypes';
import { useGridStore } from '@/store/useGridStore';
import { getFieldIcon, getFieldColor } from '@/database/grid/presentation/widgets/cell/fieldIcon';

// 不需要输入值的条件
const NO_VALUE_CONDITIONS: FilterCondition[] = [
  FilterCondition.TextIsEmpty,
  FilterCondition.TextIsNotEmpty,
  FilterCondition.NumberIsEmpty,
  FilterCondition.NumberIsNotEmpty,
  FilterCondition.DateIsEmpty,
  FilterCondition.DateIsNotEmpty,
  FilterCondition.CheckboxIsChecked,
  FilterCondition.CheckboxIsUnchecked,
  FilterCondition.OptionIsEmpty,
  FilterCondition.OptionIsNotEmpty,
];

// 详情页类型
type DetailPage = 'selectField' | 'selectCondition' | null;

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const FilterBottomSheet: React.FC<Props> = ({ visible, onClose }) => {
  const filters = useGridStore((s) => s.filters);
  const fields = useGridStore((s) => s.fields);
  const addFilter = useGridStore((s) => s.addFilter);
  const removeFilter = useGridStore((s) => s.removeFilter);
  const updateFilter = useGridStore((s) => s.updateFilter);

  // 页面状态
  const [detailPage, setDetailPage] = useState<DetailPage>(null);

  // 正在编辑字段/条件的过滤器 ID
  const [editingFilterId, setEditingFilterId] = useState<string | null>(null);
  const [tempCondition, setTempCondition] = useState<FilterCondition>(FilterCondition.TextContains);

  const showBack = detailPage !== null;
  const showSave = detailPage === 'selectCondition';

  // 条件列表对应的字段
  const editingFilter = editingFilterId ? filters.find((f) => f.id === editingFilterId) : null;
  const conditionField = editingFilter ? fields.find((f) => f.id === editingFilter.fieldId) : null;
  const conditionList = conditionField
    ? getConditionsForFieldType(conditionField.type)
    : [];

  // 返回概览
  const handleBack = useCallback(() => {
    setDetailPage(null);
    setEditingFilterId(null);
  }, []);

  // ===== 字段选择 =====

  // 创建新过滤 — 点击字段即创建（单步）
  const handleCreateByField = useCallback((fieldId: string) => {
    const field = fields.find((f) => f.id === fieldId);
    if (!field) return;
    const defaultCondition = getConditionsForFieldType(field.type)[0] || FilterCondition.TextContains;
    addFilter({ fieldId, condition: defaultCondition, value: '' });
    handleBack();
  }, [fields, addFilter, handleBack]);

  // 编辑已有过滤的字段
  const handleEditFilterField = useCallback((fieldId: string) => {
    if (editingFilterId) {
      updateFilter(editingFilterId, { fieldId });
    }
    handleBack();
  }, [editingFilterId, updateFilter, handleBack]);

  // ===== 条件选择 =====

  const handleOpenConditionPicker = useCallback((filterId: string) => {
    const filter = filters.find((f) => f.id === filterId);
    if (!filter) return;
    setEditingFilterId(filterId);
    setTempCondition(filter.condition);
    setDetailPage('selectCondition');
  }, [filters]);

  const handleConditionSelect = useCallback((condition: FilterCondition) => {
    if (editingFilterId) {
      updateFilter(editingFilterId, { condition });
    }
    handleBack();
  }, [editingFilterId, updateFilter, handleBack]);

  // ===== 值输入 =====
  const handleValueChange = useCallback((filterId: string, value: string) => {
    updateFilter(filterId, { value });
  }, [updateFilter]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity
          style={s.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={s.sheet}>
          <View style={s.dragHandle} />

          {/* 标题栏 — 对应 AppFlowy _Header (height 44, Stack) */}
          <View style={s.header}>
            {showBack ? (
              <TouchableOpacity onPress={handleBack} style={s.headerBackBtn}>
                <Ionicons name="chevron-back" size={22} color="#333" />
              </TouchableOpacity>
            ) : null}
            <Text style={s.headerTitle}>Filter</Text>
            {showSave && (
              <TouchableOpacity style={s.headerSaveBtn} onPress={handleBack}>
                <Text style={s.headerSaveText}>Save</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* ===== 概览页 ===== */}
          {detailPage === null && (
            <ScrollView style={s.overviewPage} showsVerticalScrollIndicator={false}>
              {filters.length === 0 ? (
                <View style={s.emptyState}>
                  <Ionicons name="funnel" size={60} color="#ccc" />
                  <Text style={s.emptyText}>No filters</Text>
                </View>
              ) : (
                // 过滤列表 — 对应 AppFlowy ListView.separated(VSpace 12)
                filters.map((filter) => {
                  const field = fields.find((f) => f.id === filter.fieldId);
                  const iconName = getFieldIcon(field?.type ?? 0);
                  const iconColor = getFieldColor(field?.type ?? 0);
                  const conditionLabel = getConditionDisplayName(filter.condition);
                  const needsValue = !NO_VALUE_CONDITIONS.includes(filter.condition);
                  const isNumberField = field?.type === FieldType.Number;

                  return (
                    // 对应 AppFlowy _FilterItem (DecoratedBox + Stack)
                    <View key={filter.id} style={s.filterCard}>
                      {/* 删除按钮 — Positioned(right:8, top:6, 34x34, trash icon 18px) */}
                      <TouchableOpacity
                        style={s.cardDeleteBtn}
                        onPress={() => removeFilter(filter.id)}
                      >
                        <Ionicons name="trash-outline" size={18} color="#999" />
                      </TouchableOpacity>

                      {/* 卡片主体 */}
                      <View style={s.cardBody}>
                        {/* "Where" 标签 — FlowyText.medium(15px) + padding h12 */}
                        <Text style={s.cardLabel}>Where</Text>

                        {/* 两个并排按钮 — Row(Expanded + HSpace(6) + Expanded) */}
                        <View style={s.cardButtonRow}>
                          {/* 字段按钮 — 带图标 + 字段名 */}
                          <TouchableOpacity
                            style={s.innerButton}
                            onPress={() => {
                              setEditingFilterId(filter.id);
                              setDetailPage('selectField');
                            }}
                          >
                            <View style={s.innerButtonContent}>
                              <Ionicons name={iconName as any} size={16} color={iconColor} />
                              <Text style={s.innerButtonText} numberOfLines={1}>
                                {field?.name || '未知字段'}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={14} color="#999" />
                          </TouchableOpacity>

                          <View style={s.cardButtonGap} />

                          {/* 条件按钮 */}
                          <TouchableOpacity
                            style={s.innerButton}
                            onPress={() => handleOpenConditionPicker(filter.id)}
                          >
                            <View style={s.innerButtonContent}>
                              <Text style={s.innerButtonText}>
                                {conditionLabel}
                              </Text>
                            </View>
                            <Ionicons name="chevron-forward" size={14} color="#999" />
                          </TouchableOpacity>
                        </View>

                        {/* 内嵌值输入 — 对应 AppFlowy FilterItemInnerTextField */}
                        {needsValue && (
                          <View style={s.cardValueRow}>
                            <TextInput
                              style={s.valueInput}
                              value={String(filter.value ?? '')}
                              onChangeText={(text) => handleValueChange(filter.id, text)}
                              placeholder="输入值"
                              placeholderTextColor="#bbb"
                              keyboardType={isNumberField ? 'decimal-pad' : 'default'}
                              returnKeyType="done"
                            />
                          </View>
                        )}
                      </View>
                    </View>
                  );
                })
              )}

              {/* 添加过滤按钮 — 对应 AppFlowy _CreateFilterButton */}
              <TouchableOpacity
                style={s.addBtn}
                onPress={() => setDetailPage('selectField')}
              >
                <Ionicons name="add" size={16} color="#333" />
                <Text style={s.addBtnText}>Add filter</Text>
              </TouchableOpacity>
            </ScrollView>
          )}

          {/* ===== 字段选择页 ===== */}
          {detailPage === 'selectField' && (
            <View style={s.detailPage}>
              <View style={s.sectionHeader}>
                <Text style={s.sectionHeaderText}>FILTER BY</Text>
              </View>
              <View style={s.sectionDivider} />
              <FlatList
                data={fields}
                keyExtractor={(f) => f.id}
                renderItem={({ item: field }) => (
                  <TouchableOpacity
                    style={s.fieldOption}
                    onPress={() =>
                      editingFilterId
                        ? handleEditFilterField(field.id)
                        : handleCreateByField(field.id)
                    }
                  >
                    <Ionicons
                      name={getFieldIcon(field.type) as any}
                      size={20}
                      color={getFieldColor(field.type)}
                    />
                    <Text style={s.fieldOptionText}>{field.name}</Text>
                  </TouchableOpacity>
                )}
              />
            </View>
          )}

          {/* ===== 条件选择页 ===== */}
          {detailPage === 'selectCondition' && (
            <View style={s.detailPage}>
              <View style={s.sectionHeader}>
                <Text style={s.sectionHeaderText}>CONDITION</Text>
              </View>
              <View style={s.sectionDivider} />
              <FlatList
                data={conditionList}
                keyExtractor={(c) => c}
                renderItem={({ item: condition }) => {
                  const selected = condition === tempCondition;
                  return (
                    <TouchableOpacity
                      style={[s.fieldOption, selected && s.fieldOptionSelected]}
                      onPress={() => handleConditionSelect(condition)}
                    >
                      <Text style={[s.fieldOptionText, selected && s.fieldOptionTextSelected]}>
                        {getConditionDisplayName(condition)}
                      </Text>
                      {selected && (
                        <Ionicons name="checkmark" size={20} color="#007AFF" />
                      )}
                    </TouchableOpacity>
                  );
                }}
              />
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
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
    maxHeight: '75%',
    minHeight: '50%',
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
  headerSaveText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#007AFF',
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

  // === Filter Card — 对应 _FilterItem ===
  filterCard: {
    backgroundColor: '#F2F2F7',
    borderRadius: 12,
    marginBottom: 12,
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
  cardValueRow: {
    marginTop: 6,
    paddingHorizontal: 4,
  },

  // === Inner Button — 对应 FilterItemInnerButton (h44, border 0.5, radius 10) ===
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

  // === Value Input — 对应 FilterItemInnerTextField (h44) ===
  valueInput: {
    height: 44,
    backgroundColor: '#fff',
    borderWidth: 0.5,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#333',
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

  // === Section Header — 对应 "FILTER BY" / "CONDITION" ===
  sectionHeader: {
    paddingHorizontal: 16,
    paddingTop: 4,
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

  // === Field / Condition Option — 对应 FlowyOptionTile.checkbox ===
  fieldOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 12,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E0E0E0',
  },
  fieldOptionSelected: {
    backgroundColor: '#F0F7FF',
  },
  fieldOptionText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  fieldOptionTextSelected: {
    color: '#007AFF',
    fontWeight: '500',
  },
});
