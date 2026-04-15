// 属性编辑器 - 对应 AppFlowy 的 MobileNewPropertyScreen / MobileEditPropertyScreen
// 全屏页面：导航栏 + 名称输入 + 类型切换 + 类型专属配置
// 支持新建模式和编辑模式
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType, SelectOption } from '@/types/database';
import { getFieldIcon, getFieldColor } from '../widgets/cell/fieldIcon';
import { FieldTypeGrid } from './FieldTypeGrid';

// --- 常量 ---
const FIELD_TYPE_LABELS: Record<number, string> = {
  [FieldType.RichText]: '文本',
  [FieldType.Number]: '数字',
  [FieldType.SingleSelect]: '单选',
  [FieldType.MultiSelect]: '多选',
  [FieldType.DateTime]: '日期',
  [FieldType.Media]: 'File & Media',
  [FieldType.URL]: '链接',
  [FieldType.Checkbox]: '复选框',
  [FieldType.Checklist]: '清单',
  [FieldType.LastEditedTime]: '最后修改时间',
  [FieldType.CreatedTime]: '创建时间',
  [FieldType.QRCode]: '二维码',
};

const FIELD_BG_COLORS: Record<number, string> = {
  [FieldType.RichText]: '#BECCFF',
  [FieldType.Number]: '#CABDFF',
  [FieldType.SingleSelect]: '#C2E8CE',
  [FieldType.MultiSelect]: '#BFE8DD',
  [FieldType.DateTime]: '#FFD6C4',
  [FieldType.Media]: '#FFCED6',
  [FieldType.URL]: '#BFE8DD',
  [FieldType.Checkbox]: '#98F4CD',
  [FieldType.Checklist]: '#C2E8CE',
  [FieldType.LastEditedTime]: '#FFD6C4',
  [FieldType.CreatedTime]: '#FFD6C4',
  [FieldType.QRCode]: '#FFF3E0',
};

// 选项颜色 - 对应 AppFlowy SelectOptionColorPB
const OPTION_COLORS = [
  '#FFE0B2', '#C8E6C9', '#BBDEFB', '#F8BBD0',
  '#E1BEE7', '#B2EBF2', '#FFF9C4', '#FFCCBC',
  '#D7CCC8', '#CFD8DC', '#FFCDD2', '#C5CAE9',
];

// 数字格式 - 对应 AppFlowy NumberFormatPB
const NUMBER_FORMATS = [
  { id: 'number', label: '数字', symbol: '123' },
  { id: 'percent', label: '百分比', symbol: '%' },
  { id: 'usd', label: '美元', symbol: '$' },
  { id: 'eur', label: '欧元', symbol: '€' },
  { id: 'gbp', label: '英镑', symbol: '£' },
  { id: 'jpy', label: '日元', symbol: '¥' },
  { id: 'cny', label: '人民币', symbol: '¥' },
  { id: 'krw', label: '韩元', symbol: '₩' },
];

// 日期格式 - 对应 AppFlowy DateFormatPB
const DATE_FORMATS = [
  { id: 'local', label: 'Local', example: '2024/01/15' },
  { id: 'us', label: 'US', example: '01/15/2024' },
  { id: 'iso', label: 'ISO', example: '2024-01-15' },
  { id: 'friendly', label: 'Friendly', example: 'Jan 15, 2024' },
  { id: 'dmy', label: 'Day/Month/Year', example: '15/01/2024' },
];

// 时间格式 - 对应 AppFlowy TimeFormatPB
const TIME_FORMATS = [
  { id: '12h', label: '12 小时制' },
  { id: '24h', label: '24 小时制' },
];

// 保存数据结构
export interface PropertySaveData {
  name: string;
  type: FieldType;
  numberFormat?: string;
  dateFormat?: string;
  timeFormat?: string;
  includeTime?: boolean;
  options?: SelectOption[];
}

// --- 主组件 ---
interface Props {
  initialType: FieldType;
  existingField?: Field;
  onSave: (data: PropertySaveData) => void;
  onCancel: () => void;
}

