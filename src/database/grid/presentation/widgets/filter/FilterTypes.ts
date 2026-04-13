// 过滤器类型定义 - 对应 AppFlowy 的 filter 相关文件
export enum FilterCondition {
  // 文本条件
  TextContains = 'contains',
  TextDoesNotContain = 'does_not_contain',
  TextIs = 'is',
  TextIsNot = 'is_not',
  TextStartsWith = 'starts_with',
  TextEndsWith = 'ends_with',
  TextIsEmpty = 'is_empty',
  TextIsNotEmpty = 'is_not_empty',

  // 数字条件
  NumberEqual = 'equal',
  NumberNotEqual = 'not_equal',
  NumberLessThan = 'less_than',
  NumberGreaterThan = 'greater_than',
  NumberLessThanOrEqualTo = 'less_than_or_equal_to',
  NumberGreaterThanOrEqualTo = 'greater_than_or_equal_to',
  NumberIsEmpty = 'is_empty',
  NumberIsNotEmpty = 'is_not_empty',

  // 日期条件
  DateIs = 'is',
  DateBefore = 'before',
  DateAfter = 'after',
  DateOnOrBefore = 'on_or_before',
  DateOnOrAfter = 'on_or_after',
  DateIsEmpty = 'is_empty',
  DateIsNotEmpty = 'is_not_empty',
  DateIsWithin = 'is_within',

  // 选项条件
  OptionIs = 'is',
  OptionIsNot = 'is_not',
  OptionContains = 'contains',
  OptionDoesNotContain = 'does_not_contain',
  OptionIsEmpty = 'is_empty',
  OptionIsNotEmpty = 'is_not_empty',

  // 复选框条件
  CheckboxIs = 'is',
  CheckboxIsUnchecked = 'is_unchecked',
  CheckboxIsChecked = 'is_checked',
}

// 过滤器数据结构
export interface Filter {
  id: string;
  fieldId: string;
  condition: FilterCondition;
  value: any;
}

// 字段类型到条件的映射
export const getConditionsForFieldType = (fieldType: number): FilterCondition[] => {
  switch (fieldType) {
    case 0: // RichText
    case 6: // URL
    case 7: // Email
    case 8: // PhoneNumber
      return [
        FilterCondition.TextContains,
        FilterCondition.TextDoesNotContain,
        FilterCondition.TextIs,
        FilterCondition.TextIsNot,
        FilterCondition.TextStartsWith,
        FilterCondition.TextEndsWith,
        FilterCondition.TextIsEmpty,
        FilterCondition.TextIsNotEmpty,
      ];

    case 1: // Number
      return [
        FilterCondition.NumberEqual,
        FilterCondition.NumberNotEqual,
        FilterCondition.NumberLessThan,
        FilterCondition.NumberGreaterThan,
        FilterCondition.NumberLessThanOrEqualTo,
        FilterCondition.NumberGreaterThanOrEqualTo,
        FilterCondition.NumberIsEmpty,
        FilterCondition.NumberIsNotEmpty,
      ];

    case 2: // DateTime
      return [
        FilterCondition.DateIs,
        FilterCondition.DateBefore,
        FilterCondition.DateAfter,
        FilterCondition.DateOnOrBefore,
        FilterCondition.DateOnOrAfter,
        FilterCondition.DateIsEmpty,
        FilterCondition.DateIsNotEmpty,
        FilterCondition.DateIsWithin,
      ];

    case 3: // SingleSelect
    case 4: // MultiSelect
      return [
        FilterCondition.OptionIs,
        FilterCondition.OptionIsNot,
        FilterCondition.OptionContains,
        FilterCondition.OptionDoesNotContain,
        FilterCondition.OptionIsEmpty,
        FilterCondition.OptionIsNotEmpty,
      ];

    case 5: // Checkbox
      return [
        FilterCondition.CheckboxIsChecked,
        FilterCondition.CheckboxIsUnchecked,
      ];

    default:
      return [];
  }
};

// 条件显示名称映射
export const getConditionDisplayName = (condition: FilterCondition): string => {
  switch (condition) {
    // Text
    case FilterCondition.TextContains:
      return '包含';
    case FilterCondition.TextDoesNotContain:
      return '不包含';
    case FilterCondition.TextIs:
      return '是';
    case FilterCondition.TextIsNot:
      return '不是';
    case FilterCondition.TextStartsWith:
      return '开始于';
    case FilterCondition.TextEndsWith:
      return '结束于';
    case FilterCondition.TextIsEmpty:
      return '为空';
    case FilterCondition.TextIsNotEmpty:
      return '不为空';

    // Number
    case FilterCondition.NumberEqual:
      return '等于';
    case FilterCondition.NumberNotEqual:
      return '不等于';
    case FilterCondition.NumberLessThan:
      return '小于';
    case FilterCondition.NumberGreaterThan:
      return '大于';
    case FilterCondition.NumberLessThanOrEqualTo:
      return '小于或等于';
    case FilterCondition.NumberGreaterThanOrEqualTo:
      return '大于或等于';
    case FilterCondition.NumberIsEmpty:
      return '为空';
    case FilterCondition.NumberIsNotEmpty:
      return '不为空';

    // Date
    case FilterCondition.DateIs:
      return '是';
    case FilterCondition.DateBefore:
      return '早于';
    case FilterCondition.DateAfter:
      return '晚于';
    case FilterCondition.DateOnOrBefore:
      return '早于或等于';
    case FilterCondition.DateOnOrAfter:
      return '晚于或等于';
    case FilterCondition.DateIsEmpty:
      return '为空';
    case FilterCondition.DateIsNotEmpty:
      return '不为空';
    case FilterCondition.DateIsWithin:
      return '在范围内';

    // Option
    case FilterCondition.OptionIs:
      return '是';
    case FilterCondition.OptionIsNot:
      return '不是';
    case FilterCondition.OptionContains:
      return '包含';
    case FilterCondition.OptionDoesNotContain:
      return '不包含';
    case FilterCondition.OptionIsEmpty:
      return '为空';
    case FilterCondition.OptionIsNotEmpty:
      return '不为空';

    // Checkbox
    case FilterCondition.CheckboxIs:
      return '是';
    case FilterCondition.CheckboxIsChecked:
      return '已选中';
    case FilterCondition.CheckboxIsUnchecked:
      return '未选中';

    default:
      return condition;
  }
};
