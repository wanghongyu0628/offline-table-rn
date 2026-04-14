// 新建 Grid 弹窗 — 居中 Modal 风格
// 标题栏居中标题 + 右上角蓝色 Save（与 Sort/Filter header 一致）
// 输入框默认值 "New Database"
import React, { useEffect, useRef, useState } from 'react';
import { Modal, Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';

interface Props {
  visible: boolean;
  onClose: () => void;
  onCreate: (name: string) => void;
}

const DEFAULT_NAME = 'New Database';

export const CreateGridModal: React.FC<Props> = ({ visible, onClose, onCreate }) => {
  const [name, setName] = useState(DEFAULT_NAME);
  const inputRef = useRef<TextInput>(null);

  // 打开时重置默认名称并聚焦
  useEffect(() => {
    if (visible) {
      setName(DEFAULT_NAME);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [visible]);

  const handleSave = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    onCreate(trimmed);
  };

  const handleClose = () => {
    onClose();
  };

  const canSave = name.trim().length > 0;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={handleClose}>
      <TouchableOpacity style={s.overlay} activeOpacity={1} onPress={handleClose}>
        <TouchableOpacity activeOpacity={1} style={s.dialog}>
          {/* 标题栏 h44 — 与 Sort/Filter 编辑器一致 */}
          <View style={s.header}>
            <Text style={s.headerTitle}>新建数据库</Text>
            <TouchableOpacity
              style={[s.headerSaveBtn, !canSave && s.headerSaveBtnDisabled]}
              onPress={handleSave}
              disabled={!canSave}
            >
              <Text style={[s.headerSaveText, !canSave && s.headerSaveTextDisabled]}>Save</Text>
            </TouchableOpacity>
          </View>

          {/* 输入框 — h44, border 0.5, radius 10 */}
          <View style={s.body}>
            <TextInput
              ref={inputRef}
              style={s.input}
              value={name}
              onChangeText={setName}
              placeholder="数据库名称"
              placeholderTextColor="#C7C7CC"
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={handleSave}
            />
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
};

const s = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  dialog: {
    width: 320,
    backgroundColor: '#fff',
    borderRadius: 14,
    overflow: 'hidden',
  },

  // Header (h44) — 与 Sort/Filter 编辑器一致
  header: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E0E0E0',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  headerSaveBtn: {
    position: 'absolute',
    right: 4,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  headerSaveBtnDisabled: {
    opacity: 0.4,
  },
  headerSaveText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#007AFF',
  },
  headerSaveTextDisabled: {
    color: '#999',
  },

  // Body
  body: {
    padding: 16,
  },
  input: {
    height: 44,
    backgroundColor: '#fff',
    borderWidth: 0.5,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#333',
  },
});
