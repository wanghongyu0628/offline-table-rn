// 首页 — AppFlowy 风格底部导航 + Tab 切换
import React, { useEffect, useState } from 'react';
import { FlatList, Text, TextInput, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useGridStore } from '@/store/useGridStore';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeTabBar } from '@/components/home/HomeTabBar';
import { GridCard } from '@/components/home/GridCard';
import { CustomTabBar } from '@/components/home/CustomTabBar';
import { CreateGridModal } from '@/components/home/CreateGridModal';

type TabKey = 'home' | 'search' | 'favorites';
type HomeSubTab = 'recent' | 'all';

export default function HomeScreen() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [homeSubTab, setHomeSubTab] = useState<HomeSubTab>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const grids = useGridStore((s) => s.grids);
  const loadGrids = useGridStore((s) => s.loadGrids);
  const createGrid = useGridStore((s) => s.createGrid);
  const toggleFavorite = useGridStore((s) => s.toggleFavorite);
  const softDeleteGrid = useGridStore((s) => s.softDeleteGrid);
  const getRecentGrids = useGridStore((s) => s.getRecentGrids);
  const getFavoriteGrids = useGridStore((s) => s.getFavoriteGrids);
  const searchGrids = useGridStore((s) => s.searchGrids);

  useEffect(() => {
    loadGrids();
  }, []);

  const handleCreate = async (name: string) => {
    const gridId = await createGrid(name);
    setShowCreateModal(false);
    router.push(`/grid/${gridId}`);
  };

  const handleTabPress = (tabName: string) => {
    setActiveTab(tabName as TabKey);
  };

  // 获取当前列表数据
  const getListData = () => {
    switch (activeTab) {
      case 'home':
        return homeSubTab === 'recent' ? getRecentGrids() : grids;
      case 'search':
        return searchGrids(searchQuery);
      case 'favorites':
        return getFavoriteGrids();
      default:
        return grids;
    }
  };

  const displayGrids = getListData();

  // 空状态
  const renderEmpty = () => {
    const config = {
      home: { icon: 'grid-outline' as const, title: '尚无数据库', sub: '点击 + 创建一个' },
      search: { icon: 'search-outline' as const, title: searchQuery ? '未找到匹配的数据库' : '输入关键词搜索数据库', sub: '' },
      favorites: { icon: 'heart-outline' as const, title: '暂无收藏', sub: '滑动数据库卡片可添加收藏' },
    }[activeTab];
    return (
      <View style={s.empty}>
        <Ionicons name={config.icon} size={56} color="#D0D0D0" />
        <Text style={s.emptyTitle}>{config.title}</Text>
        {config.sub ? <Text style={s.emptySub}>{config.sub}</Text> : null}
      </View>
    );
  };

  // 渲染卡片
  const renderItem = ({ item }: { item: typeof grids[0] }) => (
    <GridCard
      grid={item}
      onPress={() => router.push(`/grid/${item.id}`)}
      onToggleFavorite={() => toggleFavorite(item.id)}
      onDelete={() => softDeleteGrid(item.id)}
    />
  );

  // 渲染顶部内容区
  const renderHeader = () => {
    switch (activeTab) {
      case 'home':
        return (
          <>
            <HomeHeader onTrashPress={() => router.push('/trash')} />
            <HomeTabBar activeTab={homeSubTab} onTabChange={setHomeSubTab} />
          </>
        );
      case 'search':
        return (
          <View style={s.searchBar}>
            <Ionicons name="search" size={18} color="#999" />
            <TextInput
              style={s.searchInput}
              value={searchQuery}
              onChangeText={setSearchQuery}
              placeholder="搜索数据库"
              placeholderTextColor="#BDBDBD"
              autoFocus
              returnKeyType="done"
            />
            {searchQuery ? (
              <TouchableOpacity onPress={() => setSearchQuery('')}>
                <Text style={s.clearBtn}>清除</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      case 'favorites':
        return (
          <View style={s.favHeader}>
            <Text style={s.favTitle}>收藏</Text>
          </View>
        );
    }
  };

  return (
    <SafeAreaView style={s.container}>
      {renderHeader()}
      <FlatList
        data={displayGrids}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        ListEmptyComponent={renderEmpty}
        contentContainerStyle={displayGrids.length === 0 ? { flex: 1 } : { paddingBottom: 20 }}
      />
      <CustomTabBar
        activeTab={activeTab}
        onTabPress={handleTabPress}
        onCreatePress={() => setShowCreateModal(true)}
      />
      <CreateGridModal
        visible={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreate={handleCreate}
      />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  // 搜索栏
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    height: 40,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
    color: '#333',
    paddingVertical: 0,
  },
  clearBtn: {
    fontSize: 13,
    color: '#007AFF',
  },
  // 收藏页标题
  favHeader: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  favTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  // 空状态
  empty: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 160,
  },
  emptyTitle: {
    fontSize: 16,
    color: '#999',
    marginTop: 16,
  },
  emptySub: {
    fontSize: 14,
    color: '#BDBDBD',
    marginTop: 4,
  },
});
