// Grid 工具栏 - 对应 AppFlowy 的 grid_setting_bar.dart
import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { GridSize } from '@/database/grid/layout/sizes';

interface Props {
  onFilterPress?: () => void;
  onSortPress?: () => void;
  onViewPress?: () => void;
  onSettingPress?: () => void;
  onExcelPress?: () => void;
  filterCount?: number;
  sortCount?: number;
}

export const GridToolbar: React.FC<Props> = ({
  onFilterPress,
  onSortPress,
  onViewPress,
  onSettingPress,
  onExcelPress,
  filterCount = 0,
  sortCount = 0,
}) => {
  return (
    <View style={styles.container}>
      {/* 过滤按钮 */}
      <ToolbarButton
        icon="funnel-outline"
        onPress={onFilterPress}
        badge={filterCount}
        testID="filter-button"
      />

      {/* 排序按钮 */}
      <ToolbarButton
        icon="swap-vertical-outline"
        onPress={onSortPress}
        badge={sortCount}
        testID="sort-button"
      />

      {/* 视图按钮 */}
      {onViewPress && (
        <ToolbarButton
          icon="eye-outline"
          onPress={onViewPress}
          testID="view-button"
        />
      )}

      {/* Excel 导入导出按钮 */}
      {onExcelPress && (
        <ToolbarButton
          icon="document-text-outline"
          onPress={onExcelPress}
          testID="excel-button"
        />
      )}

      {/* 设置按钮 */}
      {onSettingPress && (
        <ToolbarButton
          icon="settings-outline"
          onPress={onSettingPress}
          testID="setting-button"
        />
      )}
    </View>
  );
};

// 工具栏按钮组件
interface ToolbarButtonProps {
  icon: any;
  onPress?: () => void;
  badge?: number;
  testID?: string;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({
  icon,
  onPress,
  badge = 0,
  testID,
}) => {
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      activeOpacity={0.7}
      testID={testID}
    >
      <Ionicons name={icon} size={20} color="#666" />

      {/* 徽章 */}
      {badge > 0 && (
        <View style={styles.badge}>
          <View style={styles.badgeInner}>
            <Text style={styles.badgeText}>{badge}</Text>
          </View>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  button: {
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeInner: {
    backgroundColor: '#FF3B30',
    borderRadius: 8,
    paddingHorizontal: 4,
    paddingVertical: 1,
    minWidth: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  badgeText: {
    fontSize: 10,
    color: '#fff',
    fontWeight: '600',
    minWidth: 12,
    textAlign: 'center',
  },
});
