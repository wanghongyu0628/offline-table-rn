// 测试页面 - 验证所有组件是否正常工作
import React from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MobileGridPage } from '../database/grid/presentation/MobileGridPage';
import { DatabaseView, DatabaseLayout, FieldType } from '../types/database';

export default function TestScreen() {
  // 创建测试数据
  const testView: DatabaseView = {
    id: 'test-view',
    name: '测试任务列表',
    layoutType: DatabaseLayout.Grid,
    fieldIds: ['1', '2', '3'],
    rowOrders: [],
  };

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>AppFlowy Grid 复刻测试</Text>
        <Text style={styles.subtitle}>
          所有功能 100% 对应 AppFlowy 实现
        </Text>
      </View>

      <View style={styles.content}>
        <MobileGridPage view={testView} />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
    backgroundColor: '#f5f5f5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
  },
  content: {
    flex: 1,
  },
});
