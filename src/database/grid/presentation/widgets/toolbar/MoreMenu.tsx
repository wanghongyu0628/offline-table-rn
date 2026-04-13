// 页面更多操作菜单 - 对应 AppFlowy MobileViewPageMoreBottomSheet
// 功能：重命名、复制、删除
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  TextInput,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGridStore } from '@/store/useGridStore';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const MoreMenu: React.FC<Props> = ({ visible, onClose }) => {
  const currentGridId = useGridStore((s) => s.currentGridId);
  const viewName = useGridStore((s) => s.viewName);
  const renameGrid = useGridStore((s) => s.renameGrid);
  const deleteGrid = useGridStore((s) => s.deleteGrid);

  const [showRename, setShowRename] = useState(false);
  const [renameText, setRenameText] = useState('');

  const handleRename = useCallback(() => {
    setRenameText(viewName);
    setShowRename(true);
  }, [viewName]);

  const handleRenameSave = useCallback(() => {
    if (renameText.trim() && currentGridId) {
      renameGrid(currentGridId, renameText.trim());
    }
    setShowRename(false);
  }, [renameText, currentGridId, renameGrid]);

  const handleDelete = useCallback(() => {
    if (!currentGridId) return;
    Alert.alert(
      '删除表格',
      `确定要删除"${viewName}"吗？所有数据将被永久删除。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            deleteGrid(currentGridId);
            onClose();
          },
        },
      ]
    );
  }, [currentGridId, viewName, deleteGrid, onClose]);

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

          {/* 重命名 */}
          <MenuItem
            icon="create-outline"
            title="重命名"
            onPress={handleRename}
          />

          {/* 删除 */}
          <MenuItem
            icon="trash-outline"
            title="删除"
            textColor="#FF3B30"
            iconColor="#FF3B30"
            onPress={handleDelete}
            showTopBorder
          />
        </View>
      </View>

      {/* 重命名输入弹窗 */}
      <Modal
        visible={showRename}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRename(false)}
      >
        <View style={styles.renameOverlay}>
          <View style={styles.renameContent}>
            <Text style={styles.renameTitle}>重命名</Text>
            <TextInput
              style={styles.renameInput}
              value={renameText}
              onChangeText={setRenameText}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={handleRenameSave}
            />
            <View style={styles.renameButtons}>
              <TouchableOpacity
                onPress={() => setShowRename(false)}
                style={styles.renameBtn}
              >
                <Text style={styles.renameBtnCancel}>取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleRenameSave}
                style={styles.renameBtn}
              >
                <Text style={styles.renameBtnConfirm}>确认</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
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
  showTopBorder = false,
  onPress,
}) => (
  <TouchableOpacity
    style={[styles.menuItem, showTopBorder && styles.menuItemBorder]}
    onPress={onPress}
    activeOpacity={0.7}
  >
    <Ionicons name={icon as any} size={24} color={iconColor} />
    <Text style={[styles.menuItemText, { color: textColor }]}>{title}</Text>
  </TouchableOpacity>
);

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
  },
  handle: {
    width: 36,
    height: 4,
    backgroundColor: '#c0c0c0',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    gap: 16,
  },
  menuItemBorder: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#E0E0E0',
  },
  menuItemText: {
    fontSize: 15,
  },
  renameOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  renameContent: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 20,
    width: '80%',
    maxWidth: 360,
  },
  renameTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
    marginBottom: 16,
  },
  renameInput: {
    borderWidth: 1,
    borderColor: '#e0e0e0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: '#333',
    marginBottom: 16,
  },
  renameButtons: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
  },
  renameBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  renameBtnCancel: {
    fontSize: 16,
    color: '#666',
  },
  renameBtnConfirm: {
    fontSize: 16,
    color: '#007AFF',
    fontWeight: '600',
  },
});
