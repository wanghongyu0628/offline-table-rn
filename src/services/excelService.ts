// Excel 导入导出服务
import { Cell, Field, FieldType, Row } from "@/types/database";
import * as FileSystem from "expo-file-system";
import * as XLSX from "xlsx";

// 使用旧版本的 API（兼容性更好）
const {
  documentDirectory,
  cacheDirectory,
  readAsStringAsync,
  writeAsStringAsync,
} = FileSystem as any;

/**
 * 将 Excel 数据转换为 Grid 数据结构
 * @param filePath Excel 文件路径
 * @returns 包含 fields 和 rows 的对象
 */
export const importFromExcel = async (
  filePath: string,
): Promise<{
  fields: Field[];
  rows: Row[];
}> => {
  try {
    // 读取 Excel 文件
    const fileData = await readAsStringAsync(filePath, {
      encoding: "base64",
    });

    // 解析 Excel
    const workbook = XLSX.read(fileData, { type: "base64" });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];

    // 转换为 JSON
    const jsonData = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,
      raw: false,
    }) as any[][];

    if (jsonData.length === 0) {
      throw new Error("Excel 文件为空");
    }

    // 第一行是字段名
    const headers = jsonData[0] as string[];
    const dataRows = jsonData.slice(1);

    // 创建字段列表
    const fields: Field[] = headers.map((header, index) => ({
      id: `field_${Date.now()}_${index}`,
      name: header || `Column ${index + 1}`,
      type: FieldType.RichText, // 默认为文本类型
      visibility: 0 as any,
      isPrimary: index === 0, // 第一列为主字段
    }));

    // 创建行数据
    const rows: Row[] = dataRows
      .filter((row) => row && row.length > 0) // 过滤空行
      .map((dataRow, rowIndex) => {
        const cells = new Map<string, Cell>();

        fields.forEach((field, fieldIndex) => {
          const cellValue = dataRow[fieldIndex] || "";
          cells.set(field.id, {
            fieldId: field.id,
            value: cellValue,
          });
        });

        return {
          id: `row_${Date.now()}_${rowIndex}`,
          cells,
          createdAt: Date.now(),
          modifiedAt: Date.now(),
          height: 52,
          visibility: true,
        };
      });

    return { fields, rows };
  } catch (error) {
    console.error("导入 Excel 失败:", error);
    throw error;
  }
};

/**
 * 将 Grid 数据导出为 Excel 文件
 * @param fields 字段列表
 * @param rows 行数据
 * @param fileName 文件名
 * @returns 导出文件的路径
 */
export const exportToExcel = async (
  fields: Field[],
  rows: Row[],
  fileName: string = "export.xlsx",
): Promise<string> => {
  try {
    // 准备表头
    const headers = fields.map((f) => f.name);

    // 准备数据行
    const dataRows = rows.map((row) => {
      return fields.map((field) => {
        const cell = row.cells.get(field.id);
        return getCellValueAsString(cell);
      });
    });

    // 创建工作表
    const worksheetData = [headers, ...dataRows];
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData);

    // 创建工作簿
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");

    // 生成 Excel 文件（Base64）
    const excelBuffer = XLSX.write(workbook, {
      bookType: "xlsx",
      type: "base64",
    });

    // 保存到本地文件系统
    const fileUri = `${cacheDirectory}${fileName}`;
    await writeAsStringAsync(fileUri, excelBuffer, {
      encoding: "base64",
    });

    return fileUri;
  } catch (error) {
    console.error("导出 Excel 失败:", error);
    throw error;
  }
};

/**
 * 将单元格值转换为字符串
 */
const getCellValueAsString = (cell: Cell | undefined): string => {
  if (!cell) return "";

  const value = cell.value;

  if (value === null || value === undefined) return "";

  // 处理不同类型的值
  if (typeof value === "string") return value;
  if (typeof value === "number") return String(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";

  // 处理数组（如多选选项）
  if (Array.isArray(value)) {
    return value
      .map((v: any) => (typeof v === "object" ? v.name : v))
      .join(", ");
  }

  // 处理对象（如单个选项）
  if (typeof value === "object" && value.name) {
    return value.name;
  }

  return String(value);
};

/**
 * 检测文件类型是否为 Excel
 */
export const isExcelFile = (fileName: string): boolean => {
  const extension = fileName.split(".").pop()?.toLowerCase();
  return extension === "xlsx" || extension === "xls";
};
