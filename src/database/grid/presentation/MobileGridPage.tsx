// 移动端Grid页面 - 完全按照 AppFlowy 的布局结构
import { ExcelImporter } from "@/components/ExcelImporter";
import { GridSize } from "@/database/grid/layout/sizes";
import { useGridStore } from "@/store/useGridStore";
import { DatabaseView, isFieldVisible, FieldType } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState, useRef, useEffect } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { GestureDetector, Gesture } from "react-native-gesture-handler";
import { DraggableGridHeader } from "./widgets/header/DraggableGridHeader";
import { MobileGridFab } from "./widgets/fab/MobileGridFab";
import { DraggableRowList } from "./widgets/row/DraggableRowList";
import { CellEditor } from "./widgets/cell/edit/CellEditor";
import { ChecklistEditor } from "./widgets/cell/edit/ChecklistEditor";
import { CellData } from "./widgets/cell/types";
import { GridToolbar } from "./widgets/toolbar/GridToolbar";
import { FieldListSheet } from "./widgets/toolbar/FieldListSheet";
import { MoreMenu } from "./widgets/toolbar/MoreMenu";
import { SortBottomSheet } from "@/mobile/presentation/database/filter/MobileSortBottomSheet";
import { FilterBottomSheet } from "@/mobile/presentation/database/filter/MobileFilterBottomSheet";

interface Props {
  view: DatabaseView;
  onDeleted?: () => void;
  initialRowId?: string;
  shrinkWrap?: boolean;
  showBackButton?: boolean;
}

