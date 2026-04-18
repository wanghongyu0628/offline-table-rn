// 字段管理底部菜单 - 对应 AppFlowy MobileDatabaseFieldList
// 使用 ReorderableListView 风格：整个列表项长按拖拽排序
// 关键 API: Gesture.Pan().activateAfterLongPress() + blocksExternalGesture
import React, { useCallback, useState, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  Switch,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
  useAnimatedScrollHandler,
} from 'react-native-reanimated';
import {
  GestureDetector,
  Gesture,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';
import { Field, isFieldVisible, FieldType } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';
import { getFieldIcon, getFieldColor } from '../cell/fieldIcon';
import { FieldTypeGrid } from '../../detail/FieldTypeGrid';
import { router } from 'expo-router';

const ROW_HEIGHT = 52;

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const FieldListSheet: React.FC<Props> = ({ visible, onClose }) => {
  const fields = useGridStore((s) => s.fields);
  const toggleFieldVisibility = useGridStore((s) => s.toggleFieldVisibility);
  const reorderField = useGridStore((s) => s.reorderField);
  const gridId = useGridStore((s) => s.currentGridId);

  const [showFieldTypeGrid, setShowFieldTypeGrid] = useState(false);
  const scrollViewRef = useRef<ScrollView>(null);
  // 用 Gesture.Native() 让 ScrollView 参与手势系统
  const nativeGesture = Gesture.Native();

  const handleToggle = useCallback((fieldId: string) => {
    toggleFieldVisibility(fieldId);
  }, [toggleFieldVisibility]);

  const handleFieldPress = useCallback((field: Field) => {
    onClose();
    router.push({
      pathname: '/grid/[id]/edit-property',
      params: { id: gridId || '', fieldId: field.id },
    });
  }, [gridId, onClose]);

  const handleReorder = useCallback((fieldId: string, targetFieldId: string) => {
    reorderField(fieldId, targetFieldId);
  }, [reorderField]);

  const handleFieldTypeSelect = useCallback((type: FieldType) => {
    setShowFieldTypeGrid(false);
    onClose();
    router.push({
      pathname: '/grid/[id]/new-property',
      params: { id: gridId || '', fieldTypeId: String(type) },
    });
  }, [gridId, onClose]);

  const primaryField = fields.find((f) => f.isPrimary);
  const otherFields = fields.filter((f) => !f.isPrimary);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />
        <View style={styles.content}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text style={styles.title}>属性</Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          <GestureHandlerRootView style={styles.listContainer}>
            <GestureDetector gesture={nativeGesture}>
              <ScrollView ref={scrollViewRef} showsVerticalScrollIndicator={false}>
                {/* 主字段 — 不可拖拽 */}
                {primaryField && (
                  <StaticTile
                    field={primaryField}
                    onToggle={undefined}
                    onPress={handleFieldPress}
                  />
                )}

                {/* 其他字段 — 可长按拖拽排序 */}
                {otherFields.map((field, index) => {
                  const storeIndex = index + (primaryField ? 1 : 0);
                  return (
                    <DraggableTile
                      key={field.id}
                      field={field}
                      storeIndex={storeIndex}
                      totalCount={fields.length}
                      scrollGesture={nativeGesture}
                      onToggle={() => handleToggle(field.id)}
                      onPress={handleFieldPress}
                      onReorder={handleReorder}
                      allFields={fields}
                    />
                  );
                })}

                {/* 新建属性 */}
                <TouchableOpacity
                  style={styles.addPropertyBtn}
                  onPress={() => setShowFieldTypeGrid(true)}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add-circle-outline" size={22} color="#007AFF" />
                  <Text style={styles.addPropertyText}>新建属性</Text>
                </TouchableOpacity>
              </ScrollView>
            </GestureDetector>
          </GestureHandlerRootView>
        </View>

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
    </Modal>
  );
};

