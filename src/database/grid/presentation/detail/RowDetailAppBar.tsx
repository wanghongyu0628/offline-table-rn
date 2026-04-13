// 详情页顶部导航栏 - 对应 AppFlowy 的 FlowyAppBar
// 含：关闭按钮 + 更多菜单（复制行、Add cover、删除行）
import React, { useState } from 'react';
import { View, TouchableOpacity, Text, Modal, TextInput, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  onClose: () => void;
  onDeleteRow: () => void;
  onDuplicateRow: () => void;
  onAddCover: () => void;
  hasCover: boolean;
}

// 预设封面颜色 - 对应 AppFlowy ColorCover
const COVER_COLORS = [
  '#FFE0B2', '#C8E6C9', '#BBDEFB', '#F8BBD0',
  '#E1BEE7', '#B2EBF2', '#FFF9C4', '#FFCCBC',
  '#D7CCC8', '#CFD8DC', '#FFCDD2', '#C5CAE9',
  '#B2DFDB', '#F0F4C3', '#FFE082', '#EF9A9A',
];

export const RowDetailAppBar: React.FC<Props> = ({
  onClose,
  onDeleteRow,
  onDuplicateRow,
  onAddCover,
  hasCover,
}) => {
  const [showMenu, setShowMenu] = useState(false);

  const handleDelete = () => {
    setShowMenu(false);
    onDeleteRow();
  };

  const handleDuplicate = () => {
    setShowMenu(false);
    onDuplicateRow();
  };

  const handleAddCover = () => {
    setShowMenu(false);
    onAddCover();
  };

  return (
    <View className="flex-row items-center justify-between px-2 py-2 border-b border-[#e0e0e0] bg-white">
      {/* 关闭按钮 */}
      <TouchableOpacity onPress={onClose} className="p-2 rounded-lg active:bg-[#f0f0f0]">
        <Ionicons name="chevron-back" size={24} color="#333" />
      </TouchableOpacity>

      {/* 更多菜单按钮 */}
      <TouchableOpacity
        onPress={() => setShowMenu(true)}
        className="p-2 rounded-lg active:bg-[#f0f0f0]"
      >
        <Ionicons name="ellipsis-horizontal" size={24} color="#333" />
      </TouchableOpacity>

      {/* 更多菜单弹窗 */}
      <Modal visible={showMenu} transparent animationType="fade" onRequestClose={() => setShowMenu(false)}>
        <TouchableOpacity
          className="flex-1 bg-black/30"
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View className="absolute top-14 right-4 bg-white rounded-xl shadow-lg border border-[#e5e5e5] overflow-hidden"
                style={{ elevation: 8 }}>
            {/* 复制行 */}
            <TouchableOpacity
              className="flex-row items-center px-4 py-3 gap-3 active:bg-[#f5f5f5]"
              onPress={handleDuplicate}
            >
              <Ionicons name="copy-outline" size={20} color="#333" />
              <Text className="text-[15px] text-[#333]">复制行</Text>
            </TouchableOpacity>
            <View className="h-[1px] bg-[#e5e5e5]" />
            {/* Add cover - 对应 AppFlowy add_cover_s */}
            {!hasCover && (
              <>
                <TouchableOpacity
                  className="flex-row items-center px-4 py-3 gap-3 active:bg-[#f5f5f5]"
                  onPress={handleAddCover}
                >
                  <Ionicons name="image-outline" size={20} color="#333" />
                  <Text className="text-[15px] text-[#333]">添加封面</Text>
                </TouchableOpacity>
                <View className="h-[1px] bg-[#e5e5e5]" />
              </>
            )}
            {/* 删除行 */}
            <TouchableOpacity
              className="flex-row items-center px-4 py-3 gap-3 active:bg-[#f5f5f5]"
              onPress={handleDelete}
            >
              <Ionicons name="trash-outline" size={20} color="#FF3B30" />
              <Text className="text-[15px] text-[#FF3B30]">删除行</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
};
