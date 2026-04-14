// 单行详情内容 - 对应 AppFlowy 的 MobileRowDetailPageContent
// 含：封面图 + 主字段标题 + 属性列表 + 隐藏字段切换 + 新建属性
import { useGridStore } from "@/store/useGridStore";
import {
  FieldType,
  isFieldVisible
} from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useCallback, useState } from "react";
import {
  Dimensions,
  Image,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { FieldTypeGrid } from "./FieldTypeGrid";
import { PropertyRow } from "./PropertyRow";

const SCREEN_WIDTH = Dimensions.get("window").width;

interface Props {
  rowId: string;
}

export const RowDetailContent = React.memo(({ rowId }: Props) => {
  const fields = useGridStore((s) => s.fields);
  // 精确 selector：只订阅当前行，避免任意 cell 编辑触发所有页面重渲染
  const row = useGridStore(
    useCallback((s) => s.rows.find((r) => r.id === rowId), [rowId]),
  );
  const updateCell = useGridStore((s) => s.updateCell);
  const removeCover = useGridStore((s) => s.removeCover);

  const [showHidden, setShowHidden] = useState(false);
  const [showCoverMenu, setShowCoverMenu] = useState(false);
  const [showFieldTypeGrid, setShowFieldTypeGrid] = useState(false);

  if (!row) {
    return (
      <View
        className="flex-1 items-center justify-center"
        style={{ width: SCREEN_WIDTH }}
      >
        <Text className="text-[#999]">行不存在</Text>
      </View>
    );
  }

  // 主字段
  const primaryField = fields.find((f) => f.isPrimary);
  // 可见的非主字段
  const visibleFields = fields.filter(
    (f) => !f.isPrimary && isFieldVisible(f.visibility),
  );
  // 隐藏的非主字段
  const hiddenFields = fields.filter(
    (f) => !f.isPrimary && !isFieldVisible(f.visibility),
  );

  const primaryValue = primaryField
    ? (row.cells.get(primaryField.id)?.value ?? "")
    : "";

  const isFileCover = row.cover?.coverType === "file";

  const handleRemoveCover = () => {
    removeCover(rowId);
    setShowCoverMenu(false);
  };

  // Step 1: 选择字段类型后 → 跳转全屏编辑器
  // 对应 AppFlowy: fieldType → context.push(MobileNewPropertyScreen)
  const handleFieldTypeSelect = (type: FieldType) => {
    setShowFieldTypeGrid(false);
    const gridId = useGridStore.getState().currentGridId;
    router.push({
      pathname: "/grid/[id]/new-property",
      params: { id: gridId || "", fieldTypeId: String(type) },
    });
  };

  // 点击"新建属性"按钮 → 打开类型选择网格
  // 对应 AppFlowy: mobileCreateFieldWorkflow → showFieldTypeGridBottomSheet
  const handleNewPropertyPress = () => {
    setShowFieldTypeGrid(true);
  };

  return (
    <View className="flex-1 relative" style={{ width: SCREEN_WIDTH }}>
      <ScrollView
        className="flex-1 bg-white"
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 120 }}
      >
        {/* 封面图 - 对应 AppFlowy 200px cover */}
        {row.cover && row.cover.data && (
          <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => setShowCoverMenu(true)}
            className="w-full overflow-hidden"
            style={{ height: 200 }}
          >
            {isFileCover ? (
              <Image
                source={{ uri: row.cover.data }}
                className="w-full h-full"
                resizeMode="cover"
              />
            ) : (
              <View
                className="w-full h-full"
                style={{ backgroundColor: row.cover.data }}
              />
            )}
          </TouchableOpacity>
        )}

        {/* 主字段 - 大号可编辑标题 */}
        {primaryField && (
          <View className="px-4 pt-4 pb-2">
            <TextInput
              className="text-[28px] font-semibold text-[#333] leading-[34px]"
              value={
                typeof primaryValue === "string"
                  ? primaryValue
                  : String(primaryValue ?? "")
              }
              onChangeText={(text) => updateCell(rowId, primaryField.id, text)}
              placeholder="无标题"
              placeholderTextColor="#c0c0c0"
              multiline
            />
          </View>
        )}

        {/* 可见属性列表 */}
        {visibleFields.map((field) => {
          const cellValue = row.cells.get(field.id)?.value;
          return (
            <PropertyRow
              key={field.id}
              rowId={rowId}
              field={field}
              value={cellValue}
              onUpdate={updateCell}
            />
          );
        })}

        {/* 显示/隐藏已隐藏字段 */}
        {hiddenFields.length > 0 && (
          <TouchableOpacity
            className="px-4 py-3"
            onPress={() => setShowHidden(!showHidden)}
          >
            <Text className="text-[14px] text-[#007AFF]">
              {showHidden
                ? "隐藏已隐藏的属性"
                : `显示 ${hiddenFields.length} 个已隐藏属性`}
            </Text>
          </TouchableOpacity>
        )}

        {/* 隐藏属性列表（条件显示） */}
        {showHidden &&
          hiddenFields.map((field) => {
            const cellValue = row.cells.get(field.id)?.value;
            return (
              <PropertyRow
                key={field.id}
                rowId={rowId}
                field={field}
                value={cellValue}
                onUpdate={updateCell}
              />
            );
          })}

        {/* 新建属性按钮 - 对应 AppFlowy MobileRowDetailCreateFieldButton */}
        <TouchableOpacity
          className="flex-row items-center px-5 py-4 gap-3 h-[52px]"
          onPress={handleNewPropertyPress}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={18} color="#667085" />
          <Text className="text-[15px] text-[#667085] font-medium">
            新建属性
          </Text>
        </TouchableOpacity>
      </ScrollView>

      {/* 封面操作菜单 */}
      {showCoverMenu && (
        <View className="absolute inset-0 z-40">
          <TouchableOpacity
            className="flex-1 bg-black/30"
            activeOpacity={1}
            onPress={() => setShowCoverMenu(false)}
          >
            <View className="absolute bottom-0 left-0 right-0 bg-white rounded-t-3xl px-5 pb-8 pt-4">
              <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />
              <Text className="text-[17px] font-semibold text-[#333] mb-4">
                封面操作
              </Text>
              <TouchableOpacity
                className="flex-row items-center justify-center py-3 rounded-xl bg-[#FFF0F0] gap-2"
                onPress={handleRemoveCover}
              >
                <Ionicons name="trash-outline" size={20} color="#FF3B30" />
                <Text className="text-[15px] text-[#FF3B30] font-medium">
                  删除封面
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </View>
      )}

      {/* Step 1: 字段类型网格 - 对应 showFieldTypeGridBottomSheet */}
      {showFieldTypeGrid && (
        <View className="absolute inset-0 z-50">
          <FieldTypeGrid
            onSelect={handleFieldTypeSelect}
            onClose={() => setShowFieldTypeGrid(false)}
          />
        </View>
      )}
    </View>
  );
});

