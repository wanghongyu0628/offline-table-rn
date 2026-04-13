// Excel 导入导出组件
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import {
  exportToExcel,
  importFromExcel,
  isExcelFile,
} from '@/services/excelService';
import { Field, Row } from '@/types/database';

interface Props {
  visible: boolean;
  onClose: () => void;
  fields: Field[];
  rows: Row[];
  onImportSuccess?: (fields: Field[], rows: Row[]) => void;
}

export const ExcelImporter: React.FC<Props> = ({
  visible,
  onClose,
  fields,
  rows,
  onImportSuccess,
}) => {
  const [isProcessing, setIsProcessing] = useState(false);
  const [action, setAction] = useState<'import' | 'export' | null>(null);

  // 处理导入
  const handleImport = async () => {
    try {
      setIsProcessing(true);
      setAction('import');

      // 选择文件
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        setIsProcessing(false);
        return;
      }

      const file = result.assets[0];

      // 验证文件类型
      if (!isExcelFile(file.name)) {
        Alert.alert('错误', '请选择 Excel 文件 (.xlsx 或 .xls)');
        setIsProcessing(false);
        return;
      }

      // 导入数据
      const { fields: importedFields, rows: importedRows } =
        await importFromExcel(file.uri);

      Alert.alert(
        '导入成功',
        `已导入 ${importedRows.length} 行数据，共 ${importedFields.length} 列`,
        [
          {
            text: '确定',
            onPress: () => {
              onImportSuccess?.(importedFields, importedRows);
              onClose();
            },
          },
        ]
      );
    } catch (error) {
      console.error('导入失败:', error);
      Alert.alert('导入失败', error instanceof Error ? error.message : '未知错误');
    } finally {
      setIsProcessing(false);
      setAction(null);
    }
  };

  // 处理导出
  const handleExport = async () => {
    try {
      setIsProcessing(true);
      setAction('export');

      if (rows.length === 0) {
        Alert.alert('提示', '没有数据可导出');
        setIsProcessing(false);
        return;
      }

      const fileName = `export_${Date.now()}.xlsx`;
      const fileUri = await exportToExcel(fields, rows, fileName);

      Alert.alert(
        '导出成功',
        `已导出 ${rows.length} 行数据\n文件已保存到: ${fileName}`,
        [
          {
            text: '确定',
            onPress: () => onClose(),
          },
        ]
      );
      onClose();
    } catch (error) {
      console.error('导出失败:', error);
      Alert.alert('导出失败', error instanceof Error ? error.message : '未知错误');
    } finally {
      setIsProcessing(false);
      setAction(null);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.container}>
          {/* 标题 */}
          <View style={styles.header}>
            <Text style={styles.title}>Excel 导入/导出</Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={24} color="#666" />
            </TouchableOpacity>
          </View>

          {/* 统计信息 */}
          <View style={styles.stats}>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>当前列数</Text>
              <Text style={styles.statValue}>{fields.length}</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statLabel}>当前行数</Text>
              <Text style={styles.statValue}>{rows.length}</Text>
            </View>
          </View>

          {/* 操作按钮 */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.button, styles.importButton]}
              onPress={handleImport}
              disabled={isProcessing}
            >
              <Ionicons name="download-outline" size={24} color="#fff" />
              <Text style={styles.buttonText}>导入 Excel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.exportButton]}
              onPress={handleExport}
              disabled={isProcessing || rows.length === 0}
            >
              <Ionicons name="cloud-upload-outline" size={24} color="#fff" />
              <Text style={styles.buttonText}>导出 Excel</Text>
            </TouchableOpacity>
          </View>

          {/* 说明文本 */}
          <Text style={styles.hint}>
            导入将会覆盖当前数据，请谨慎操作
          </Text>

          {/* 加载指示器 */}
          {isProcessing && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#007AFF" />
              <Text style={styles.loadingText}>
                {action === 'import' ? '正在导入...' : '正在导出...'}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  container: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#000',
  },
  closeButton: {
    padding: 4,
  },
  stats: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingVertical: 16,
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    marginBottom: 20,
  },
  statItem: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 24,
    fontWeight: '600',
    color: '#007AFF',
  },
  actions: {
    gap: 12,
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 12,
  },
  importButton: {
    backgroundColor: '#34C759',
  },
  exportButton: {
    backgroundColor: '#007AFF',
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  hint: {
    marginTop: 16,
    fontSize: 12,
    color: '#999',
    textAlign: 'center',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#666',
  },
});
