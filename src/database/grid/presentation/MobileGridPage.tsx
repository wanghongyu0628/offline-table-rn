// 移动端Grid页面 — AppFlowy 风格 Column 布局
// 表头固定: 表头在垂直滚动区域外（Column 顶部）
// 水平同步: 仅 2 个 ScrollView（表头 + 内容区），1 次 scrollTo 同步
// 垂直虚拟化: 监听纵向偏移，只渲染可见行（absolute 定位）
// 状态优化: 不订阅 rows，用 rowIdKey 触发结构变更；稳定回调 + React.memo
import { ExcelImporter } from "@/components/ExcelImporter";
import { GridSize } from "@/database/grid/layout/sizes";
import { FilterBottomSheet } from "@/mobile/presentation/database/filter/MobileFilterBottomSheet";
import { SortBottomSheet } from "@/mobile/presentation/database/filter/MobileSortBottomSheet";
import { useGridStore } from "@/store/useGridStore";
import { DatabaseView, FieldType, isFieldVisible } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ActivityIndicator,
  Alert,
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { CellEditor } from "./widgets/cell/edit/CellEditor";
import { ChecklistEditor } from "./widgets/cell/edit/ChecklistEditor";
import { CellData } from "./widgets/cell/types";
import { MobileGridFab } from "./widgets/fab/MobileGridFab";
import { DraggableGridHeader } from "./widgets/header/DraggableGridHeader";
import { MobileGridRow } from "./widgets/row/MobileGridRow";
import { FieldListSheet } from "./widgets/toolbar/FieldListSheet";
import { GridToolbar } from "./widgets/toolbar/GridToolbar";
import { MoreMenu } from "./widgets/toolbar/MoreMenu";

interface Props {
  view: DatabaseView;
  onDeleted?: () => void;
  initialRowId?: string;
  shrinkWrap?: boolean;
  showBackButton?: boolean;
}

const ROW_HEIGHT = GridSize.rowHeight; // 52
const BUFFER_ROWS = 5;

// === 独立的编辑弹窗组件（精确 selector，不影响父组件） ===
const EditingCellOverlay: React.FC<{
  editingCell: { rowId: string; fieldId: string; fieldType: FieldType };
  fields: any[];
  onClose: () => void;
}> = ({ editingCell, fields, onClose }) => {
  const updateCell = useGridStore((s) => s.updateCell);
  const row = useGridStore(
    useCallback(
      (s) => s.rows.find((r) => r.id === editingCell.rowId),
      [editingCell.rowId],
    ),
  );
  const cellValue = row?.cells.get(editingCell.fieldId)?.value ?? "";

  if (editingCell.fieldType === FieldType.Checklist) {
    return (
      <ChecklistEditor
        visible={true}
        value={cellValue}
        onClose={onClose}
        onSave={(value: any) => {
          updateCell(editingCell.rowId, editingCell.fieldId, value);
        }}
      />
    );
  }

  const cellData: CellData = { fieldId: editingCell.fieldId, value: cellValue };
  const editingField = fields.find((f: any) => f.id === editingCell.fieldId);
  return (
    <CellEditor
      visible={true}
      cell={cellData}
      fieldType={editingCell.fieldType}
      field={editingField}
      onClose={onClose}
      onSave={(value: any) => {
        updateCell(editingCell.rowId, editingCell.fieldId, value);
        onClose();
      }}
    />
  );
};

