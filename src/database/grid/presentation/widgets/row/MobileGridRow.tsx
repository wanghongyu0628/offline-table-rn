// 移动端Grid行组件 - 参考 AppFlowy 的 mobile_row.dart
import React, { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import { useGridStore } from "@/store/useGridStore";
import { Field } from "@/types/database";
import { GridSize } from "@/database/grid/layout/sizes";
import { CellContainer, CellData } from "../cell";

interface Props {
  rowId: string;
  fields: Field[];
  onPress: () => void;
}

export const MobileGridRow: React.FC<Props> = ({ rowId, fields, onPress }) => {
  const { rows } = useGridStore();
  const [row, setRow] = useState(rows.find((r) => r.id === rowId));

  // 监听行数据变化
  useEffect(() => {
    const updatedRow = rows.find((r) => r.id === rowId);
    setRow(updatedRow);
  }, [rows, rowId]);

  if (!row) {
    return null;
  }

  // 获取单元格组件
  const renderCells = () => {
    return fields.map((field) => {
      const cell = row.cells.get(field.id);

      const cellData: CellData = {
        fieldId: field.id,
        value: cell?.value,
      };

      return (
        <CellContainer
          key={field.id}
          data={cellData}
          fieldType={field.type}
          isPrimary={field.isPrimary}
          onPress={() => onPress()}
        />
      );
    });
  };

  return (
    <TouchableOpacity
      className={`h-[${GridSize.rowHeight}px] bg-white flex-row items-stretch`}
      onPress={onPress}
      activeOpacity={0.7}
    >
      {/* 左边距 */}
      <View className="w-[16px]" />

      {/* 行内容 */}
      <View className="flex-row items-stretch">
        {renderCells()}
        <View className="w-[200px] min-h-[46px] border-b border-r border-[#e0e0e0]" />
      </View>
    </TouchableOpacity>
  );
};
