// 可滑动 Grid 卡片 — 参考 AppFlowy 首页卡片
// 左滑显示收藏/删除操作
import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { Grid } from '@/types/database';
import { getGridStorageInfo, formatFileSize, StorageInfo } from '@/services/storageService';

interface Props {
  grid: Grid;
  onPress: () => void;
  onToggleFavorite: () => void;
  onDelete: () => void;
}

// 相对时间格式化
const formatRelativeTime = (timestamp: number): string => {
  const now = Date.now();
  const diff = now - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  if (hours < 24) return `${hours}小时前`;
  if (days < 7) return `${days}天前`;
  const d = new Date(timestamp);
  return `${d.getMonth() + 1}月${d.getDate()}日`;
};

export const GridCard: React.FC<Props> = ({ grid, onPress, onToggleFavorite, onDelete }) => {
  const [storage, setStorage] = useState<StorageInfo | null>(null);

  useEffect(() => {
    getGridStorageInfo(grid.id).then(setStorage).catch(() => {});
  }, [grid.id]);

  const renderRightActions = () => (
    <View style={s.actions}>
      <TouchableOpacity style={[s.actionBtn, { backgroundColor: '#FF6B6B' }]} onPress={onDelete}>
        <Ionicons name="trash-outline" size={18} color="#fff" />
      </TouchableOpacity>
      <TouchableOpacity
        style={[s.actionBtn, { backgroundColor: grid.isFavorite ? '#FFD700' : '#E0E0E0' }]}
        onPress={onToggleFavorite}
      >
        <Ionicons name={grid.isFavorite ? 'heart' : 'heart-outline'} size={18} color={grid.isFavorite ? '#fff' : '#666'} />
      </TouchableOpacity>
    </View>
  );

  return (
    <Swipeable renderRightActions={renderRightActions} overshootRight={false} friction={2}>
      <TouchableOpacity style={s.card} onPress={onPress} activeOpacity={0.7}>
        {/* 图标 */}
        <View style={s.iconBox}>
          <Ionicons name={(grid.icon as any) || 'grid-outline'} size={22} color="#007AFF" />
        </View>
        {/* 信息 */}
        <View style={s.info}>
          <Text style={s.name} numberOfLines={1}>{grid.name}</Text>
          <View style={s.meta}>
            <Text style={s.time}>{formatRelativeTime(grid.modifiedAt)}</Text>
            {storage && (
              <Text style={s.storage}>
                {'  ·  '}
                {storage.dbSize > 0 ? `数据 ${formatFileSize(storage.dbSize)} · ` : ''}
                媒体 {formatFileSize(storage.mediaSize)}
                {storage.mediaCount > 0 ? ` (${storage.mediaCount}个)` : ''}
              </Text>
            )}
          </View>
        </View>
        {/* 箭头 */}
        <Ionicons name="chevron-forward" size={20} color="#C0C0C0" />
      </TouchableOpacity>
    </Swipeable>
  );
};

const s = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E8E8E8',
  },
  iconBox: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#E8F4FD',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  info: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  time: {
    fontSize: 13,
    color: '#999',
  },
  storage: {
    fontSize: 13,
    color: '#999',
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionBtn: {
    width: 56,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 0,
  },
});
