// 点击菜单的 Grid 表头组件
// 对应 AppFlowy: MobileGridHeader（使用 ReorderableListView.builder horizontal）
// 用 activateAfterLongPress 实现长按拖拽列排序
import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, Alert, Modal, StyleSheet, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  useFrameCallback,
  scrollTo,
  type SharedValue,
} from 'react-native-reanimated';
import {
  GestureDetector,
  Gesture,
} from 'react-native-gesture-handler';
import { Field, FieldType } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';
import { GridSize } from '@/database/grid/layout/sizes';
import { getFieldIcon, getFieldColor } from '../cell/fieldIcon';
import { MobileQuickFieldEditor } from '@/mobile/presentation/database/field/MobileQuickFieldEditor';
import { FieldTypeGrid } from '../../detail/FieldTypeGrid';
import { router } from 'expo-router';

interface Props {
  visibleFields: Field[];
  onDragStateChange?: (dragging: boolean) => void;
  headerScrollRef: React.RefObject<ScrollView | null>;
  contentScrollRef: React.RefObject<ScrollView | null>;
  savedScrollX: SharedValue<number>;
}

const FIELD_WIDTH = 200;

// 可拖拽字段列头 — activateAfterLongPress + 边缘自动滚动
const DraggableFieldButton: React.FC<{
  field: Field;
  index: number;
  totalCount: number;
  minTargetIndex: number;
  visibleFields: Field[];
  horizontalGesture: any;
  onPress: (field: Field) => void;
  onReorder: (fieldId: string, targetFieldId: string) => void;
  onDragStateChange?: (dragging: boolean) => void;
  headerScrollRef: React.RefObject<ScrollView | null>;
  contentScrollRef: React.RefObject<ScrollView | null>;
  savedScrollX: SharedValue<number>;
}> = ({ field, index, totalCount, minTargetIndex, visibleFields, horizontalGesture, onPress, onReorder, onDragStateChange, headerScrollRef, contentScrollRef, savedScrollX }) => {
  const iconColor = getFieldColor(field.type);
  const iconName = getFieldIcon(field.type);

  const isActive = useSharedValue(false);
  const translateX = useSharedValue(0);
  const currentIndex = useSharedValue(index);
  // 边缘自动滚动
  const fingerAbsX = useSharedValue(-1);
  const autoScrollCompensation = useSharedValue(0);
  const currentAutoScrollX = useSharedValue(0);

  currentIndex.value = index;

  const pan = Gesture.Pan()
    .activateAfterLongPress(300)
    .blocksExternalGesture(horizontalGesture)
    .onStart(() => {
      isActive.value = true;
      autoScrollCompensation.value = 0;
      currentAutoScrollX.value = savedScrollX.value;
      if (onDragStateChange) runOnJS(onDragStateChange)(true);
    })
    .onUpdate((event) => {
      translateX.value = event.translationX;
      fingerAbsX.value = event.absoluteX;
    })
    .onEnd(() => {
      const totalOffset = translateX.value + autoScrollCompensation.value;
      const offset = Math.round(totalOffset / FIELD_WIDTH);
      const targetIndex = Math.max(minTargetIndex, Math.min(totalCount - 1, currentIndex.value + offset));

      if (targetIndex !== currentIndex.value) {
        const targetField = visibleFields[targetIndex];
        if (targetField) {
          runOnJS(onReorder)(field.id, targetField.id);
        }
      }

      isActive.value = false;
      translateX.value = 0;
      autoScrollCompensation.value = 0;
      fingerAbsX.value = -1;
      if (onDragStateChange) runOnJS(onDragStateChange)(false);
    })
    .onFinalize(() => {
      isActive.value = false;
      translateX.value = 0;
      autoScrollCompensation.value = 0;
      fingerAbsX.value = -1;
      if (onDragStateChange) runOnJS(onDragStateChange)(false);
    });

  // 边缘自动滚动 — 手指靠近屏幕边缘时持续滚动表格
  const SCREEN_W = GridSize.screenWidth;
  const EDGE = 60;
  const SPEED = 5;
  const maxAutoScrollX = Math.max(0, (totalCount + 1) * FIELD_WIDTH + GridSize.horizontalHeaderPadding * 2 - SCREEN_W);

  useFrameCallback(() => {
    if (!isActive.value || fingerAbsX.value < 0) return;

    if (fingerAbsX.value < EDGE) {
      // 向左滚动
      const newX = Math.max(0, currentAutoScrollX.value - SPEED);
      if (newX !== currentAutoScrollX.value) {
        autoScrollCompensation.value -= (currentAutoScrollX.value - newX);
        currentAutoScrollX.value = newX;
        savedScrollX.value = newX;
        scrollTo(headerScrollRef, newX, 0, false);
        scrollTo(contentScrollRef, newX, 0, false);
      }
    } else if (fingerAbsX.value > SCREEN_W - EDGE) {
      // 向右滚动
      const newX = Math.min(maxAutoScrollX, currentAutoScrollX.value + SPEED);
      if (newX !== currentAutoScrollX.value) {
        autoScrollCompensation.value += (newX - currentAutoScrollX.value);
        currentAutoScrollX.value = newX;
        savedScrollX.value = newX;
        scrollTo(headerScrollRef, newX, 0, false);
        scrollTo(contentScrollRef, newX, 0, false);
      }
    }
  }, true);

  const animatedStyle = useAnimatedStyle(() => {
    const active = isActive.value;
    const tx = translateX.value + autoScrollCompensation.value;
    // 非拖拽状态：返回静态样式，避免不必要的 reanimated 计算
    if (!active && tx === 0) {
      return {
        width: FIELD_WIDTH,
        backgroundColor: 'transparent',
        borderTopWidth: 1,
        borderTopColor: '#e0e0e0',
        borderRightWidth: 1,
        borderRightColor: '#e0e0e0',
        borderBottomWidth: 1,
        borderBottomColor: '#e0e0e0',
        borderLeftWidth: index === 0 ? 1 : 0,
        borderLeftColor: '#e0e0e0',
        borderTopLeftRadius: index === 0 ? 24 : 0,
        transform: [{ translateX: 0 }],
        zIndex: 1,
        elevation: 0,
        opacity: 1,
      };
    }
    return {
      width: FIELD_WIDTH,
      backgroundColor: active ? '#E3F2FD' : 'transparent',
      borderTopWidth: 1,
      borderTopColor: '#e0e0e0',
      borderRightWidth: 1,
      borderRightColor: active ? '#007AFF' : '#e0e0e0',
      borderBottomWidth: 1,
      borderBottomColor: active ? '#007AFF' : '#e0e0e0',
      borderLeftWidth: index === 0 ? 1 : 0,
      borderLeftColor: active ? '#007AFF' : '#e0e0e0',
      borderTopLeftRadius: index === 0 ? 24 : 0,
      transform: [{ translateX: tx }],
      zIndex: active ? 100 : 1,
      elevation: active ? 8 : 0,
      opacity: withTiming(active ? 0.9 : 1, { duration: 100 }),
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={animatedStyle}>
        <View style={fieldStyles.row}>
          <Ionicons name="reorder-two" size={16} color="#ccc" />
          <TouchableOpacity
            style={fieldStyles.content}
            onPress={() => onPress(field)}
            activeOpacity={0.7}
          >
            <Ionicons name={iconName as any} size={16} color={iconColor} />
            <Text style={fieldStyles.name} numberOfLines={1}>{field.name}</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </GestureDetector>
  );
};

const fieldStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    paddingLeft: 6,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingRight: 12,
  },
  name: {
    fontSize: 15,
    color: '#333',
  },
});