export const MobileGridPage: React.FC<Props> = ({
  view,
  onDeleted,
  initialRowId,
  shrinkWrap = false,
  showBackButton = false,
}) => {
  const fields = useGridStore((state) => state.fields);
  const rows = useGridStore((state) => state.rows);
  const isLoading = useGridStore((state) => state.isLoading);
  const createRow = useGridStore((state) => state.createRow);
  const reorderRow = useGridStore((state) => state.reorderRow);
  const updateCell = useGridStore((state) => state.updateCell);

  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showFieldList, setShowFieldList] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showSort, setShowSort] = useState(false);
  const [showFilter, setShowFilter] = useState(false);

  // 行内编辑状态
  const [editingCell, setEditingCell] = useState<{
    rowId: string;
    fieldId: string;
    fieldType: FieldType;
  } | null>(null);

  const sorts = useGridStore((state) => state.sorts);
  const filters = useGridStore((state) => state.filters);
  const getSortedFilteredRows = useGridStore((state) => state.getSortedFilteredRows);

  // 打开行详情 - 对应 AppFlowy 的 context.push
  const handleOpenRowDetail = (rowId: string) => {
    const gridId = useGridStore.getState().currentGridId || view.id;
    router.push({ pathname: '/grid/[id]/row-detail', params: { id: gridId, rowId } });
  };

  // 打开第一行详情
  const handleOpenFirstRow = () => {
    if (rows.length > 0) {
      handleOpenRowDetail(rows[0].id);
    }
  };

  // FAB 新建行 - 对应 AppFlowy: 创建行 + 立即打开详情页
  const handleFabCreateRow = () => {
    createRow(false);
    // createRow 追加到末尾，取最后一行 id
    const store = useGridStore.getState();
    const lastRow = store.rows[store.rows.length - 1];
    if (lastRow) {
      handleOpenRowDetail(lastRow.id);
    }
  };

  // 普通新建行按钮
  const handleCreateRow = () => {
    createRow(true);
  };

  // 行内编辑保存（文本/数字直接在格子内编辑）
  const handleInlineSave = (rowId: string, fieldId: string, value: any) => {
    updateCell(rowId, fieldId, value);
  };

  // 单元格点击 — Checkbox 立即切换，文本/数字行内编辑，其他类型弹编辑器
  const handleCellPress = (rowId: string, fieldId: string, fieldType: FieldType) => {
    if (fieldType === FieldType.Checkbox) {
      const store = useGridStore.getState();
      const row = store.rows.find((r) => r.id === rowId);
      const currentVal = row?.cells.get(fieldId)?.value;
      updateCell(rowId, fieldId, !currentVal);
    } else {
      setEditingCell({ rowId, fieldId, fieldType });
    }
  };

  const handleExcelImport = async (importedFields: any[], importedRows: any[]) => {
    const store = useGridStore.getState();
    if (store.currentGridId) {
      try {
        await store.importGridData(importedFields, importedRows);
      } catch (err) {
        console.error('导入持久化失败:', err);
        Alert.alert('导入失败', '数据保存到本地数据库时出错');
      }
    }
  };

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-white">
        <View className="flex-1 items-center justify-center bg-white">
          <ActivityIndicator size="large" color="#007AFF" />
        </View>
      </SafeAreaView>
    );
  }

  const visibleFields = fields.filter((f) => isFieldVisible(f.visibility));
  const contentWidth =
    (visibleFields.length + 1) * 200 + GridSize.horizontalHeaderPadding * 2;

  const horizontalScrollRef = useRef<ScrollView>(null);
  const prevFieldCount = useRef(visibleFields.length);

  // 纵向 ScrollView 手势引用，用于 blocksExternalGesture
  const verticalScrollGesture = Gesture.Native();

  // 新增字段后自动滚动到最右
  useEffect(() => {
    if (visibleFields.length > prevFieldCount.current) {
      setTimeout(() => {
        horizontalScrollRef.current?.scrollToEnd?.({ animated: true });
      }, 200);
    }
    prevFieldCount.current = visibleFields.length;
  }, [visibleFields.length]);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 bg-white">
        {/* Row 1: AppBar (h44) — 对应 AppFlowy FlowyAppBar */}
        <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, borderBottomWidth: 0.5, borderBottomColor: '#E0E0E0' }}>
          {showBackButton && (
            <TouchableOpacity onPress={() => router.back()} style={{ width: 40, height: 44, justifyContent: 'center', alignItems: 'center' }} activeOpacity={0.7}>
              <Ionicons name="chevron-back" size={22} color="#333" />
            </TouchableOpacity>
          )}
          <Text style={{ flex: 1, fontSize: 15, fontWeight: '500', color: '#333', lineHeight: 18 }} numberOfLines={1}>
            {view.name}
          </Text>
        </View>

        {/* Row 2: MobileTabBarHeader — 对应 AppFlowy mobile_tab_bar_header.dart */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', paddingLeft: 16, paddingTop: 14, paddingRight: 11 }}>
          <GridToolbar
            onFilterPress={() => setShowFilter(true)}
            onSortPress={() => setShowSort(true)}
            onPropertiesPress={() => setShowFieldList(true)}
            onMorePress={() => setShowMoreMenu(true)}
            onExcelPress={() => setShowExcelModal(true)}
            filterCount={filters.length}
            sortCount={sorts.length}
          />
        </View>

        {/* 纵向滚动容器 — 用 Native 手势让 ScrollView 参与手势系统 */}
        <GestureDetector gesture={verticalScrollGesture}>
          <ScrollView
            style={{ flex: 1 }}
            showsVerticalScrollIndicator={false}
          >
          {/* 横向滚动区域：表头 + 数据行 */}
          <ScrollView
            ref={horizontalScrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ width: contentWidth }}
            nestedScrollEnabled
          >
            <View>
              {/* 表头字段列表 — DraggableGridHeader 含点击菜单 */}
              <DraggableGridHeader
                visibleFields={visibleFields}
              />

              {/* 数据行列表 — 排序/过滤激活时禁用拖拽 */}
              <DraggableRowList
                rows={getSortedFilteredRows()}
                fields={fields}
                onRowPress={handleOpenRowDetail}
                onReorder={reorderRow}
                onCellPress={handleCellPress}
                onInlineSave={handleInlineSave}
                disabled={sorts.length > 0 || filters.length > 0}
                verticalScrollGesture={verticalScrollGesture}
              />

              {/* 新建行按钮 - 对应 AppFlowy _AddRowButton */}
              {/* 底部间距 100px - 对应 AppFlowy GridSize.footerContentInsets，避免被 FAB 遮挡 */}
              <View className="flex-row items-center" style={{ marginBottom: 100 }}>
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
                  <Text className="text-[15px] text-[#667085]">新建行</Text>
                </TouchableOpacity>
                <View style={{ width: GridSize.horizontalHeaderPadding }} />
              </View>
            </View>
          </ScrollView>
        </ScrollView>
        </GestureDetector>

        {/* FAB Buttons */}
        {!shrinkWrap && (
          <MobileGridFab
            onOpenFirstRow={handleOpenFirstRow}
            onCreateRow={handleFabCreateRow}
          />
        )}

        {/* Excel 导入导出弹窗 */}
        <ExcelImporter
          visible={showExcelModal}
          onClose={() => setShowExcelModal(false)}
          fields={fields}
          rows={rows}
          onImportSuccess={handleExcelImport}
        />

        {/* 字段管理菜单 */}
        <FieldListSheet
          visible={showFieldList}
          onClose={() => setShowFieldList(false)}
        />

        {/* 更多操作菜单 */}
        <MoreMenu
          visible={showMoreMenu}
          onClose={() => setShowMoreMenu(false)}
        />

        {/* 排序弹窗 */}
        <SortBottomSheet
          visible={showSort}
          onClose={() => setShowSort(false)}
        />

        {/* 过滤弹窗 */}
        <FilterBottomSheet
          visible={showFilter}
          onClose={() => setShowFilter(false)}
        />

        {/* 行内单元格编辑器 */}
        {editingCell && (() => {
          const row = rows.find((r) => r.id === editingCell.rowId);
          const cellValue = row?.cells.get(editingCell.fieldId)?.value ?? '';

          // Checklist 使用专用编辑器
          if (editingCell.fieldType === FieldType.Checklist) {
            return (
              <ChecklistEditor
                visible={true}
                value={cellValue}
                onClose={() => setEditingCell(null)}
                onSave={(value: any) => {
                  updateCell(editingCell.rowId, editingCell.fieldId, value);
                }}
              />
            );
          }

          const cellData: CellData = { fieldId: editingCell.fieldId, value: cellValue };
          const editingField = fields.find((f) => f.id === editingCell.fieldId);
          return (
            <CellEditor
              visible={true}
              cell={cellData}
              fieldType={editingCell.fieldType}
              field={editingField}
              onClose={() => setEditingCell(null)}
              onSave={(value: any) => {
                updateCell(editingCell.rowId, editingCell.fieldId, value);
                setEditingCell(null);
              }}
            />
          );
        })()}
      </View>
    </SafeAreaView>
  );
};
