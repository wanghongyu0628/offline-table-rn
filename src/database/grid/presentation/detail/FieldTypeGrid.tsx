// 字段类型网格选择器 - 对应 AppFlowy 的 showFieldTypeGridBottomSheet
// 3列网格展示所有支持的字段类型
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FieldType } from '@/types/database';
import { getFieldIcon, getFieldColor } from '../widgets/cell/fieldIcon';

// 对应 AppFlowy 的 mobileSupportedFieldTypes
const SUPPORTED_FIELD_TYPES: FieldType[] = [
  FieldType.RichText,
  FieldType.Number,
  FieldType.SingleSelect,
  FieldType.MultiSelect,
  FieldType.DateTime,
  FieldType.Media,
  FieldType.URL,
  FieldType.Checkbox,
  FieldType.Checklist,
  FieldType.LastEditedTime,
  FieldType.CreatedTime,
  FieldType.QRCode,
];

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

// 对应 AppFlowy 的 FieldTypeExtension.mobileIconBackgroundColor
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

interface Props {
  onSelect: (type: FieldType) => void;
  onClose: () => void;
}

export const FieldTypeGrid: React.FC<Props> = ({ onSelect, onClose }) => {
  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4" style={{ maxHeight: 500 }}>
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />

        <Text className="text-[17px] font-semibold text-[#333] mb-4">新建属性</Text>

        <ScrollView showsVerticalScrollIndicator={false}>
          {/* 3列网格 - 对应 AppFlowy TypeOptionMenu */}
          <View className="flex-row flex-wrap">
            {SUPPORTED_FIELD_TYPES.map((type) => {
              const bgColor = FIELD_BG_COLORS[type] || '#E0E0E0';
              const iconColor = getFieldColor(type);
              const iconName = getFieldIcon(type);
              const label = FIELD_TYPE_LABELS[type] || '未知';

              return (
                <TouchableOpacity
                  key={type}
                  className="w-[33.33%] items-center mb-5"
                  onPress={() => onSelect(type)}
                  activeOpacity={0.7}
                >
                  {/* 图标 + 名称 - 对应 TypeOptionMenuItem */}
                  <View
                    className="w-[52px] h-[52px] rounded-2xl items-center justify-center mb-1.5"
                    style={{ backgroundColor: bgColor }}
                  >
                    <Ionicons name={iconName as any} size={24} color={iconColor} />
                  </View>
                  <Text className="text-[13px] text-[#333]">{label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </View>
  );
};