export const MobileGridPage: React.FC<Props> = ({
  view,
  onDeleted,
  initialRowId,
  shrinkWrap = false,
  showBackButton = false,
}) => {
  // === 精确订阅：不订阅 rows 数组，避免 cell 编辑触发父组件重渲染 ===
  const fields = useGridStore((state) => state.fields);
  const isLoading = useGridStore((state) => state.isLoading);
  const createRow = useGridStore((state) => state.createRow);
  const updateCell = useGridStore((state) => state.updateCell);
  const sorts = useGridStore((state) => state.sorts);
  const filters = useGridStore((state) => state.filters);
  // rowIdKey: 只有增删行时才变化的字符串，用于 memo displayRowIds
  const rowIdKey = useGridStore((s) => s.rows.map((r) => r.id).join(","));

  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showFieldList, setShowFieldList] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    fieldId: string;
    fieldType: FieldType;
  } | null>(null);

  // === 稳定回调（useCallback，不依赖 rows） ===

  const handleOpenRowDetail = useCallback(
    (rowId: string) => {
      const gridId = useGridStore.getState().currentGridId || view.id;
      router.push({
        pathname: "/grid/[id]/row-detail",
        params: { id: gridId, rowId },
      });
    },
    [view.id],
  );

  const handleOpenFirstRow = useCallback(() => {
    const storeRows = useGridStore.getState().rows;
    if (storeRows.length > 0) {
      handleOpenRowDetail(storeRows[0].id);
    }
  }, [handleOpenRowDetail]);

  const handleFabCreateRow = useCallback(() => {
    createRow(false);
    const store = useGridStore.getState();
    const lastRow = store.rows[store.rows.length - 1];
    if (lastRow) {
      handleOpenRowDetail(lastRow.id);
    }
  }, [createRow, handleOpenRowDetail]);

  const handleCreateRow = useCallback(() => {
    createRow(true);
  }, [createRow]);

  const handleCellPress = useCallback(
    (rowId: string, fieldId: string, fieldType: FieldType) => {
      useGridStore.getState().setSelectedCell({ rowId, fieldId });
      if (fieldType === FieldType.Checkbox) {
        const store = useGridStore.getState();
        const row = store.rows.find((r) => r.id === rowId);
        const currentVal = row?.cells.get(fieldId)?.value;
        updateCell(rowId, fieldId, !currentVal);
      } else {
        // 所有类型统一弹 Modal 编辑
        setEditingCell({ rowId, fieldId, fieldType });
      }
    },
    [updateCell],
  );

  const handleExcelImport = useCallback(
    async (importedFields: any[], importedRows: any[]) => {
      const store = useGridStore.getState();
      if (store.currentGridId) {
        try {
          await store.importGridData(importedFields, importedRows);
        } catch (err) {
          console.error("导入持久化失败:", err);
          Alert.alert("导入失败", "数据保存到本地数据库时出错");
        }
      }
    },
    [],
  );

  // === 可见字段和内容宽度 ===

  const visibleFields = useMemo(
    () => fields.filter((f) => isFieldVisible(f.visibility)),
    [fields],
  );
  const contentWidth =
    (visibleFields.length + 1) * 200 + GridSize.horizontalHeaderPadding * 2;

  // 稳定 contentContainerStyle 引用 — 避免每次 render 创建新对象触发 ScrollView 重布局
  const headerContentStyle = useMemo(
    () => ({ width: contentWidth }),
    [contentWidth],
  );
  const contentContentStyle = useMemo(
    () => ({ width: contentWidth }),
    [contentWidth],
  );

  // === 水平滚动同步（仅 2 个 ScrollView：表头 + 内容区） ===

  const scrollXRef = useRef(0);
  const syncingRef = useRef(false);
  const headerScrollRef = useRef<ScrollView>(null);
  const contentScrollRef = useRef<ScrollView>(null);

  // 表头滚动回调 — 稳定引用，不写在 JSX 里
  const handleHeaderScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = e.nativeEvent.contentOffset.x;
      // 跳过微小偏移，减少不必要的 scrollTo 调用
      if (Math.abs(x - scrollXRef.current) < 0.5) return;
      if (syncingRef.current) return;
      syncingRef.current = true;
      scrollXRef.current = x;
      contentScrollRef.current?.scrollTo?.({ x, animated: false });
      requestAnimationFrame(() => { syncingRef.current = false; });
    },
    [],
  );

  // 内容区水平滚动回调 — 稳定引用
  const handleContentHorizontalScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const x = e.nativeEvent.contentOffset.x;
      if (Math.abs(x - scrollXRef.current) < 0.5) return;
      if (syncingRef.current) return;
      syncingRef.current = true;
      scrollXRef.current = x;
      headerScrollRef.current?.scrollTo?.({ x, animated: false });
      requestAnimationFrame(() => { syncingRef.current = false; });
    },
    [],
  );

  // 新增字段后自动滚动到最右
  const prevFieldCount = useRef(visibleFields.length);
  useEffect(() => {
    if (visibleFields.length > prevFieldCount.current) {
      setTimeout(() => {
        headerScrollRef.current?.scrollToEnd?.({ animated: true });
      }, 200);
    }
    prevFieldCount.current = visibleFields.length;
  }, [visibleFields.length]);

  // === 垂直虚拟化 ===

  // displayRowIds 只在行结构变化时重新计算（增删行、排序、过滤）
  const displayRowIds = useMemo(() => {
    const store = useGridStore.getState();
    return store.getSortedFilteredRows().map((r) => r.id);
    // rowIdKey: 行增删才变；sorts/filters: 排序过滤才变；fields: 字段变更才变
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowIdKey, sorts, filters, fields]);

  const totalHeight = displayRowIds.length * ROW_HEIGHT;
  const viewportHeight = useMemo(
    () => GridSize.screenHeight - 80 - 32 - 48,
    [],
  );

  // 可见行范围 — 只在范围变化时触发重渲染
  const [visibleRange, setVisibleRange] = useState({ start: 0, end: 20 });

  const handleVerticalScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetY = e.nativeEvent.contentOffset.y;
      const rowCount = displayRowIds.length;

      const newStart = Math.max(
        0,
        Math.floor(offsetY / ROW_HEIGHT) - BUFFER_ROWS,
      );
      const newEnd = Math.min(
        rowCount - 1,
        Math.ceil((offsetY + viewportHeight) / ROW_HEIGHT) + BUFFER_ROWS,
      );

      setVisibleRange((prev) => {
        if (prev.start !== newStart || prev.end !== newEnd) {
          return { start: newStart, end: newEnd };
        }
        return prev;
      });
    },
    [displayRowIds.length, viewportHeight],
  );

  // 只渲染可见行 — 依赖全稳定，cell 编辑不会触发重算
  const visibleRowElements = useMemo(() => {
    const result: React.ReactElement[] = [];
    for (let i = visibleRange.start; i <= visibleRange.end; i++) {
      const rowId = displayRowIds[i];
      if (!rowId) continue;
      result.push(
        <View
          key={rowId}
          style={{
            position: "absolute",
            top: i * ROW_HEIGHT,
            left: 0,
            right: 0,
            height: ROW_HEIGHT,
          }}
        >
          <MobileGridRow
            rowId={rowId}
            fields={visibleFields}
            onRowPress={handleOpenRowDetail}
            onCellPress={handleCellPress}
          />
        </View>,
      );
    }
    return result;
  }, [
    displayRowIds,
    visibleRange,
    visibleFields,
    handleOpenRowDetail,
    handleCellPress,
  ]);

  // === 加载中 ===

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 bg-white">
        {/* Row 1: AppBar */}
        <View
          style={{
            height: 44,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingHorizontal: 4,
          }}
        >
          {showBackButton && (
            <TouchableOpacity
              onPress={() => router.back()}
              style={{
                width: 44,
                height: 44,
                justifyContent: "center",
                alignItems: "center",
              }}
              activeOpacity={0.7}
            >
              <Ionicons name="chevron-back" size={24} color="#333" />
            </TouchableOpacity>
          )}
          <View style={{ flex: 1 }} />
          <TouchableOpacity
            onPress={() => setShowMoreMenu(true)}
            style={{
              width: 44,
              height: 44,
              justifyContent: "center",
              alignItems: "center",
            }}
            activeOpacity={0.7}
          >
            <Ionicons name="ellipsis-horizontal" size={22} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Row 1.5: 数据库名称 */}
        <View
          style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 }}
        >
          <Text
            style={{
              fontSize: 26,
              fontWeight: "700",
              color: "#333",
              lineHeight: 32,
            }}
            numberOfLines={1}
          >
            {view.name}
          </Text>
        </View>

        {/* Row 2: Toolbar */}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "flex-end",
            paddingLeft: 16,
            paddingRight: 11,
          }}
        >
          <GridToolbar
            onFilterPress={() => setShowFilter(true)}
            onSortPress={() => setShowSort(true)}
            onPropertiesPress={() => setShowFieldList(true)}
            onExcelPress={() => setShowExcelModal(true)}
            filterCount={filters.length}
            sortCount={sorts.length}
          />
        </View>

        {/* Row 3: 固定表头 — 在垂直滚动区域外，不随纵向滚动 */}
        <ScrollView
          ref={headerScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={headerContentStyle}
          style={{ maxHeight: 48 }}
          scrollEventThrottle={64}
          onScroll={handleHeaderScroll}
          removeClippedSubviews={true}
        >
          <DraggableGridHeader visibleFields={visibleFields} />
        </ScrollView>

        {/* Row 4: 内容区 — 垂直滚动（虚拟化）+ 水平滚动（同步表头） */}
        <ScrollView
          style={{ flex: 1 }}
          onScroll={handleVerticalScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <ScrollView
            ref={contentScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={contentContentStyle}
            scrollEventThrottle={64}
            onScroll={handleContentHorizontalScroll}
            nestedScrollEnabled
            removeClippedSubviews={true}
          >
            <View style={{ width: contentWidth }}>
              {/* 虚拟化行容器 */}
              <View
                style={{
                  height: totalHeight,
                  width: contentWidth,
                  overflow: "hidden",
                }}
              >
                {visibleRowElements}
              </View>

              {/* 新建行按钮 */}
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  marginBottom: 100,
                }}
              >
                <View style={{ width: GridSize.horizontalHeaderPadding }} />
                <TouchableOpacity
                  style={{
                    flex: 1,
                    flexDirection: "row",
                    alignItems: "center",
                    justifyContent: "flex-start",
                    paddingHorizontal: 20,
                    paddingVertical: 14,
                    gap: 12,
                    height: 54,
                    backgroundColor: "#fff",
                    borderBottomLeftRadius: 24,
                    borderBottomRightRadius: 24,
                    borderLeftWidth: 1,
                    borderLeftColor: "#e0e0e0",
                    borderRightWidth: 1,
                    borderRightColor: "#e0e0e0",
                    borderBottomWidth: 1,
                    borderBottomColor: "#e0e0e0",
                  }}
                  onPress={handleCreateRow}
                  activeOpacity={0.7}
                >
                  <Ionicons name="add" size={18} color="#667085" />
                  <Text style={{ fontSize: 15, color: "#667085" }}>新建行</Text>
                </TouchableOpacity>
                <View style={{ width: GridSize.horizontalHeaderPadding }} />
              </View>
            </View>
          </ScrollView>
        </ScrollView>

        {/* FAB */}
        {!shrinkWrap && (
          <MobileGridFab
            onOpenFirstRow={handleOpenFirstRow}
            onCreateRow={handleFabCreateRow}
          />
        )}

        {/* 弹窗集合 */}
        <ExcelImporter
          visible={showExcelModal}
          onClose={() => setShowExcelModal(false)}
          fields={fields}
          onImportSuccess={handleExcelImport}
        />
        <FieldListSheet
          visible={showFieldList}
          onClose={() => setShowFieldList(false)}
        />
        <MoreMenu
          visible={showMoreMenu}
          onClose={() => setShowMoreMenu(false)}
        />
        <SortBottomSheet
          visible={showSort}
          onClose={() => setShowSort(false)}
        />
        <FilterBottomSheet
          visible={showFilter}
          onClose={() => setShowFilter(false)}
        />

        {/* 编辑弹窗 — 独立组件，精确 selector */}
        {editingCell && (
          <EditingCellOverlay
            editingCell={editingCell}
            fields={visibleFields}
            onClose={() => setEditingCell(null)}
          />
        )}
      </View>
    </SafeAreaView>
  );
};
