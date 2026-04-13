// Grid 状态管理 - 对应 AppFlowy 的 GridBloc
// 集成 SQLite 持久化：所有 action 采用乐观更新（先更新内存，再 fire-and-forget 写 DB）
import { create } from 'zustand';
import { Field, Grid, Row, RowCover, Cell, FieldType, FieldVisibility } from '../types/database';
import * as db from '../services/databaseService';

interface GridStore {
  // Grid 列表 state
  grids: Grid[];
  currentGridId: string | null;

  // 当前 Grid 的数据
  viewName: string;
  fields: Field[];
  rows: Row[];
  isLoading: boolean;
  selectedRowIds: string[];

  // Grid 列表 actions
  loadGrids: () => Promise<void>;
  createGrid: (name: string, icon?: string) => Promise<string>;
  deleteGrid: (gridId: string) => Promise<void>;
  renameGrid: (gridId: string, name: string) => Promise<void>;
  openGrid: (gridId: string) => Promise<void>;

  // 数据 CRUD actions
  createRow: (openRowDetail?: boolean) => string | null;
  deleteRow: (rowId: string) => void;
  updateRow: (rowId: string, data: Partial<Row>) => void;
  updateCell: (rowId: string, fieldId: string, value: any) => void;
  reorderRow: (fromIndex: number, toIndex: number) => void;
  createField: (name: string, type: FieldType, extra?: Partial<Pick<Field, 'options' | 'numberFormat' | 'dateFormat' | 'timeFormat' | 'includeTime'>>) => void;
  deleteField: (fieldId: string) => void;
  updateField: (fieldId: string, updates: Partial<Pick<Field, 'name' | 'type' | 'options' | 'numberFormat' | 'dateFormat' | 'timeFormat' | 'includeTime' | 'visibility'>>) => void;
  toggleFieldVisibility: (fieldId: string) => void;
  reorderField: (fromIndex: number, toIndex: number) => void;
  updateCover: (rowId: string, cover: RowCover) => void;
  removeCover: (rowId: string) => void;

  // 批量导入
  importGridData: (newFields: Field[], newRows: Row[]) => Promise<void>;
}

