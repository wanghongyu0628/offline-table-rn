// 点击菜单的 Grid 表头组件
// 对应 AppFlowy: MobileGridHeader
// 新建/编辑属性统一走全屏页面（与行详情一致）
import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, Alert, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';
import { GridSize } from '@/database/grid/layout/sizes';
import { getFieldIcon, getFieldColor } from '../cell/fieldIcon';
import { MobileQuickFieldEditor } from '@/mobile/presentation/database/field/MobileQuickFieldEditor';
import { FieldTypeGrid } from '../../detail/FieldTypeGrid';
import { router } from 'expo-router';

interface Props {
  visibleFields: Field[];
}

const FIELD_WIDTH = 200;

// 单个字段按钮组件
const FieldButton: React.FC<{
  field: Field;
  index: number;
  onPress: (field: Field) => void;
}> = ({ field, index, onPress }) => {
  const iconColor = getFieldColor(field.type);
  const iconName = getFieldIcon(field.type);

  return (
    <TouchableOpacity
      style={{
        width: FIELD_WIDTH,
        paddingHorizontal: 12,
        paddingVertical: 14,
        backgroundColor: 'transparent',
        borderTopWidth: 1,
        borderTopColor: '#e0e0e0',
        borderRightWidth: 1,
        borderRightColor: '#e0e0e0',
        borderBottomWidth: 1,
        borderBottomColor: '#e0e0e0',
        ...(index === 0 ? {
          borderTopLeftRadius: 24,
          borderLeftWidth: 1,
          borderLeftColor: '#e0e0e0',
        } : {}),
      }}
      onPress={() => onPress(field)}
      activeOpacity={0.7}
    >
      <View className="flex-row items-center gap-1.5">
        <Ionicons name={iconName as any} size={16} color={iconColor} />
        <Text className="text-[15px] text-[#333]" numberOfLines={1}>
          {field.name}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

// 主组件
export const DraggableGridHeader: React.FC<Props> = ({
  visibleFields,
}) => {
  const toggleFieldVisibility = useGridStore((s) => s.toggleFieldVisibility);
  const deleteField = useGridStore((s) => s.deleteField);
  const createField = useGridStore((s) => s.createField);
  const updateField = useGridStore((s) => s.updateField);

  // 快速编辑菜单状态
  const [selectedField, setSelectedField] = useState<Field | null>(null);
  const [showQuickEdit, setShowQuickEdit] = useState(false);

  // 字段类型网格（绝对定位覆盖层，与行详情一致）
  const [showFieldTypeGrid, setShowFieldTypeGrid] = useState(false);
  // 插入方向（用于左侧/右侧插入场景）
  const [insertDirection, setInsertDirection] = useState<'left' | 'right'>('right');

  const gridId = useGridStore((s) => s.currentGridId);

  // 点击字段 → 打开快速编辑
  const handleFieldPress = useCallback((field: Field) => {
    setSelectedField(field);
    setShowQuickEdit(true);
  }, []);

  // 隐藏字段
  const handleHideField = useCallback(() => {
    if (selectedField) {
      toggleFieldVisibility(selectedField.id);
    }
  }, [selectedField, toggleFieldVisibility]);

  // 关闭快速编辑菜单
  const handleCloseQuickEdit = useCallback(() => {
    setShowQuickEdit(false);
  }, []);

  // 重命名字段
  const handleRename = useCallback((name: string) => {
    if (selectedField) {
      updateField(selectedField.id, { name });
    }
  }, [selectedField, updateField]);

  // 删除字段
  const handleDeleteField = useCallback(() => {
    if (!selectedField || selectedField.isPrimary) return;
    Alert.alert(
      '删除字段',
      `确定要删除"${selectedField.name}"吗？该列所有数据将被删除。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => deleteField(selectedField.id),
        },
      ]
    );
  }, [selectedField, deleteField]);

  // 编辑属性 → 全屏编辑页面
  const handleEditProperty = useCallback(() => {
    if (!selectedField) return;
    setShowQuickEdit(false);
    router.push({
      pathname: '/grid/[id]/edit-property',
      params: { id: gridId || '', fieldId: selectedField.id },
    });
  }, [selectedField, gridId]);

  // 左侧插入 → 打开类型选择，记录方向
  const handleInsertLeft = useCallback(() => {
    if (!selectedField) return;
    setShowQuickEdit(false);
    setInsertDirection('left');
    setShowFieldTypeGrid(true);
  }, [selectedField]);

  // 右侧插入 → 打开类型选择，记录方向
  const handleInsertRight = useCallback(() => {
    if (!selectedField) return;
    setShowQuickEdit(false);
    setInsertDirection('right');
    setShowFieldTypeGrid(true);
  }, [selectedField]);

  // 复制字段
  const handleDuplicate = useCallback(() => {
    if (!selectedField || selectedField.isPrimary) return;
    createField(`${selectedField.name} (副本)`, selectedField.type, {
      options: selectedField.options,
      numberFormat: selectedField.numberFormat,
      dateFormat: selectedField.dateFormat,
      timeFormat: selectedField.timeFormat,
      includeTime: selectedField.includeTime,
    });
  }, [selectedField, createField]);

  // 类型选择完成 → 跳转全屏新建属性页
  const handleFieldTypeSelect = useCallback((type: FieldType) => {
    setShowFieldTypeGrid(false);
    const referenceId = selectedField?.id || '';
    router.push({
      pathname: '/grid/[id]/new-property',
      params: {
        id: gridId || '',
        fieldTypeId: String(type),
        referenceFieldId: referenceId,
        insertDirection: selectedField ? insertDirection : '',
      },
    });
  }, [selectedField, insertDirection, gridId]);

  // 新建属性按钮 → 打开类型选择（无位置参数，追加到末尾）
  const handleCreateFieldFromButton = useCallback(() => {
    setSelectedField(null);
    setInsertDirection('right');
    setShowFieldTypeGrid(true);
  }, []);

  return (
    <View className="flex-row items-center">
      <View style={{ width: GridSize.horizontalHeaderPadding }} />

      {visibleFields.map((field, index) => (
        <FieldButton
          key={field.id}
          field={field}
          index={index}
          onPress={handleFieldPress}
        />
      ))}

      {/* 新建属性按钮 */}
      <TouchableOpacity
        style={{
          width: FIELD_WIDTH,
          paddingHorizontal: 12,
          paddingVertical: 14,
          backgroundColor: 'transparent',
          borderTopRightRadius: 24,
          borderTopWidth: 1,
          borderTopColor: '#e0e0e0',
          borderRightWidth: 1,
          borderRightColor: '#e0e0e0',
          borderBottomWidth: 1,
          borderBottomColor: '#e0e0e0',
        }}
        onPress={handleCreateFieldFromButton}
        activeOpacity={0.7}
      >
        <View className="flex-row items-center gap-2">
          <Ionicons name="add" size={18} color="#667085" />
          <Text className="text-[15px] text-[#667085]" numberOfLines={1}>
            新建属性
          </Text>
        </View>
      </TouchableOpacity>

      {/* 快速编辑菜单 */}
      {selectedField && (
        <MobileQuickFieldEditor
          key={selectedField.id}
          visible={showQuickEdit}
          field={selectedField}
          onClose={handleCloseQuickEdit}
          onEditProperty={handleEditProperty}
          onHideField={handleHideField}
          onInsertLeft={handleInsertLeft}
          onInsertRight={handleInsertRight}
          onDuplicate={handleDuplicate}
          onDelete={handleDeleteField}
          onRename={handleRename}
        />
      )}

      {/* 字段类型网格 — Modal 确保全屏覆盖 */}
      <Modal
        visible={showFieldTypeGrid}
        transparent
        animationType="fade"
        onRequestClose={() => setShowFieldTypeGrid(false)}
      >
        <FieldTypeGrid
          onSelect={handleFieldTypeSelect}
          onClose={() => setShowFieldTypeGrid(false)}
        />
      </Modal>
    </View>
  );
};
