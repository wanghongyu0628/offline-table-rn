// SQLite 数据库服务 - 本地持久化存储
import * as SQLite from 'expo-sqlite';
import { Field, Row, Cell, FieldType } from '@/types/database';

const DB_NAME = 'offline_grid.db';

// 获取数据库实例
const getDatabase = async () => {
  return await SQLite.openDatabaseAsync(DB_NAME);
};

// 初始化数据库表
export const initDatabase = async () => {
  const db = await getDatabase();

  // 创建字段表
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS fields (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type INTEGER NOT NULL,
      is_primary INTEGER DEFAULT 0,
      visibility INTEGER DEFAULT 0,
      created_at INTEGER DEFAULT (strftime('%s', 's') * 1000),
      field_order INTEGER DEFAULT 0
    );
  `);

  // 创建行表
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS rows (
      id TEXT PRIMARY KEY,
      created_at INTEGER DEFAULT (strftime('%s', 's') * 1000),
      modified_at INTEGER DEFAULT (strftime('%s', 's') * 1000),
      height INTEGER DEFAULT 52,
      visibility INTEGER DEFAULT 1,
      row_order INTEGER DEFAULT 0
    );
  `);

  // 创建单元格表
  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS cells (
      id TEXT PRIMARY KEY,
      row_id TEXT NOT NULL,
      field_id TEXT NOT NULL,
      value TEXT,
      data_type TEXT DEFAULT 'text',
      FOREIGN KEY (row_id) REFERENCES rows (id) ON DELETE CASCADE,
      FOREIGN KEY (field_id) REFERENCES fields (id) ON DELETE CASCADE
    );
  `);

  // 创建索引
  await db.execAsync(`
    CREATE INDEX IF NOT EXISTS idx_cells_row_id ON cells(row_id);
    CREATE INDEX IF NOT EXISTS idx_cells_field_id ON cells(field_id);
  `);
};

// ===== 字段操作 =====

// 获取所有字段
export const getFields = async (): Promise<Field[]> => {
  const db = await getDatabase();
  const fields = await db.getAllAsync<any>(
    'SELECT * FROM fields ORDER BY field_order ASC'
  );

  return fields.map((f) => ({
    id: f.id,
    name: f.name,
    type: f.type as FieldType,
    visibility: f.visibility,
    isPrimary: f.is_primary === 1,
  }));
};

// 创建字段
export const createField = async (
  name: string,
  type: FieldType,
  isPrimary: boolean = false
): Promise<Field> => {
  const db = await getDatabase();
  const id = `field_${Date.now()}`;

  // 获取当前最大 order
  const result = await db.getFirstAsync<any>(
    'SELECT MAX(field_order) as max_order FROM fields'
  );
  const order = (result?.max_order || 0) + 1;

  await db.runAsync(
    'INSERT INTO fields (id, name, type, is_primary, field_order) VALUES (?, ?, ?, ?, ?)',
    [id, name, type, isPrimary ? 1 : 0, order]
  );

  return {
    id,
    name,
    type,
    visibility: 0,
    isPrimary,
  };
};

// 更新字段
export const updateField = async (
  fieldId: string,
  name: string
): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('UPDATE fields SET name = ? WHERE id = ?', [name, fieldId]);
};

// 删除字段
export const deleteField = async (fieldId: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM fields WHERE id = ?', [fieldId]);
};

// 重排序字段
export const reorderFields = async (
  fieldIds: string[]
): Promise<void> => {
  const db = await getDatabase();
  await db.execAsync('BEGIN TRANSACTION');

  try {
    for (let i = 0; i < fieldIds.length; i++) {
      await db.runAsync('UPDATE fields SET field_order = ? WHERE id = ?', [
        i,
        fieldIds[i],
      ]);
    }
    await db.execAsync('COMMIT');
  } catch (error) {
    await db.execAsync('ROLLBACK');
    throw error;
  }
};

// ===== 行操作 =====

// 获取所有行
export const getRows = async (): Promise<Row[]> => {
  const db = await getDatabase();
  const rows = await db.getAllAsync<any>(
    'SELECT * FROM rows ORDER BY row_order ASC'
  );

  const result: Row[] = [];

  for (const row of rows) {
    // 获取该行的所有单元格
    const cells = await db.getAllAsync<any>(
      'SELECT * FROM cells WHERE row_id = ?',
      [row.id]
    );

    const cellMap = new Map<string, Cell>();

    for (const cell of cells) {
      let value: any = cell.value;

      // 根据类型解析值
      switch (cell.data_type) {
        case 'number':
          value = parseFloat(value);
          break;
        case 'boolean':
          value = value === 'true';
          break;
        case 'json':
          value = JSON.parse(value);
          break;
        default:
          // text 类型保持原样
          break;
      }

      cellMap.set(cell.field_id, {
        fieldId: cell.field_id,
        value,
      });
    }

    result.push({
      id: row.id,
      cells: cellMap,
      createdAt: row.created_at,
      modifiedAt: row.modified_at,
      height: row.height,
      visibility: row.visibility === 1,
    });
  }

  return result;
};

// 创建行
export const createRow = async (
  cells: Map<string, Cell>
): Promise<Row> => {
  const db = await getDatabase();
  const id = `row_${Date.now()}`;
  const now = Date.now();

  // 获取当前最大 order
  const result = await db.getFirstAsync<any>(
    'SELECT MAX(row_order) as max_order FROM rows'
  );
  const order = (result?.max_order || 0) + 1;

  // 插入行
  await db.runAsync(
    'INSERT INTO rows (id, created_at, modified_at, row_order) VALUES (?, ?, ?, ?)',
    [id, now, now, order]
  );

  // 插入单元格
  for (const [fieldId, cell] of cells.entries()) {
    const cellId = `cell_${id}_${fieldId}`;
    const dataType = getDataType(cell.value);
    const serializedValue = serializeValue(cell.value);

    await db.runAsync(
      'INSERT INTO cells (id, row_id, field_id, value, data_type) VALUES (?, ?, ?, ?, ?)',
      [cellId, id, fieldId, serializedValue, dataType]
    );
  }

  return {
    id,
    cells,
    createdAt: now,
    modifiedAt: now,
    height: 52,
    visibility: true,
  };
};

// 更新行
export const updateRow = async (
  rowId: string,
  cells: Map<string, Cell>
): Promise<void> => {
  const db = await getDatabase();
  const now = Date.now();

  // 更新修改时间
  await db.runAsync('UPDATE rows SET modified_at = ? WHERE id = ?', [now, rowId]);

  // 更新或插入单元格
  for (const [fieldId, cell] of cells.entries()) {
    const existingCell = await db.getFirstAsync<any>(
      'SELECT id FROM cells WHERE row_id = ? AND field_id = ?',
      [rowId, fieldId]
    );

    const dataType = getDataType(cell.value);
    const serializedValue = serializeValue(cell.value);

    if (existingCell) {
      await db.runAsync(
        'UPDATE cells SET value = ?, data_type = ? WHERE row_id = ? AND field_id = ?',
        [serializedValue, dataType, rowId, fieldId]
      );
    } else {
      const cellId = `cell_${rowId}_${fieldId}`;
      await db.runAsync(
        'INSERT INTO cells (id, row_id, field_id, value, data_type) VALUES (?, ?, ?, ?, ?)',
        [cellId, rowId, fieldId, serializedValue, dataType]
      );
    }
  }
};

// 删除行
export const deleteRow = async (rowId: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM rows WHERE id = ?', [rowId]);
};

// 重排序行
export const reorderRows = async (rowIds: string[]): Promise<void> => {
  const db = await getDatabase();
  await db.execAsync('BEGIN TRANSACTION');

  try {
    for (let i = 0; i < rowIds.length; i++) {
      await db.runAsync('UPDATE rows SET row_order = ? WHERE id = ?', [
        i,
        rowIds[i],
      ]);
    }
    await db.execAsync('COMMIT');
  } catch (error) {
    await db.execAsync('ROLLBACK');
    throw error;
  }
};

// ===== 工具函数 =====

// 获取数据类型
const getDataType = (value: any): string => {
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (Array.isArray(value) || typeof value === 'object') return 'json';
  return 'text';
};

// 序列化值
const serializeValue = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

// 清空数据库（用于测试或重置）
export const clearDatabase = async (): Promise<void> => {
  const db = await getDatabase();
  await db.execAsync(`
    DELETE FROM cells;
    DELETE FROM rows;
    DELETE FROM fields;
  `);
};
