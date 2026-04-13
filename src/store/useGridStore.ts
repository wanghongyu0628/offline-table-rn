// Grid 状态管理 - 对应 AppFlowy 的 GridBloc
import { create } from 'zustand';
import { Field, Row, RowCover, FieldType, DatabaseView, DatabaseLayout, FieldVisibility } from '../types/database';

interface GridStore {
  // State - 对应 GridBlocState
  view: DatabaseView | null;
  fields: Field[];
  rows: Row[];
  isLoading: boolean;
  selectedRowIds: string[];

  // Actions - 对应 GridEvent
  initialize: (view: DatabaseView) => void;
  createRow: (openRowDetail?: boolean) => void;
  deleteRow: (rowId: string) => void;
  updateRow: (rowId: string, data: Partial<Row>) => void;
  updateCell: (rowId: string, fieldId: string, value: any) => void;
  reorderRow: (fromIndex: number, toIndex: number) => void;
  createField: (name: string, type: FieldType) => void;
  deleteField: (fieldId: string) => void;
  updateField: (fieldId: string, name: string) => void;
  toggleFieldVisibility: (fieldId: string) => void;
  reorderField: (fromIndex: number, toIndex: number) => void;
  updateCover: (rowId: string, cover: RowCover) => void;
  removeCover: (rowId: string) => void;
}

// 模拟数据生成器
const generateMockFields = (): Field[] => [
  {
    id: '1',
    name: 'Name',
    type: FieldType.RichText,
    visibility: FieldVisibility.AlwaysShown,
    isPrimary: true,
  },
  {
    id: '2',
    name: 'Status',
    type: FieldType.SingleSelect,
    visibility: FieldVisibility.AlwaysShown,
    isPrimary: false,
    options: [
      { id: 'opt_todo', name: '待处理', color: '#FFE0B2' },
      { id: 'opt_progress', name: '进行中', color: '#BBDEFB' },
      { id: 'opt_done', name: '已完成', color: '#C8E6C9' },
    ],
  },
  {
    id: '3',
    name: 'Date',
    type: FieldType.DateTime,
    visibility: FieldVisibility.AlwaysShown,
    isPrimary: false,
  },
];

const generateMockRows = (): Row[] => [
  {
    id: 'row1',
    cells: new Map([
      ['1', { fieldId: '1', value: 'Task 1' }],
      [
        '2',
        {
          fieldId: '2',
          value: [
            { id: 'opt1', name: 'To Do', color: '#FFF3CD' },
          ],
        },
      ],
      ['3', { fieldId: '3', value: '2024-01-15' }],
    ]),
    createdAt: Date.now(),
    modifiedAt: Date.now(),
    height: 52,
    visibility: true,
  },
  {
    id: 'row2',
    cells: new Map([
      ['1', { fieldId: '1', value: 'Task 2' }],
      [
        '2',
        {
          fieldId: '2',
          value: [
            { id: 'opt2', name: 'In Progress', color: '#D1ECF1' },
          ],
        },
      ],
      ['3', { fieldId: '3', value: '2024-01-20' }],
    ]),
    createdAt: Date.now(),
    modifiedAt: Date.now(),
    height: 52,
    visibility: true,
  },
  {
    id: 'row3',
    cells: new Map([
      ['1', { fieldId: '1', value: 'Task 3' }],
      [
        '2',
        {
          fieldId: '2',
          value: [{ id: 'opt3', name: 'Done', color: '#D4EDDA' }],
        },
      ],
      ['3', { fieldId: '3', value: '2024-01-25' }],
    ]),
    createdAt: Date.now(),
    modifiedAt: Date.now(),
    height: 52,
    visibility: true,
  },
];

