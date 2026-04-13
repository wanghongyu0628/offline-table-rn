// 行详情全屏页面 - 对应 AppFlowy 的 context.push(MobileRowDetailPage)
import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { MobileRowDetailPage } from '../../../database/grid/presentation/detail/MobileRowDetailPage';

export default function RowDetailScreen() {
  const { rowId } = useLocalSearchParams<{ rowId: string }>();

  if (!rowId) return null;

  return (
    <MobileRowDetailPage
      rowId={rowId}
      onBack={() => router.back()}
    />
  );
}
