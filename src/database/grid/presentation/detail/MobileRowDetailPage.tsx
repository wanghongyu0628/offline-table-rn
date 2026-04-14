// 移动端行详情页 - 对应 AppFlowy 的 mobile_card_detail_screen.dart
// 支持横向手势滑动切换行（对应 PageView）
//
// 核心设计（对照 AppFlowy MobileRowDetailBloc + PageController）：
// 1. 以 rowId 为锚点跟踪当前位置（非 index），与 AppFlowy currentRowId 一致
// 2. rows 用 useMemo + rowIdKey 依赖，cell 编辑不触发 data 变化
// 3. 所有 FlatList 回调 useCallback，防止 inline function 引发整页重渲染
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, FlatList, Dimensions, ListRenderItemInfo } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGridStore } from '@/store/useGridStore';
import { Row } from '@/types/database';
import { RowDetailAppBar } from './RowDetailAppBar';
import { RowDetailFab } from './RowDetailFab';
import { RowDetailContent } from './RowDetailContent';

const SCREEN_WIDTH = Dimensions.get('window').width;

interface Props {
  rowId: string;
  onBack?: () => void;
}

export const MobileRowDetailPage: React.FC<Props> = ({ rowId, onBack }) => {
  const deleteRow = useGridStore((s) => s.deleteRow);

  // 订阅排序/过滤状态变化，确保 rows memo 及时刷新
  const rowIdKey = useGridStore((s) => s.rows.map((r) => r.id).join(','));
  const sorts = useGridStore((s) => s.sorts);
  const filters = useGridStore((s) => s.filters);
  const rows = useMemo(() => {
    return useGridStore.getState().getSortedFilteredRows();
  }, [rowIdKey, sorts, filters]);

  // 以 rowId 为锚点（对应 AppFlowy MobileRowDetailState.currentRowId）
  const currentRowIdRef = useRef(rowId);
  const [currentRowId, setCurrentRowId] = useState(() => {
    return rows.some((r) => r.id === rowId) ? rowId : (rows[0]?.id ?? '');
  });

  // rowId prop 变化时（路由复用组件）同步更新锚点
  useEffect(() => {
    const newRows = useGridStore.getState().getSortedFilteredRows();
    const exists = newRows.some((r) => r.id === rowId);
    const targetId = exists ? rowId : (newRows[0]?.id ?? '');
    if (targetId !== currentRowIdRef.current) {
      currentRowIdRef.current = targetId;
      setCurrentRowId(targetId);
    }
  }, [rowId]);

  // 从 rowId 派生 index — 每次渲染重新计算，保证与 rows 一致
  // 对应 AppFlowy: state.rowInfos.indexWhere((r) => r.rowId == currentRowId)
  const currentIndex = useMemo(() => {
    const idx = rows.findIndex((r) => r.id === currentRowId);
    return idx >= 0 ? idx : 0;
  }, [rows, currentRowId]);

  const currentRow = rows[currentIndex];
  const flatListRef = useRef<FlatList>(null);

  // ---- 所有 FlatList 回调全部 useCallback，避免 inline function 引发重渲染 ----

  const keyExtractor = useCallback((item: Row) => item.id, []);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<Row>) => (
      <View style={{ width: SCREEN_WIDTH }}>
        <RowDetailContent rowId={item.id} />
      </View>
    ),
    [],
  );

  const getItemLayout = useCallback(
    (_: any, index: number) => ({
      length: SCREEN_WIDTH,
      offset: SCREEN_WIDTH * index,
      index,
    }),
    [],
  );

  // ---- 导航（对照 AppFlowy PageController.previousPage / nextPage）----

  // 滑动结束 → 同步 rowId（对应 AppFlowy onPageChanged → changeRowId）
  const handleMomentumScrollEnd = useCallback(
    (e: any) => {
      const newIndex = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
      const clamped = Math.max(0, Math.min(newIndex, rows.length - 1));
      const newRowId = rows[clamped]?.id;
      if (newRowId && newRowId !== currentRowIdRef.current) {
        currentRowIdRef.current = newRowId;
        setCurrentRowId(newRowId);
      }
    },
    [rows],
  );

  // 从 ref 读取最新 rowId，基于排序/过滤后的 rows 做边界检查
  const handlePrevious = useCallback(() => {
    const idx = rows.findIndex((r) => r.id === currentRowIdRef.current);
    if (idx <= 0) return;
    const newIdx = idx - 1;
    const newRowId = rows[newIdx].id;
    currentRowIdRef.current = newRowId;
    setCurrentRowId(newRowId);
    flatListRef.current?.scrollToIndex({ index: newIdx, animated: true });
  }, [rows]);

  const handleNext = useCallback(() => {
    const idx = rows.findIndex((r) => r.id === currentRowIdRef.current);
    if (idx < 0 || idx >= rows.length - 1) return;
    const newIdx = idx + 1;
    const newRowId = rows[newIdx].id;
    currentRowIdRef.current = newRowId;
    setCurrentRowId(newRowId);
    flatListRef.current?.scrollToIndex({ index: newIdx, animated: true });
  }, [rows]);

  // ---- 业务操作 ----

  const handleDeleteRow = useCallback(() => {
    if (currentRow) {
      deleteRow(currentRow.id);
      onBack?.();
    }
  }, [currentRow, deleteRow, onBack]);

  // 对应 AppFlowy 的 DuplicateRow
  const handleDuplicateRow = useCallback(() => {
    if (!currentRow) return;
    const newCells = new Map(currentRow.cells);
    const newRow = {
      id: `row_${Date.now()}`,
      cells: newCells,
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      height: 52,
      visibility: true,
    };
    const store = useGridStore.getState();
    const newRows = [...store.rows];
    const insertAt = currentIndex + 1;
    newRows.splice(insertAt, 0, newRow);
    useGridStore.setState({ rows: newRows });
  }, [currentRow, currentIndex]);

  // 滚动失败时延迟重试
  const handleScrollToIndexFailed = useCallback(
    (info: { index: number; highestMeasuredFrameIndex: number; averageItemLength: number }) => {
      setTimeout(() => {
        flatListRef.current?.scrollToIndex({ index: info.index, animated: false });
      }, 100);
    },
    [],
  );

  if (rows.length === 0) return null;

  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* AppBar */}
      <RowDetailAppBar
        onClose={onBack ?? (() => {})}
        onDeleteRow={handleDeleteRow}
        onDuplicateRow={handleDuplicateRow}
      />

      {/* PageView 横向滑动 */}
      <View className="flex-1 relative">
        <FlatList
          ref={flatListRef}
          data={rows}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={currentIndex}
          onScrollToIndexFailed={handleScrollToIndexFailed}
          getItemLayout={getItemLayout}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          initialNumToRender={5}
          maxToRenderPerBatch={5}
          windowSize={21}
          removeClippedSubviews={true}
          style={{ flex: 1 }}
        />

        {/* 浮动导航条 - index 从 currentRowId 派生 */}
        <RowDetailFab
          currentIndex={currentIndex}
          totalCount={rows.length}
          onPrevious={handlePrevious}
          onNext={handleNext}
        />
      </View>
    </SafeAreaView>
  );
};
