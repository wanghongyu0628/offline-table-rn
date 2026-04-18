// Grid 状态管理 - 对应 AppFlowy 的 GridBloc
// 集成 SQLite 持久化：所有 action 采用乐观更新（先更新内存，再 fire-and-forget 写 DB）
import { create } from 'zustand';
import { Field, Grid, Row, RowCover, Cell, FieldType, FieldVisibility } from '../types/database';
import { Filter, FilterCondition, getConditionsForFieldType } from '../database/grid/presentation/widgets/filter/FilterTypes';
import { Sort, SortCondition } from '../database/grid/presentation/widgets/sort/SortTypes';
import * as db from '../services/databaseService';
import { getMediaDir } from '../services/storageService';

interface SelectedCell {
  rowId: string;
  fieldId: string;
}

interface GridStore {
  // Grid 列表 state
  grids: Grid[];
  currentGridId: string | null;

  // 回收站 state
  trashedGrids: Grid[];

  // 当前 Grid 的数据
  viewName: string;
  fields: Field[];
  rows: Row[];
  isLoading: boolean;
  selectedRowIds: string[];

  // 单元格选中状态（独立于 rows，避免 cell 编辑触发页面重渲染）
  selectedCell: SelectedCell | null;
  setSelectedCell: (cell: SelectedCell | null) => void;

  // 排序 & 过滤 state（每个 database 独立保存）
  sorts: Sort[];
  filters: Filter[];
  privateSortFilters: Map<string, { sorts: Sort[]; filters: Filter[] }>;

  // Grid 列表 actions
  loadGrids: () => Promise<void>;
  createGrid: (name: string, icon?: string) => Promise<string>;
  deleteGrid: (gridId: string) => Promise<void>;
  renameGrid: (gridId: string, name: string) => Promise<void>;
  openGrid: (gridId: string) => Promise<void>;
  reloadAllData: () => Promise<void>;

  // 收藏 / 回收站 actions
  toggleFavorite: (gridId: string) => void;
  softDeleteGrid: (gridId: string) => void;
  restoreGrid: (gridId: string) => void;
  permanentDeleteGrid: (gridId: string) => void;
  emptyTrash: () => void;
  loadTrashedGrids: () => Promise<void>;

  // 计算 getters
  getRecentGrids: () => Grid[];
  getFavoriteGrids: () => Grid[];
  searchGrids: (query: string) => Grid[];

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
  reorderField: (fieldId: string, targetFieldId: string) => void;
  updateCover: (rowId: string, cover: RowCover) => void;
  removeCover: (rowId: string) => void;

  // 排序 & 过滤 actions
  persistSortFilters: () => void;
  addSort: (sort: Omit<Sort, 'id'>) => void;
  removeSort: (sortId: string) => void;
  updateSort: (sortId: string, updates: Partial<Pick<Sort, 'fieldId' | 'condition'>>) => void;
  toggleSortDirection: (sortId: string) => void;
  clearSorts: () => void;
  addFilter: (filter: Omit<Filter, 'id'>) => void;
  removeFilter: (filterId: string) => void;
  updateFilter: (filterId: string, updates: Partial<Omit<Filter, 'id'>>) => void;
  clearFilters: () => void;

  // 排序 & 过滤后的行（computed）
  getSortedFilteredRows: () => Row[];

  // 批量导入
  importGridData: (newFields: Field[], newRows: Row[]) => Promise<void>;
}

