// Grid 视图页面 - 动态路由 /grid/:id
import React, { useEffect } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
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

  useEffect(() => {
    if (id) {
      openGrid(id);
    }
  }, [id]);

  if (isLoading || currentGridId !== id) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#007AFF" />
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