export const useGridStore = create<GridStore>((set, get) => ({
  // Initial state
  view: null,
  fields: [],
  rows: [],
  isLoading: false,
  selectedRowIds: [],

  // Initialize - 对应 GridEvent.initial
  initialize: (view: DatabaseView) => {
    set({
      view,
      fields: generateMockFields(),
      rows: generateMockRows(),
      isLoading: false,
    });
  },

  // Create row - 对应 GridEvent.createRow
  createRow: (openRowDetail = false) => {
    const newRow: Row = {
      id: `row${Date.now()}`,
      cells: new Map([
        ['1', { fieldId: '1', value: 'New Task' }],
        ['2', { fieldId: '2', value: 'To Do' }],
        ['3', { fieldId: '3', value: '' }],
      ]),
      createdAt: Date.now(),
      modifiedAt: Date.now(),
      height: 52,
      visibility: true,
    };

    set((state) => ({
      rows: [newRow, ...state.rows],
    }));

    // TODO: Navigate to row detail if openRowDetail is true
  },

  // Delete row - 对应 GridEvent.deleteRow
  deleteRow: (rowId: string) => {
    set((state) => ({
      rows: state.rows.filter((row) => row.id !== rowId),
    }));
  },

  // Update row - 对应 GridEvent.updateRow
  updateRow: (rowId: string, data: Partial<Row>) => {
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId ? { ...row, ...data, modifiedAt: Date.now() } : row
      ),
    }));
  },

  // Update cell - 对应 AppFlowy 的单元格编辑
  updateCell: (rowId: string, fieldId: string, value: any) => {
    set((state) => ({
      rows: state.rows.map((row) => {
        if (row.id !== rowId) return row;
        const newCells = new Map(row.cells);
        newCells.set(fieldId, { fieldId, value });
        return { ...row, cells: newCells, modifiedAt: Date.now() };
      }),
    }));
  },

  // Reorder row - 对应 GridEvent.reorderRow
  reorderRow: (fromIndex: number, toIndex: number) => {
    set((state) => {
      const newRows = [...state.rows];
      const [movedRow] = newRows.splice(fromIndex, 1);
      newRows.splice(toIndex, 0, movedRow);
      return { rows: newRows };
    });
  },

  // Create field
  createField: (name: string, type: FieldType) => {
    const newField: Field = {
      id: `field${Date.now()}`,
      name,
      type,
      visibility: 0 as any,
      isPrimary: false,
    };

    set((state) => ({
      fields: [...state.fields, newField],
    }));
  },

  // Delete field
  deleteField: (fieldId: string) => {
    set((state) => ({
      fields: state.fields.filter((field) => field.id !== fieldId),
    }));
  },

  // Update field
  updateField: (fieldId: string, name: string) => {
    set((state) => ({
      fields: state.fields.map((field) =>
        field.id === fieldId ? { ...field, name } : field
      ),
    }));
  },

  // Toggle field visibility - 对应 AppFlowy 的 toggleFieldVisibility
  toggleFieldVisibility: (fieldId: string) => {
    set((state) => ({
      fields: state.fields.map((field) => {
        if (field.id === fieldId && !field.isPrimary) {
          // Toggle between AlwaysShown and AlwaysHidden
          const newVisibility =
            field.visibility === FieldVisibility.AlwaysShown
              ? FieldVisibility.AlwaysHidden
              : FieldVisibility.AlwaysShown;
          return { ...field, visibility: newVisibility };
        }
        return field;
      }),
    }));
  },

  // Reorder field
  reorderField: (fromIndex: number, toIndex: number) => {
    set((state) => {
      const newFields = [...state.fields];
      const [movedField] = newFields.splice(fromIndex, 1);
      newFields.splice(toIndex, 0, movedField);
      return { fields: newFields };
    });
  },

  // Cover 操作 - 对应 AppFlowy 的 addCover/removeCover
  updateCover: (rowId: string, cover: RowCover) => {
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId ? { ...row, cover, modifiedAt: Date.now() } : row
      ),
    }));
  },

  removeCover: (rowId: string) => {
    set((state) => ({
      rows: state.rows.map((row) =>
        row.id === rowId ? { ...row, cover: undefined, modifiedAt: Date.now() } : row
      ),
    }));
  },
}));
