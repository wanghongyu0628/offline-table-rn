// SQLite 数据库服务 - 本地持久化存储（多 Grid 支持）
import * as SQLite from 'expo-sqlite';
import { Field, Grid, Row, Cell, FieldType, RowCover, SelectOption, FieldVisibility } from '@/types/database';

const DB_NAME = 'offline_grid.db';

// 唯一 ID 计数器（避免 Date.now() 快速循环产生重复 ID）
let _idCounter = 0;
const uniqueId = (prefix: string) => `${prefix}_${Date.now()}_${++_idCounter}`;

// 单例数据库连接 — 避免 Android 上反复 open 导致 NullPointerException
let dbInstance: SQLite.SQLiteDatabase | null = null;
let dbInitPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export const getDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  if (dbInstance) return dbInstance;
  if (dbInitPromise) return dbInitPromise;
  dbInitPromise = SQLite.openDatabaseAsync(DB_NAME);
  dbInstance = await dbInitPromise;
  return dbInstance;
};

// 关闭数据库连接（备份恢复时需要，用于释放文件锁）
export const closeDatabase = async (): Promise<void> => {
  if (dbInstance) {
    await dbInstance.closeAsync();
    dbInstance = null;
    dbInitPromise = null;
  }
};

// 获取数据库文件路径（用于备份恢复的文件操作，确保返回 file:// URI）
export const getDatabasePath = (): string => {
  const dir = SQLite.defaultDatabaseDirectory;
  // expo-sqlite 的 defaultDatabaseDirectory 可能是原生路径（缺少 file:// 前缀）
  const basePath = dir.startsWith('file://') ? dir : `file://${dir.startsWith('/') ? '' : '/'}${dir}`;
  return `${basePath}/${DB_NAME}`;
};

// 初始化数据库表
export const initDatabase = async () => {
  const db = await getDatabase();

  await db.execAsync('PRAGMA foreign_keys = ON;');
  await db.execAsync('PRAGMA journal_mode = WAL;');

  await db.execAsync(`
    CREATE TABLE IF NOT EXISTS grids (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      icon TEXT DEFAULT 'grid-outline',
      created_at INTEGER NOT NULL,
      modified_at INTEGER NOT NULL,
      sort_order INTEGER DEFAULT 0,
      is_favorite INTEGER DEFAULT 0,
      is_deleted INTEGER DEFAULT 0,
      deleted_at INTEGER
    );

    CREATE TABLE IF NOT EXISTS fields (
      id TEXT PRIMARY KEY,
      grid_id TEXT NOT NULL,
      name TEXT NOT NULL,
      type INTEGER NOT NULL,
      is_primary INTEGER DEFAULT 0,
      visibility INTEGER DEFAULT 0,
      created_at INTEGER,
      field_order INTEGER DEFAULT 0,
      options TEXT,
      number_format TEXT,
      date_format TEXT,
      time_format TEXT,
      include_time INTEGER DEFAULT 0,
      FOREIGN KEY (grid_id) REFERENCES grids(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rows (
      id TEXT PRIMARY KEY,
      grid_id TEXT NOT NULL,
      created_at INTEGER,
      modified_at INTEGER,
      height INTEGER DEFAULT 52,
      visibility INTEGER DEFAULT 1,
      row_order INTEGER DEFAULT 0,
      cover_type TEXT,
      cover_data TEXT,
      FOREIGN KEY (grid_id) REFERENCES grids(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS cells (
      id TEXT PRIMARY KEY,
      grid_id TEXT NOT NULL,
      row_id TEXT NOT NULL,
      field_id TEXT NOT NULL,
      value TEXT,
      data_type TEXT DEFAULT 'text',
      FOREIGN KEY (grid_id) REFERENCES grids(id) ON DELETE CASCADE,
      FOREIGN KEY (row_id) REFERENCES rows(id) ON DELETE CASCADE,
      FOREIGN KEY (field_id) REFERENCES fields(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_fields_grid_id ON fields(grid_id);
    CREATE INDEX IF NOT EXISTS idx_rows_grid_id ON rows(grid_id);
    CREATE INDEX IF NOT EXISTS idx_cells_grid_id ON cells(grid_id);
    CREATE INDEX IF NOT EXISTS idx_cells_row_id ON cells(row_id);
    CREATE INDEX IF NOT EXISTS idx_cells_field_id ON cells(field_id);
    CREATE INDEX IF NOT EXISTS idx_grids_sort_order ON grids(sort_order);
  `);

  // 迁移: 为已有数据库添加新列（忽略 "duplicate column" 错误）
  const migrations = [
    'ALTER TABLE grids ADD COLUMN is_favorite INTEGER DEFAULT 0',
    'ALTER TABLE grids ADD COLUMN is_deleted INTEGER DEFAULT 0',
    'ALTER TABLE grids ADD COLUMN deleted_at INTEGER',
  ];
  for (const sql of migrations) {
    try { await db.execAsync(sql); } catch (_) { /* 列已存在 */ }
  }
};

