// 内嵌 Tab 切换 — All | Recent | Saved，AppFlowy 风格下划线指示器
import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';

type TabKey = 'all' | 'recent' | 'saved';

interface Props {
  activeTab: TabKey;
  onTabChange: (tab: TabKey) => void;
}

const TABS: { key: TabKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'recent', label: 'Recent' },
  { key: 'saved', label: 'Saved' },
];

export const HomeTabBar: React.FC<Props> = ({ activeTab, onTabChange }) => {
  return (
    <View style={s.container}>
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        return (
          <TouchableOpacity
            key={tab.key}
            style={s.tab}
            onPress={() => onTabChange(tab.key)}
            activeOpacity={0.7}
          >
            <Text style={[s.tabText, isActive && s.tabTextActive]}>
              {tab.label}
            </Text>
            {isActive && <View style={s.indicator} />}
          </TouchableOpacity>
        );
      })}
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
