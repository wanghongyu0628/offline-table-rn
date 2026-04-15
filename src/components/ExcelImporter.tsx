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
import { Field, isFieldVisible, Row } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';
import { useKeepAwake } from 'expo-keep-awake';

interface ProgressInfo {
  percent: number;
  message: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  fields: Field[];
  rows?: Row[];
  onImportSuccess?: (fields: Field[], rows: Row[]) => void;
}

export const ExcelImporter: React.FC<Props> = ({
  visible,
  onClose,
  fields,
  rows: rowsProp,
  onImportSuccess,
}) => {
  // 优先用 prop，否则从 store 获取（避免父组件为传 rows 而订阅整个 rows 数组）
  const storeRows = useGridStore((s) => s.rows);
  const rows = rowsProp ?? storeRows;
  const viewName = useGridStore((s) => s.viewName);
  const [isProcessing, setIsProcessing] = useState(false);
  const [action, setAction] = useState<'import' | 'export' | null>(null);
  const [progress, setProgress] = useState<ProgressInfo | null>(null);
  const [scanQrCode, setScanQrCode] = useState(false);

  // 处理期间保持屏幕常亮，防止熄屏后 CPU 挂起导致进度停滞
  useKeepAwake();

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
      setProgress({ percent: 0, message: '准备导入...' });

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
        setProgress(null);
        return;
      }

      const file = result.assets[0];

      if (!isExcelFile(file.name)) {
        Alert.alert('错误', '请选择 Excel 文件（.xlsx 或 .xls）');
        setIsProcessing(false);
        setAction(null);
        setProgress(null);
        return;
      }

      const dbName = viewName || 'default';
      const { fields: importedFields, rows: importedRows, qrScanStats } =
        await importFromExcel(file.uri, dbName, (percent, message) => {
          setProgress({ percent, message });
        }, { scanQrCode });

      // 构建成功提示
      const hiddenCount = importedFields.filter(f => !isFieldVisible(f.visibility)).length;
      let successMsg = `已导入 ${importedRows.length} 行、${importedFields.length} 列`;
      if (hiddenCount > 0) {
        successMsg += `（其中 ${hiddenCount} 列为隐藏）`;
      }
      if (qrScanStats && qrScanStats.fields.length > 0) {
        const lines = qrScanStats.fields.map(
          s => `${s.fieldName}：${s.recognized}/${s.totalImages}`
        );
        successMsg += `\n\n二维码识别：\n${lines.join('\n')}`;
      }

      Alert.alert(
        '导入成功',
        successMsg,
        [
          {
            text: '确定',
            onPress: async () => {
              setProgress({ percent: 95, message: '正在保存到数据库...' });
              await onImportSuccess?.(importedFields, importedRows);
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
      setProgress(null);
    }
  };

  // 导出
  const handleExport = async () => {
    try {
      setIsProcessing(true);
      setAction('export');
      setProgress({ percent: 0, message: '准备导出...' });

      if (rows.length === 0) {
        Alert.alert('提示', '没有数据可导出');
        setIsProcessing(false);
        setAction(null);
        setProgress(null);
        return;
      }

      const safeName = (viewName || 'export').replace(/[\/\\:*?"<>|]/g, '_');
      const fileName = `${safeName}_${Date.now()}.xlsx`;
      const fileUri = await exportToExcel(fields, rows, fileName, (percent, message) => {
        setProgress({ percent, message });
      });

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
      setProgress(null);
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
            {/* 二维码识别选项 */}
            <TouchableOpacity
              className="flex-row items-start py-2 gap-2"
              onPress={() => setScanQrCode(!scanQrCode)}
              activeOpacity={0.7}
              disabled={isProcessing}
            >
              <Ionicons
                name={scanQrCode ? 'checkbox' : 'square-outline'}
                size={20}
                color={scanQrCode ? '#007AFF' : '#999'}
              />
              <View className="flex-1">
                <Text className="text-[14px] text-[#333]">导入时识别二维码</Text>
                <Text className="text-[12px] text-[#999] mt-0.5">仅扫描列名含"编码"或"二维码"的图片列</Text>
              </View>
            </TouchableOpacity>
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

          {/* 加载层 + 进度条 */}
          {isProcessing && (
            <View className="absolute inset-0 bg-white/90 rounded-3xl items-center justify-center px-8">
              <ActivityIndicator size="large" color="#007AFF" />
              <Text className="mt-3 text-[14px] text-[#666]">
                {progress?.message || (action === 'import' ? '正在导入...' : '正在导出...')}
              </Text>
              {progress && (
                <View className="w-full mt-3">
                  <View className="w-full h-2 bg-[#E0E0E0] rounded-full overflow-hidden">
                    <View
                      className="h-full bg-[#007AFF] rounded-full"
                      style={{ width: `${Math.max(5, progress.percent)}%` }}
                    />
                  </View>
                  <Text className="text-[12px] text-[#999] text-center mt-1.5">
                    {progress.percent}%
                  </Text>
                </View>
              )}
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
};
