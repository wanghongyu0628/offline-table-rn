// 移动端Grid行组件 - 参考 AppFlowy 的 mobile_row.dart
// 性能优化: React.memo + Zustand 精确 selector + ref 稳定回调
import React, { useCallback, useRef } from "react";
import { View } from "react-native";
import { useGridStore } from "@/store/useGridStore";
import { Field, FieldType } from "@/types/database";
import { GridSize } from "@/database/grid/layout/sizes";
import { CellContainer, CellData } from "../cell";

interface Props {
  rowId: string;
  fields: Field[];
  /** 稳定回调：点击行（primary 字段或整行） */
  onRowPress: (rowId: string) => void;
  /** 稳定回调：点击非 primary 单元格 */
  onCellPress?: (rowId: string, fieldId: string, fieldType: FieldType) => void;
  /** 拖拽模式下跳过左侧 padding */
  skipLeftPadding?: boolean;
}

const MobileGridRow: React.FC<Props> = ({
  rowId,
  fields,
  onRowPress,
  onCellPress,
  skipLeftPadding = false,
}) => {
  // 精确 selector：只取当前行数据
  const row = useGridStore(
    useCallback((state) => state.rows.find((r) => r.id === rowId), [rowId])
  );

  // 精确订阅：只关心当前行是否有 cell 被选中
  const isSelectedRow = useGridStore(
    useCallback((s) => s.selectedCell?.rowId === rowId, [rowId]),
  );
  const selectedFieldId = isSelectedRow
    ? useGridStore.getState().selectedCell?.fieldId
    : null;

  // 用 ref 保持最新的回调引用，避免子组件因闭包变化而重渲染
  const onRowPressRef = useRef(onRowPress);
  onRowPressRef.current = onRowPress;
  const onCellPressRef = useRef(onCellPress);
  onCellPressRef.current = onCellPress;

  // 稳定的行级回调 — 只创建一次，rowId 不变则引用不变
  const handleRowPress = useCallback(() => {
    onRowPressRef.current?.(rowId);
  }, [rowId]);

  const handleCellPress = useCallback(
    (fieldId: string, fieldType: FieldType) => {
      onCellPressRef.current?.(rowId, fieldId, fieldType);
    },
    [rowId]
  );

  if (!row) return null;

  const renderCells = () => (
    <View style={{ flexDirection: "row", alignItems: "stretch" }}>
      {fields.map((field) => {
        const cell = row!.cells.get(field.id);
        const cellData: CellData = { fieldId: field.id, value: cell?.value };
        const isPrimary = field.isPrimary;
        const isSelected = isSelectedRow && selectedFieldId === field.id;

        return (
          <CellContainer
            key={field.id}
            data={cellData}
            fieldType={field.type}
            isPrimary={isPrimary}
            onPress={() => {
              if (isPrimary) {
                handleRowPress();
              } else if (onCellPress) {
                handleCellPress(field.id, field.type);
              } else {
                handleRowPress();
              }
            }}
            onSelect={() => {
              useGridStore.getState().setSelectedCell({ rowId, fieldId: field.id });
            }}
            isSelected={isSelected}
          />
        );
      })}
      <View
        style={{
          width: 200,
          minHeight: 46,
          borderBottomWidth: 1,
          borderBottomColor: "#e0e0e0",
          borderRightWidth: 1,
          borderRightColor: "#e0e0e0",
        }}
      />
    </View>
  );

  const leftPadding = skipLeftPadding ? null : (
    <View style={{ width: GridSize.horizontalHeaderPadding }} />
  );

  return (
    <View
      style={{
        height: GridSize.rowHeight,
        flexDirection: "row",
        alignItems: "stretch",
        backgroundColor: "#fff",
      }}
    >
      {leftPadding}
      {renderCells()}
    </View>
  );
};

// React.memo：props 不变时跳过重渲染
export const MemoizedGridRow = React.memo(MobileGridRow);
export { MemoizedGridRow as MobileGridRow };
