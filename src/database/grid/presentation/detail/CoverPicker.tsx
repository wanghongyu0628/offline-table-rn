// 封面选择器 - 对应 AppFlowy 的 FileUploadMenu
// 支持：网络 URL + 预设颜色
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { RowCover } from '@/types/database';

const COVER_COLORS = [
  '#FF6B6B', '#FFA07A', '#FFD93D', '#6BCB77',
  '#4D96FF', '#9B59B6', '#1ABC9C', '#E74C3C',
  '#3498DB', '#F39C12', '#2ECC71', '#8E44AD',
  '#E67E22', '#2980B9', '#27AE60', '#C0392B',
];

interface Props {
  onSelect: (cover: RowCover) => void;
  onClose: () => void;
}

export const CoverPicker: React.FC<Props> = ({ onSelect, onClose }) => {
  const [tab, setTab] = useState<'network' | 'color'>('network');
  const [url, setUrl] = useState('');

  const handleNetworkSubmit = () => {
    if (!url.trim()) return;
    onSelect({ data: url.trim(), coverType: 'file' });
  };

  const handleColorSelect = (color: string) => {
    onSelect({ data: color, coverType: 'color' });
  };

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4">
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />

        {/* 标题 */}
        <Text className="text-[17px] font-semibold text-[#333] mb-3">添加封面</Text>

        {/* Tab 切换 */}
        <View className="flex-row bg-[#f5f5f5] rounded-lg p-1 mb-4">
          <TouchableOpacity
            className={`flex-1 py-2 rounded-md items-center ${tab === 'network' ? 'bg-white shadow-sm' : ''}`}
            onPress={() => setTab('network')}
          >
            <Text className={`text-[14px] ${tab === 'network' ? 'text-[#333] font-medium' : 'text-[#999]'}`}>
              网络图片
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className={`flex-1 py-2 rounded-md items-center ${tab === 'color' ? 'bg-white shadow-sm' : ''}`}
            onPress={() => setTab('color')}
          >
            <Text className={`text-[14px] ${tab === 'color' ? 'text-[#333] font-medium' : 'text-[#999]'}`}>
              纯色背景
            </Text>
          </TouchableOpacity>
        </View>

        {/* 网络图片 Tab */}
        {tab === 'network' && (
          <View>
            <Text className="text-[13px] text-[#666] mb-2">输入图片 URL</Text>
            <View className="flex-row gap-2">
              <TextInput
                className="flex-1 border border-[#e0e0e0] rounded-lg px-3 py-2.5 text-[15px]"
                value={url}
                onChangeText={setUrl}
                placeholder="https://example.com/image.jpg"
                placeholderTextColor="#BDBDBD"
                autoCapitalize="none"
                keyboardType="url"
                returnKeyType="done"
                onSubmitEditing={handleNetworkSubmit}
              />
              <TouchableOpacity
                className="px-4 py-2.5 rounded-lg bg-[#007AFF] items-center justify-center"
                onPress={handleNetworkSubmit}
              >
                <Text className="text-[14px] text-white font-medium">确认</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* 纯色背景 Tab */}
        {tab === 'color' && (
          <ScrollView>
            <View className="flex-row flex-wrap gap-3">
              {COVER_COLORS.map((color) => (
                <TouchableOpacity
                  key={color}
                  className="w-[18%] aspect-square rounded-xl"
                  style={{ backgroundColor: color }}
                  onPress={() => handleColorSelect(color)}
                />
              ))}
            </View>
          </ScrollView>
        )}
      </View>
    </View>
  );
};
