// 属性行组件 - 对应 AppFlowy 的 _PropertyCell
// 展示：圆角边框容器 + 字段图标名 + 值
// 编辑：Select 用底部弹窗（含选项更多操作），Date 用日历网格选择器
import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Field, FieldType } from '@/types/database';
import { getFieldIcon, getFieldColor } from '../widgets/cell/fieldIcon';

interface Props {
  field: Field;
  value: any;
  onUpdate: (value: any) => void;
}

// --- 主组件 ---
export const PropertyRow: React.FC<Props> = ({ field, value, onUpdate }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editingValue, setEditingValue] = useState('');
  const [showSelectEditor, setShowSelectEditor] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const iconColor = getFieldColor(field.type);

  const handleValuePress = () => {
    if (field.type === FieldType.Checkbox) {
      const checked = value === true || value === 'true';
      onUpdate(!checked);
    } else if (
      field.type === FieldType.SingleSelect ||
      field.type === FieldType.MultiSelect
    ) {
      setShowSelectEditor(true);
    } else if (field.type === FieldType.DateTime) {
      setShowDatePicker(true);
    } else {
      setEditingValue(typeof value === 'string' ? value : String(value ?? ''));
      setIsEditing(true);
    }
  };

  // 圆角边框容器 - 对应 AppFlowy 的 bordered rounded box (radius 14, min-h 48)
  const CellContainer = ({ children, showChevron = false }: { children: React.ReactNode; showChevron?: boolean }) => (
    <TouchableOpacity
      className="min-h-[48px] flex-row items-center rounded-[14px] border border-[#E5E5E5] px-3 py-2.5 bg-white"
      onPress={handleValuePress}
      activeOpacity={0.7}
    >
      <View className="flex-1">{children}</View>
      {showChevron && (
        <Ionicons name="chevron-down" size={16} color="#BDBDBD" />
      )}
    </TouchableOpacity>
  );

  const renderValue = () => {
    if (field.type === FieldType.Checkbox) {
      const checked = value === true || value === 'true';
      return (
        <CellContainer>
          <TouchableOpacity onPress={() => onUpdate(!checked)}>
            <Ionicons
              name={checked ? 'checkbox' : 'square-outline'}
              size={22}
              color={checked ? '#007AFF' : '#999'}
            />
          </TouchableOpacity>
        </CellContainer>
      );
    }

    if (field.type === FieldType.SingleSelect || field.type === FieldType.MultiSelect) {
      const options = Array.isArray(value) ? value : [];
      return (
        <CellContainer showChevron>
          {options.length === 0 ? (
            <Text className="text-[15px] text-[#BDBDBD]">选择选项</Text>
          ) : (
            <View className="flex-row flex-wrap gap-1">
              {options.map((opt: any) => (
                <View key={opt.id} className="px-2 py-0.5 rounded-md"
                  style={{ backgroundColor: opt.color || '#E0E0E0' }}>
                  <Text className="text-[13px] text-[#333]">{opt.name}</Text>
                </View>
              ))}
            </View>
          )}
        </CellContainer>
      );
    }

    if (field.type === FieldType.DateTime) {
      return (
        <CellContainer>
          {value ? (
            <Text className="text-[15px] text-[#333]">{formatDate(value)}</Text>
          ) : (
            <Text className="text-[15px] text-[#BDBDBD]">选择日期</Text>
          )}
        </CellContainer>
      );
    }

    if (isEditing) {
      return (
        <CellContainer>
          <TextInput
            className="text-[15px] text-[#333] p-0"
            value={editingValue}
            onChangeText={setEditingValue}
            onBlur={() => { onUpdate(editingValue); setIsEditing(false); }}
            autoFocus
            returnKeyType="done"
            style={{ padding: 0 }}
          />
        </CellContainer>
      );
    }

    return (
      <CellContainer>
        {value ? (
          <Text className="text-[15px] text-[#333]">{String(value)}</Text>
        ) : (
          <Text className="text-[15px] text-[#BDBDBD]">空</Text>
        )}
      </CellContainer>
    );
  };

  return (
    <>
      <View className="px-4 mb-[10px]">
        <View className="flex-row items-center mb-1.5">
          <Ionicons name={getFieldIcon(field.type) as any} size={16} color={iconColor} />
          <Text className="ml-1.5 text-[14px] text-[#666] leading-[16px]" numberOfLines={1}>
            {field.name}
          </Text>
        </View>
        {renderValue()}
      </View>

      {/* Select 编辑器 */}
      <Modal visible={showSelectEditor} transparent animationType="slide" onRequestClose={() => setShowSelectEditor(false)}>
        <SelectEditor field={field} value={value} onSave={onUpdate} onClose={() => setShowSelectEditor(false)} />
      </Modal>

      {/* Date 编辑器 */}
      <Modal visible={showDatePicker} transparent animationType="slide" onRequestClose={() => setShowDatePicker(false)}>
        <CalendarDatePicker value={value} onSave={onUpdate} onClose={() => setShowDatePicker(false)} />
      </Modal>
    </>
  );
};

