// 底部导航栏 — AppFlowy 风格
// 3 个 Tab (Home/Search/Favorites) + 中间浮出创建按钮
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface TabInfo {
  name: string;
  icon: string;
  iconActive: string;
  label: string;
}

const TABS: TabInfo[] = [
  { name: 'home', icon: 'home-outline', iconActive: 'home', label: '首页' },
  { name: 'search', icon: 'search-outline', iconActive: 'search', label: '搜索' },
  { name: 'favorites', icon: 'heart-outline', iconActive: 'heart', label: '收藏' },
];

interface Props {
  activeTab: string;
  onTabPress: (tabName: string) => void;
  onCreatePress: () => void;
}

export const CustomTabBar: React.FC<Props> = ({ activeTab, onTabPress, onCreatePress }) => {
  return (
    <View style={s.container}>
      {/* 左侧 Tab: Home */}
      <TouchableOpacity style={s.tabItem} onPress={() => onTabPress('home')} activeOpacity={0.7}>
        <Ionicons
          name={activeTab === 'home' ? 'home' : 'home-outline'}
          size={24}
          color={activeTab === 'home' ? '#007AFF' : '#999'}
        />
        <Text style={[s.tabLabel, activeTab === 'home' && s.tabLabelActive]}>首页</Text>
      </TouchableOpacity>

      {/* 中间创建按钮 */}
      <TouchableOpacity style={s.createBtn} onPress={onCreatePress} activeOpacity={0.8}>
        <Ionicons name="add" size={28} color="#fff" />
      </TouchableOpacity>

      {/* 右侧两个 Tab: Search + Favorites */}
      <TouchableOpacity style={s.tabItem} onPress={() => onTabPress('search')} activeOpacity={0.7}>
        <Ionicons
          name={activeTab === 'search' ? 'search' : 'search-outline'}
          size={24}
          color={activeTab === 'search' ? '#007AFF' : '#999'}
        />
        <Text style={[s.tabLabel, activeTab === 'search' && s.tabLabelActive]}>搜索</Text>
      </TouchableOpacity>

      <TouchableOpacity style={s.tabItem} onPress={() => onTabPress('favorites')} activeOpacity={0.7}>
        <Ionicons
          name={activeTab === 'favorites' ? 'heart' : 'heart-outline'}
          size={24}
          color={activeTab === 'favorites' ? '#007AFF' : '#999'}
        />
        <Text style={[s.tabLabel, activeTab === 'favorites' && s.tabLabelActive]}>收藏</Text>
      </TouchableOpacity>
    </View>
  );
};

const s = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#fff',
    borderTopWidth: 0.5,
    borderTopColor: '#E0E0E0',
    paddingBottom: Platform.OS === 'ios' ? 28 : 8,
    paddingTop: 6,
    paddingHorizontal: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  tabLabel: {
    fontSize: 10,
    color: '#999',
    marginTop: 2,
  },
  tabLabelActive: {
    color: '#007AFF',
  },
  createBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#007AFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -20,
    marginHorizontal: 8,
    shadowColor: '#007AFF',
    shadowOpacity: 0.3,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
});
