// Grid 工具栏 - 对应 AppFlowy 的 MobileDatabaseControls
// 按钮：排序、过滤、属性（字段管理）、更多
import React from 'react';
import { View, StyleSheet, TouchableOpacity, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  onFilterPress?: () => void;
  onSortPress?: () => void;
  onPropertiesPress?: () => void;
  onMorePress?: () => void;
  onExcelPress?: () => void;
  filterCount?: number;
  sortCount?: number;
}

export const GridToolbar: React.FC<Props> = ({
  onFilterPress,
  onSortPress,
  onPropertiesPress,
  onMorePress,
  onExcelPress,
  filterCount = 0,
  sortCount = 0,
}) => {
  return (
    <View style={styles.container}>
      {/* 排序按钮 */}
      <ToolbarButton
        icon="swap-vertical-outline"
        onPress={onSortPress}
        badge={sortCount}
      />

      {/* 过滤按钮 */}
      <ToolbarButton
        icon="funnel-outline"
        onPress={onFilterPress}
        badge={filterCount}
      />

      {/* 属性/字段管理按钮 - 对应 AppFlowy m_field_hide_s */}
      <ToolbarButton
        icon="eye-off-outline"
        onPress={onPropertiesPress}
      />

      {/* Excel 导入导出（自定义功能） */}
      {onExcelPress && (
        <ToolbarButton
          icon="document-text-outline"
          onPress={onExcelPress}
        />
      )}

      {/* 更多按钮 - 对应 AppFlowy m_app_bar_more_s */}
      <ToolbarButton
        icon="ellipsis-horizontal"
        onPress={onMorePress}
      />
    </View>
  );
};

// 工具栏按钮组件
interface ToolbarButtonProps {
  icon: any;
  onPress?: () => void;
  badge?: number;
}

const ToolbarButton: React.FC<ToolbarButtonProps> = ({
  icon,
  onPress,
  badge = 0,
}) => {
  return (
    <TouchableOpacity
      style={styles.button}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <Ionicons name={icon} size={20} color="#666" />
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
