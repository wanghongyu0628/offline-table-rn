// 排序类型定义 - 对应 AppFlowy 的 sort 相关文件
export enum SortCondition {
  Ascending = 'ascending',
  Descending = 'descending',
}

// 排序数据结构
export interface Sort {
  id: string;
  fieldId: string;
  condition: SortCondition;
}

// 条件显示名称映射
export const getSortConditionDisplayName = (condition: SortCondition): string => {
  const displayNames: Record<SortCondition, string> = {
    [SortCondition.Ascending]: '升序',
    [SortCondition.Descending]: '降序',
  };

  return displayNames[condition] || condition;
};
