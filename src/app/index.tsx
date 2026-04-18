// 首页 — AppFlowy 风格底部导航 + Tab 切换
import React, { useEffect, useState } from 'react';
import { FlatList, Text, TextInput, TouchableOpacity, View, StyleSheet, Alert } from 'react-native';
import Constants from 'expo-constants';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useGridStore } from '@/store/useGridStore';
import { HomeHeader } from '@/components/home/HomeHeader';
import { HomeTabBar } from '@/components/home/HomeTabBar';
import { GridCard } from '@/components/home/GridCard';
import { CustomTabBar } from '@/components/home/CustomTabBar';
import { CreateGridModal } from '@/components/home/CreateGridModal';
import { BackupRestoreModal } from '@/components/BackupRestoreModal';
import { getTotalStorageInfo, getAllGridsStorageInfo, formatFileSize, StorageInfo, getMediaDir } from '@/services/storageService';
import { checkApkUpdate, downloadApk, installApk } from '@/services/apkUpdateService';

type TabKey = 'home' | 'search' | 'tools';
type HomeSubTab = 'all' | 'recent' | 'saved';

// 工具列表
const TOOLS = [
  {
    id: 'qr-compare',
    title: '二维码对比',
    desc: '导入 Excel 编码列表，扫描图片二维码，对比差异并标记',
    icon: 'qr-code-outline' as const,
    color: '#007AFF',
    route: '/qr-compare' as const,
  },
  {
    id: 'backup-restore',
    title: '数据备份与恢复',
    desc: '备份所有数据到文件，或从备份文件恢复数据（防止卸载丢失）',
    icon: 'cloud-download-outline' as const,
    color: '#FF9500',
  },
  {
    id: 'check-update',
    title: '检查更新',
    desc: `当前版本 ${Constants.expoConfig?.version ?? '?'} — 检查是否有新版本`,
    icon: 'refresh-circle-outline' as const,
    color: '#34C759',
  },
];

