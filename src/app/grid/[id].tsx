// Grid 视图页面 - 动态路由 /grid/:id
import React, { useEffect } from 'react';
import { useLocalSearchParams, router } from 'expo-router';
import { ActivityIndicator, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGridStore } from '@/store/useGridStore';
import { MobileGridPage } from '@/database/grid/presentation/MobileGridPage';
import { DatabaseView, DatabaseLayout } from '@/types/database';

export default function GridScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const openGrid = useGridStore((s) => s.openGrid);
  const isLoading = useGridStore((s) => s.isLoading);
  const viewName = useGridStore((s) => s.viewName);
  const currentGridId = useGridStore((s) => s.currentGridId);
  const grids = useGridStore((s) => s.grids);

  useEffect(() => {
    if (id) {
      openGrid(id);
    }
  }, [id]);

  // Grid 被删除（不在 grids 列表中）→ 自动返回首页
  useEffect(() => {
    if (id && !isLoading && currentGridId !== id) {
      const timer = setTimeout(() => router.back(), 150);
      return () => clearTimeout(timer);
    }
  }, [id, isLoading, currentGridId]);

  if (isLoading || currentGridId !== id) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center bg-white gap-3">
          <ActivityIndicator size="large" color="#007AFF" />
          <Text className="text-[14px] text-[#999] mt-2">正在加载数据库...</Text>
        </View>
      </SafeAreaView>
    );
  }

  // 构造一个 DatabaseView 传给 MobileGridPage（兼容现有接口）
  const view: DatabaseView = {
    id: id!,
    name: viewName,
    layoutType: DatabaseLayout.Grid,
    fieldIds: [],
    rowOrders: [],
  };

  return <MobileGridPage view={view} showBackButton />;
}
