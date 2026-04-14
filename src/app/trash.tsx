// 回收站页面 — 展示已软删除的 Grid，支持恢复/永久删除/清空
import React, { useEffect } from 'react';
import { Alert, FlatList, Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGridStore } from '@/store/useGridStore';

export default function TrashScreen() {
  const trashedGrids = useGridStore((s) => s.trashedGrids);
  const loadTrashedGrids = useGridStore((s) => s.loadTrashedGrids);
  const restoreGrid = useGridStore((s) => s.restoreGrid);
  const permanentDeleteGrid = useGridStore((s) => s.permanentDeleteGrid);
  const emptyTrash = useGridStore((s) => s.emptyTrash);

  useEffect(() => {
    loadTrashedGrids();
  }, []);

  const handleEmptyTrash = () => {
    if (trashedGrids.length === 0) return;
    Alert.alert('清空回收站', '所有数据库将被永久删除，此操作不可恢复。', [
      { text: '取消', style: 'cancel' },
      {
        text: '清空',
        style: 'destructive',
        onPress: () => emptyTrash(),
      },
    ]);
  };

  const handlePermanentDelete = (name: string, gridId: string) => {
    Alert.alert('永久删除', `删除「${name}」？此操作不可恢复。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => permanentDeleteGrid(gridId),
      },
    ]);
  };

  const formatDeleteTime = (timestamp?: number) => {
    if (!timestamp) return '';
    const d = new Date(timestamp);
    return `${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };

  const renderItem = ({ item }: { item: typeof trashedGrids[0] }) => (
    <View style={s.card}>
      <View style={s.cardInfo}>
        <View style={s.iconBox}>
          <Ionicons name={(item.icon as any) || 'grid-outline'} size={20} color="#999" />
        </View>
        <View style={s.cardText}>
          <Text style={s.cardName} numberOfLines={1}>{item.name}</Text>
          <Text style={s.cardTime}>{formatDeleteTime(item.deletedAt)}</Text>
        </View>
      </View>
      <View style={s.cardActions}>
        <TouchableOpacity style={s.restoreBtn} onPress={() => restoreGrid(item.id)}>
          <Ionicons name="refresh-outline" size={16} color="#007AFF" />
          <Text style={s.restoreText}>恢复</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.deleteBtn} onPress={() => handlePermanentDelete(item.name, item.id)}>
          <Ionicons name="trash-outline" size={16} color="#FF3B30" />
          <Text style={s.deleteText}>删除</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  const renderEmpty = () => (
    <View style={s.empty}>
      <Ionicons name="trash-outline" size={56} color="#D0D0D0" />
      <Text style={s.emptyTitle}>回收站为空</Text>
    </View>
  );

  return (
    <SafeAreaView style={s.container}>
      {/* Header */}
      <View style={s.header}>
        <TouchableOpacity onPress={() => router.back()} style={s.backBtn}>
          <Ionicons name="chevron-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>回收站</Text>
        <TouchableOpacity onPress={handleEmptyTrash} style={s.emptyBtn}>
          <Text style={[s.emptyBtnText, trashedGrids.length === 0 && { color: '#ccc' }]}>清空</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={trashedGrids}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={trashedGrids.length === 0 ? { flex: 1 } : { paddingBottom: 20 }}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E0E0E0',
  },
  backBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  emptyBtn: {
    paddingHorizontal: 12,
    height: 44,
    justifyContent: 'center',
  },
  emptyBtnText: {
    fontSize: 15,
    color: '#FF3B30',
  },
  card: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E8E8E8',
  },
  cardInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#F5F5F5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  cardText: {
    flex: 1,
  },
  cardName: {
    fontSize: 15,
    fontWeight: '500',
    color: '#333',
  },
  cardTime: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  cardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 16,
    marginTop: 10,
  },
  restoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F0F7FF',
  },
  restoreText: {
    fontSize: 13,
    color: '#007AFF',
    fontWeight: '500',
  },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFF0F0',
  },
  deleteText: {
    fontSize: 13,
    color: '#FF3B30',
    fontWeight: '500',
  },
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
  },
});
