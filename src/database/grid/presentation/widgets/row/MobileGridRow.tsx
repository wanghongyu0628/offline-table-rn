// 移动端Grid行组件 - 参考 AppFlowy 的 mobile_row.dart
// 支持进入动画（FadeIn）
// 关键: 每个单元格独立处理点击，整行不包裹 TouchableOpacity（避免吞掉单元格事件）
import React, { useEffect, useState } from "react";
import { TouchableOpacity, View } from "react-native";
import Animated, { FadeIn } from "react-native-reanimated";
import { useGridStore } from "@/store/useGridStore";
import { Field, FieldType } from "@/types/database";
import { GridSize } from "@/database/grid/layout/sizes";
import { CellContainer, CellData } from "../cell";

interface Props {
  rowId: string;
  fields: Field[];
  onPress: () => void;
  onCellPress?: (rowId: string, fieldId: string, fieldType: FieldType) => void;
  onInlineSave?: (rowId: string, fieldId: string, value: any) => void;
  /** 拖拽模式下跳过左侧 padding（由拖拽手柄占位） */
  skipLeftPadding?: boolean;
}

export const MobileGridRow: React.FC<Props> = ({ rowId, fields, onPress, onCellPress, onInlineSave, skipLeftPadding = false }) => {
  const { rows } = useGridStore();
  const [row, setRow] = useState(rows.find((r) => r.id === rowId));

  useEffect(() => {
    const updatedRow = rows.find((r) => r.id === rowId);
    setRow(updatedRow);
  }, [rows, rowId]);

  if (!row) return null;

  // 当 onCellPress 存在时，单元格级别处理点击（编辑模式）
  // 否则整行可点击跳转行详情
  const cellEditMode = !!onCellPress;

  const renderCells = () => (
    <View style={{ flexDirection: "row", alignItems: "stretch" }}>
      {fields.map((field) => {
        const cell = row!.cells.get(field.id);
        const cellData: CellData = { fieldId: field.id, value: cell?.value };
        return (
          <CellContainer
            key={field.id}
            data={cellData}
            fieldType={field.type}
            isPrimary={field.isPrimary}
            onPress={() => {
              if (cellEditMode && onCellPress) {
                onCellPress(rowId, field.id, field.type);
              } else {
                onPress();
              }
            }}
            onInlineSave={(value) => {
              if (onInlineSave) {
                onInlineSave(rowId, field.id, value);
              }
            }}
          />
        );
      })}
      <View style={{ width: 200, minHeight: 46, borderBottomWidth: 1, borderBottomColor: "#e0e0e0", borderRightWidth: 1, borderRightColor: "#e0e0e0" }} />
    </View>
  );

  // 左侧 padding — 拖拽模式下跳过（由 DraggableRow 的 dragHandle 占位）
  const leftPadding = skipLeftPadding ? null : <View style={{ width: GridSize.horizontalHeaderPadding }} />;

  return (
    <Animated.View entering={FadeIn.duration(250)}>
      {cellEditMode ? (
        // 单元格编辑模式: 不包裹整行 TouchableOpacity，让每个 Cell 独立响应
        <View style={{ height: GridSize.rowHeight, flexDirection: "row", alignItems: "stretch", backgroundColor: "#fff" }}>
          {leftPadding}
          {renderCells()}
        </View>
      ) : (
        // 普通模式: 整行点击跳转行详情
        <TouchableOpacity
          style={{ height: GridSize.rowHeight, flexDirection: "row", alignItems: "stretch", backgroundColor: "#fff" }}
          onPress={onPress}
          activeOpacity={0.7}
        >
          {leftPadding}
          {renderCells()}
        </TouchableOpacity>
      )}
    </Animated.View>
  );
};
