// Checklist 编辑器 - Bottom Sheet 形式
// 管理任务项：添加/删除/勾选/编辑文本
import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TextInput,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

interface Props {
  visible: boolean;
  value: any;
  onClose: () => void;
  onSave: (value: any) => void;
}

function parseItems(value: any): ChecklistItem[] {
  if (!value) return [];
  if (typeof value === 'string') {
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed?.items) ? parsed.items : [];
    } catch {
      return [];
    }
  }
  if (typeof value === 'object' && Array.isArray(value.items)) {
    return value.items;
  }
  return [];
}

export const ChecklistEditor: React.FC<Props> = ({
  visible,
  value,
  onClose,
  onSave,
}) => {
  const [items, setItems] = useState<ChecklistItem[]>(parseItems(value));
  const [newText, setNewText] = useState('');

  const toggleItem = (id: string) => {
    setItems((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, checked: !item.checked } : item
      )
    );
  };

  const updateItemText = (id: string, text: string) => {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, text } : item))
    );
  };

  const deleteItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const addItem = () => {
    if (!newText.trim()) return;
    setItems((prev) => [
      ...prev,
      { id: `cl_${Date.now()}`, text: newText.trim(), checked: false },
    ]);
    setNewText('');
  };

  const handleSave = () => {
    onSave({ items });
    onClose();
  };

  const checked = items.filter((i) => i.checked).length;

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
        <View style={styles.sheet}>
          <View style={styles.handle} />

          {/* 标题栏 */}
          <View style={styles.header}>
            <Text style={styles.title}>Checklist</Text>
            <Text style={styles.progress}>
              {items.length > 0 ? `${checked}/${items.length}` : ''}
            </Text>
            <TouchableOpacity onPress={onClose}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* 进度条 */}
          {items.length > 0 && (
            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    width: `${Math.round((checked / items.length) * 100)}%`,
                    backgroundColor: checked === items.length ? '#34C759' : '#007AFF',
                  },
                ]}
              />
            </View>
          )}

          {/* 任务列表 */}
          <FlatList
            data={items}
            keyExtractor={(item) => item.id}
            style={styles.list}
            renderItem={({ item }) => (
              <View style={styles.itemRow}>
                <TouchableOpacity
                  style={[styles.checkbox, item.checked && styles.checkboxChecked]}
                  onPress={() => toggleItem(item.id)}
                >
                  {item.checked && (
                    <Ionicons name="checkmark" size={16} color="#fff" />
                  )}
                </TouchableOpacity>
                <TextInput
                  style={[styles.itemText, item.checked && styles.itemTextChecked]}
                  value={item.text}
                  onChangeText={(text) => updateItemText(item.id, text)}
                  returnKeyType="done"
                />
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => deleteItem(item.id)}
                >
                  <Ionicons name="close-circle" size={20} color="#ccc" />
                </TouchableOpacity>
              </View>
            )}
          />

          {/* 添加新项 */}
          <View style={styles.addRow}>
            <Ionicons name="add-circle-outline" size={22} color="#007AFF" />
            <TextInput
              style={styles.addInput}
              value={newText}
              onChangeText={setNewText}
              placeholder="添加任务"
              placeholderTextColor="#bbb"
              returnKeyType="done"
              onSubmitEditing={addItem}
            />
          </View>

          {/* 底部按钮 */}
          <View style={styles.footer}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose}>
              <Text style={styles.cancelBtnText}>取消</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>保存</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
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
  sheet: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    paddingBottom: 34,
    maxHeight: '80%',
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
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 12,
    gap: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
    flex: 1,
  },
  progress: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  progressTrack: {
    height: 4,
    backgroundColor: '#E8E8E8',
    marginHorizontal: 20,
    borderRadius: 2,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
  },
  list: {
    maxHeight: 300,
    paddingHorizontal: 20,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#f0f0f0',
  },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#d0d0d0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  itemText: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  itemTextChecked: {
    color: '#999',
    textDecorationLine: 'line-through',
  },
  deleteBtn: {
    padding: 2,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#f0f0f0',
  },
  addInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    paddingVertical: 4,
  },
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e0e0e0',
  },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    backgroundColor: '#e5e5e5',
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#666',
  },
  saveBtn: {
    flex: 1,
    paddingVertical: 11,
    backgroundColor: '#007AFF',
    borderRadius: 8,
    alignItems: 'center',
  },
  saveBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
});
