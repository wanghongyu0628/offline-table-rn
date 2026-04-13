// 移动端Grid页面 - 完全按照 AppFlowy 的布局结构
import { ExcelImporter } from "@/components/ExcelImporter";
import { GridSize } from "@/database/grid/layout/sizes";
import { useGridStore } from "@/store/useGridStore";
import { DatabaseView, isFieldVisible } from "@/types/database";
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
import { DraggableGridHeader } from "./widgets/header/DraggableGridHeader";
import { MobileGridFab } from "./widgets/fab/MobileGridFab";
import { MobileGridRow } from "./widgets/row/MobileGridRow";
import { GridToolbar } from "./widgets/toolbar/GridToolbar";
import { FieldListSheet } from "./widgets/toolbar/FieldListSheet";
import { MoreMenu } from "./widgets/toolbar/MoreMenu";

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

  const [showExcelModal, setShowExcelModal] = useState(false);
  const [showFieldList, setShowFieldList] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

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
        {/* 固定顶部：工具栏 */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#e0e0e0]">
          <View className="flex-row items-center flex-1">
            {showBackButton && (
              <TouchableOpacity onPress={() => router.back()} className="mr-2" activeOpacity={0.7}>
                <Ionicons name="chevron-back" size={24} color="#333" />
              </TouchableOpacity>
            )}
            <Text className="text-[17px] font-semibold text-[#333]" numberOfLines={1}>
              {view.name}
            </Text>
          </View>
          <GridToolbar
            onFilterPress={() => console.log("Filter")}
            onSortPress={() => console.log("Sort")}
            onPropertiesPress={() => setShowFieldList(true)}
            onMorePress={() => setShowMoreMenu(true)}
            onExcelPress={() => setShowExcelModal(true)}
            filterCount={0}
            sortCount={0}
          />
        </View>

        {/* 纵向滚动容器 */}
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

              {/* 数据行列表 */}
              {rows.map((row) => (
                <MobileGridRow
                  key={row.id}
                  rowId={row.id}
                  fields={fields}
                  onPress={() => handleOpenRowDetail(row.id)}
                />
              ))}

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
      </View>
    </SafeAreaView>
  );
};