export default function HomeScreen() {
  const [activeTab, setActiveTab] = useState<TabKey>('home');
  const [homeSubTab, setHomeSubTab] = useState<HomeSubTab>('all');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showBackupModal, setShowBackupModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [storageInfo, setStorageInfo] = useState<StorageInfo | null>(null);
  const [gridStorageMap, setGridStorageMap] = useState<Map<string, StorageInfo>>(new Map());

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
    refreshStorage();
  }, []);

  const handleCreate = async (name: string) => {
    const gridId = await createGrid(name);
    setShowCreateModal(false);
    router.push(`/grid/${gridId}`);
  };

  const refreshStorage = () => {
    getTotalStorageInfo().then(setStorageInfo).catch(() => {});
    getAllGridsStorageInfo().then(setGridStorageMap).catch(() => {});
  };

  const handleTabPress = (tabName: string) => {
    setActiveTab(tabName as TabKey);
    if (tabName === 'home') refreshStorage();
  };

  // 获取当前列表数据
  const getListData = () => {
    switch (activeTab) {
      case 'home':
        switch (homeSubTab) {
          case 'recent': return getRecentGrids();
          case 'saved': return getFavoriteGrids();
          default: return grids;
        }
      case 'search':
        return searchGrids(searchQuery);
      default:
        return grids;
    }
  };

  const displayGrids = getListData();

  // 空状态
  const renderEmpty = () => {
    const config = {
      home: (() => {
        if (homeSubTab === 'saved') return { icon: 'bookmark-outline' as const, title: '暂无收藏', sub: '滑动数据库卡片可添加收藏' };
        return { icon: 'grid-outline' as const, title: '尚无数据库', sub: '点击 + 创建一个' };
      })(),
      search: { icon: 'search-outline' as const, title: searchQuery ? '未找到匹配的数据库' : '输入关键词搜索数据库', sub: '' },
      tools: { icon: 'construct-outline' as const, title: '', sub: '' },
    }[activeTab];
    if (!config.title) return null;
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
      storage={gridStorageMap.get(item.id) ?? null}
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
      case 'tools':
        return (
          <View style={s.toolsHeader}>
            <Text style={s.toolsTitle}>工具</Text>
          </View>
        );
    }
  };

  // 渲染工具页面内容
  const renderToolsContent = () => (
    <FlatList
      data={TOOLS}
      keyExtractor={(item) => item.id}
      contentContainerStyle={s.toolsList}
      renderItem={({ item: tool }) => (
        <TouchableOpacity
          style={s.toolCard}
          onPress={async () => {
            if (tool.route) {
              router.push(tool.route);
            } else if (tool.id === 'backup-restore') {
              setShowBackupModal(true);
            } else if (tool.id === 'check-update') {
              try {
                const info = await checkApkUpdate();
                if (info.hasUpdate) {
                  Alert.alert(
                    '发现新版本',
                    info.note || `新版本 ${info.version} 可供下载。`,
                    [
                      { text: '稍后', style: 'cancel' },
                      {
                        text: '立即更新',
                        onPress: async () => {
                          try {
                            const fileUri = await downloadApk(info.url);
                            await installApk(fileUri);
                          } catch (e) {
                            Alert.alert('更新失败', '下载或安装过程中出错，请稍后重试。');
                          }
                        },
                      },
                    ]
                  );
                } else {
                  Alert.alert('已是最新版本', `当前版本已是最新，无需更新。`);
                }
              } catch {
                Alert.alert('检查失败', '无法连接更新服务器，请检查网络后重试。');
              }
            }
          }}
          activeOpacity={0.7}
        >
          <View style={[s.toolIcon, { backgroundColor: `${tool.color}15` }]}>
            <Ionicons name={tool.icon} size={28} color={tool.color} />
          </View>
          <View style={s.toolInfo}>
            <Text style={s.toolTitle}>{tool.title}</Text>
            <Text style={s.toolDesc}>{tool.desc}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="#CCC" />
        </TouchableOpacity>
      )}
    />
  );

  return (
    <SafeAreaView style={s.container}>
      {renderHeader()}
      {activeTab === 'tools' ? (
        renderToolsContent()
      ) : (
        <FlatList
          data={displayGrids}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          ListEmptyComponent={renderEmpty}
          contentContainerStyle={displayGrids.length === 0 ? { flex: 1 } : { paddingBottom: 20 }}
        />
      )}
      {/* 存储统计 — 点击查看详情 */}
      {storageInfo && activeTab === 'home' && (
        <TouchableOpacity
          style={{ paddingHorizontal: 16, paddingVertical: 6, flexDirection: 'row', justifyContent: 'center', borderTopWidth: 0.5, borderTopColor: '#E5E5E5', backgroundColor: '#FAFAFA' }}
          onPress={() => {
            const lines = grids.map((g) => {
              const dir = getMediaDir(g.name);
              return `${g.name}: ${dir.exists ? '有数据' : '空'}`;
            });
            const mediaBase = getMediaDir('').uri.replace(/\/$/, '');
            Alert.alert(
              '存储详情',
              `数据: ${formatFileSize(storageInfo.dbSize)}\n媒体: ${formatFileSize(storageInfo.mediaSize)}${storageInfo.mediaCount > 0 ? ` (${storageInfo.mediaCount}个文件)` : ''}\n\n保存路径:\n${mediaBase}\n\n各数据库:\n${lines.join('\n')}`,
            );
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="folder-outline" size={13} color="#999" style={{ marginRight: 4 }} />
          <Text style={{ fontSize: 12, color: '#999' }}>
            数据 {formatFileSize(storageInfo.dbSize)} · 媒体 {formatFileSize(storageInfo.mediaSize)}{storageInfo.mediaCount > 0 ? ` (${storageInfo.mediaCount}个文件)` : ''}
          </Text>
        </TouchableOpacity>
      )}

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
      <BackupRestoreModal
        visible={showBackupModal}
        onClose={() => setShowBackupModal(false)}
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
  // 工具页
  toolsHeader: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  toolsTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  toolsList: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 20,
  },
  toolCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    marginBottom: 12,
    gap: 14,
  },
  toolIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolInfo: {
    flex: 1,
  },
  toolTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  toolDesc: {
    fontSize: 13,
    color: '#999',
    marginTop: 3,
    lineHeight: 18,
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
