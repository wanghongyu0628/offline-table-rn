// 移动端Grid行组件 - 参考 AppFlowy 的 mobile_row.dart
// 性能优化: React.memo + Zustand 精确 selector + ref 稳定回调
// 行内编辑: 文本/数字类型选中后直接在单元格内编辑
import React, { useCallback, useRef } from "react";
import { View } from "react-native";
import { useGridStore } from "@/store/useGridStore";
import { Field, FieldType } from "@/types/database";
import { GridSize } from "@/database/grid/layout/sizes";
import { CellContainer, CellData, isInlineEditableType } from "../cell";

interface Props {
  rowId: string;
  fields: Field[];
  onRowPress: (rowId: string) => void;
  onCellPress?: (rowId: string, fieldId: string, fieldType: FieldType) => void;
  skipLeftPadding?: boolean;
}

const MobileGridRow: React.FC<Props> = ({
  rowId,
  fields,
  onRowPress,
  onCellPress,
  skipLeftPadding = false,
}) => {
  const row = useGridStore(
    useCallback((state) => state.rows.find((r) => r.id === rowId), [rowId])
  );

  const selectedCell = useGridStore(
    useCallback((s) => s.selectedCell, [])
  );

  const isSelectedRow = selectedCell?.rowId === rowId;
  const selectedFieldId = isSelectedRow ? selectedCell?.fieldId : null;

  const onRowPressRef = useRef(onRowPress);
  onRowPressRef.current = onRowPress;
  const onCellPressRef = useRef(onCellPress);
  onCellPressRef.current = onCellPress;

  const handleRowPress = useCallback(() => {
    onRowPressRef.current?.(rowId);
  }, [rowId]);

  const handleCellPress = useCallback(
    (fieldId: string, fieldType: FieldType) => {
      onCellPressRef.current?.(rowId, fieldId, fieldType);
    },
    [rowId]
  );

  // 行内编辑保存
  const handleInlineSave = useCallback(
    (fieldId: string, value: any) => {
      useGridStore.getState().updateCell(rowId, fieldId, value);
    },
    [rowId]
  );

  // 行内编辑结束 — 延迟取消选中，让新单元格的 onPress 先执行
  // onBlur 比 onPress 先触发，直接清 selectedCell 会导致中间态渲染丢失触摸
  const handleInlineDone = useCallback(
    (fieldId: string) => {
      setTimeout(() => {
        const current = useGridStore.getState().selectedCell;
        if (current?.rowId === rowId && current?.fieldId === fieldId) {
          useGridStore.getState().setSelectedCell(null);
        }
      }, 100);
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
        const canInlineEdit = !isPrimary && isSelected && isInlineEditableType(field.type);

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
            isEditing={canInlineEdit}
            onInlineSave={(value) => handleInlineSave(field.id, value)}
            onInlineDone={() => handleInlineDone(field.id)}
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

export const MemoizedGridRow = React.memo(MobileGridRow);
export { MemoizedGridRow as MobileGridRow };