// ===== Grid 操作 =====

export const createGrid = async (name: string, icon: string = 'grid-outline'): Promise<Grid> => {
  const db = await getDatabase();
  const id = uniqueId('grid');
  const now = Date.now();

  const result = await db.getFirstAsync<any>('SELECT MAX(sort_order) as max_order FROM grids');
  const sortOrder = (result?.max_order || 0) + 1;

  await db.runAsync(
    'INSERT INTO grids (id, name, icon, created_at, modified_at, sort_order) VALUES (?, ?, ?, ?, ?, ?)',
    [id, name, icon, now, now, sortOrder]
  );

  return { id, name, icon, createdAt: now, modifiedAt: now, sortOrder, isFavorite: false, isDeleted: false };
};

const mapGrid = (g: any): Grid => ({
  id: g.id,
  name: g.name,
  icon: g.icon || 'grid-outline',
  createdAt: g.created_at,
  modifiedAt: g.modified_at,
  sortOrder: g.sort_order,
  isFavorite: g.is_favorite === 1,
  isDeleted: g.is_deleted === 1,
  deletedAt: g.deleted_at ?? undefined,
});

export const getAllGrids = async (): Promise<Grid[]> => {
  const db = await getDatabase();
  const grids = await db.getAllAsync<any>(
    'SELECT * FROM grids WHERE is_deleted = 0 ORDER BY sort_order ASC'
  );
  return grids.map(mapGrid);
};

export const getGrid = async (id: string): Promise<Grid | null> => {
  const db = await getDatabase();
  const g = await db.getFirstAsync<any>('SELECT * FROM grids WHERE id = ?', [id]);
  if (!g) return null;
  return mapGrid(g);
};

export const updateGrid = async (id: string, name: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE grids SET name = ?, modified_at = ? WHERE id = ?',
    [name, Date.now(), id]
  );
};

export const deleteGrid = async (id: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM grids WHERE id = ?', [id]);
};

// ===== 一次性加载 Grid 数据 =====

export const loadGridData = async (gridId: string): Promise<{ fields: Field[]; rows: Row[] }> => {
  const [fields, rows] = await Promise.all([getFields(gridId), getRows(gridId)]);
  return { fields, rows };
};

// ===== 字段操作 =====

export const getFields = async (gridId: string): Promise<Field[]> => {
  const db = await getDatabase();
  const fields = await db.getAllAsync<any>(
    'SELECT * FROM fields WHERE grid_id = ? ORDER BY field_order ASC',
    [gridId]
  );

  return fields.map((f) => ({
    id: f.id,
    name: f.name,
    type: f.type as FieldType,
    visibility: (f.visibility ?? 0) as FieldVisibility,
    isPrimary: f.is_primary === 1,
    options: f.options ? JSON.parse(f.options) : undefined,
    numberFormat: f.number_format || undefined,
    dateFormat: f.date_format || undefined,
    timeFormat: f.time_format || undefined,
    includeTime: f.include_time === 1 ? true : undefined,
  }));
};

