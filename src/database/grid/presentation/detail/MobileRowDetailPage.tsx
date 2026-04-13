// 移动端行详情页 - 对应 AppFlowy 的 mobile_card_detail_screen.dart
// 支持横向手势滑动切换行（对应 PageView）
import React, { useCallback, useRef, useState } from 'react';
import { View, FlatList, Dimensions, Modal } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useGridStore } from '@/store/useGridStore';
import { RowCover } from '@/types/database';
import { RowDetailAppBar } from './RowDetailAppBar';
import { RowDetailFab } from './RowDetailFab';
import { RowDetailContent } from './RowDetailContent';
import { CoverPicker } from './CoverPicker';

const SCREEN_WIDTH = Dimensions.get('window').width;

interface Props {
  rowId: string;
  onBack?: () => void;
}

export const MobileRowDetailPage: React.FC<Props> = ({ rowId, onBack }) => {
  const rows = useGridStore((s) => s.rows);
  const deleteRow = useGridStore((s) => s.deleteRow);
  const updateCover = useGridStore((s) => s.updateCover);

  const [showCoverPicker, setShowCoverPicker] = useState(false);

  const initialIndex = rows.findIndex((r) => r.id === rowId);
  const safeInitial = initialIndex >= 0 ? initialIndex : 0;
  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const flatListRef = useRef<FlatList>(null);

  const safeIndex = Math.min(currentIndex, Math.max(rows.length - 1, 0));
  const currentRow = rows[safeIndex];

  const handlePrevious = useCallback(() => {
    if (currentIndex <= 0) return;
    const newIndex = currentIndex - 1;
    flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
    setCurrentIndex(newIndex);
  }, [currentIndex]);

  const handleNext = useCallback(() => {
    if (currentIndex >= rows.length - 1) return;
    const newIndex = currentIndex + 1;
    flatListRef.current?.scrollToIndex({ index: newIndex, animated: true });
    setCurrentIndex(newIndex);
  }, [currentIndex, rows.length]);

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
    // 在当前行后面插入
    const store = useGridStore.getState();
    const newRows = [...store.rows];
    const insertAt = safeIndex + 1;
    newRows.splice(insertAt, 0, newRow);
    useGridStore.setState({ rows: newRows });
  }, [currentRow, safeIndex]);

  // 封面选择回调 - 对应 AppFlowy _onInsertNetworkFile
  const handleCoverSelect = useCallback((cover: RowCover) => {
    if (currentRow) {
      updateCover(currentRow.id, cover);
    }
    setShowCoverPicker(false);
  }, [currentRow, updateCover]);

  const handleMomentumScrollEnd = useCallback(
    (e: any) => {
      const newIndex = Math.round(e.nativeEvent.contentOffset.x / SCREEN_WIDTH);
      if (newIndex !== currentIndex && newIndex >= 0 && newIndex < rows.length) {
        setCurrentIndex(newIndex);
      }
    },
    [currentIndex, rows.length]
  );

  if (rows.length === 0) return null;

  return (
    <SafeAreaView className="flex-1 bg-white">
      {/* AppBar */}
      <RowDetailAppBar
        onClose={onBack ?? (() => {})}
        onDeleteRow={handleDeleteRow}
        onDuplicateRow={handleDuplicateRow}
        onAddCover={() => setShowCoverPicker(true)}
        hasCover={!!currentRow?.cover}
      />

      {/* PageView 横向滑动 */}
      <View className="flex-1 relative">
        <FlatList
          ref={flatListRef}
          data={rows}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <RowDetailContent rowId={item.id} />}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={safeInitial}
          onScrollToIndexFailed={() => {}}
          getItemLayout={(_, index) => ({
            length: SCREEN_WIDTH,
            offset: SCREEN_WIDTH * index,
            index,
          })}
          onMomentumScrollEnd={handleMomentumScrollEnd}
          initialNumToRender={3}
          maxToRenderPerBatch={3}
          windowSize={5}
        />

        {/* 浮动导航条 */}
        <RowDetailFab
          currentIndex={safeIndex}
          totalCount={rows.length}
          onPrevious={handlePrevious}
          onNext={handleNext}
        />
      </View>

      {/* 封面选择器 - 对应 AppFlowy FileUploadMenu */}
      <Modal visible={showCoverPicker} transparent animationType="slide" onRequestClose={() => setShowCoverPicker(false)}>
        <CoverPicker
          onSelect={handleCoverSelect}
          onClose={() => setShowCoverPicker(false)}
        />
      </Modal>
    </SafeAreaView>
  );
};
