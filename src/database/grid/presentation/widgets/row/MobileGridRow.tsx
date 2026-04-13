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

  useEffect(() => {
    const updatedRow = rows.find((r) => r.id === rowId);
    setRow(updatedRow);
  }, [rows, rowId]);

  if (!row) return null;

  return (
    <TouchableOpacity
      style={{ height: GridSize.rowHeight, flexDirection: "row", alignItems: "stretch", backgroundColor: "#fff" }}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={{ width: GridSize.horizontalHeaderPadding }} />
      <View style={{ flexDirection: "row", alignItems: "stretch" }}>
        {fields.map((field) => {
          const cell = row.cells.get(field.id);
          const cellData: CellData = { fieldId: field.id, value: cell?.value };
          return (
            <CellContainer
              key={field.id}
              data={cellData}
              fieldType={field.type}
              isPrimary={field.isPrimary}
              onPress={() => onPress()}
            />
          );
        })}
        <View style={{ width: 200, minHeight: 46, borderBottomWidth: 1, borderBottomColor: "#e0e0e0", borderRightWidth: 1, borderRightColor: "#e0e0e0" }} />
      </View>
    </TouchableOpacity>
  );
};
