// 可拖拽行列表
// 对应 AppFlowy ReorderableListView 风格：长按整行拖拽
// 使用 activateAfterLongPress + blocksExternalGesture
import React from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import {
  GestureDetector,
  Gesture,
} from 'react-native-gesture-handler';
import { Row, Field, FieldType } from '@/types/database';
import { MobileGridRow } from './MobileGridRow';
import { GridSize } from '@/database/grid/layout/sizes';

const ROW_HEIGHT = GridSize.rowHeight;
// 拖拽手柄宽度 = horizontalHeaderPadding，保持与表头对齐
const DRAG_HANDLE_WIDTH = GridSize.horizontalHeaderPadding;

interface Props {
  rows: Row[];
  fields: Field[];
  onRowPress: (rowId: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onCellPress?: (rowId: string, fieldId: string, fieldType: FieldType) => void;
  disabled?: boolean;
  verticalScrollGesture?: any;
}

export const DraggableRowList: React.FC<Props> = ({
  rows,
  fields,
  onRowPress,
  onReorder,
  onCellPress,
  disabled = false,
  verticalScrollGesture,
}) => {
  if (disabled || rows.length === 0) {
    return (
      <>
        {rows.map((row) => (
          <MobileGridRow
            key={row.id}
            rowId={row.id}
            fields={fields}
            onRowPress={onRowPress}
            onCellPress={onCellPress}
          />
        ))}
      </>
    );
  }

  return (
    <View style={{ height: rows.length * ROW_HEIGHT }}>
      {rows.map((row, index) => (
        <DraggableRow
          key={row.id}
          row={row}
          index={index}
          totalCount={rows.length}
          fields={fields}
          onRowPress={onRowPress}
          onReorder={onReorder}
          onCellPress={onCellPress}
          scrollGesture={verticalScrollGesture}
        />
      ))}
    </View>
  );
};

interface DraggableRowProps {
  row: Row;
  index: number;
  fields: Field[];
  totalCount: number;
  onRowPress: (rowId: string) => void;
  onReorder: (fromIndex: number, toIndex: number) => void;
  onCellPress?: (rowId: string, fieldId: string, fieldType: FieldType) => void;
  scrollGesture?: any;
}

const DraggableRow: React.FC<DraggableRowProps> = ({
  row,
  index,
  fields,
  totalCount,
  onRowPress,
  onReorder,
  onCellPress,
  scrollGesture,
}) => {
  const isActive = useSharedValue(false);
  const top = useSharedValue(index * ROW_HEIGHT);
  const currentIndex = useSharedValue(index);

  currentIndex.value = index;
  if (!isActive.value) {
    top.value = index * ROW_HEIGHT;
  }

  const pan = Gesture.Pan()
    .activateAfterLongPress(300)
    // 拖拽激活时阻止父级纵向 ScrollView 滚动
    .blocksExternalGesture(scrollGesture)
    .onStart(() => {
      isActive.value = true;
    })
    .onUpdate((event) => {
      top.value = currentIndex.value * ROW_HEIGHT + event.translationY;
    })
    .onEnd(() => {
      const targetIndex = Math.max(
        0,
        Math.min(totalCount - 1, Math.round(top.value / ROW_HEIGHT))
      );

      if (targetIndex !== currentIndex.value) {
        runOnJS(onReorder)(currentIndex.value, targetIndex);
      }

      isActive.value = false;
      top.value = targetIndex * ROW_HEIGHT;
      currentIndex.value = targetIndex;
    })
    .onFinalize(() => {
      isActive.value = false;
    });

  const animatedStyle = useAnimatedStyle(() => {
    const active = isActive.value;
    if (!active && top.value === index * ROW_HEIGHT) {
      return {
        position: 'absolute',
        top: index * ROW_HEIGHT,
        left: 0,
        right: 0,
        height: ROW_HEIGHT,
        zIndex: 1,
        opacity: 1,
        elevation: 0,
        shadowOpacity: 0,
        backgroundColor: '#fff',
      };
    }
    return {
      position: 'absolute',
      top: top.value,
      left: 0,
      right: 0,
      height: ROW_HEIGHT,
      zIndex: active ? 100 : 1,
      opacity: withTiming(active ? 0.85 : 1, { duration: 100 }),
      elevation: active ? 8 : 0,
      shadowColor: '#000',
      shadowOffset: { width: 0, height: active ? 4 : 0 },
      shadowOpacity: withTiming(active ? 0.2 : 0, { duration: 100 }),
      shadowRadius: active ? 8 : 0,
      backgroundColor: active ? '#f0f4ff' : '#fff',
    };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={animatedStyle}>
        <View style={styles.rowContainer}>
          {/* 拖拽手柄 — 宽度 = horizontalHeaderPadding，与表头左侧 padding 对齐 */}
          <View style={styles.dragHandle}>
            <View style={styles.dots}>
              <View style={[styles.dot, { marginBottom: 2 }]} />
              <View style={[styles.dot, { marginBottom: 2 }]} />
              <View style={styles.dot} />
            </View>
          </View>
          <View style={styles.rowContent}>
            {/* 无左侧 padding — 已由拖拽手柄占位 */}
            <MobileGridRow
              rowId={row.id}
              fields={fields}
              onRowPress={onRowPress}
              onCellPress={onCellPress}
              skipLeftPadding
            />
          </View>
        </View>
      </Animated.View>
    </GestureDetector>
  );
};

const styles = StyleSheet.create({
  rowContainer: {
    flexDirection: 'row',
    alignItems: 'stretch',
    height: ROW_HEIGHT,
  },
  dragHandle: {
    width: DRAG_HANDLE_WIDTH,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fafafa',
  },
  dots: {
    alignItems: 'center',
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#ccc',
  },
  rowContent: {
    flex: 1,
  },
});