// 静态行（主字段，不可拖拽）
const StaticTile: React.FC<{
  field: Field;
  onToggle?: () => void;
  onPress: (field: Field) => void;
}> = ({ field, onToggle, onPress }) => {
  const iconName = getFieldIcon(field.type);
  const iconColor = getFieldColor(field.type);
  const visible = isFieldVisible(field.visibility);

  return (
    <View style={styles.tile}>
      <TouchableOpacity style={styles.tileLeft} onPress={() => onPress(field)} activeOpacity={0.7}>
        <Ionicons name={iconName as any} size={20} color={iconColor} />
        <Text style={styles.tileName} numberOfLines={1}>{field.name}</Text>
      </TouchableOpacity>
      {onToggle && (
        <Switch
          value={visible}
          onValueChange={onToggle}
          trackColor={{ false: '#E0E0E0', true: '#007AFF' }}
          thumbColor="#fff"
          style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
        />
      )}
    </View>
  );
};

// 可拖拽行 — activateAfterLongPress + blocksExternalGesture
const DraggableTile: React.FC<{
  field: Field;
  storeIndex: number;
  totalCount: number;
  scrollGesture: any;
  onToggle: () => void;
  onPress: (field: Field) => void;
  onReorder: (fieldId: string, targetFieldId: string) => void;
  allFields: Field[];
}> = ({ field, storeIndex, totalCount, scrollGesture, onToggle, onPress, onReorder, allFields }) => {
  const isActive = useSharedValue(false);
  const translateY = useSharedValue(0);
  const currentStoreIndex = useSharedValue(storeIndex);

  currentStoreIndex.value = storeIndex;

  const pan = Gesture.Pan()
    .activateAfterLongPress(300)
    // 拖拽激活时，阻止父 ScrollView 滚动
    .blocksExternalGesture(scrollGesture)
    .onStart(() => {
      isActive.value = true;
    })
    .onUpdate((event) => {
      translateY.value = event.translationY;
    })
    .onEnd(() => {
      const offset = Math.round(translateY.value / ROW_HEIGHT);
      const targetStoreIndex = Math.max(
        0,
        Math.min(totalCount - 1, currentStoreIndex.value + offset)
      );

      if (targetStoreIndex !== currentStoreIndex.value) {
        const targetField = allFields[targetStoreIndex];
        if (targetField) {
          runOnJS(onReorder)(field.id, targetField.id);
        }
      }

      isActive.value = false;
      translateY.value = 0;
    })
    .onFinalize(() => {
      isActive.value = false;
      translateY.value = 0;
    });

  const animatedStyle = useAnimatedStyle(() => {
    const active = isActive.value;
    return {
      transform: [{ translateY: translateY.value }],
      zIndex: active ? 100 : 1,
      elevation: active ? 8 : 0,
      backgroundColor: active ? '#E3F2FD' : '#fff',
      opacity: withTiming(active ? 0.9 : 1, { duration: 100 }),
      shadowColor: '#000',
      shadowOffset: { width: 0, height: active ? 4 : 0 },
      shadowOpacity: withTiming(active ? 0.15 : 0, { duration: 100 }),
      shadowRadius: active ? 8 : 0,
    };
  });

  const iconName = getFieldIcon(field.type);
  const iconColor = getFieldColor(field.type);
  const visible = isFieldVisible(field.visibility);

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={animatedStyle}>
        <View style={styles.tile}>
          {/* 拖拽指示器 */}
          <View style={styles.dragIndicator}>
            <Ionicons name="reorder-two" size={22} color="#ccc" />
          </View>

          {/* 字段内容 — 点击跳转编辑 */}
          <TouchableOpacity style={styles.tileLeft} onPress={() => onPress(field)} activeOpacity={0.7}>
            <Ionicons name={iconName as any} size={20} color={iconColor} />
            <Text style={styles.tileName} numberOfLines={1}>{field.name}</Text>
          </TouchableOpacity>

          {/* 显示/隐藏开关 */}
          <Switch
            value={visible}
            onValueChange={onToggle}
            trackColor={{ false: '#E0E0E0', true: '#007AFF' }}
            thumbColor="#fff"
            style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
          />
        </View>
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  content: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 34,
    maxHeight: '70%',
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: '#c0c0c0',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  listContainer: {
    maxHeight: 400,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    height: ROW_HEIGHT,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  dragIndicator: {
    width: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tileLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  tileName: {
    fontSize: 15,
    color: '#333',
  },
  addPropertyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    marginHorizontal: 20,
    marginTop: 12,
    gap: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
    borderRadius: 10,
  },
  addPropertyText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#007AFF',
  },
});
