// 步骤3: 扫描处理进度
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface ImageProgress {
  uri: string;
  status: 'pending' | 'scanning' | 'done';
  qrCount: number;
  matched: number;
  unmatched: number;
}

interface Props {
  percent: number;
  message: string;
  imageProgresses: ImageProgress[];
}

export const ProcessingStep: React.FC<Props> = ({
  percent,
  message,
  imageProgresses,
}) => {
  return (
    <View style={s.container}>
      {/* 旋转动画 */}
      <ActivityIndicator size="large" color="#007AFF" />
      <Text style={s.title}>{message}</Text>

      {/* 进度条 */}
      <View style={s.progressBar}>
        <View style={[s.progressFill, { width: `${percent}%` }]} />
      </View>
      <Text style={s.percentText}>{percent}%</Text>

      {/* 图片状态列表 */}
      <View style={s.imageList}>
        {imageProgresses.map((img, i) => {
          const isDone = img.status === 'done';
          const isScanning = img.status === 'scanning';
          return (
            <View key={i} style={s.imageRow}>
              <Ionicons
                name={
                  isDone
                    ? 'checkmark-circle'
                    : isScanning
                      ? 'scan-outline'
                      : 'time-outline'
                }
                size={18}
                color={isDone ? '#34C759' : isScanning ? '#007AFF' : '#CCC'}
              />
              <Text
                style={[s.imageName, isScanning && s.imageNameActive]}
                numberOfLines={1}
              >
                图片 {i + 1}
              </Text>
              {isDone && (
                <Text style={s.imageStats}>
                  {img.matched} 匹配 · {img.unmatched} 未匹配
                </Text>
              )}
              {isScanning && (
                <ActivityIndicator size="small" color="#007AFF" />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
};

export type { ImageProgress };

const s = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 40,
  },
  title: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginTop: 16,
  },
  progressBar: {
    width: '100%',
    height: 8,
    backgroundColor: '#E0E0E0',
    borderRadius: 4,
    marginTop: 16,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 4,
  },
  percentText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '600',
    marginTop: 8,
  },
  imageList: {
    width: '100%',
    marginTop: 24,
  },
  imageRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#F0F0F0',
    gap: 10,
  },
  imageName: {
    fontSize: 14,
    color: '#666',
    flex: 1,
  },
  imageNameActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  imageStats: {
    fontSize: 12,
    color: '#999',
  },
});
