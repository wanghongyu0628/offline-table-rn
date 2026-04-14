// 详情页顶部导航栏 - 对应 AppFlowy 的 FlowyAppBar
// 含：关闭按钮 + 更多菜单（复制行、删除行）
import { Ionicons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
  Modal,
  Text,
  TouchableOpacity,
  View
} from "react-native";

interface Props {
  onClose: () => void;
  onDeleteRow: () => void;
  onDuplicateRow: () => void;
}

export const RowDetailAppBar: React.FC<Props> = ({
  onClose,
  onDeleteRow,
  onDuplicateRow,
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

  return (
    <View className="flex-row items-center justify-between px-3 py-5 bg-white">
      {/* 关闭按钮 */}
      <TouchableOpacity
        onPress={onClose}
        className="p-2 rounded-lg active:bg-[#f0f0f0]"
      >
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
      <Modal
        visible={showMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity
          className="flex-1 bg-black/30"
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View
            className="absolute top-14 right-4 bg-white rounded-xl shadow-lg border border-[#e5e5e5] overflow-hidden"
            style={{ elevation: 8 }}
          >
            {/* 复制行 */}
            <TouchableOpacity
              className="flex-row items-center px-4 py-3 gap-3 active:bg-[#f5f5f5]"
              onPress={handleDuplicate}
            >
              <Ionicons name="copy-outline" size={20} color="#333" />
              <Text className="text-[15px] text-[#333]">复制行</Text>
            </TouchableOpacity>
            <View className="h-[1px] bg-[#e5e5e5]" />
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
