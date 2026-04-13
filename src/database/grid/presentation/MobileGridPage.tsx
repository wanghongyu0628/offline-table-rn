// 移动端Grid页面 - 完全按照 AppFlowy 的布局结构
import { ExcelImporter } from "@/components/ExcelImporter";
import { GridSize } from "@/database/grid/layout/sizes";
import { useGridStore } from "@/store/useGridStore";
import { DatabaseView, Field, isFieldVisible } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { MobileGridFab } from "./widgets/fab/MobileGridFab";
import { MobileGridRow } from "./widgets/row/MobileGridRow";
import { GridToolbar } from "./widgets/toolbar/GridToolbar";

interface Props {
  view: DatabaseView;
  onDeleted?: () => void;
  initialRowId?: string;
  shrinkWrap?: boolean;
}

export const MobileGridPage: React.FC<Props> = ({
  view,
  onDeleted,
  initialRowId,
  shrinkWrap = false,
}) => {
  const fields = useGridStore((state) => state.fields);
  const rows = useGridStore((state) => state.rows);
  const isLoading = useGridStore((state) => state.isLoading);
  const initialize = useGridStore((state) => state.initialize);
  const createRow = useGridStore((state) => state.createRow);

  const [showExcelModal, setShowExcelModal] = useState(false);

  // 初始化
  useEffect(() => {
    initialize(view);
  }, [initialize]);

  // 打开行详情 - 对应 AppFlowy 的 context.push
  const handleOpenRowDetail = (rowId: string) => {
    router.push({ pathname: "/row-detail", params: { rowId } });
  };

  // 打开第一行详情
  const handleOpenFirstRow = () => {
    if (rows.length > 0) {
      handleOpenRowDetail(rows[0].id);
    }
  };

  // 创建新行
  const handleCreateRow = () => {
    createRow(true);
  };

  // 字段操作
  const handleFieldPress = (field: Field) => {
    console.log("Field press:", field);
  };

  const handleCreateField = () => {
    console.log("Create field");
  };

  // Excel 导入成功回调
  const handleExcelImport = (importedFields: any[], importedRows: any[]) => {
    console.log(
      "导入的数据:",
      importedFields.length,
      "列,",
      importedRows.length,
      "行",
    );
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

  // 计算内容宽度
  const visibleFields = fields.filter((f) => isFieldVisible(f.visibility));
  const contentWidth =
    (visibleFields.length + 1) * 200 + GridSize.horizontalHeaderPadding * 2;

  return (
    <SafeAreaView className="flex-1 bg-white">
      <View className="flex-1 bg-white">
        {/* 固定顶部：工具栏 */}
        <View className="flex-row items-center justify-between px-4 py-3 border-b border-[#e0e0e0]">
          <Text className="text-[17px] font-semibold text-[#333]">
            {view.name}
          </Text>
          <GridToolbar
            onFilterPress={() => console.log("Filter")}
            onSortPress={() => console.log("Sort")}
            onViewPress={() => console.log("View")}
            onSettingPress={() => console.log("Setting")}
            onExcelPress={() => setShowExcelModal(true)}
            filterCount={0}
            sortCount={0}
          />
        </View>

        {/* 横向滚动区域：表头 + 数据行 */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ width: contentWidth }}
        >
          <View className="flex-1">
            {/* 表头字段列表 */}
            <View className="flex-row items-center">
              <View style={{ width: GridSize.horizontalHeaderPadding }} />
              {visibleFields.map((field, index) => (
                <TouchableOpacity
                  key={field.id}
                  onPress={() => handleFieldPress(field)}
                  className={`w-[200px] px-3 py-[14px] bg-transparent border-t border-r border-b border-[#e0e0e0] ${index === 0 ? "rounded-tl-3xl border-l border-[#e0e0e0]" : ""}`}
                >
                  <Text className="text-[15px] text-[#333]" numberOfLines={1}>
                    {field.name}
                  </Text>
                </TouchableOpacity>
              ))}
              <TouchableOpacity
                className="flex-row items-center justify-start px-3 py-[14px] gap-2 w-[200px] bg-transparent rounded-tr-3xl border-t border-r border-b border-[#e0e0e0]"
                onPress={handleCreateField}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={18} color="#000" />
                <Text
                  className="text-[15px] font-medium text-black flex-shrink"
                  numberOfLines={1}
                >
                  新建属性
                </Text>
              </TouchableOpacity>
            </View>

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
            <View className="flex-row items-center mb-2">
              <View style={{ width: GridSize.horizontalHeaderPadding }} />
              <TouchableOpacity
                className="flex-1 flex-row items-center justify-start px-5 py-[14px] gap-3 h-[54px] bg-white rounded-bl-3xl rounded-br-3xl border-x border-b border-[#e0e0e0]"
                onPress={handleCreateRow}
                activeOpacity={0.7}
              >
                <Ionicons name="add" size={18} color="#666" />
                <Text className="text-[15px] text-[#666] font-medium">
                  新建行
                </Text>
              </TouchableOpacity>
              <View style={{ width: GridSize.horizontalHeaderPadding }} />
            </View>
          </View>
        </ScrollView>

        {/* FAB Buttons */}
        {!shrinkWrap && (
          <MobileGridFab
            onOpenFirstRow={handleOpenFirstRow}
            onCreateRow={handleCreateRow}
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
      </View>
    </SafeAreaView>
  );
};