// --- 格式化日期 ---
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  } catch { return dateStr; }
}

// ============================================================
// Select 编辑器 - 对应 AppFlowy MobileSelectOptionEditor
// 含：搜索 + 选项列表（即时切换）+ 更多操作（重命名/改色/删除）
// ============================================================
const OPTION_COLORS = [
  '#FFE0B2', '#C8E6C9', '#BBDEFB', '#F8BBD0',
  '#E1BEE7', '#B2EBF2', '#FFF9C4', '#FFCCBC',
  '#D7CCC8', '#CFD8DC', '#FFCDD2', '#C5CAE9',
];

const SelectEditor: React.FC<{
  field: Field;
  value: any;
  onSave: (value: any) => void;
  onClose: () => void;
}> = ({ field, value, onSave, onClose }) => {
  const isMulti = field.type === FieldType.MultiSelect;
  const selectedOptions: any[] = Array.isArray(value) ? [...value] : [];
  const [searchText, setSearchText] = useState('');
  const [moreOption, setMoreOption] = useState<any>(null); // 更多操作的目标选项

  // 所有选项
  const presetNames = ['待处理', '进行中', '已完成', '高优先级', '中优先级', '低优先级'];
  const allOptions = (() => {
    const map = new Map<string, any>();
    for (const opt of selectedOptions) map.set(opt.id, opt);
    for (const name of presetNames) {
      if (![...map.values()].some((o) => o.name === name)) {
        map.set(`preset_${name}`, {
          id: `preset_${name}`,
          name,
          color: OPTION_COLORS[presetNames.indexOf(name) % OPTION_COLORS.length],
        });
      }
    }
    return Array.from(map.values());
  })();

  const filtered = searchText.trim()
    ? allOptions.filter((o) => o.name.toLowerCase().includes(searchText.toLowerCase()))
    : allOptions;

  const canCreate = searchText.trim() &&
    !allOptions.some((o) => o.name.toLowerCase() === searchText.trim().toLowerCase());

  const toggleOption = (option: any) => {
    const exists = selectedOptions.find((o: any) => o.id === option.id);
    if (isMulti) {
      onSave(exists ? selectedOptions.filter((o: any) => o.id !== option.id) : [...selectedOptions, option]);
    } else {
      onSave(exists ? [] : [option]);
    }
  };

  const createOption = () => {
    const newOpt = {
      id: `opt_${Date.now()}`,
      name: searchText.trim(),
      color: OPTION_COLORS[Math.floor(Math.random() * OPTION_COLORS.length)],
    };
    onSave(isMulti ? [...selectedOptions, newOpt] : [newOpt]);
    setSearchText('');
  };

  const isSelected = (opt: any) => selectedOptions.some((s: any) => s.id === opt.id);

  // --- 更多操作子视图 ---
  if (moreOption) {
    return <OptionMoreEditor option={moreOption} onSave={onSave} selectedOptions={selectedOptions} onBack={() => setMoreOption(null)} onClose={onClose} />;
  }

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl" style={{ height: 420 }}>
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mt-2 mb-3" />
        <View className="px-5 pb-3 border-b border-[#e0e0e0]">
          <Text className="text-[17px] font-semibold text-[#333]">{isMulti ? '多选' : '单选'}</Text>
        </View>

        {/* 搜索栏 */}
        <View className="px-5 py-3 border-b border-[#f0f0f0]">
          <View className="flex-row items-center bg-[#f5f5f5] rounded-lg px-3 py-2.5 gap-2">
            <Ionicons name="search" size={18} color="#999" />
            <TextInput
              className="flex-1 text-[15px] text-[#333]"
              value={searchText}
              onChangeText={setSearchText}
              placeholder="搜索或创建选项"
              placeholderTextColor="#BDBDBD"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={canCreate ? createOption : undefined}
            />
          </View>
        </View>

        {/* 选项列表 */}
        <ScrollView className="flex-1 px-5 py-2" keyboardShouldPersistTaps="handled">
          {canCreate && (
            <TouchableOpacity className="flex-row items-center py-3 border-b border-[#f0f0f0]" onPress={createOption}>
              <View className="w-6 h-6 rounded-full border border-[#e0e0e0] items-center justify-center mr-3">
                <Ionicons name="add" size={14} color="#007AFF" />
              </View>
              <Text className="text-[15px] text-[#007AFF]">创建「{searchText.trim()}」</Text>
            </TouchableOpacity>
          )}

          {filtered.map((option) => {
            const selected = isSelected(option);
            return (
              <View key={option.id} className="flex-row items-center py-3 border-b border-[#f0f0f0]">
                <TouchableOpacity className="flex-1 flex-row items-center" onPress={() => toggleOption(option)} activeOpacity={0.7}>
                  {/* 选中指示器 */}
                  <View className="w-6 h-6 rounded-full mr-3 items-center justify-center"
                    style={selected ? { backgroundColor: option.color || '#007AFF' } : { borderWidth: 1.5, borderColor: '#D0D0D0' }}>
                    {selected && <Ionicons name="checkmark" size={14} color="#fff" />}
                  </View>
                  <View className="px-2.5 py-1 rounded-md" style={{ backgroundColor: option.color || '#E0E0E0' }}>
                    <Text className="text-[14px] text-[#333]">{option.name}</Text>
                  </View>
                </TouchableOpacity>
                {/* 更多按钮 - 对应 AppFlowy 三点按钮 */}
                <TouchableOpacity className="p-2 ml-1" onPress={() => setMoreOption(option)}>
                  <Ionicons name="ellipsis-horizontal" size={18} color="#999" />
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
};

// --- 选项更多操作 - 对应 AppFlowy 的 _MoreOptions ---
const OptionMoreEditor: React.FC<{
  option: any;
  onSave: (value: any) => void;
  selectedOptions: any[];
  onBack: () => void;
  onClose: () => void;
}> = ({ option, onSave, selectedOptions, onBack, onClose }) => {
  const [editName, setEditName] = useState(option.name);
  const [editColor, setEditColor] = useState(option.color);

  const handleRename = () => {
    // 更新选项名称
    const updated = selectedOptions.map((o: any) =>
      o.id === option.id ? { ...o, name: editName } : o
    );
    onSave(updated);
    onBack();
  };

  const handleColorChange = (color: string) => {
    setEditColor(color);
    const updated = selectedOptions.map((o: any) =>
      o.id === option.id ? { ...o, color } : o
    );
    onSave(updated);
  };

  const handleDelete = () => {
    onSave(selectedOptions.filter((o: any) => o.id !== option.id));
    onClose();
  };

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onBack} />
      <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4">
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />

        {/* 返回按钮 */}
        <TouchableOpacity className="flex-row items-center mb-4 gap-1" onPress={onBack}>
          <Ionicons name="chevron-back" size={20} color="#007AFF" />
          <Text className="text-[15px] text-[#007AFF]">返回</Text>
        </TouchableOpacity>

        {/* 重命名 */}
        <Text className="text-[13px] text-[#666] mb-2">名称</Text>
        <TextInput
          className="border border-[#e0e0e0] rounded-lg px-3 py-2.5 text-[15px] mb-4"
          value={editName}
          onChangeText={setEditName}
          onBlur={handleRename}
          returnKeyType="done"
        />

        {/* 颜色选择 - 对应 AppFlowy OptionColorList */}
        <Text className="text-[13px] text-[#666] mb-2">颜色</Text>
        <View className="flex-row flex-wrap gap-2.5 mb-6">
          {OPTION_COLORS.map((color) => (
            <TouchableOpacity
              key={color}
              className="w-9 h-9 rounded-full items-center justify-center"
              style={{ backgroundColor: color, borderWidth: editColor === color ? 2 : 0, borderColor: '#333' }}
              onPress={() => handleColorChange(color)}
            >
              {editColor === color && <Ionicons name="checkmark" size={16} color="#333" />}
            </TouchableOpacity>
          ))}
        </View>

        {/* 删除 */}
        <TouchableOpacity
          className="flex-row items-center justify-center py-3 rounded-xl bg-[#FFF0F0] gap-2"
          onPress={handleDelete}
        >
          <Ionicons name="trash-outline" size={20} color="#FF3B30" />
          <Text className="text-[15px] text-[#FF3B30] font-medium">删除选项</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ============================================================
// Date 编辑器 - 对应 AppFlowy MobileAppFlowyDatePicker
// 自定义日历网格 + 清除按钮
// ============================================================
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

const CalendarDatePicker: React.FC<{
  value: string;
  onSave: (value: string) => void;
  onClose: () => void;
}> = ({ value, onSave, onClose }) => {
  const today = new Date();
  const initialDate = value ? new Date(value) : today;
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date | null>(value ? initialDate : null);

  // 月份导航
  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
    else setViewMonth(viewMonth - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
    else setViewMonth(viewMonth + 1);
  };

  // 计算日历网格数据
  const firstDay = new Date(viewYear, viewMonth, 1).getDay(); // 0=Sun
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  // 选中某天
  const selectDay = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    setSelectedDate(d);
    const formatted = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    onSave(formatted);
  };

  // 是否是今天
  const isToday = (day: number) =>
    viewYear === today.getFullYear() && viewMonth === today.getMonth() && day === today.getDate();

  // 是否被选中
  const isSelected = (day: number) =>
    selectedDate && viewYear === selectedDate.getFullYear() && viewMonth === selectedDate.getMonth() && day === selectedDate.getDate();

  // 清除日期
  const clearDate = () => {
    setSelectedDate(null);
    onSave('');
    onClose();
  };

  // 构建日历行
  const calendarRows: (number | null)[][] = [];
  let row: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) row.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    row.push(day);
    if (row.length === 7) { calendarRows.push(row); row = []; }
  }
  if (row.length > 0) { while (row.length < 7) row.push(null); calendarRows.push(row); }

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4">
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />

        {/* 月份导航 */}
        <View className="flex-row items-center justify-between mb-4">
          <TouchableOpacity className="p-2" onPress={prevMonth}>
            <Ionicons name="chevron-back" size={22} color="#333" />
          </TouchableOpacity>
          <Text className="text-[17px] font-semibold text-[#333]">
            {viewYear}年 {MONTHS[viewMonth]}
          </Text>
          <TouchableOpacity className="p-2" onPress={nextMonth}>
            <Ionicons name="chevron-forward" size={22} color="#333" />
          </TouchableOpacity>
        </View>

        {/* 星期头 */}
        <View className="flex-row mb-2">
          {WEEKDAYS.map((d) => (
            <View key={d} className="flex-1 items-center">
              <Text className="text-[13px] text-[#999]">{d}</Text>
            </View>
          ))}
        </View>

        {/* 日历网格 - 对应 AppFlowy MobileDatePicker */}
        {calendarRows.map((week, wi) => (
          <View key={wi} className="flex-row">
            {week.map((day, di) => (
              <TouchableOpacity
                key={di}
                className="flex-1 items-center py-2.5"
                onPress={() => day && selectDay(day)}
                disabled={!day}
              >
                {day ? (
                  <View className={`w-9 h-9 rounded-full items-center justify-center ${isSelected(day) ? 'bg-[#007AFF]' : isToday(day) ? 'bg-[#E8F4FD]' : ''}`}>
                    <Text className={`text-[15px] ${isSelected(day) ? 'text-white font-medium' : isToday(day) ? 'text-[#007AFF] font-medium' : 'text-[#333]'}`}>
                      {day}
                    </Text>
                  </View>
                ) : (
                  <Text className="text-[15px] text-transparent">0</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        ))}

        {/* 清除日期按钮 */}
        <TouchableOpacity
          className="flex-row items-center justify-center py-3 mt-3 rounded-xl bg-[#f5f5f5] gap-2"
          onPress={clearDate}
        >
          <Ionicons name="close-circle-outline" size={18} color="#666" />
          <Text className="text-[15px] text-[#666]">清除日期</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
