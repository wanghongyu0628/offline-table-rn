// 移动端字段操作菜单 - 对应 AppFlowy 的 mobile_field_bottom_sheets.dart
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

interface FieldTypeOption {
  type: FieldType;
  name: string;
  icon: any;
  backgroundColor: string;
  backgroundColorDark: string;
}

// 移动端支持的字段类型 - 对应 mobileSupportedFieldTypes
const MOBILE_SUPPORTED_FIELD_TYPES: FieldTypeOption[] = [
  {
    type: FieldType.RichText,
    name: '文本',
    icon: 'text-outline',
    backgroundColor: '#E3F2FD',
    backgroundColorDark: '#1565C0',
  },
  {
    type: FieldType.Number,
    name: '数字',
    icon: 'number-outline',
    backgroundColor: '#F3E5F5',
    backgroundColorDark: '#7B1FA2',
  },
  {
    type: FieldType.SingleSelect,
    name: '单选',
    icon: 'list-outline',
    backgroundColor: '#E8F5E9',
    backgroundColorDark: '#388E3C',
  },
  {
    type: FieldType.MultiSelect,
    name: '多选',
    icon: 'list-outline',
    backgroundColor: '#E8F5E9',
    backgroundColorDark: '#388E3C',
  },
  {
    type: FieldType.DateTime,
    name: '日期',
    icon: 'calendar-outline',
    backgroundColor: '#FFF3E0',
    backgroundColorDark: '#F57C00',
  },
  {
    type: FieldType.Checkbox,
    name: '复选框',
    icon: 'square-outline',
    backgroundColor: '#FFEBEE',
    backgroundColorDark: '#D32F2F',
  },
  {
    type: FieldType.URL,
    name: 'URL',
    icon: 'link-outline',
    backgroundColor: '#E0F7FA',
    backgroundColorDark: '#0097A7',
  },
  {
    type: FieldType.Checklist,
    name: '检查清单',
    icon: 'checkbox-outline',
    backgroundColor: '#F1F8E9',
    backgroundColorDark: '#689F38',
  },
];

interface Props {
  visible: boolean;
  onClose: () => void;
  title: string;
  onSelectFieldType: (type: FieldType) => void;
}

// 字段类型选择网格 - 对应 showFieldTypeGridBottomSheet
export const FieldTypeGridBottomSheet: React.FC<Props> = ({
  visible,
  onClose,
  title,
  onSelectFieldType,
}) => {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <View />
        </TouchableOpacity>

        <View style={styles.bottomSheet}>
          {/* 顶部拖拽手柄 */}
          <View style={styles.dragHandle} />

          {/* 标题栏 */}
          <View style={styles.header}>
            <Text style={styles.title}>{title}</Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* 字段类型网格 */}
          <ScrollView
            style={styles.content}
            contentContainerStyle={styles.gridContent}
          >
            {MOBILE_SUPPORTED_FIELD_TYPES.map((fieldType) => (
              <TouchableOpacity
                key={fieldType.type}
                style={styles.gridItem}
                onPress={() => {
                  onSelectFieldType(fieldType.type);
                  onClose();
                }}
              >
                <View
                  style={[
                    styles.iconContainer,
                    { backgroundColor: fieldType.backgroundColor },
                  ]}
                >
                  <Ionicons
                    name={fieldType.icon}
                    size={28}
                    color={fieldType.backgroundColorDark}
                  />
                </View>
                <Text style={styles.gridItemText}>{fieldType.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

// 字段操作菜单 - 对应 showQuickEditField
interface FieldActionMenuProps {
  visible: boolean;
  onClose: () => void;
  fieldName: string;
  onEdit: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onHide: () => void;
}

export const FieldActionMenu: React.FC<FieldActionMenuProps> = ({
  visible,
  onClose,
  fieldName,
  onEdit,
  onDelete,
  onDuplicate,
  onHide,
}) => {
  const actions = [
    { icon: 'create-outline', name: '编辑属性', onPress: onEdit },
    { icon: 'copy-outline', name: '复制', onPress: onDuplicate },
    { icon: 'eye-off-outline', name: '隐藏', onPress: onHide },
    { icon: 'trash-outline', name: '删除', onPress: onDelete },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalContainer}>
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={onClose}
        >
          <View />
        </TouchableOpacity>

        <View style={styles.actionMenu}>
          {/* 顶部拖拽手柄 */}
          <View style={styles.dragHandle} />

          {/* 字段名称 */}
          <View style={styles.fieldNameHeader}>
            <Text style={styles.fieldName}>{fieldName}</Text>
          </View>

          {/* 操作列表 */}
          {actions.map((action, index) => (
            <TouchableOpacity
              key={index}
              style={styles.actionItem}
              onPress={() => {
                action.onPress();
                onClose();
              }}
            >
              <Ionicons name={action.icon as any} size={24} color="#333" />
              <Text style={styles.actionItemText}>{action.name}</Text>
            </TouchableOpacity>
          ))}

          {/* 取消按钮 */}
          <TouchableOpacity style={styles.cancelButton} onPress={onClose}>
            <Text style={styles.cancelButtonText}>取消</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  modalOverlay: {
    flex: 1,
  },
  bottomSheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 34,
  },
  dragHandle: {
    width: 36,
    height: 4,
    backgroundColor: '#c0c0c0',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 8,
    marginBottom: 16,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    maxHeight: 400,
  },
  gridContent: {
    padding: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  gridItem: {
    width: '47%',
    aspectRatio: 1,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
  },
  gridItemText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#333',
    textAlign: 'center',
  },
  actionMenu: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingBottom: 8,
  },
  fieldNameHeader: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  fieldName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    textAlign: 'center',
  },
  actionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  actionItemText: {
    fontSize: 16,
    color: '#333',
    flex: 1,
  },
  cancelButton: {
    margin: 16,
    marginTop: 8,
    paddingVertical: 14,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
});
