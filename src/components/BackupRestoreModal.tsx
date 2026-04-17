// 整库备份/恢复 UI 组件 — 参照 ExcelImporter.tsx 的 Modal + 进度覆盖层模式
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import * as Sharing from 'expo-sharing';

import {
  createBackup,
  validateBackup,
  restoreBackup,
  BackupManifest,
  BackupProgress,
  RestoreProgress,
} from '@/services/backupService';
import { getTotalStorageInfo, formatFileSize, StorageInfo } from '@/services/storageService';
import { useGridStore } from '@/store/useGridStore';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export const BackupRestoreModal: React.FC<Props> = ({ visible, onClose }) => {
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [progress, setProgress] = useState<{ percent: number; message: string } | null>(null);
  const [restoreManifest, setRestoreManifest] = useState<BackupManifest | null>(null);

  const reloadAllData = useGridStore((s) => s.reloadAllData);
  const grids = useGridStore((s) => s.grids);

  // 处理期间保持屏幕常亮
  useKeepAwake();

  // 加载存储信息
  useEffect(() => {
    if (visible) {
      refreshStorage();
    }
  }, [visible]);

  const refreshStorage = async () => {
    try {
      const info = await getTotalStorageInfo();
      setStorageInfo(info);
    } catch {}
  };

  // ========== 备份 ==========
  const handleBackup = async () => {
    if (grids.length === 0) {
      Alert.alert('提示', '没有数据可备份');
      return;
    }

    Alert.alert(
      '备份数据',
      `将备份 ${grids.length} 个数据库及所有媒体文件。是否继续？`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '开始备份',
          onPress: doBackup,
        },
      ],
    );
  };

  const doBackup = async () => {
    try {
      setIsProcessing(true);
      setProgress({ percent: 0, message: '准备备份...' });

      const fileUri = await createBackup((p: BackupProgress) => {
        setProgress({ percent: p.percent, message: p.message });
      });

      // 打开系统分享面板
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(fileUri, {
          mimeType: 'application/zip',
          dialogTitle: '保存备份文件',
        });
      } else {
        Alert.alert('备份成功', '备份文件已生成');
      }

      onClose();
    } catch (error) {
      console.error('备份失败:', error);
      Alert.alert('备份失败', error instanceof Error ? error.message : '未知错误');
    } finally {
      setIsProcessing(false);
      setProgress(null);
    }
  };

  // ========== 恢复 ==========
  const handleRestore = async () => {
    try {
      setIsProcessing(true);
      setProgress({ percent: 0, message: '选择备份文件...' });

      const result = await validateBackup();

      if (!result) {
        // 用户取消选择
        setIsProcessing(false);
        setProgress(null);
        return;
      }

      // 显示确认弹窗
      setRestoreManifest(result.manifest);
      setIsProcessing(false);
      setProgress(null);

      const m = result.manifest;
      const dateStr = new Date(m.createdAt).toLocaleString('zh-CN');
      const sizeStr = formatFileSize(m.totalSize);

      Alert.alert(
        '确认恢复数据',
        `备份信息：\n` +
        `• ${m.gridCount} 个数据库\n` +
        `• ${m.mediaFileCount} 个媒体文件\n` +
        `• 大小：${sizeStr}\n` +
        `• 备份时间：${dateStr}\n\n` +
        `⚠️ 当前所有数据将被替换！此操作不可撤销。`,
        [
          {
            text: '取消',
            style: 'cancel',
            onPress: () => setRestoreManifest(null),
          },
          {
            text: '确认恢复',
            style: 'destructive',
            onPress: () => doRestore(result.fileUri),
          },
        ],
      );
    } catch (error) {
      console.error('验证备份失败:', error);
      Alert.alert('错误', error instanceof Error ? error.message : '未知错误');
      setIsProcessing(false);
      setProgress(null);
    }
  };

  const doRestore = async (fileUri: string) => {
    try {
      setIsProcessing(true);
      setProgress({ percent: 0, message: '正在恢复...' });

      await restoreBackup(fileUri, (p: RestoreProgress) => {
        setProgress({ percent: p.percent, message: p.message });
      });

      // 重新加载所有数据
      setProgress({ percent: 100, message: '正在刷新数据...' });
      await reloadAllData();
      await refreshStorage();

      Alert.alert(
        '恢复成功',
        '所有数据已从备份恢复。',
        [{ text: '确定', onPress: onClose }],
      );
    } catch (error) {
      console.error('恢复失败:', error);
      Alert.alert('恢复失败', error instanceof Error ? error.message : '未知错误');
      // 尝试重新加载数据（可能已部分恢复）
      try {
        await reloadAllData();
      } catch {}
    } finally {
      setIsProcessing(false);
      setProgress(null);
      setRestoreManifest(null);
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
            <Text className="text-[18px] font-semibold text-[#333]">数据备份与恢复</Text>
            <TouchableOpacity
              onPress={onClose}
              className="p-1"
              activeOpacity={0.7}
              disabled={isProcessing}
            >
              <Ionicons name="close" size={22} color="#999" />
            </TouchableOpacity>
          </View>

          {/* 存储空间统计 */}
          {storageInfo && (
            <View className="mx-5 mb-4 flex-row rounded-2xl bg-[#f5f5f5] p-4">
              <View className="flex-1 items-center">
                <Text className="text-[12px] text-[#999] mb-1">数据库</Text>
                <Text className="text-[18px] font-semibold text-[#007AFF]">
                  {formatFileSize(storageInfo.dbSize)}
                </Text>
              </View>
              <View className="w-px bg-[#e0e0e0]" />
              <View className="flex-1 items-center">
                <Text className="text-[12px] text-[#999] mb-1">媒体文件</Text>
                <Text className="text-[18px] font-semibold text-[#007AFF]">
                  {formatFileSize(storageInfo.mediaSize)}
                </Text>
              </View>
              <View className="w-px bg-[#e0e0e0]" />
              <View className="flex-1 items-center">
                <Text className="text-[12px] text-[#999] mb-1">数据库数</Text>
                <Text className="text-[18px] font-semibold text-[#007AFF]">
                  {grids.length}
                </Text>
              </View>
            </View>
          )}

          {/* 操作按钮 */}
          <View className="px-5 gap-3">
            {/* 备份按钮 */}
            <TouchableOpacity
              className={`flex-row items-center justify-center py-3.5 rounded-2xl gap-3 ${
                grids.length === 0 ? 'bg-[#B0C4DE]' : 'bg-[#34C759]'
              }`}
              onPress={handleBackup}
              disabled={isProcessing || grids.length === 0}
              activeOpacity={0.8}
            >
              <Ionicons name="cloud-upload-outline" size={22} color="#fff" />
              <Text className="text-[16px] font-medium text-white">备份数据</Text>
            </TouchableOpacity>

            {/* 恢复按钮 */}
            <TouchableOpacity
              className="flex-row items-center justify-center py-3.5 rounded-2xl bg-[#FF9500] gap-3"
              onPress={handleRestore}
              disabled={isProcessing}
              activeOpacity={0.8}
            >
              <Ionicons name="cloud-download-outline" size={22} color="#fff" />
              <Text className="text-[16px] font-medium text-white">恢复数据</Text>
            </TouchableOpacity>
          </View>

          {/* 说明 */}
          <View className="px-5 pt-4 pb-5">
            <Text className="text-[12px] text-[#999] text-center">
              备份将导出所有数据库及媒体文件为归档文件
            </Text>
            <Text className="text-[12px] text-[#999] text-center mt-1">
              恢复将替换当前所有数据，请谨慎操作
            </Text>
          </View>

          {/* 加载层 + 进度条 */}
          {isProcessing && (
            <View className="absolute inset-0 bg-white/90 rounded-3xl items-center justify-center px-8">
              <ActivityIndicator size="large" color="#007AFF" />
              <Text className="mt-3 text-[14px] text-[#666]">
                {progress?.message || '处理中...'}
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
