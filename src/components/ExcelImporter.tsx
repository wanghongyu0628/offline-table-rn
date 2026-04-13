// Excel 导入导出组件 - NativeWind 风格
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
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

  // 导入
  const handleImport = async () => {
    Alert.alert(
      '导入 Excel',
      '导入将覆盖当前所有数据，是否继续？',
      [
        { text: '取消', style: 'cancel' },
        {
          text: '继续',
          style: 'destructive',
          onPress: doImport,
        },
      ]
    );
  };

  const doImport = async () => {
    try {
      setIsProcessing(true);
      setAction('import');

      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'application/vnd.ms-excel',
        ],
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        setIsProcessing(false);
        setAction(null);
        return;
      }

      const file = result.assets[0];

      if (!isExcelFile(file.name)) {
        Alert.alert('错误', '请选择 Excel 文件（.xlsx 或 .xls）');
        setIsProcessing(false);
        setAction(null);
        return;
      }

      const { fields: importedFields, rows: importedRows } =
        await importFromExcel(file.uri);

      Alert.alert(
        '导入成功',
        `已导入 ${importedRows.length} 行、${importedFields.length} 列`,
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

  // 导出
  const handleExport = async () => {
    try {
      setIsProcessing(true);
      setAction('export');

      if (rows.length === 0) {
        Alert.alert('提示', '没有数据可导出');
        setIsProcessing(false);
        setAction(null);
        return;
      }

      const fileName = `export_${Date.now()}.xlsx`;
      const fileUri = await exportToExcel(fields, rows, fileName);

      // 尝试打开系统分享面板
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          dialogTitle: '导出 Excel',
        });
      } else {
        Alert.alert('导出成功', `文件已保存：${fileName}`);
      }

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
      <View className="flex-1 justify-center items-center bg-black/40 px-6">
        <View className="bg-white rounded-3xl w-full max-w-[400px] overflow-hidden">
          {/* 标题栏 */}
          <View className="flex-row items-center justify-between px-5 pt-5 pb-3">
            <Text className="text-[18px] font-semibold text-[#333]">Excel 导入/导出</Text>
            <TouchableOpacity onPress={onClose} className="p-1" activeOpacity={0.7}>
              <Ionicons name="close" size={22} color="#999" />
            </TouchableOpacity>
          </View>

          {/* 统计信息 */}
          <View className="mx-5 mb-5 flex-row rounded-2xl bg-[#f5f5f5] p-4">
            <View className="flex-1 items-center">
              <Text className="text-[12px] text-[#999] mb-1">列数</Text>
              <Text className="text-[24px] font-semibold text-[#007AFF]">{fields.length}</Text>
            </View>
            <View className="w-px bg-[#e0e0e0]" />
            <View className="flex-1 items-center">
              <Text className="text-[12px] text-[#999] mb-1">行数</Text>
              <Text className="text-[24px] font-semibold text-[#007AFF]">{rows.length}</Text>
            </View>
          </View>

          {/* 操作按钮 */}
          <View className="px-5 gap-3">
            <TouchableOpacity
              className="flex-row items-center justify-center py-3.5 rounded-2xl bg-[#34C759] gap-3"
              onPress={handleImport}
              disabled={isProcessing}
              activeOpacity={0.8}
            >
              <Ionicons name="download-outline" size={22} color="#fff" />
              <Text className="text-[16px] font-medium text-white">导入 Excel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              className={`flex-row items-center justify-center py-3.5 rounded-2xl gap-3 ${
                rows.length === 0 ? 'bg-[#B0C4DE]' : 'bg-[#007AFF]'
              }`}
              onPress={handleExport}
              disabled={isProcessing || rows.length === 0}
              activeOpacity={0.8}
            >
              <Ionicons name="share-outline" size={22} color="#fff" />
              <Text className="text-[16px] font-medium text-white">导出并分享</Text>
            </TouchableOpacity>
          </View>

          {/* 说明 */}
          <Text className="px-5 pt-4 pb-5 text-[12px] text-[#999] text-center">
            导入将覆盖当前所有数据
          </Text>

          {/* 加载层 */}
          {isProcessing && (
            <View className="absolute inset-0 bg-white/90 rounded-3xl items-center justify-center">
              <ActivityIndicator size="large" color="#007AFF" />
              <Text className="mt-3 text-[14px] text-[#666]">
                {action === 'import' ? '正在导入...' : '正在导出...'}
              </Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};