export const useGridStore = create<GridStore>((set, get) => ({
  grids: [],
  currentGridId: null,
  trashedGrids: [],
  viewName: '',
  fields: [],
  rows: [],
  isLoading: false,
  selectedRowIds: [],
  selectedCell: null,
  setSelectedCell: (cell) => set({ selectedCell: cell }),
  sorts: [],
  filters: [],
  privateSortFilters: new Map(),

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

  // 备份恢复后：清空内存 → 重新初始化数据库 → 重新加载 Grid 列表
  reloadAllData: async () => {
    set({
      grids: [],
      currentGridId: null,
      fields: [],
      rows: [],
      viewName: '',
      selectedCell: null,
      sorts: [],
      filters: [],
    });
    await db.initDatabase();
    const grids = await db.getAllGrids();
    set({ grids });
  },

  createGrid: async (name: string, icon?: string) => {
    const grid = await db.createGrid(name, icon);
    set((state) => ({ grids: [...state.grids, grid] }));
    return grid.id;
  },

  deleteGrid: async (gridId: string) => {
    const grid = get().grids.find((g) => g.id === gridId);
    await db.deleteGrid(gridId);
    // 清理关联的媒体文件目录
    if (grid?.name) {
      try {
        const mediaDir = getMediaDir(grid.name);
        if (mediaDir.exists) mediaDir.delete();
      } catch (e) {
        console.warn('清理媒体文件失败:', e);
      }
    }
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

  // ===== 收藏 / 回收站操作 =====

  toggleFavorite: (gridId: string) => {
    const grid = get().grids.find((g) => g.id === gridId);
    if (!grid) return;
    const newFavorite = !grid.isFavorite;
    set((state) => ({
      grids: state.grids.map((g) =>
        g.id === gridId ? { ...g, isFavorite: newFavorite } : g
      ),
    }));
    db.toggleGridFavorite(gridId, newFavorite).catch((err) =>
      console.error('更新收藏失败:', err)
    );
  },

  softDeleteGrid: async (gridId: string) => {
    const grid = get().grids.find((g) => g.id === gridId);
    if (!grid) return;
    const now = Date.now();
    // 先写 DB，确保持久化完成后再更新内存
    try {
      await db.softDeleteGrid(gridId);
    } catch (err) {
      console.error('软删除失败:', err);
      return;
    }
    set((state) => ({
      grids: state.grids.filter((g) => g.id !== gridId),
      trashedGrids: [{ ...grid, isDeleted: true, deletedAt: now }, ...state.trashedGrids],
      ...(state.currentGridId === gridId ? { currentGridId: null, fields: [], rows: [], viewName: '' } : {}),
    }));
  },

  restoreGrid: async (gridId: string) => {
    const grid = get().trashedGrids.find((g) => g.id === gridId);
    if (!grid) return;
    try {
      await db.restoreGrid(gridId);
    } catch (err) {
      console.error('恢复失败:', err);
      return;
    }
    set((state) => ({
      trashedGrids: state.trashedGrids.filter((g) => g.id !== gridId),
      grids: [...state.grids, { ...grid, isDeleted: false, deletedAt: undefined }],
    }));
  },

  permanentDeleteGrid: async (gridId: string) => {
    const grid = get().trashedGrids.find((g) => g.id === gridId);
    try {
      await db.permanentlyDeleteGrid(gridId);
    } catch (err) {
      console.error('永久删除失败:', err);
      return;
    }
    // 清理关联的媒体文件目录
    if (grid?.name) {
      try {
        const mediaDir = getMediaDir(grid.name);
        if (mediaDir.exists) mediaDir.delete();
      } catch (e) {
        console.warn('清理媒体文件失败:', e);
      }
    }
    set((state) => ({
      trashedGrids: state.trashedGrids.filter((g) => g.id !== gridId),
    }));
  },

  emptyTrash: async () => {
    const gridsToDelete = get().trashedGrids;
    try {
      await db.emptyTrash();
    } catch (err) {
      console.error('清空回收站失败:', err);
      return;
    }
    // 批量清理所有回收站 Grid 的媒体目录
    for (const grid of gridsToDelete) {
      if (grid.name) {
        try {
          const mediaDir = getMediaDir(grid.name);
          if (mediaDir.exists) mediaDir.delete();
        } catch (e) {
          console.warn(`清理 ${grid.name} 媒体文件失败:`, e);
        }
      }
    }
    set({ trashedGrids: [] });
  },

  loadTrashedGrids: async () => {
    try {
      const trashedGrids = await db.getDeletedGrids();
      set({ trashedGrids });
    } catch (error) {
      console.error('加载回收站失败:', error);
    }
  },

  // ===== 计算 getters =====

  getRecentGrids: () => {
    const { grids } = get();
    return [...grids].sort((a, b) => b.modifiedAt - a.modifiedAt);
  },

  getFavoriteGrids: () => {
    const { grids } = get();
    return grids.filter((g) => g.isFavorite);
  },

  searchGrids: (query: string) => {
    const { grids } = get();
    const q = query.toLowerCase().trim();
    if (!q) return grids;
    return grids.filter((g) => g.name.toLowerCase().includes(q));
  },

  openGrid: async (gridId: string) => {
    // 切换前保存当前 database 的 sorts/filters
    const prevId = get().currentGridId;
    if (prevId) {
      const sf = get().privateSortFilters;
      sf.set(prevId, { sorts: get().sorts, filters: get().filters });
    }

    set({ isLoading: true, currentGridId: gridId });
    try {
      const grid = await db.getGrid(gridId);
      if (!grid) {
        set({ isLoading: false, currentGridId: null });
        return;
      }

      const { fields, rows } = await db.loadGridData(gridId);

      // 更新 modifiedAt（让 Recent Tab 正确反映最后访问时间）
      const now = Date.now();
      db.updateGrid(gridId, grid.name).catch(() => {});
      set((state) => ({
        grids: state.grids.map((g) =>
          g.id === gridId ? { ...g, modifiedAt: now } : g
        ),
      }));

      // 新 Grid 没有字段时，创建默认 5 字段 + 空行
      if (fields.length === 0) {
        const field1 = await db.createField(gridId, 'Name', FieldType.RichText, true);
        const field2 = await db.createField(gridId, 'Type', FieldType.SingleSelect, false, {
          options: [
            { id: 'opt_1', name: 'To Do', color: '#FF6B6B' },
            { id: 'opt_2', name: 'In Progress', color: '#FFB800' },
            { id: 'opt_3', name: 'Done', color: '#34C759' },
          ],
        });
        const field3 = await db.createField(gridId, 'Done', FieldType.Checkbox, false);
        const field4 = await db.createField(gridId, '媒体', FieldType.Media, false);
        const field5 = await db.createField(gridId, '二维码', FieldType.QRCode, false);

        // 创建三个空行
        const newRows: Row[] = [];
        for (let i = 0; i < 3; i++) {
          const emptyCells = new Map<string, Cell>();
          emptyCells.set(field1.id, { fieldId: field1.id, value: '' });
          emptyCells.set(field2.id, { fieldId: field2.id, value: '' });
          emptyCells.set(field3.id, { fieldId: field3.id, value: false });
          emptyCells.set(field4.id, { fieldId: field4.id, value: [] });
          emptyCells.set(field5.id, { fieldId: field5.id, value: '' });
          const row = await db.createRow(gridId, emptyCells);
          newRows.push(row);
        }

        const savedNew = get().privateSortFilters.get(gridId) ?? { sorts: [], filters: [] };
        set({
          viewName: grid.name,
          fields: [field1, field2, field3, field4, field5],
          rows: newRows,
          isLoading: false,
          sorts: savedNew.sorts,
          filters: savedNew.filters,
        });
      } else {
        const savedOld = get().privateSortFilters.get(gridId) ?? { sorts: [], filters: [] };
        set({
          viewName: grid.name,
          fields,
          rows,
          isLoading: false,
          sorts: savedOld.sorts,
          filters: savedOld.filters,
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

  reorderField: (fieldId: string, targetFieldId: string) => {
    const { currentGridId } = get();
    set((state) => {
      const newFields = [...state.fields];
      const fromIndex = newFields.findIndex((f) => f.id === fieldId);
      const toIndex = newFields.findIndex((f) => f.id === targetFieldId);
      if (fromIndex === -1 || toIndex === -1) return state;
      const [movedField] = newFields.splice(fromIndex, 1);
      // 重新定位目标字段（splice 后位置可能变了）
      const newToIndex = newFields.findIndex((f) => f.id === targetFieldId);
      // 往右拖：插到目标字段后面（+1）；往左拖：插到目标前面
      const insertIndex = toIndex > fromIndex ? newToIndex + 1 : newToIndex;
      newFields.splice(insertIndex >= 0 ? insertIndex : 0, 0, movedField);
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

    set({ isLoading: true });
    try {
      // 事务导入：清空旧数据 + 批量写入，失败自动回滚
      const { persistedFields, persistedRows } = await db.importGridDataInTransaction(
        currentGridId,
        newFields,
        newRows
      );
      set({ fields: persistedFields, rows: persistedRows, isLoading: false });
    } catch (error) {
      console.error('导入数据失败:', error);
      set({ isLoading: false });
      throw error;
    }
  },

  // ===== 排序 & 过滤操作 =====

  // 保存当前 sorts/filters 到 privateSortFilters
  persistSortFilters: () => {
    const gid = get().currentGridId;
    if (!gid) return;
    get().privateSortFilters.set(gid, { sorts: get().sorts, filters: get().filters });
  },

  addSort: (sort) => {
    set((state) => ({ sorts: [...state.sorts, { ...sort, id: `sort_${Date.now()}` }] }));
    get().persistSortFilters();
  },

  removeSort: (sortId) => {
    set((state) => ({ sorts: state.sorts.filter((s) => s.id !== sortId) }));
    get().persistSortFilters();
  },

  updateSort: (sortId, updates) => {
    set((state) => ({
      sorts: state.sorts.map((s) =>
        s.id === sortId ? { ...s, ...updates } : s
      ),
    }));
    get().persistSortFilters();
  },

  toggleSortDirection: (sortId) => {
    set((state) => ({
      sorts: state.sorts.map((s) =>
        s.id === sortId
          ? { ...s, condition: s.condition === SortCondition.Ascending ? SortCondition.Descending : SortCondition.Ascending }
          : s
      ),
    }));
    get().persistSortFilters();
  },

  clearSorts: () => {
    set({ sorts: [] });
    get().persistSortFilters();
  },

  addFilter: (filter) => {
    set((state) => ({ filters: [...state.filters, { ...filter, id: `filter_${Date.now()}` }] }));
    get().persistSortFilters();
  },

  removeFilter: (filterId) => {
    set((state) => ({ filters: state.filters.filter((f) => f.id !== filterId) }));
    get().persistSortFilters();
  },

  updateFilter: (filterId, updates) => {
    set((state) => ({
      filters: state.filters.map((f) =>
        f.id === filterId ? { ...f, ...updates } : f
      ),
    }));
    get().persistSortFilters();
  },

  clearFilters: () => {
    set({ filters: [] });
    get().persistSortFilters();
  },

  // 排序 & 过滤后的行
  getSortedFilteredRows: () => {
    const { rows, fields, sorts, filters } = get();

    // 过滤
    let result = rows;
    if (filters.length > 0) {
      result = rows.filter((row) =>
        filters.every((filter) => {
          const field = fields.find((f) => f.id === filter.fieldId);
          if (!field) return true;
          const cellValue = row.cells.get(filter.fieldId)?.value ?? '';
          return matchFilter(cellValue, filter.condition, filter.value, field.type);
        })
      );
    }

    // 排序
    if (sorts.length > 0) {
      result = [...result].sort((a, b) => {
        for (const sort of sorts) {
          const aVal = a.cells.get(sort.fieldId)?.value ?? '';
          const bVal = b.cells.get(sort.fieldId)?.value ?? '';
          const field = fields.find((f) => f.id === sort.fieldId);
          const cmp = compareValues(aVal, bVal, field?.type);
          const dir = sort.condition === SortCondition.Descending ? -1 : 1;
          if (cmp !== 0) return cmp * dir;
        }
        return 0;
      });
    }

    return result;
  },
}));

// ===== 过滤匹配 =====

const matchFilter = (cellValue: any, condition: FilterCondition, filterValue: any, fieldType: FieldType): boolean => {
  const str = String(cellValue ?? '').toLowerCase();
  const val = String(filterValue ?? '').toLowerCase();

  // 文本类
  if (isTextCondition(condition)) {
    switch (condition) {
      case FilterCondition.TextContains: return str.includes(val);
      case FilterCondition.TextDoesNotContain: return !str.includes(val);
      case FilterCondition.TextIs: return str === val;
      case FilterCondition.TextIsNot: return str !== val;
      case FilterCondition.TextStartsWith: return str.startsWith(val);
      case FilterCondition.TextEndsWith: return str.endsWith(val);
      case FilterCondition.TextIsEmpty: return !str;
      case FilterCondition.TextIsNotEmpty: return !!str;
    }
  }

  // 数字类
  if (isNumberCondition(condition)) {
    const num = parseFloat(String(cellValue));
    const target = parseFloat(String(filterValue));
    switch (condition) {
      case FilterCondition.NumberEqual: return num === target;
      case FilterCondition.NumberNotEqual: return num !== target;
      case FilterCondition.NumberLessThan: return num < target;
      case FilterCondition.NumberGreaterThan: return num > target;
      case FilterCondition.NumberLessThanOrEqualTo: return num <= target;
      case FilterCondition.NumberGreaterThanOrEqualTo: return num >= target;
      case FilterCondition.NumberIsEmpty: return !str;
      case FilterCondition.NumberIsNotEmpty: return !!str;
    }
  }

  // 复选框
  if (condition === FilterCondition.CheckboxIsChecked) return cellValue === true || cellValue === 'true';
  if (condition === FilterCondition.CheckboxIsUnchecked) return cellValue !== true && cellValue !== 'true';

  // 选项类
  if (isOptionCondition(condition)) {
    switch (condition) {
      case FilterCondition.OptionIs: return str === val;
      case FilterCondition.OptionIsNot: return str !== val;
      case FilterCondition.OptionContains: return str.includes(val);
      case FilterCondition.OptionDoesNotContain: return !str.includes(val);
      case FilterCondition.OptionIsEmpty: return !str;
      case FilterCondition.OptionIsNotEmpty: return !!str;
    }
  }

  // 日期类 — 简化为文本比较
  if (isDateCondition(condition)) {
    switch (condition) {
      case FilterCondition.DateIsEmpty: return !str;
      case FilterCondition.DateIsNotEmpty: return !!str;
      default: return str.includes(val);
    }
  }

  return true;
};

const isTextCondition = (c: FilterCondition) =>
  [FilterCondition.TextContains, FilterCondition.TextDoesNotContain, FilterCondition.TextIs,
   FilterCondition.TextIsNot, FilterCondition.TextStartsWith, FilterCondition.TextEndsWith,
   FilterCondition.TextIsEmpty, FilterCondition.TextIsNotEmpty].includes(c);

const isNumberCondition = (c: FilterCondition) =>
  [FilterCondition.NumberEqual, FilterCondition.NumberNotEqual, FilterCondition.NumberLessThan,
   FilterCondition.NumberGreaterThan, FilterCondition.NumberLessThanOrEqualTo,
   FilterCondition.NumberGreaterThanOrEqualTo, FilterCondition.NumberIsEmpty,
   FilterCondition.NumberIsNotEmpty].includes(c);

const isOptionCondition = (c: FilterCondition) =>
  [FilterCondition.OptionIs, FilterCondition.OptionIsNot, FilterCondition.OptionContains,
   FilterCondition.OptionDoesNotContain, FilterCondition.OptionIsEmpty,
   FilterCondition.OptionIsNotEmpty].includes(c);

const isDateCondition = (c: FilterCondition) =>
  [FilterCondition.DateIs, FilterCondition.DateBefore, FilterCondition.DateAfter,
   FilterCondition.DateOnOrBefore, FilterCondition.DateOnOrAfter, FilterCondition.DateIsEmpty,
   FilterCondition.DateIsNotEmpty, FilterCondition.DateIsWithin].includes(c);

// ===== 排序比较 =====

const compareValues = (a: any, b: any, fieldType?: FieldType): number => {
  // 空值排到最后
  const aEmpty = a === '' || a === null || a === undefined;
  const bEmpty = b === '' || b === null || b === undefined;
  if (aEmpty && bEmpty) return 0;
  if (aEmpty) return 1;
  if (bEmpty) return -1;

  // 数字类型
  if (fieldType === FieldType.Number) {
    const na = parseFloat(String(a));
    const nb = parseFloat(String(b));
    if (!isNaN(na) && !isNaN(nb)) return na - nb;
  }

  // 默认字符串比较
  return String(a).localeCompare(String(b), 'zh-CN');
};
