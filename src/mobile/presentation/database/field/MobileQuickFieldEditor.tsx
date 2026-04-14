// 字段快速编辑菜单 - 对应 AppFlowy 的 mobile_quick_field_editor.dart
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType, isFieldVisible } from '@/types/database';
import { FieldTypeGrid } from '@/database/grid/presentation/detail/FieldTypeGrid';

interface Props {
  visible: boolean;
  field: Field;
  onClose: () => void;
  onEditProperty: () => void;
  onHideField: () => void;
  onInsertLeft: () => void;
  onInsertRight: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRename?: (name: string) => void;
  onChangeType?: (newType: FieldType) => void;
}

export const MobileQuickFieldEditor: React.FC<Props> = ({
  visible,
  field,
  onClose,
  onEditProperty,
  onHideField,
  onInsertLeft,
  onInsertRight,
  onDuplicate,
  onDelete,
  onRename,
  onChangeType,
}) => {
  const [fieldName, setFieldName] = useState(field.name);
  const [showTypeGrid, setShowTypeGrid] = useState(false);

  const getFieldTypeIcon = (type: FieldType): string => {
    const iconMap: Record<number, string> = {
      0: 'text-outline',
      1: 'number-outline',
      2: 'calendar-outline',
      3: 'list-outline',
      4: 'list-outline',
      5: 'square-outline',
      6: 'link-outline',
      7: 'mail-outline',
      8: 'call-outline',
      9: 'image-outline',
      10: 'checkbox-outline',
      11: 'time-outline',
      12: 'time-outline',
      13: 'image-outline',
      14: 'time-outline',
      15: 'time-outline',
    };
    return iconMap[type] || 'text-outline';
  };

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
          {/* 字段名输入框 */}
          <View style={styles.fieldNameContainer}>
            <TouchableOpacity
              style={styles.fieldIcon}
              onPress={() => setShowTypeGrid(true)}
              disabled={field.isPrimary}
            >
              <Ionicons
                name={getFieldTypeIcon(field.type) as any}
                size={18}
                color="#666"
              />
              {!field.isPrimary && (
                <View style={styles.typeChangeIndicator}>
                  <Ionicons name="swap-horizontal" size={10} color="#007AFF" />
                </View>
              )}
            </TouchableOpacity>
            <TextInput
              style={styles.fieldNameInput}
              value={fieldName}
              onChangeText={setFieldName}
              onEndEditing={() => {
                if (onRename && fieldName.trim() && fieldName !== field.name) {
                  onRename(fieldName.trim());
                }
              }}
              placeholder="字段名称"
              placeholderTextColor="#999"
            />
          </View>

          <View style={styles.divider} />

          {/* 编辑属性 */}
          <MenuItem
            icon="create-outline"
            title="编辑属性"
            onPress={() => {
              onClose();
              onEditProperty();
            }}
          />

          {/* 隐藏/显示字段（非主字段） */}
          {!field.isPrimary && (
            <MenuItem
              icon="eye-outline"
              title={isFieldVisible(field.visibility) ? '隐藏字段' : '显示字段'}
              onPress={() => {
                onClose();
                onHideField();
              }}
              showTopBorder={false}
            />
          )}

          {/* 左侧插入（非主字段） */}
          {!field.isPrimary && (
            <MenuItem
              icon="arrow-back-outline"
              title="左侧插入"
              onPress={() => {
                onClose();
                onInsertLeft();
              }}
              showTopBorder={false}
            />
          )}

          {/* 右侧插入 */}
          <MenuItem
            icon="arrow-forward-outline"
            title="右侧插入"
            onPress={() => {
              onClose();
              onInsertRight();
            }}
            showTopBorder={false}
          />

          {/* 复制（非主字段） */}
          {!field.isPrimary && (
            <MenuItem
              icon="copy-outline"
              title="复制"
              onPress={() => {
                onClose();
                onDuplicate();
              }}
              showTopBorder={false}
            />
          )}

          {/* 删除（非主字段，红色） */}
          {!field.isPrimary && (
            <MenuItem
              icon="trash-outline"
              title="删除"
              textColor="#FF3B30"
              iconColor="#FF3B30"
              onPress={() => {
                onClose();
                onDelete();
              }}
              showTopBorder={false}
            />
          )}
        </TouchableOpacity>
      </TouchableOpacity>

      {/* 字段类型选择 Modal */}
      <Modal
        visible={showTypeGrid}
        transparent
        animationType="fade"
        onRequestClose={() => setShowTypeGrid(false)}
      >
        <FieldTypeGrid
          onSelect={(type: FieldType) => {
            setShowTypeGrid(false);
            if (onChangeType) {
              onChangeType(type);
            }
          }}
          onClose={() => setShowTypeGrid(false)}
        />
      </Modal>
    </Modal>
  );
};

interface MenuItemProps {
  icon: string;
  title: string;
  textColor?: string;
  iconColor?: string;
  showTopBorder?: boolean;
  onPress: () => void;
}

const MenuItem: React.FC<MenuItemProps> = ({
  icon,
  title,
  textColor = '#333',
  iconColor = '#666',
  showTopBorder = true,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={[styles.menuItem, showTopBorder && styles.menuItemWithBorder]}
      onPress={onPress}
    >
      <Ionicons name={icon as any} size={24} color={iconColor} />
      <Text style={[styles.menuItemText, { color: textColor }]}>{title}</Text>
    </TouchableOpacity>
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
  },
  fieldNameContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    gap: 12,
  },
  fieldIcon: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative' as const,
  },
  typeChangeIndicator: {
    position: 'absolute' as const,
    bottom: -2,
    right: -4,
  },
  fieldNameInput: {
    flex: 1,
    fontSize: 17,
    color: '#333',
    paddingVertical: 0,
  },
  divider: {
    height: 20,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 16,
  },
  menuItemWithBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E0E0E0',
  },
  menuItemText: {
    fontSize: 15,
    fontWeight: '400',
  },
});
