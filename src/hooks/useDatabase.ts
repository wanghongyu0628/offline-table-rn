// 数据库持久化 Hook
import { useEffect } from 'react';
import {
  initDatabase,
  getFields,
  getRows,
  createField as dbCreateField,
  createRow as dbCreateRow,
  updateField as dbUpdateField,
  deleteField as dbDeleteField,
  updateRow as dbUpdateRow,
  deleteRow as dbDeleteRow,
  reorderFields as dbReorderFields,
  reorderRows as dbReorderRows,
} from '@/services/databaseService';
import { useGridStore } from '@/store/useGridStore';
import { Field, Row, FieldType } from '@/types/database';

/**
 * 初始化数据库并加载数据
 */
export const useDatabaseInit = () => {
  const initialize = useGridStore((state) => state.initialize);

  useEffect(() => {
    let isMounted = true;

    const init = async () => {
      try {
        // 初始化数据库
        await initDatabase();

        // 加载数据
        const [fields, rows] = await Promise.all([getFields(), getRows()]);

        if (isMounted) {
          // 创建一个默认视图
          const mockView = {
            id: 'default_view',
            name: 'My Grid',
            layoutType: 0 as any, // Grid
            fieldIds: fields.map(f => f.id),
            rowOrders: [],
          };

          initialize(mockView);

          // 手动设置 fields 和 rows
          useGridStore.setState({ fields, rows, isLoading: false });

          // 更新 rows 到 store
          useGridStore.setState({ rows, isLoading: false });
        }
      } catch (error) {
        console.error('数据库初始化失败:', error);
        if (isMounted) {
          useGridStore.setState({ isLoading: false });
        }
      }
    };

    init();

    return () => {
      isMounted = false;
    };
  }, [initialize]);
};

/**
 * 创建字段并同步到数据库
 */
export const useCreateField = () => {
  const createField = useGridStore((state) => state.createField);

  return async (name: string, type: FieldType) => {
    try {
      const field = await dbCreateField(name, type);

      // 更新 store
      useGridStore.setState((state) => ({
        fields: [...state.fields, field],
      }));

      return field;
    } catch (error) {
      console.error('创建字段失败:', error);
      throw error;
    }
  };
};

/**
 * 更新字段并同步到数据库
 */
export const useUpdateField = () => {
  const updateField = useGridStore((state) => state.updateField);

  return async (fieldId: string, name: string) => {
    try {
      await dbUpdateField(fieldId, name);

      // 更新 store
      useGridStore.setState((state) => ({
        fields: state.fields.map((f) =>
          f.id === fieldId ? { ...f, name } : f
        ),
      }));
    } catch (error) {
      console.error('更新字段失败:', error);
      throw error;
    }
  };
};

/**
 * 删除字段并同步到数据库
 */
export const useDeleteField = () => {
  const deleteField = useGridStore((state) => state.deleteField);

  return async (fieldId: string) => {
    try {
      await dbDeleteField(fieldId);

      // 更新 store
      useGridStore.setState((state) => ({
        fields: state.fields.filter((f) => f.id !== fieldId),
        rows: state.rows.map((row) => {
          const newCells = new Map(row.cells);
          newCells.delete(fieldId);
          return { ...row, cells: newCells };
        }),
      }));
    } catch (error) {
      console.error('删除字段失败:', error);
      throw error;
    }
  };
};

/**
 * 创建行并同步到数据库
 */
export const useCreateRow = () => {
  const createRow = useGridStore((state) => state.createRow);

  return async (cells: Map<string, any>) => {
    try {
      const row = await dbCreateRow(cells);

      // 更新 store
      useGridStore.setState((state) => ({
        rows: [row, ...state.rows],
      }));

      return row;
    } catch (error) {
      console.error('创建行失败:', error);
      throw error;
    }
  };
};

/**
 * 更新行并同步到数据库
 */
export const useUpdateRow = () => {
  const updateRow = useGridStore((state) => state.updateRow);

  return async (rowId: string, cells: Map<string, any>) => {
    try {
      await dbUpdateRow(rowId, cells);

      // 更新 store
      useGridStore.setState((state) => ({
        rows: state.rows.map((row) =>
          row.id === rowId ? { ...row, cells, modifiedAt: Date.now() } : row
        ),
      }));
    } catch (error) {
      console.error('更新行失败:', error);
      throw error;
    }
  };
};

/**
 * 删除行并同步到数据库
 */
export const useDeleteRow = () => {
  const deleteRow = useGridStore((state) => state.deleteRow);

  return async (rowId: string) => {
    try {
      await dbDeleteRow(rowId);

      // 更新 store
      useGridStore.setState((state) => ({
        rows: state.rows.filter((r) => r.id !== rowId),
      }));
    } catch (error) {
      console.error('删除行失败:', error);
      throw error;
    }
  };
};

/**
 * 重排序行并同步到数据库
 */
export const useReorderRows = () => {
  const reorderRow = useGridStore((state) => state.reorderRow);

  return async (fromIndex: number, toIndex: number) => {
    try {
      // 先更新 store
      useGridStore.setState((state) => {
        const newRows = [...state.rows];
        const [movedRow] = newRows.splice(fromIndex, 1);
        newRows.splice(toIndex, 0, movedRow);
        return { rows: newRows };
      });

      // 同步到数据库
      const rowIds = useGridStore.getState().rows.map((r) => r.id);
      await dbReorderRows(rowIds);
    } catch (error) {
      console.error('重排序行失败:', error);
      throw error;
    }
  };
};
