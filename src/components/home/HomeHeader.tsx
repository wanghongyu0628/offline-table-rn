// 首页顶部栏 — 标题 + 回收站入口
import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  onTrashPress: () => void;
}

export const HomeHeader: React.FC<Props> = ({ onTrashPress }) => {
  return (
    <View style={s.header}>
      <Text style={s.title}>我的数据库</Text>
      <TouchableOpacity style={s.trashBtn} onPress={onTrashPress} activeOpacity={0.7}>
        <Ionicons name="trash-outline" size={22} color="#666" />
      </TouchableOpacity>
    </View>
  );
};

const s = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  trashBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