export const useGridStore = create<GridStore>((set, get) => ({
  grids: [],
  currentGridId: null,
  viewName: '',
  fields: [],
  rows: [],
  isLoading: false,
  selectedRowIds: [],

  // ===== Grid 列表操作 =====

  loadGrids: async () => {
    try {
      await db.initDatabase();
      const grids = await db.getAllGrids();
      set({ grids });
    } catch (error) {
      console.error('加载 grids 失败:', error);
    }
  },

  createGrid: async (name: string, icon?: string) => {
    const grid = await db.createGrid(name, icon);
    set((state) => ({ grids: [...state.grids, grid] }));
    return grid.id;
  },

  deleteGrid: async (gridId: string) => {
    await db.deleteGrid(gridId);
    set((state) => ({
      grids: state.grids.filter((g) => g.id !== gridId),
      ...(state.currentGridId === gridId ? { currentGridId: null, fields: [], rows: [], viewName: '' } : {}),
    }));
  },

  renameGrid: async (gridId: string, name: string) => {
    await db.updateGrid(gridId, name);
    set((state) => ({
      grids: state.grids.map((g) => g.id === gridId ? { ...g, name, modifiedAt: Date.now() } : g),
      ...(state.currentGridId === gridId ? { viewName: name } : {}),
    }));
  },

  openGrid: async (gridId: string) => {
    set({ isLoading: true, currentGridId: gridId });
    try {
      const grid = await db.getGrid(gridId);
      if (!grid) {
        set({ isLoading: false, currentGridId: null });
        return;
      }

      const { fields, rows } = await db.loadGridData(gridId);

      // 新 Grid 没有字段时，创建默认 Name 字段
      if (fields.length === 0) {
        const defaultField = await db.createField(gridId, 'Name', FieldType.RichText, true);
        set({
          viewName: grid.name,
          fields: [defaultField],
          rows,
          isLoading: false,
        });
      } else {
        set({
          viewName: grid.name,
          fields,
          rows,
          isLoading: false,
        });
      }
    } catch (error) {
      console.error('打开 grid 失败:', error);
      set({ isLoading: false });
    }
  },

  // ===== 数据 CRUD 操作（乐观更新 + DB 持久化）=====

  createRow: (_openRowDetail = false) => {
    const { currentGridId, fields } = get();
    if (!currentGridId) return null;

    const id = `row_${Date.now()}`;
    const now = Date.now();

    // 为每个字段创建空 cell
    const cells = new Map<string, { fieldId: string; value: any }>();
    fields.forEach((f) => {
      cells.set(f.id, { fieldId: f.id, value: '' });
    });

    const newRow: Row = {
      id,
      cells,
      createdAt: now,
      modifiedAt: now,
      height: 52,
      visibility: true,
    };

    set((state) => ({ rows: [...state.rows, newRow] }));

    // 持久化到 DB（传入同一 ID 保证内存与 DB 一致）
    db.createRow(currentGridId, cells, id).catch((err) =>
      console.error('持久化行失败:', err)
    );

    return id;
  },

  deleteRow: (rowId: string) => {
    const { currentGridId } = get();
    set((state) => ({ rows: state.rows.filter((row) => row.id !== rowId) }));
    if (currentGridId) {
      db.deleteRow(currentGridId, rowId).catch((err) =>
        console.error('删除行失败:', err)
      );
    }
  },

  updateRow: (rowId: string, data: Partial<Row>) => {
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId ? { ...row, ...data, modifiedAt: Date.now() } : row
      ),
    }));
  },

  updateCell: (rowId: string, fieldId: string, value: any) => {
    const { currentGridId } = get();
    set((state) => ({
      rows: state.rows.map((row) => {
        if (row.id !== rowId) return row;
        const newCells = new Map(row.cells);
        newCells.set(fieldId, { fieldId, value });
        return { ...row, cells: newCells, modifiedAt: Date.now() };
      }),
    }));
    if (currentGridId) {
      db.updateCell(currentGridId, rowId, fieldId, value).catch((err) =>
        console.error('更新单元格失败:', err)
      );
    }
  },

  reorderRow: (fromIndex: number, toIndex: number) => {
    const { currentGridId } = get();
    set((state) => {
      const newRows = [...state.rows];
      const [movedRow] = newRows.splice(fromIndex, 1);
      newRows.splice(toIndex, 0, movedRow);
      return { rows: newRows };
    });
    if (currentGridId) {
      const rowIds = get().rows.map((r) => r.id);
      db.reorderRows(currentGridId, rowIds).catch((err) =>
        console.error('重排行失败:', err)
      );
    }
  },

  createField: (name: string, type: FieldType, extra?: Partial<Pick<Field, 'options' | 'numberFormat' | 'dateFormat' | 'timeFormat' | 'includeTime'>>) => {
    const { currentGridId } = get();
    if (!currentGridId) return;

    const id = `field_${Date.now()}`;
    const newField: Field = {
      id,
      name,
      type,
      visibility: FieldVisibility.AlwaysShown,
      isPrimary: false,
      ...extra,
    };

    set((state) => ({ fields: [...state.fields, newField] }));

    db.createField(currentGridId, name, type, false, extra, id).catch((err) =>
      console.error('创建字段失败:', err)
    );
  },

  deleteField: (fieldId: string) => {
    const { currentGridId } = get();
    set((state) => ({
      fields: state.fields.filter((field) => field.id !== fieldId),
      rows: state.rows.map((row) => {
        const newCells = new Map(row.cells);
        newCells.delete(fieldId);
        return { ...row, cells: newCells };
      }),
    }));
    if (currentGridId) {
      db.deleteField(currentGridId, fieldId).catch((err) =>
        console.error('删除字段失败:', err)
      );
    }
  },

  updateField: (fieldId: string, updates: Partial<Pick<Field, 'name' | 'type' | 'options' | 'numberFormat' | 'dateFormat' | 'timeFormat' | 'includeTime'>>) => {
    const { currentGridId } = get();
    set((state) => ({
      fields: state.fields.map((field) =>
        field.id === fieldId ? { ...field, ...updates } : field
      ),
    }));
    if (currentGridId) {
      db.updateField(currentGridId, fieldId, updates).catch((err) =>
        console.error('更新字段失败:', err)
      );
    }
  },

  toggleFieldVisibility: (fieldId: string) => {
    const { currentGridId } = get();
    set((state) => ({
      fields: state.fields.map((field) => {
        if (field.id === fieldId && !field.isPrimary) {
          const newVisibility =
            field.visibility === FieldVisibility.AlwaysShown
              ? FieldVisibility.AlwaysHidden
              : FieldVisibility.AlwaysShown;
          return { ...field, visibility: newVisibility };
        }
        return field;
      }),
    }));
    if (currentGridId) {
      const field = get().fields.find((f) => f.id === fieldId);
      if (field) {
        db.updateField(currentGridId, fieldId, { visibility: field.visibility }).catch((err) =>
          console.error('更新字段可见性失败:', err)
        );
      }
    }
  },

  reorderField: (fromIndex: number, toIndex: number) => {
    const { currentGridId } = get();
    set((state) => {
      const newFields = [...state.fields];
      const [movedField] = newFields.splice(fromIndex, 1);
      newFields.splice(toIndex, 0, movedField);
      return { fields: newFields };
    });
    if (currentGridId) {
      const fieldIds = get().fields.map((f) => f.id);
      db.reorderFields(currentGridId, fieldIds).catch((err) =>
        console.error('重排字段失败:', err)
      );
    }
  },

  updateCover: (rowId: string, cover: RowCover) => {
    const { currentGridId } = get();
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId ? { ...row, cover, modifiedAt: Date.now() } : row
      ),
    }));
    if (currentGridId) {
      db.updateRowCover(currentGridId, rowId, cover).catch((err) =>
        console.error('更新封面失败:', err)
      );
    }
  },

  removeCover: (rowId: string) => {
    const { currentGridId } = get();
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId ? { ...row, cover: undefined, modifiedAt: Date.now() } : row
      ),
    }));
    if (currentGridId) {
      db.updateRowCover(currentGridId, rowId, null).catch((err) =>
        console.error('移除封面失败:', err)
      );
    }
  },

  importGridData: async (newFields: Field[], newRows: Row[]) => {
    const { currentGridId } = get();
    if (!currentGridId) return;

    try {
      // 清空旧数据
      await db.clearGridData(currentGridId);

      // 创建字段，建立 old ID → new ID 映射
      const fieldIdMap = new Map<string, string>();
      const persistedFields: Field[] = [];

      for (const field of newFields) {
        const created = await db.createField(
          currentGridId,
          field.name,
          field.type,
          field.isPrimary,
          {
            options: field.options,
            numberFormat: field.numberFormat,
            dateFormat: field.dateFormat,
            timeFormat: field.timeFormat,
            includeTime: field.includeTime,
          }
        );
        fieldIdMap.set(field.id, created.id);
        persistedFields.push({ ...field, id: created.id });
      }

      // 创建行，cells 的 fieldId 替换为新 ID
      const persistedRows: Row[] = [];

      for (const row of newRows) {
        const remappedCells = new Map<string, { fieldId: string; value: any }>();
        for (const [oldFieldId, cell] of row.cells.entries()) {
          const newFieldId = fieldIdMap.get(oldFieldId) || oldFieldId;
          remappedCells.set(newFieldId, { fieldId: newFieldId, value: cell.value });
        }
        const created = await db.createRow(currentGridId, remappedCells);
        persistedRows.push({
          ...row,
          id: created.id,
          cells: remappedCells,
        });
      }

      // 更新内存 state
      set({ fields: persistedFields, rows: persistedRows });
    } catch (error) {
      console.error('导入数据失败:', error);
      throw error;
    }
  },
}));
