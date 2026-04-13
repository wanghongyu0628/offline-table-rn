// 移动端Grid表头 - 只包含字段列表，不包含工具栏
import { GridSize } from "@/database/grid/layout/sizes";
import { MobileFieldEditor } from "@/mobile/presentation/database/field/MobileFieldEditor";
import { MobileFieldTypeGrid } from "@/mobile/presentation/database/field/MobileFieldTypeGrid";
import { MobileQuickFieldEditor } from "@/mobile/presentation/database/field/MobileQuickFieldEditor";
import { DatabaseView, Field, FieldType, isFieldVisible } from "@/types/database";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

interface Props {
  view: DatabaseView;
  fields: Field[];
  onFieldPress?: (field: Field) => void;
  onCreateField?: () => void;
  onToggleFieldVisibility?: (fieldId: string) => void;
  onExcelPress?: () => void;
}

export const MobileGridHeader: React.FC<Props> = ({
  view,
  fields,
  onFieldPress,
  onCreateField,
  onToggleFieldVisibility,
  onExcelPress,
}) => {
  const [selectedField, setSelectedField] = React.useState<Field | null>(null);
  const [showQuickEdit, setShowQuickEdit] = React.useState(false);
  const [showFieldTypeGrid, setShowFieldTypeGrid] = React.useState(false);
  const [selectedFieldType, setSelectedFieldType] =
    React.useState<FieldType | null>(null);
  const [showFieldEditor, setShowFieldEditor] = React.useState(false);

  // 处理字段点击 - 显示快速编辑菜单
  const handleFieldPress = (field: Field) => {
    setSelectedField(field);
    setShowQuickEdit(true);
    onFieldPress?.(field);
  };

  // 关闭快速编辑菜单
  const handleCloseQuickEdit = () => {
    setShowQuickEdit(false);
    setSelectedField(null);
  };

  // 快速编辑菜单操作
  const handleEditProperty = () => {
    console.log("Edit property:", selectedField);
  };

  const handleHideField = () => {
    if (selectedField && onToggleFieldVisibility) {
      onToggleFieldVisibility(selectedField.id);
    }
  };

  const handleInsertLeft = () => {
    console.log("Insert left:", selectedField);
  };

  const handleInsertRight = () => {
    console.log("Insert right:", selectedField);
  };

  const handleDuplicate = () => {
    console.log("Duplicate:", selectedField);
  };

  const handleDelete = () => {
    console.log("Delete:", selectedField);
  };

  // 处理新建字段 - 显示类型选择器
  const handleCreateField = () => {
    setShowFieldTypeGrid(true);
  };

  // 选择字段类型后显示编辑器
  const handleSelectFieldType = (type: FieldType) => {
    setSelectedFieldType(type);
    setShowFieldTypeGrid(false);
    setShowFieldEditor(true);
  };

  // 保存新字段
  const handleSaveField = (name: string) => {
    console.log("Create field:", { type: selectedFieldType, name });
    setShowFieldEditor(false);
    setSelectedFieldType(null);
  };

  // 渲染单个字段按钮
  const renderField = (field: Field, index: number) => {
    const isFirst = index === 0;

    return (
      <TouchableOpacity
        onPress={() => handleFieldPress(field)}
        style={[
          styles.fieldButton,
          isFirst && styles.fieldButtonPrimary,
        ]}
        key={field.id}
      >
        <View style={styles.fieldContent}>
          <Text style={styles.fieldName} numberOfLines={1}>
            {field.name}
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  const visibleFields = fields.filter((f) => isFieldVisible(f.visibility));

  return (
    <View style={styles.fieldsContainer}>
      <View style={styles.leftPadding} />
      {visibleFields.map((field, index) => renderField(field, index))}
      <View style={styles.finalDecoration} />
      {onCreateField && (
        <TouchableOpacity
          style={styles.createFieldButton}
          onPress={handleCreateField}
          activeOpacity={0.7}
        >
          <Ionicons name="add" size={18} color="#666" />
          <Text style={styles.createFieldText}>新建属性</Text>
        </TouchableOpacity>
      )}

      {/* 字段快速编辑菜单 */}
      {selectedField && (
        <MobileQuickFieldEditor
          visible={showQuickEdit}
          field={selectedField}
          onClose={handleCloseQuickEdit}
          onEditProperty={handleEditProperty}
          onHideField={handleHideField}
          onInsertLeft={handleInsertLeft}
          onInsertRight={handleInsertRight}
          onDuplicate={handleDuplicate}
          onDelete={handleDelete}
        />
      )}

      {/* 字段类型选择器 */}
      <MobileFieldTypeGrid
        visible={showFieldTypeGrid}
        onClose={() => setShowFieldTypeGrid(false)}
        onSelectType={handleSelectFieldType}
      />

      {/* 字段编辑器 */}
      {selectedFieldType && (
        <MobileFieldEditor
          visible={showFieldEditor}
          fieldType={selectedFieldType}
          fieldName=""
          onClose={() => {
            setShowFieldEditor(false);
            setSelectedFieldType(null);
          }}
          onSave={handleSaveField}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  fieldsContainer: {
    paddingVertical: 8,
    flexDirection: "row",
    gap: 8,
  },
  leftPadding: {
    width: GridSize.horizontalHeaderPadding,
  },
  finalDecoration: {
    width: 200,
  },
  fieldButton: {
    width: 200,
    backgroundColor: "#f5f5f5",
    paddingHorizontal: 12,
    paddingVertical: 14,
    borderRadius: 8,
  },
  fieldButtonPrimary: {
    borderTopLeftRadius: 24,
    backgroundColor: "#f0f0f0",
  },
  fieldContent: {
    flexDirection: "row",
    alignItems: "center",
  },
  fieldName: {
    fontSize: 15,
    color: "#333",
    flex: 1,
  },
  createFieldButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 14,
    gap: 8,
  },
  createFieldText: {
    fontSize: 15,
    color: "#666",
  },
});
