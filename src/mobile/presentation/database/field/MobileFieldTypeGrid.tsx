// 字段类型选择器 - 对应 AppFlowy 的 showFieldTypeGridBottomSheet
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FieldType } from '@/types/database';

interface Props {
  visible: boolean;
  onClose: () => void;
  onSelectType: (type: FieldType) => void;
}

// 支持的字段类型
const SUPPORTED_FIELD_TYPES = [
  FieldType.RichText,
  FieldType.Number,
  FieldType.SingleSelect,
  FieldType.MultiSelect,
  FieldType.DateTime,
  FieldType.URL,
  FieldType.Checkbox,
  FieldType.Checklist,
  FieldType.LastEditedTime,
  FieldType.CreatedTime,
  FieldType.QRCode,
];

// 字段类型元数据
const FIELD_TYPE_META: Record<
  FieldType,
  { name: string; icon: any; color: string }
> = {
  [FieldType.RichText]: { name: '文本', icon: 'text-outline', color: '#6366F1' },
  [FieldType.Number]: { name: '数字', icon: 'number-outline', color: '#8B5CF6' },
  [FieldType.DateTime]: {
    name: '日期',
    icon: 'calendar-outline',
    color: '#EC4899',
  },
  [FieldType.SingleSelect]: {
    name: '单选',
    icon: 'radio-button-on-outline',
    color: '#F59E0B',
  },
  [FieldType.MultiSelect]: {
    name: '多选',
    icon: 'checkbox-outline',
    color: '#10B981',
  },
  [FieldType.Checkbox]: {
    name: '复选框',
    icon: 'square-outline',
    color: '#3B82F6',
  },
  [FieldType.URL]: { name: 'URL', icon: 'link-outline', color: '#06B6D4' },
  [FieldType.Email]: { name: '邮箱', icon: 'mail-outline', color: '#6366F1' },
  [FieldType.PhoneNumber]: {
    name: '电话',
    icon: 'call-outline',
    color: '#8B5CF6',
  },
  [FieldType.Checklist]: {
    name: '检查清单',
    icon: 'list-outline',
    color: '#F59E0B',
  },
  [FieldType.Relation]: { name: '关联', icon: 'people-outline', color: '#EC4899' },
  [FieldType.Summary]: {
    name: '汇总',
    icon: 'calculator-outline',
    color: '#10B981',
  },
  [FieldType.Time]: { name: '时间', icon: 'time-outline', color: '#3B82F6' },
  [FieldType.Media]: { name: 'File & Media', icon: 'image-outline', color: '#06B6D4' },
  [FieldType.LastEditedTime]: {
    name: '最后编辑时间',
    icon: 'time-outline',
    color: '#8B5CF6',
  },
  [FieldType.CreatedTime]: {
    name: '创建时间',
    icon: 'time-outline',
    color: '#EC4899',
  },
  [FieldType.QRCode]: {
    name: '二维码',
    icon: 'qr-code-outline',
    color: '#FF9800',
  },
};

export const MobileFieldTypeGrid: React.FC<Props> = ({
  visible,
  onClose,
  onSelectType,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          style={styles.content}
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
        >
          {/* 标题栏 */}
          <View style={styles.header}>
            <Text style={styles.title}>新建属性</Text>
          </View>

          {/* 类型网格 */}
          <ScrollView
            style={styles.gridContainer}
            contentContainerStyle={styles.gridContent}
          >
            {SUPPORTED_FIELD_TYPES.map((type) => {
              const meta = FIELD_TYPE_META[type];
              return (
                <TouchableOpacity
                  key={type}
                  style={styles.typeButton}
                  onPress={() => onSelectType(type)}
                >
                  <View
                    style={[styles.typeIcon, { backgroundColor: meta.color }]}
                  >
                    <Ionicons name={meta.icon} size={24} color="#fff" />
                  </View>
                  <Text style={styles.typeText}>{meta.name}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  content: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 34,
    maxHeight: '70%',
  },
  header: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#E0E0E0',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  gridContainer: {
    flex: 1,
  },
  gridContent: {
    padding: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  typeButton: {
    width: '48%',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 12,
    marginBottom: 12,
    backgroundColor: '#F5F5F5',
    borderRadius: 12,
  },
  typeIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  typeText: {
    fontSize: 14,
    color: '#333',
    fontWeight: '500',
  },
});
