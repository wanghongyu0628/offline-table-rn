// 内嵌 Tab 切换 — All | Recent，AppFlowy 风格下划线指示器
import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';

type TabKey = 'recent' | 'all';

interface Props {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

export const HomeTabBar: React.FC<Props> = ({ activeTab, onTabChange }) => {
  return (
    <View style={s.container}>
      <TouchableOpacity
        style={s.tab}
        onPress={() => onTabChange('all')}
        activeOpacity={0.7}
      >
        <Text style={[s.tabText, activeTab === 'all' && s.tabTextActive]}>All</Text>
        {activeTab === 'all' && <View style={s.indicator} />}
      </TouchableOpacity>

      <TouchableOpacity
        style={s.tab}
        onPress={() => onTabChange('recent')}
        activeOpacity={0.7}
      >
        <Text style={[s.tabText, activeTab === 'recent' && s.tabTextActive]}>Recent</Text>
        {activeTab === 'recent' && <View style={s.indicator} />}
      </TouchableOpacity>
    </View>
  );
};

const s = StyleSheet.create({
  container: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 4,
    gap: 24,
  },
  tab: {
    alignItems: 'center',
    paddingBottom: 6,
  },
  tabText: {
    fontSize: 15,
    color: '#999',
  },
  tabTextActive: {
    color: '#333',
    fontWeight: '600',
  },
  indicator: {
    width: 28,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#007AFF',
    marginTop: 4,
  },
});
