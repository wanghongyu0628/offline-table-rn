// 移动端Grid页面 - 完全按照 AppFlowy 的布局结构
import { ExcelImporter } from "@/components/ExcelImporter";
import { GridSize } from "@/database/grid/layout/sizes";
import { useGridStore } from "@/store/useGridStore";
import { DatabaseView, Field, isFieldVisible } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { getFieldIcon, getFieldColor } from "./widgets/cell/fieldIcon";
import { MobileGridFab } from "./widgets/fab/MobileGridFab";
import { MobileGridRow } from "./widgets/row/MobileGridRow";
import { GridToolbar } from "./widgets/toolbar/GridToolbar";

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
    // createRow 会在 rows 头部插入新行，取第一行 id
    const store = useGridStore.getState();
    if (store.rows.length > 0) {
      handleOpenRowDetail(store.rows[0].id);
    }
  };

  // 普通新建行按钮
  const handleCreateRow = () => {
    createRow(true);
  };

  const handleFieldPress = (field: Field) => {
    console.log("Field press:", field);
  };

  const handleCreateField = () => {
    console.log("Create field");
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
            {/* 表头字段列表 - 对应 AppFlowy MobileGridHeader + MobileFieldButton */}
            <View className="flex-row items-center">
              <View style={{ width: GridSize.horizontalHeaderPadding }} />
              {visibleFields.map((field, index) => {
                const iconColor = getFieldColor(field.type);
                const iconName = getFieldIcon(field.type);
                return (
                  <TouchableOpacity
                    key={field.id}
                    onPress={() => handleFieldPress(field)}
                    style={{
                      width: 200,
                      paddingHorizontal: 12,
                      paddingVertical: 14,
                      backgroundColor: "transparent",
                      borderTopWidth: 1,
                      borderTopColor: "#e0e0e0",
                      borderRightWidth: 1,
                      borderRightColor: "#e0e0e0",
                      borderBottomWidth: 1,
                      borderBottomColor: "#e0e0e0",
                      ...(index === 0 ? {
                        borderTopLeftRadius: 24,
                        borderLeftWidth: 1,
                        borderLeftColor: "#e0e0e0",
                      } : {}),
                    }}
                  >
                    <View className="flex-row items-center gap-1.5">
                      <Ionicons name={iconName as any} size={16} color={iconColor} />
                      <Text className="text-[15px] text-[#333]" numberOfLines={1}>
                        {field.name}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
              {/* 新建属性按钮 */}
              <TouchableOpacity
                style={{
                  width: 200,
                  paddingHorizontal: 12,
                  paddingVertical: 14,
                  backgroundColor: "transparent",
                  borderTopRightRadius: 24,
                  borderTopWidth: 1,
                  borderTopColor: "#e0e0e0",
                  borderRightWidth: 1,
                  borderRightColor: "#e0e0e0",
                  borderBottomWidth: 1,
                  borderBottomColor: "#e0e0e0",
                }}
                onPress={handleCreateField}
                activeOpacity={0.7}
              >
                <View className="flex-row items-center gap-2">
                  <Ionicons name="add" size={18} color="#667085" />
                  <Text className="text-[15px] text-[#667085]" numberOfLines={1}>
                    新建属性
                  </Text>
                </View>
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
      </View>
    </SafeAreaView>
  );
};
