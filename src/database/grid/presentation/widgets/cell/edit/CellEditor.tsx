// 单元格编辑器 - 对应 AppFlowy 的 editable_cell_builder.dart
// 直接复用行详情 (PropertyRow) 的编辑器组件，保持一致性
import React, { useState } from 'react';
import {
  View,
  StyleSheet,
  Modal,
  TextInput,
  TouchableOpacity,
  Text,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Linking,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { Field, FieldType } from '@/types/database';
import { CellData } from '../types';
import { SelectEditor } from '../../../detail/PropertyRow';
import { CalendarDatePicker } from '../../../detail/PropertyRow';
import { MediaEditor } from '../../../detail/PropertyRow';
import { scanImageForQrCode } from '@/services/qrScanService';
import * as Clipboard from 'expo-clipboard';

interface Props {
  visible: boolean;
  onClose: () => void;
  cell: CellData;
  fieldType: FieldType;
  field?: Field;
  onSave: (value: any) => void;
}

export const CellEditor: React.FC<Props> = ({
  visible,
  onClose,
  cell,
  fieldType,
  field,
  onSave,
}) => {
  const [value, setValue] = useState(cell.value);

  // ===== Select — 直接复用行详情 SelectEditor =====
  if ((fieldType === FieldType.SingleSelect || fieldType === FieldType.MultiSelect) && field) {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <SelectEditor
          field={field}
          value={value}
          onSave={(v) => { onSave(v); onClose(); }}
          onClose={onClose}
        />
      </Modal>
    );
  }

  // ===== Date — 直接复用行详情 CalendarDatePicker =====
  if (fieldType === FieldType.DateTime) {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <CalendarDatePicker
          value={String(value || '')}
          onSave={(v) => { onSave(v); onClose(); }}
          onClose={onClose}
        />
      </Modal>
    );
  }

  // ===== Media — 直接复用行详情 MediaEditor =====
  if (fieldType === FieldType.Media) {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <MediaEditor
          value={value}
          onSave={(v) => { onSave(v); onClose(); }}
          onClose={onClose}
        />
      </Modal>
    );
  }

  // ===== QRCode — 二维码扫描编辑器 =====
  if (fieldType === FieldType.QRCode) {
    return (
      <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
        <QrCodeEditor
          value={String(value || '')}
          onSave={(v) => { onSave(v); onClose(); }}
          onClose={onClose}
        />
      </Modal>
    );
  }

  // ===== 文本/数字等基础类型 =====
  const handleSave = () => {
    onSave(value);
    onClose();
  };

  const renderEditor = () => {
    switch (fieldType) {
      case FieldType.RichText:
      case FieldType.URL:
      case FieldType.Email:
      case FieldType.PhoneNumber:
        return (
          <TextCellEditor
            value={value}
            onChange={setValue}
            multiline={fieldType === FieldType.RichText}
            keyboardType={
              fieldType === FieldType.Email ? 'email-address' :
              fieldType === FieldType.PhoneNumber ? 'phone-pad' : 'default'
            }
          />
        );

      case FieldType.Number:
        return (
          <NumberCellEditor
            value={value}
            onChange={setValue}
          />
        );

      default:
        return (
          <TextCellEditor
            value={value}
            onChange={setValue}
          />
        );
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={s.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.dragHandle} />

          <View style={s.header}>
            <Text style={s.headerTitle}>编辑</Text>
            <TouchableOpacity style={s.headerSaveBtn} onPress={handleSave}>
              <Text style={s.headerSaveText}>Save</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={s.content} keyboardShouldPersistTaps="handled">
            {renderEditor()}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

// ============================================================
// 基础编辑器
// ============================================================

const TextCellEditor: React.FC<{
  value: any;
  onChange: (value: string) => void;
  multiline?: boolean;
  keyboardType?: 'default' | 'numeric' | 'email-address' | 'phone-pad';
}> = ({ value, onChange, multiline = false, keyboardType = 'default' }) => (
  <View style={s.editorWrap}>
    <TextInput
      style={[s.textInput, multiline && s.textInputMultiline]}
      value={typeof value === 'string' ? value : ''}
      onChangeText={onChange}
      placeholder="请输入内容"
      placeholderTextColor="#C7C7CC"
      multiline={multiline}
      numberOfLines={multiline ? 4 : 1}
      keyboardType={keyboardType}
      autoFocus
    />
  </View>
);

const NumberCellEditor: React.FC<{
  value: any;
  onChange: (value: number) => void;
}> = ({ value, onChange }) => (
  <View style={s.editorWrap}>
    <TextInput
      style={s.textInput}
      value={typeof value === 'number' ? String(value) : ''}
      onChangeText={(text) => {
        const num = parseFloat(text);
        onChange(isNaN(num) ? 0 : num);
      }}
      placeholder="请输入数字"
      placeholderTextColor="#C7C7CC"
      keyboardType="numeric"
      autoFocus
    />
  </View>
);

// ============================================================
// Styles
// ============================================================

const s = StyleSheet.create({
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
  },
  dragHandle: {
    width: 36,
    height: 4,
    backgroundColor: '#c0c0c0',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 12,
  },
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
  headerSaveText: {
    fontSize: 16,
    fontWeight: '500',
    color: '#007AFF',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 16,
  },
  editorWrap: {
    gap: 12,
  },
  textInput: {
    height: 44,
    backgroundColor: '#fff',
    borderWidth: 0.5,
    borderColor: '#E0E0E0',
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 15,
    color: '#333',
  },
  textInputMultiline: {
    height: 120,
    textAlignVertical: 'top',
    paddingTop: 12,
  },
});

// ============================================================
// QRCode 编辑器 — 拍照/相册/文件扫描二维码 + 手动编辑
// ============================================================

const QrCodeEditor: React.FC<{
  value: string;
  onSave: (value: string) => void;
  onClose: () => void;
}> = ({ value, onSave, onClose }) => {
  const [text, setText] = useState(value);
  const [scanning, setScanning] = useState(false);

  const isUrl = /^https?:\/\//i.test(text);

  const scanFromImage = async (uri: string) => {
    setScanning(true);
    try {
      const result = await scanImageForQrCode(uri);
      if (result) {
        setText(result);
      } else {
        Alert.alert('提示', '未检测到二维码');
      }
    } catch {
      Alert.alert('错误', '扫描失败');
    } finally {
      setScanning(false);
    }
  };

  const handleCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相机权限才能拍照');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled && result.assets[0]) {
        await scanFromImage(result.assets[0].uri);
      }
    } catch (e) {
      console.warn('Camera error:', e);
    }
  };

  const handleGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相册权限');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled && result.assets[0]) {
        await scanFromImage(result.assets[0].uri);
      }
    } catch (e) {
      console.warn('Gallery error:', e);
    }
  };

  const handleFilePicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'image/*' });
      if (!result.canceled && result.assets[0]) {
        await scanFromImage(result.assets[0].uri);
      }
    } catch (e) {
      console.warn('File picker error:', e);
    }
  };

  const handleSave = () => {
    onSave(text);
  };

  return (
    <KeyboardAvoidingView
      style={s.overlay}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
      <View style={s.sheet}>
        <View style={s.dragHandle} />
        <View style={s.header}>
          <Text style={s.headerTitle}>二维码</Text>
          <TouchableOpacity style={s.headerSaveBtn} onPress={handleSave}>
            <Text style={s.headerSaveText}>保存</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={s.content} keyboardShouldPersistTaps="handled">
          {/* 扫描按钮 */}
          <Text style={{ fontSize: 13, color: '#666', marginBottom: 8 }}>扫描图片识别二维码</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginBottom: 16 }}>
            <TouchableOpacity
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, backgroundColor: '#E8F4FD', gap: 6 }}
              onPress={handleCamera}
              disabled={scanning}
              activeOpacity={0.7}
            >
              <Ionicons name="camera-outline" size={18} color="#007AFF" />
              <Text style={{ fontSize: 14, color: '#007AFF' }}>拍照</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, backgroundColor: '#E8F4FD', gap: 6 }}
              onPress={handleGallery}
              disabled={scanning}
              activeOpacity={0.7}
            >
              <Ionicons name="images-outline" size={18} color="#007AFF" />
              <Text style={{ fontSize: 14, color: '#007AFF' }}>相册</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 10, backgroundColor: '#E8F4FD', gap: 6 }}
              onPress={handleFilePicker}
              disabled={scanning}
              activeOpacity={0.7}
            >
              <Ionicons name="folder-outline" size={18} color="#007AFF" />
              <Text style={{ fontSize: 14, color: '#007AFF' }}>文件</Text>
            </TouchableOpacity>
          </View>

          {scanning && (
            <Text style={{ fontSize: 13, color: '#FF9800', marginBottom: 8 }}>正在扫描...</Text>
          )}

          {/* 识别结果 / 手动编辑 */}
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ fontSize: 13, color: '#666' }}>二维码内容</Text>
            {text ? (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} onPress={() => { Clipboard.setStringAsync(text); Alert.alert('已复制'); }}>
                  <Ionicons name="copy-outline" size={13} color="#007AFF" />
                  <Text style={{ fontSize: 12, color: '#007AFF' }}>复制</Text>
                </TouchableOpacity>
                {isUrl && (
                  <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} onPress={() => Linking.openURL(text).catch(() => {})}>
                    <Ionicons name="open-outline" size={13} color="#007AFF" />
                    <Text style={{ fontSize: 12, color: '#007AFF' }}>打开</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }} onPress={() => setText('')}>
                  <Ionicons name="close-circle-outline" size={13} color="#FF3B30" />
                  <Text style={{ fontSize: 12, color: '#FF3B30' }}>清除</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
          <TextInput
            style={[s.textInput, { height: 80, textAlignVertical: 'top', paddingTop: 12 }]}
            value={text}
            onChangeText={setText}
            placeholder="扫描或手动输入"
            placeholderTextColor="#C7C7CC"
            multiline
            autoFocus={false}
          />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
};
