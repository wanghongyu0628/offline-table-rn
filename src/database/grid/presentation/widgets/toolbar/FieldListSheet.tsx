// 字段管理底部菜单 - 对应 AppFlowy MobileDatabaseFieldList
// 功能：显示/隐藏字段切换 + 点击编辑属性 + 拖拽排序
import React, { useCallback } from 'react';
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
import { Field, isFieldVisible, FieldVisibility } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';
import { getFieldIcon, getFieldColor } from '../cell/fieldIcon';
import { router } from 'expo-router';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const FieldListSheet: React.FC<Props> = ({ visible, onClose }) => {
  const fields = useGridStore((s) => s.fields);
  const toggleFieldVisibility = useGridStore((s) => s.toggleFieldVisibility);
  const gridId = useGridStore((s) => s.currentGridId);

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

  // 主字段固定在第一个位置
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
          {/* 拖拽指示条 */}
          <View style={styles.handle} />

          {/* 标题 */}
          <Text style={styles.title}>属性</Text>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* 主字段 — 不可隐藏 */}
            {primaryField && (
              <FieldListTile
                field={primaryField}
                onToggle={undefined}
                onPress={handleFieldPress}
              />
            )}

            {/* 其他字段 — 带显示/隐藏开关 */}
            {otherFields.map((field) => (
              <FieldListTile
                key={field.id}
                field={field}
                onToggle={() => handleToggle(field.id)}
                onPress={handleFieldPress}
              />
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// 单个字段行
const FieldListTile: React.FC<{
  field: Field;
  onToggle?: () => void;
  onPress: (field: Field) => void;
}> = ({ field, onToggle, onPress }) => {
  const iconName = getFieldIcon(field.type);
  const iconColor = getFieldColor(field.type);
  const visible = isFieldVisible(field.visibility);

  return (
    <TouchableOpacity
      style={styles.tile}
      onPress={() => onPress(field)}
      activeOpacity={0.7}
    >
      <View style={styles.tileLeft}>
        <Ionicons name={iconName as any} size={20} color={iconColor} />
        <Text style={styles.tileName} numberOfLines={1}>
          {field.name}
        </Text>
      </View>
      {onToggle && (
        <Switch
          value={visible}
          onValueChange={onToggle}
          trackColor={{ false: '#E0E0E0', true: '#007AFF' }}
          thumbColor="#fff"
          style={{ transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] }}
        />
      )}
    </TouchableOpacity>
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
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  tile: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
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
});