export const createField = async (
  gridId: string,
  name: string,
  type: FieldType,
  isPrimary: boolean = false,
  extra?: Partial<Pick<Field, 'options' | 'numberFormat' | 'dateFormat' | 'timeFormat' | 'includeTime' | 'visibility'>>,
  existingId?: string
): Promise<Field> => {
  const db = await getDatabase();
  const id = existingId || uniqueId('field');
  const now = Date.now();

  const result = await db.getFirstAsync<any>(
    'SELECT MAX(field_order) as max_order FROM fields WHERE grid_id = ?',
    [gridId]
  );
  const order = (result?.max_order || 0) + 1;

  await db.runAsync(
    `INSERT INTO fields (id, grid_id, name, type, is_primary, visibility, created_at, field_order, options, number_format, date_format, time_format, include_time)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id, gridId, name, type, isPrimary ? 1 : 0, extra?.visibility ?? FieldVisibility.AlwaysShown,
      now, order,
      extra?.options ? JSON.stringify(extra.options) : null,
      extra?.numberFormat || null,
      extra?.dateFormat || null,
      extra?.timeFormat || null,
      extra?.includeTime ? 1 : 0,
    ]
  );

  return {
    id,
    name,
    type,
    visibility: extra?.visibility ?? FieldVisibility.AlwaysShown,
    isPrimary,
    ...extra,
  };
};

export const updateField = async (
  gridId: string,
  fieldId: string,
  updates: Partial<Pick<Field, 'name' | 'type' | 'options' | 'numberFormat' | 'dateFormat' | 'timeFormat' | 'includeTime' | 'visibility'>>
): Promise<void> => {
  const db = await getDatabase();
  const setClauses: string[] = [];
  const values: any[] = [];

  if (updates.name !== undefined) { setClauses.push('name = ?'); values.push(updates.name); }
  if (updates.type !== undefined) { setClauses.push('type = ?'); values.push(updates.type); }
  if (updates.options !== undefined) { setClauses.push('options = ?'); values.push(JSON.stringify(updates.options)); }
  if (updates.numberFormat !== undefined) { setClauses.push('number_format = ?'); values.push(updates.numberFormat); }
  if (updates.dateFormat !== undefined) { setClauses.push('date_format = ?'); values.push(updates.dateFormat); }
  if (updates.timeFormat !== undefined) { setClauses.push('time_format = ?'); values.push(updates.timeFormat); }
  if (updates.includeTime !== undefined) { setClauses.push('include_time = ?'); values.push(updates.includeTime ? 1 : 0); }
  if (updates.visibility !== undefined) { setClauses.push('visibility = ?'); values.push(updates.visibility); }

  if (setClauses.length === 0) return;

  values.push(fieldId);
  await db.runAsync(`UPDATE fields SET ${setClauses.join(', ')} WHERE id = ?`, values);
};

export const deleteField = async (gridId: string, fieldId: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM fields WHERE id = ? AND grid_id = ?', [fieldId, gridId]);
};

export const reorderFields = async (gridId: string, fieldIds: string[]): Promise<void> => {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < fieldIds.length; i++) {
      await db.runAsync('UPDATE fields SET field_order = ? WHERE id = ? AND grid_id = ?', [i, fieldIds[i], gridId]);
    }
  });
};

// ===== 行操作 =====

export const getRows = async (gridId: string): Promise<Row[]> => {
  const db = await getDatabase();

  // 批量查询：2 次 SQL 替代 N+1 次
  const [rows, allCells] = await Promise.all([
    db.getAllAsync<any>(
      'SELECT * FROM rows WHERE grid_id = ? ORDER BY row_order ASC',
      [gridId]
    ),
    db.getAllAsync<any>(
      'SELECT * FROM cells WHERE grid_id = ?',
      [gridId]
    ),
  ]);

  // 内存分组：按 row_id 归类 cells
  const cellsByRow = new Map<string, any[]>();
  for (const c of allCells) {
    if (!cellsByRow.has(c.row_id)) cellsByRow.set(c.row_id, []);
    cellsByRow.get(c.row_id)!.push(c);
  }

  return rows.map((row: any) => {
    const cellMap = new Map<string, Cell>();
    const rowCells = cellsByRow.get(row.id) || [];
    for (const cell of rowCells) {
      cellMap.set(cell.field_id, {
        fieldId: cell.field_id,
        value: deserializeValue(cell.value, cell.data_type),
      });
    }
    return {
      id: row.id,
      cells: cellMap,
      createdAt: row.created_at,
      modifiedAt: row.modified_at,
      height: row.height,
      visibility: row.visibility === 1,
      cover: row.cover_type ? { coverType: row.cover_type, data: row.cover_data } : undefined,
    };
  });
};

export const createRow = async (
  gridId: string,
  cells: Map<string, Cell>,
  existingId?: string
): Promise<Row> => {
  const db = await getDatabase();
  const id = existingId || uniqueId('row');
  const now = Date.now();

  const result = await db.getFirstAsync<any>(
    'SELECT MAX(row_order) as max_order FROM rows WHERE grid_id = ?',
    [gridId]
  );
  const order = (result?.max_order || 0) + 1;

  await db.runAsync(
    'INSERT INTO rows (id, grid_id, created_at, modified_at, row_order) VALUES (?, ?, ?, ?, ?)',
    [id, gridId, now, now, order]
  );

  for (const [fieldId, cell] of cells.entries()) {
    const cellId = `cell_${id}_${fieldId}`;
    const dataType = getDataType(cell.value);
    const serializedValue = serializeValue(cell.value);
    await db.runAsync(
      'INSERT INTO cells (id, grid_id, row_id, field_id, value, data_type) VALUES (?, ?, ?, ?, ?, ?)',
      [cellId, gridId, id, fieldId, serializedValue, dataType]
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

export const updateRow = async (
  gridId: string,
  rowId: string,
  cells: Map<string, Cell>
): Promise<void> => {
  const db = await getDatabase();
  const now = Date.now();

  await db.runAsync('UPDATE rows SET modified_at = ? WHERE id = ? AND grid_id = ?', [now, rowId, gridId]);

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
        'INSERT INTO cells (id, grid_id, row_id, field_id, value, data_type) VALUES (?, ?, ?, ?, ?, ?)',
        [cellId, gridId, rowId, fieldId, serializedValue, dataType]
      );
    }
  }
};

export const updateCell = async (
  gridId: string,
  rowId: string,
  fieldId: string,
  value: any
): Promise<void> => {
  if (!gridId || !rowId || !fieldId) {
    console.warn('updateCell 参数缺失:', { gridId, rowId, fieldId });
    return;
  }

  // 安全序列化 — 确保结果为非 null 字符串
  const dataType = getDataType(value) || 'text';
  let serializedValue: string;
  try {
    serializedValue = serializeValue(value) ?? '';
  } catch (e) {
    console.error('updateCell 序列化失败:', e, { value });
    return;
  }

  const db = await getDatabase();
  const now = Date.now();

  try {
    // 确保 row 存在（乐观创建可能尚未持久化）
    const existingRow = await db.getFirstAsync<any>(
      'SELECT id FROM rows WHERE id = ? AND grid_id = ?',
      [rowId, gridId]
    );
    if (!existingRow) {
      const order = ((await db.getFirstAsync<any>(
        'SELECT MAX(row_order) as max_order FROM rows WHERE grid_id = ?',
        [gridId]
      ))?.max_order || 0) + 1;
      await db.runAsync(
        'INSERT OR IGNORE INTO rows (id, grid_id, created_at, modified_at, row_order) VALUES (?, ?, ?, ?, ?)',
        [rowId, gridId, now, now, order]
      );
    } else {
      await db.runAsync('UPDATE rows SET modified_at = ? WHERE id = ? AND grid_id = ?', [now, rowId, gridId]);
    }

    // 确保 field 存在
    const existingField = await db.getFirstAsync<any>(
      'SELECT id FROM fields WHERE id = ? AND grid_id = ?',
      [fieldId, gridId]
    );
    if (!existingField) {
      console.warn('updateCell: field 尚未持久化，跳过', fieldId);
      return;
    }

    const existingCell = await db.getFirstAsync<any>(
      'SELECT id FROM cells WHERE row_id = ? AND field_id = ?',
      [rowId, fieldId]
    );

    if (existingCell) {
      await db.runAsync(
        'UPDATE cells SET value = ?, data_type = ? WHERE row_id = ? AND field_id = ?',
        [serializedValue, dataType, rowId, fieldId]
      );
    } else {
      const cellId = `cell_${rowId}_${fieldId}`;
      await db.runAsync(
        'INSERT INTO cells (id, grid_id, row_id, field_id, value, data_type) VALUES (?, ?, ?, ?, ?, ?)',
        [cellId, gridId, rowId, fieldId, serializedValue, dataType]
      );
    }
  } catch (err) {
    console.error('updateCell SQL 执行失败:', err, {
      gridId, rowId, fieldId, dataType,
      valueLength: serializedValue.length,
      valuePreview: serializedValue.substring(0, 200),
    });
    throw err;
  }
};

export const updateRowCover = async (
  gridId: string,
  rowId: string,
  cover: RowCover | null
): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE rows SET cover_type = ?, cover_data = ?, modified_at = ? WHERE id = ? AND grid_id = ?',
    [cover?.coverType ?? null, cover?.data ?? null, Date.now(), rowId, gridId]
  );
};

export const deleteRow = async (gridId: string, rowId: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM rows WHERE id = ? AND grid_id = ?', [rowId, gridId]);
};

export const reorderRows = async (gridId: string, rowIds: string[]): Promise<void> => {
  const db = await getDatabase();
  await db.withTransactionAsync(async () => {
    for (let i = 0; i < rowIds.length; i++) {
      await db.runAsync('UPDATE rows SET row_order = ? WHERE id = ? AND grid_id = ?', [i, rowIds[i], gridId]);
    }
  });
};

// ===== 工具函数 =====

const getDataType = (value: any): string => {
  if (typeof value === 'number') return 'number';
  if (typeof value === 'boolean') return 'boolean';
  if (Array.isArray(value) || (typeof value === 'object' && value !== null)) return 'json';
  return 'text';
};

const serializeValue = (value: any): string => {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

const deserializeValue = (value: string | null, dataType: string): any => {
  if (value === null || value === undefined) return '';
  switch (dataType) {
    case 'number': return parseFloat(value);
    case 'boolean': return value === 'true';
    case 'json': {
      try { return JSON.parse(value); } catch { return value; }
    }
    default: return value;
  }
};

// 清空数据库
export const clearDatabase = async (): Promise<void> => {
  const db = await getDatabase();
  await db.execAsync('DELETE FROM cells; DELETE FROM rows; DELETE FROM fields; DELETE FROM grids;');
};

// 清空指定 Grid 的所有数据（fields + rows + cells）
export const clearGridData = async (gridId: string): Promise<void> => {
  const db = await getDatabase();
  // CASCADE 会自动删除关联的 cells，但显式删除更安全
  await db.runAsync('DELETE FROM fields WHERE grid_id = ?', [gridId]);
  await db.runAsync('DELETE FROM rows WHERE grid_id = ?', [gridId]);
};

// 事务导入 — 清空旧数据 + 批量写入新数据，失败自动回滚
export const importGridDataInTransaction = async (
  gridId: string,
  newFields: Field[],
  newRows: Row[]
): Promise<{ persistedFields: Field[]; persistedRows: Row[] }> => {
  const db = await getDatabase();

  const persistedFields: Field[] = [];
  const persistedRows: Row[] = [];
  const fieldIdMap = new Map<string, string>();

  await db.withTransactionAsync(async () => {
    // 1. 清空旧数据
    await db.runAsync('DELETE FROM fields WHERE grid_id = ?', [gridId]);
    await db.runAsync('DELETE FROM rows WHERE grid_id = ?', [gridId]);

    // 2. 批量创建字段
    for (const field of newFields) {
      const created = await createField(
        gridId,
        field.name,
        field.type,
        field.isPrimary,
        {
          options: field.options,
          numberFormat: field.numberFormat,
          dateFormat: field.dateFormat,
          timeFormat: field.timeFormat,
          includeTime: field.includeTime,
          visibility: field.visibility,
        }
      );
      fieldIdMap.set(field.id, created.id);
      persistedFields.push({ ...field, id: created.id });
    }

    // 3. 批量创建行 + cells
    for (const row of newRows) {
      const remappedCells = new Map<string, Cell>();
      for (const [oldFieldId, cell] of row.cells.entries()) {
        const newFieldId = fieldIdMap.get(oldFieldId) || oldFieldId;
        remappedCells.set(newFieldId, { fieldId: newFieldId, value: cell.value });
      }
      const created = await createRow(gridId, remappedCells);
      persistedRows.push({
        ...row,
        id: created.id,
        cells: remappedCells,
      });
    }
  });

  return { persistedFields, persistedRows };
};

// 获取 Grid 的行数（用于列表页显示）
export const getGridRowCount = async (gridId: string): Promise<number> => {
  const db = await getDatabase();
  const result = await db.getFirstAsync<any>(
    'SELECT COUNT(*) as count FROM rows WHERE grid_id = ?',
    [gridId]
  );
  return result?.count || 0;
};

// ===== 收藏 / 回收站 操作 =====

export const toggleGridFavorite = async (gridId: string, isFavorite: boolean): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('UPDATE grids SET is_favorite = ? WHERE id = ?', [isFavorite ? 1 : 0, gridId]);
};

export const softDeleteGrid = async (gridId: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('UPDATE grids SET is_deleted = 1, deleted_at = ? WHERE id = ?', [Date.now(), gridId]);
};

export const restoreGrid = async (gridId: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('UPDATE grids SET is_deleted = 0, deleted_at = NULL WHERE id = ?', [gridId]);
};

export const permanentlyDeleteGrid = async (gridId: string): Promise<void> => {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM grids WHERE id = ?', [gridId]);
};

export const getDeletedGrids = async (): Promise<Grid[]> => {
  const db = await getDatabase();
  const grids = await db.getAllAsync<any>(
    'SELECT * FROM grids WHERE is_deleted = 1 ORDER BY deleted_at DESC'
  );
  return grids.map(mapGrid);
};

export const emptyTrash = async (): Promise<void> => {
  const db = await getDatabase();
  await db.execAsync('DELETE FROM grids WHERE is_deleted = 1');
};
