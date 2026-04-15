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
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Animated, {
  useAnimatedScrollHandler,
  useAnimatedRef,
  scrollTo,
  useSharedValue,
} from "react-native-reanimated";
import { CellEditor } from "./widgets/cell/edit/CellEditor";
import { ChecklistEditor } from "./widgets/cell/edit/ChecklistEditor";
import { CellData } from "./widgets/cell/types";
import { isInlineEditableType } from "./widgets/cell/CellContainer";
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
  const renameGrid = useGridStore((state) => state.renameGrid);
  const currentGridId = useGridStore((state) => state.currentGridId);
  // rowIdKey: 只有增删行时才变化的字符串，用于 memo displayRowIds
  const rowIdKey = useGridStore((s) => s.rows.map((r) => r.id).join(","));

  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showFieldList, setShowFieldList] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSort, setShowSort] = useState(false);
  const [editingName, setEditingName] = useState<string | null>(null);
  const [showFilter, setShowFilter] = useState(false);
  const [headerDragActive, setHeaderDragActive] = useState(false);

  // 行内编辑状态（UI 线程用，拦截 auto-scroll）
  // 注意：不在组件中直接订阅 selectedCell，避免选中变化触发整页重渲染影响行内编辑
  const inlineEditingSV = useSharedValue(false);
  useEffect(() => {
    const unsub = useGridStore.subscribe((state, prev) => {
      if (state.selectedCell !== prev.selectedCell) {
        const cell = state.selectedCell;
        const ft = cell ? state.fields.find((f) => f.id === cell.fieldId)?.type : undefined;
        inlineEditingSV.value = cell !== null && isInlineEditableType(ft ?? FieldType.RichText);
      }
    });
    return unsub;
  }, [fields]);

  // === 水平滚动同步（UI 线程 — 仅从用户正在拖动的一方同步，编辑态拦截 auto-scroll） ===

  const headerScrollRef = useAnimatedRef<ScrollView>();
  const contentScrollRef = useAnimatedRef<ScrollView>();
  const activeScroller = useSharedValue<'none' | 'header' | 'content'>('none');
  const savedScrollX = useSharedValue(0);
  const isCorrectingSV = useSharedValue(false);

  // 表头滚动 → 同步内容区
  const headerScrollHandler = useAnimatedScrollHandler({
    onBeginDrag: () => { activeScroller.value = 'header'; },
    onMomentumEnd: () => { activeScroller.value = 'none'; },
    onScroll: (event) => {
      const x = event.contentOffset.x;
      if (activeScroller.value === 'header') {
        savedScrollX.value = x;
        scrollTo(contentScrollRef, x, 0, false);
      }
    },
  });

  // 内容区水平滚动 → 同步表头；编辑态拦截 auto-scroll 弹回原位
  const contentHorizontalScrollHandler = useAnimatedScrollHandler({
    onBeginDrag: () => {
      activeScroller.value = 'content';
      isCorrectingSV.value = false;
    },
    onMomentumEnd: () => { activeScroller.value = 'none'; },
    onScroll: (event) => {
      const x = event.contentOffset.x;
      // 用户正在拖动 → 正常同步
      if (activeScroller.value === 'content') {
        savedScrollX.value = x;
        scrollTo(headerScrollRef, x, 0, false);
        return;
      }
      // 纠正滚动触发的 onScroll → 忽略
      if (isCorrectingSV.value) {
        isCorrectingSV.value = false;
        return;
      }
      // 非用户拖动（Android auto-scroll-to-focus）：编辑态弹回原位
      if (inlineEditingSV.value && Math.abs(x - savedScrollX.value) > 0.5) {
        isCorrectingSV.value = true;
        scrollTo(contentScrollRef, savedScrollX.value, 0, false);
        scrollTo(headerScrollRef, savedScrollX.value, 0, false);
      }
    },
  });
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
    const store = useGridStore.getState();
    // 优先打开选中单元格所在行，否则打开第一行
    const targetRowId = store.selectedCell?.rowId || store.rows[0]?.id;
    if (targetRowId) {
      handleOpenRowDetail(targetRowId);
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
      } else if ([
        FieldType.RichText, FieldType.Number, FieldType.URL,
        FieldType.Email, FieldType.PhoneNumber,
      ].includes(fieldType)) {
        // 文本/数字类型：行内编辑（选中即编辑），不弹 Modal
      } else {
        // 其他类型弹 Modal 编辑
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

        {/* Row 1.5: 数据库名称 — 点击切换为 TextInput 编辑，避免常驻 TextInput 抢占焦点 */}
        <View
          style={{ paddingHorizontal: 16, paddingTop: 8, paddingBottom: 8 }}
        >
          {editingName !== null ? (
            <TextInput
              autoFocus
              style={{
                fontSize: 26,
                fontWeight: "700",
                color: "#333",
                lineHeight: 32,
                paddingVertical: 0,
                paddingHorizontal: 0,
              }}
              value={editingName}
              onChangeText={setEditingName}
              onBlur={() => {
                const finalName = editingName.trim() || 'Untitled';
                setEditingName(null);
                if (currentGridId && finalName !== view.name) {
                  renameGrid(currentGridId, finalName);
                }
              }}
              numberOfLines={1}
              returnKeyType="done"
            />
          ) : (
            <TouchableOpacity
              onPress={() => setEditingName(view.name)}
              activeOpacity={0.6}
              style={{ paddingVertical: 0 }}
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
            </TouchableOpacity>
          )}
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
        <Animated.ScrollView
          ref={headerScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={headerContentStyle}
          style={{ maxHeight: 48 }}
          scrollEventThrottle={16}
          onScroll={headerScrollHandler}
          scrollEnabled={!headerDragActive}
          removeClippedSubviews={true}
        >
          <DraggableGridHeader visibleFields={visibleFields} onDragStateChange={setHeaderDragActive} />
        </Animated.ScrollView>

        {/* Row 4: 内容区 — 垂直滚动（虚拟化）+ 水平滚动（同步表头） */}
        <ScrollView
          style={{ flex: 1 }}
          onScroll={handleVerticalScroll}
          scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}
        >
          <Animated.ScrollView
            ref={contentScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={contentContentStyle}
            scrollEventThrottle={16}
            onScroll={contentHorizontalScrollHandler}
            scrollEnabled={!headerDragActive}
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
          </Animated.ScrollView>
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