// 主组件
export const DraggableGridHeader: React.FC<Props> = ({ visibleFields, onDragStateChange, headerScrollRef, contentScrollRef, savedScrollX }) => {
  const toggleFieldVisibility = useGridStore((s) => s.toggleFieldVisibility);
  const deleteField = useGridStore((s) => s.deleteField);
  const createField = useGridStore((s) => s.createField);
  const updateField = useGridStore((s) => s.updateField);
  const reorderField = useGridStore((s) => s.reorderField);

  const [selectedField, setSelectedField] = useState<Field | null>(null);
  const [showQuickEdit, setShowQuickEdit] = useState(false);
  const [showFieldTypeGrid, setShowFieldTypeGrid] = useState(false);
  const [insertDirection, setInsertDirection] = useState<'left' | 'right'>('right');
  const gridId = useGridStore((s) => s.currentGridId);

  // 水平 ScrollView 的手势引用，用于 blocksExternalGesture
  const horizontalScrollGesture = Gesture.Native();

  const handleFieldPress = useCallback((field: Field) => {
    setSelectedField(field);
    setShowQuickEdit(true);
  }, []);

  const handleHideField = useCallback(() => {
    if (selectedField) toggleFieldVisibility(selectedField.id);
  }, [selectedField, toggleFieldVisibility]);

  const handleCloseQuickEdit = useCallback(() => setShowQuickEdit(false), []);

  const handleRename = useCallback((name: string) => {
    if (selectedField) updateField(selectedField.id, { name });
  }, [selectedField, updateField]);

  const handleDeleteField = useCallback(() => {
    if (!selectedField || selectedField.isPrimary) return;
    Alert.alert(
      '删除字段',
      `确定要删除"${selectedField.name}"吗？该列所有数据将被删除。`,
      [
        { text: '取消', style: 'cancel' },
        { text: '删除', style: 'destructive', onPress: () => deleteField(selectedField.id) },
      ]
    );
  }, [selectedField, deleteField]);

  const handleEditProperty = useCallback(() => {
    if (!selectedField) return;
    setShowQuickEdit(false);
    router.push({
      pathname: '/grid/[id]/edit-property',
      params: { id: gridId || '', fieldId: selectedField.id },
    });
  }, [selectedField, gridId]);

  const handleInsertLeft = useCallback(() => {
    if (!selectedField) return;
    setShowQuickEdit(false);
    setInsertDirection('left');
    setShowFieldTypeGrid(true);
  }, [selectedField]);

  const handleInsertRight = useCallback(() => {
    if (!selectedField) return;
    setShowQuickEdit(false);
    setInsertDirection('right');
    setShowFieldTypeGrid(true);
  }, [selectedField]);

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

  const handleCreateFieldFromButton = useCallback(() => {
    setSelectedField(null);
    setInsertDirection('right');
    setShowFieldTypeGrid(true);
  }, []);

  return (
    <GestureDetector gesture={horizontalScrollGesture}>
      <View className="flex-row items-center">
        <View style={{ width: GridSize.horizontalHeaderPadding }} />

        {visibleFields.map((field, index) => (
          field.isPrimary ? (
            // 主字段不可拖拽，渲染静态按钮
            <TouchableOpacity
              key={field.id}
              style={{
                width: FIELD_WIDTH,
                borderTopWidth: 1,
                borderTopColor: '#e0e0e0',
                borderRightWidth: 1,
                borderRightColor: '#e0e0e0',
                borderBottomWidth: 1,
                borderBottomColor: '#e0e0e0',
                borderLeftWidth: 1,
                borderLeftColor: '#e0e0e0',
                borderTopLeftRadius: 24,
                backgroundColor: 'transparent',
              }}
              onPress={() => handleFieldPress(field)}
              activeOpacity={0.7}
            >
              <View style={fieldStyles.row}>
                <Ionicons name={getFieldIcon(field.type) as any} size={16} color={getFieldColor(field.type)} />
                <View style={fieldStyles.content}>
                  <Text style={fieldStyles.name} numberOfLines={1}>{field.name}</Text>
                </View>
              </View>
            </TouchableOpacity>
          ) : (
            <DraggableFieldButton
              key={field.id}
              field={field}
              index={index}
              totalCount={visibleFields.length}
              minTargetIndex={1}
              visibleFields={visibleFields}
              horizontalGesture={horizontalScrollGesture}
              onPress={handleFieldPress}
              onReorder={reorderField}
              onDragStateChange={onDragStateChange}
              headerScrollRef={headerScrollRef}
              contentScrollRef={contentScrollRef}
              savedScrollX={savedScrollX}
            />
          )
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
            <Text className="text-[15px] text-[#667085]" numberOfLines={1}>新建属性</Text>
          </View>
        </TouchableOpacity>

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
            onChangeType={(type) => {
              updateField(selectedField.id, { type });
              setShowQuickEdit(false);
            }}
          />
        )}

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
    </GestureDetector>
  );
};
