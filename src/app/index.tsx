// 数据库列表首页 - 展示所有 Grid
import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useGridStore } from '@/store/useGridStore';
import { Grid } from '@/types/database';

export default function HomeScreen() {
  const grids = useGridStore((s) => s.grids);
  const loadGrids = useGridStore((s) => s.loadGrids);
  const createGrid = useGridStore((s) => s.createGrid);
  const deleteGrid = useGridStore((s) => s.deleteGrid);
  const renameGrid = useGridStore((s) => s.renameGrid);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newGridName, setNewGridName] = useState('');

  useEffect(() => {
    loadGrids();
  }, []);

  const handleCreate = async () => {
    const name = newGridName.trim();
    if (!name) return;
    const gridId = await createGrid(name);
    setShowCreateModal(false);
    setNewGridName('');
    router.push(`/grid/${gridId}`);
  };

  const handleLongPress = (grid: Grid) => {
    Alert.alert(grid.name, undefined, [
      { text: '重命名', onPress: () => handleRename(grid) },
      { text: '删除', style: 'destructive', onPress: () => handleDelete(grid) },
      { text: '取消', style: 'cancel' },
    ]);
  };

  const handleRename = (grid: Grid) => {
    Alert.prompt('重命名', '输入新名称', [
      { text: '取消', style: 'cancel' },
      {
        text: '确定',
        onPress: (text?: string) => {
          if (text?.trim()) renameGrid(grid.id, text.trim());
        },
      },
    ], undefined, undefined, grid.name);
  };

  const handleDelete = (grid: Grid) => {
    Alert.alert('确认删除', `删除「${grid.name}」？此操作不可恢复。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: () => deleteGrid(grid.id),
      },
    ]);
  };

  const formatDate = (timestamp: number) => {
    const d = new Date(timestamp);
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  };

  const renderGridCard = ({ item }: { item: Grid }) => (
    <TouchableOpacity
      className="mx-4 mb-3 rounded-3xl border border-[#e0e0e0] bg-white px-4 py-4 flex-row items-center"
      style={{ shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, elevation: 1 }}
      onPress={() => router.push(`/grid/${item.id}`)}
      onLongPress={() => handleLongPress(item)}
      activeOpacity={0.7}
    >
      <View className="w-11 h-11 rounded-2xl bg-[#E8F4FD] items-center justify-center mr-3">
        <Ionicons name={(item.icon as any) || 'grid-outline'} size={22} color="#007AFF" />
      </View>
      <View className="flex-1">
        <Text className="text-[17px] font-medium text-[#333]" numberOfLines={1}>
          {item.name}
        </Text>
        <Text className="text-[13px] text-[#999] mt-0.5">
          {formatDate(item.modifiedAt)}
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={20} color="#C0C0C0" />
    </TouchableOpacity>
  );

  const renderEmpty = () => (
    <View className="flex-1 items-center justify-center pt-[160px]">
      <Ionicons name="grid-outline" size={56} color="#D0D0D0" />
      <Text className="text-[16px] text-[#999] mt-4">尚无数据库</Text>
      <Text className="text-[14px] text-[#BDBDBD] mt-1">点击 + 创建一个</Text>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* 顶部标题栏 */}
      <View className="px-5 pt-3 pb-4 border-b border-[#e0e0e0]">
        <Text className="text-[28px] font-bold text-[#333]">我的数据库</Text>
      </View>

      {/* Grid 列表 */}
      <FlatList
        data={grids}
        keyExtractor={(item) => item.id}
        renderItem={renderGridCard}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={grids.length === 0 ? { flex: 1 } : { paddingTop: 16, paddingBottom: 100 }}
      />

      {/* FAB 新建按钮 */}
      <TouchableOpacity
        className="absolute right-5 bottom-8 w-14 h-14 rounded-2xl bg-[#007AFF] items-center justify-center"
        style={{ shadowColor: '#007AFF', shadowOpacity: 0.3, shadowRadius: 12, elevation: 6 }}
        onPress={() => setShowCreateModal(true)}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="white" />
      </TouchableOpacity>

      {/* 新建 Grid 弹窗 */}
      <Modal visible={showCreateModal} transparent animationType="fade" onRequestClose={() => setShowCreateModal(false)}>
        <View className="flex-1 justify-center bg-black/30 px-8">
          <View className="bg-white rounded-3xl px-5 py-6">
            <Text className="text-[17px] font-semibold text-[#333] mb-4">新建数据库</Text>
            <TextInput
              className="border border-[#e0e0e0] rounded-xl px-4 py-3 text-[16px] text-[#333] mb-5"
              value={newGridName}
              onChangeText={setNewGridName}
              placeholder="数据库名称"
              placeholderTextColor="#BDBDBD"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={handleCreate}
            />
            <View className="flex-row gap-3">
              <TouchableOpacity
                className="flex-1 py-3 rounded-xl bg-[#f5f5f5] items-center"
                onPress={() => { setShowCreateModal(false); setNewGridName(''); }}
              >
                <Text className="text-[15px] text-[#666]">取消</Text>
              </TouchableOpacity>
              <TouchableOpacity
                className="flex-1 py-3 rounded-xl bg-[#007AFF] items-center"
                onPress={handleCreate}
              >
                <Text className="text-[15px] text-white font-medium">创建</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
