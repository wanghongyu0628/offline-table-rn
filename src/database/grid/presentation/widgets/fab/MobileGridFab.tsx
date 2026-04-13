// 移动端Grid FAB按钮 - 100% 对应 AppFlowy 的 mobile_fab.dart
import React from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GridSize } from '@/database/grid/layout/sizes';

interface Props {
  onOpenFirstRow: () => void;
  onCreateRow: () => void;
}

export const MobileGridFab: React.FC<Props> = ({
  onOpenFirstRow,
  onCreateRow,
}) => {
  return (
    <View style={styles.container}>
      {/* 左侧：属性按钮 - 对应 mobile_fab.dart:13-28 */}
      <TouchableOpacity
        style={[styles.fab, styles.fabLeft]}
        onPress={onOpenFirstRow}
        activeOpacity={0.8}
      >
        <Ionicons name="list-outline" size={24} color="#007AFF" />
      </TouchableOpacity>

      {/* 右侧：新建按钮 - 对应 mobile_fab.dart:38-45 */}
      <TouchableOpacity
        style={[styles.fab, styles.fabRight]}
        onPress={onCreateRow}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={24} color="#fff" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    bottom: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'flex-end',
  },

  // FAB基础样式 - 对应 mobile_fab.dart 整体设计
  fab: {
    width: GridSize.fabDimension,
    height: GridSize.fabDimension,
    borderRadius: GridSize.fabBorderRadius,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 10,
    elevation: 8,
  },

  // 左侧按钮样式 - 对应 mobile_fab.dart:14-27
  fabLeft: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E5E5',
    marginRight: GridSize.fabSpacing,
  },

  // 右侧按钮样式 - 对应 mobile_fab.dart:39-44
  fabRight: {
    backgroundColor: '#007AFF',
  },
});