export const NewPropertyEditor: React.FC<Props> = ({
  initialType,
  existingField,
  onSave,
  onCancel,
}) => {
  const isEditMode = !!existingField;

  const [selectedType, setSelectedType] = useState<FieldType>(
    existingField?.type ?? initialType
  );
  const [name, setName] = useState(
    existingField?.name ?? FIELD_TYPE_LABELS[initialType] ?? '属性'
  );
  const [isFieldNameChanged, setIsFieldNameChanged] = useState(!!existingField);
  const [showTypeGrid, setShowTypeGrid] = useState(false);

  // 类型专属配置状态
  const [numberFormat, setNumberFormat] = useState(
    existingField?.numberFormat ?? 'number'
  );
  const [dateFormat, setDateFormat] = useState(
    existingField?.dateFormat ?? 'local'
  );
  const [timeFormat, setTimeFormat] = useState(
    existingField?.timeFormat ?? '24h'
  );
  const [includeTime, setIncludeTime] = useState(
    existingField?.includeTime ?? true
  );
  const [selectOptions, setSelectOptions] = useState<SelectOption[]>(
    existingField?.options ?? []
  );
  const [colorPickerFor, setColorPickerFor] = useState<string | null>(null);

  const iconColor = getFieldColor(selectedType);
  const iconName = getFieldIcon(selectedType);
  const bgColor = FIELD_BG_COLORS[selectedType] || '#E0E0E0';

  const handleSave = () => {
    if (!name.trim()) return;
    const data: PropertySaveData = {
      name: name.trim(),
      type: selectedType,
    };
    // 按类型附带专属配置
    if (selectedType === FieldType.Number) {
      data.numberFormat = numberFormat;
    }
    if ([FieldType.DateTime, FieldType.LastEditedTime, FieldType.CreatedTime].includes(selectedType)) {
      data.dateFormat = dateFormat;
      data.timeFormat = timeFormat;
    }
    if ([FieldType.LastEditedTime, FieldType.CreatedTime].includes(selectedType)) {
      data.includeTime = includeTime;
    }
    if ([FieldType.SingleSelect, FieldType.MultiSelect].includes(selectedType)) {
      data.options = selectOptions.filter((o) => o.name.trim());
    }
    onSave(data);
  };

  const handleTypeChange = (type: FieldType) => {
    setShowTypeGrid(false);
    if (!isFieldNameChanged) {
      setName(FIELD_TYPE_LABELS[type] || '属性');
    }
    setSelectedType(type);
  };

  const handleNameChange = (text: string) => {
    setName(text);
    setIsFieldNameChanged(true);
  };

  // Select 选项操作
  const addOption = () => {
    // 如果最后一个选项名称为空，不允许添加
    if (selectOptions.length > 0 && !selectOptions[selectOptions.length - 1].name) return;
    const newOpt: SelectOption = {
      id: `opt_${Date.now()}`,
      name: '',
      color: OPTION_COLORS[Math.floor(Math.random() * OPTION_COLORS.length)],
    };
    setSelectOptions([...selectOptions, newOpt]);
  };

  const updateOption = (id: string, updates: Partial<SelectOption>) => {
    setSelectOptions(selectOptions.map((o) => (o.id === id ? { ...o, ...updates } : o)));
  };

  const removeOption = (id: string) => {
    setSelectOptions(selectOptions.filter((o) => o.id !== id));
  };

  // 渲染类型专属配置 - 对应 AppFlowy _buildOption
  const renderTypeOptions = () => {
    switch (selectedType) {
      case FieldType.Number:
        return <NumberFormatOption selected={numberFormat} onSelected={setNumberFormat} />;

      case FieldType.SingleSelect:
      case FieldType.MultiSelect:
        return (
          <SelectOptionList
            options={selectOptions}
            onUpdate={updateOption}
            onRemove={removeOption}
            onAdd={addOption}
            colorPickerFor={colorPickerFor}
            onOpenColorPicker={setColorPickerFor}
            onCloseColorPicker={() => setColorPickerFor(null)}
          />
        );

      case FieldType.DateTime:
        return (
          <>
            <DateFormatOption selected={dateFormat} onSelected={setDateFormat} />
            <Divider />
            <TimeFormatOption selected={timeFormat} onSelected={setTimeFormat} />
          </>
        );

      case FieldType.LastEditedTime:
      case FieldType.CreatedTime:
        return (
          <>
            <DateFormatOption selected={dateFormat} onSelected={setDateFormat} />
            <Divider />
            <TimeFormatOption selected={timeFormat} onSelected={setTimeFormat} />
            <Divider />
            <IncludeTimeOption include={includeTime} onToggle={setIncludeTime} />
          </>
        );

      default:
        return null;
    }
  };

  return (
    <View className="flex-1 bg-white">
      {/* AppBar */}
      <View className="flex-row items-center justify-between px-4 h-[44px] border-b border-[#e0e0e0]">
        <TouchableOpacity onPress={onCancel}>
          <Text className="text-[16px] text-[#007AFF]">取消</Text>
        </TouchableOpacity>
        <Text className="text-[17px] font-semibold text-[#333]">
          {isEditMode ? '编辑属性' : '新建属性'}
        </Text>
        <TouchableOpacity onPress={handleSave}>
          <Text className="text-[16px] text-[#00ADDC] font-medium">保存</Text>
        </TouchableOpacity>
      </View>

      <ScrollView className="flex-1 px-4 pt-6">
        {/* 属性名称输入 */}
        <View className="flex-row items-center bg-[#f5f5f5] rounded-xl px-3 py-3 mb-6 gap-3">
          <TouchableOpacity
            className="w-[38px] h-[38px] rounded-xl items-center justify-center"
            style={{ backgroundColor: bgColor }}
            onPress={() => setShowTypeGrid(true)}
          >
            <Ionicons name={iconName as any} size={22} color={iconColor} />
          </TouchableOpacity>
          <TextInput
            className="flex-1 text-[16px] text-[#333] p-0"
            value={name}
            onChangeText={handleNameChange}
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleSave}
            placeholder="属性名称"
            placeholderTextColor="#BDBDBD"
          />
        </View>

        {/* 属性类型行 */}
        <TouchableOpacity
          className="flex-row items-center justify-between py-3 border-t border-[#e5e5e5]"
          onPress={() => { if (!isEditMode || !existingField?.isPrimary) setShowTypeGrid(true); }}
          activeOpacity={0.7}
        >
          <Text className="text-[15px] text-[#333]">属性类型</Text>
          <View className="flex-row items-center gap-1.5">
            <Ionicons name={iconName as any} size={18} color={iconColor} />
            <Text className="text-[15px] text-[#999]">
              {FIELD_TYPE_LABELS[selectedType] || '文本'}
            </Text>
            <Ionicons name="chevron-forward" size={18} color="#999" />
          </View>
        </TouchableOpacity>

        {/* 类型专属配置 */}
        {renderTypeOptions()}
      </ScrollView>

      {/* 字段类型网格 */}
      {showTypeGrid && (
        <View className="absolute inset-0 z-50">
          <FieldTypeGrid
            onSelect={handleTypeChange}
            onClose={() => setShowTypeGrid(false)}
          />
        </View>
      )}

      {/* 选项颜色选择器 - 对应 AppFlowy OptionColorList */}
      {colorPickerFor !== null && (
        <View className="absolute inset-0 z-50">
          <OptionColorPicker
            selectedColor={selectOptions.find((o) => o.id === colorPickerFor)?.color || OPTION_COLORS[0]}
            onSelect={(color) => {
              if (colorPickerFor) updateOption(colorPickerFor, { color });
              setColorPickerFor(null);
            }}
            onClose={() => setColorPickerFor(null)}
          />
        </View>
      )}
    </View>
  );
};

// ============================================================
// 子组件：分隔线
// ============================================================
const Divider: React.FC = () => <View className="h-[1px] bg-[#e5e5e5] my-2" />;

// ============================================================
// 子组件：Number 格式选择 - 对应 AppFlowy _NumberOption
// ============================================================
const NumberFormatOption: React.FC<{
  selected: string;
  onSelected: (id: string) => void;
}> = ({ selected, onSelected }) => {
  const [expanded, setExpanded] = useState(false);

  const selectedFormat = NUMBER_FORMATS.find((f) => f.id === selected) || NUMBER_FORMATS[0];

  return (
    <View className="border-t border-[#e5e5e5]">
      {/* 当前选中行 - 点击展开/收起 */}
      <TouchableOpacity
        className="flex-row items-center justify-between py-3"
        onPress={() => setExpanded(!expanded)}
        activeOpacity={0.7}
      >
        <Text className="text-[15px] text-[#333]">数字格式</Text>
        <View className="flex-row items-center gap-1.5">
          <Text className="text-[15px] text-[#999]">{selectedFormat.label}</Text>
          <Ionicons
            name={expanded ? 'chevron-up' : 'chevron-forward'}
            size={18}
            color="#999"
          />
        </View>
      </TouchableOpacity>

      {/* 展开的格式列表 */}
      {expanded && (
        <View className="pb-2">
          {NUMBER_FORMATS.map((format) => (
            <TouchableOpacity
              key={format.id}
              className="flex-row items-center justify-between py-2.5 px-1"
              onPress={() => { onSelected(format.id); setExpanded(false); }}
            >
              <View className="flex-row items-center gap-2">
                <Text className="text-[15px] text-[#333]">{format.label}</Text>
              </View>
              <View className="flex-row items-center gap-2">
                <Text className="text-[14px] text-[#999]">{format.symbol}</Text>
                {selected === format.id && (
                  <Ionicons name="checkmark" size={18} color="#007AFF" />
                )}
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
};

// ============================================================
// 子组件：Select 选项列表 - 对应 AppFlowy _SelectOption
// ============================================================
const SelectOptionList: React.FC<{
  options: SelectOption[];
  onUpdate: (id: string, updates: Partial<SelectOption>) => void;
  onRemove: (id: string) => void;
  onAdd: () => void;
  colorPickerFor: string | null;
  onOpenColorPicker: (id: string) => void;
  onCloseColorPicker: () => void;
}> = ({ options, onUpdate, onRemove, onAdd, onOpenColorPicker }) => {
  return (
    <View className="border-t border-[#e5e5e5] pt-3">
      {/* 标题 - 对应 AppFlowy "OPTIONS" */}
      <Text className="text-[13px] text-[#999] uppercase mb-2 px-1">选项</Text>

      {/* 已有选项列表 - 对应 AppFlowy _SelectOptionTile */}
      {options.map((option) => (
        <View key={option.id} className="flex-row items-center py-1.5 gap-2">
          {/* 颜色选择按钮 - 对应 AppFlowy _SelectOptionColor */}
          <TouchableOpacity
            className="w-[32px] h-[32px] rounded-lg items-center justify-center"
            style={{ backgroundColor: option.color || '#E0E0E0' }}
            onPress={() => onOpenColorPicker(option.id)}
          >
            <Ionicons name="chevron-down" size={14} color="rgba(0,0,0,0.4)" />
          </TouchableOpacity>
          {/* 名称输入 */}
          <TextInput
            className="flex-1 text-[15px] text-[#333] border-b border-[#e5e5e5] py-2"
            value={option.name}
            onChangeText={(text) => onUpdate(option.id, { name: text })}
            placeholder="输入选项名称"
            placeholderTextColor="#BDBDBD"
            returnKeyType="done"
          />
          {/* 删除按钮 */}
          <TouchableOpacity onPress={() => onRemove(option.id)} className="p-1">
            <Ionicons name="close" size={16} color="#999" />
          </TouchableOpacity>
        </View>
      ))}

      {/* 添加选项按钮 - 对应 AppFlowy "Add Option" */}
      <TouchableOpacity
        className="flex-row items-center py-3 gap-2"
        onPress={onAdd}
        activeOpacity={0.7}
      >
        <Ionicons name="add" size={20} color="#333" />
        <Text className="text-[15px] text-[#333]">添加选项</Text>
      </TouchableOpacity>
    </View>
  );
};

// ============================================================
// 子组件：选项颜色选择器 - 对应 AppFlowy OptionColorList
// ============================================================
const OptionColorPicker: React.FC<{
  selectedColor: string;
  onSelect: (color: string) => void;
  onClose: () => void;
}> = ({ selectedColor, onSelect, onClose }) => {
  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4">
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />
        <Text className="text-[17px] font-semibold text-[#333] mb-4">选择颜色</Text>
        <View className="flex-row flex-wrap gap-3">
          {OPTION_COLORS.map((color) => (
            <TouchableOpacity
              key={color}
              className="w-[48px] h-[48px] rounded-xl items-center justify-center"
              style={{
                backgroundColor: color,
                borderWidth: selectedColor === color ? 2 : 0,
                borderColor: '#333',
              }}
              onPress={() => onSelect(color)}
            >
              {selectedColor === color && (
                <Ionicons name="checkmark" size={20} color="#333" />
              )}
            </TouchableOpacity>
          ))}
        </View>
      </View>
    </View>
  );
};

// ============================================================
// 子组件：日期格式选择 - 对应 AppFlowy _DateOption
// ============================================================
const DateFormatOption: React.FC<{
  selected: string;
  onSelected: (id: string) => void;
}> = ({ selected, onSelected }) => (
  <View className="pt-2">
    <Text className="text-[13px] text-[#999] uppercase mb-1 px-1">日期格式</Text>
    {DATE_FORMATS.map((format) => (
      <TouchableOpacity
        key={format.id}
        className="flex-row items-center justify-between py-2.5 px-1"
        onPress={() => onSelected(format.id)}
      >
        <View className="flex-row items-center gap-2">
          <Text className="text-[15px] text-[#333]">{format.label}</Text>
          <Text className="text-[13px] text-[#999]">{format.example}</Text>
        </View>
        {selected === format.id && (
          <Ionicons name="checkmark" size={18} color="#007AFF" />
        )}
      </TouchableOpacity>
    ))}
  </View>
);

// ============================================================
// 子组件：时间格式选择 - 对应 AppFlowy _TimeOption
// ============================================================
const TimeFormatOption: React.FC<{
  selected: string;
  onSelected: (id: string) => void;
}> = ({ selected, onSelected }) => (
  <View className="pt-2">
    <Text className="text-[13px] text-[#999] uppercase mb-1 px-1">时间格式</Text>
    {TIME_FORMATS.map((format) => (
      <TouchableOpacity
        key={format.id}
        className="flex-row items-center justify-between py-2.5 px-1"
        onPress={() => onSelected(format.id)}
      >
        <Text className="text-[15px] text-[#333]">{format.label}</Text>
        {selected === format.id && (
          <Ionicons name="checkmark" size={18} color="#007AFF" />
        )}
      </TouchableOpacity>
    ))}
  </View>
);

// ============================================================
// 子组件：Include Time 开关 - 对应 AppFlowy _IncludeTimeOption
// ============================================================
const IncludeTimeOption: React.FC<{
  include: boolean;
  onToggle: (value: boolean) => void;
}> = ({ include, onToggle }) => (
  <TouchableOpacity
    className="flex-row items-center justify-between py-3"
    onPress={() => onToggle(!include)}
    activeOpacity={0.7}
  >
    <Text className="text-[15px] text-[#333]">包含时间</Text>
    <View
      className="w-[51px] h-[31px] rounded-full items-center justify-center px-[2px]"
      style={{ backgroundColor: include ? '#007AFF' : '#E0E0E0' }}
    >
      <View
        className="w-[27px] h-[27px] rounded-full bg-white"
        style={{ alignSelf: include ? 'flex-end' : 'flex-start' }}
      />
    </View>
  </TouchableOpacity>
);
