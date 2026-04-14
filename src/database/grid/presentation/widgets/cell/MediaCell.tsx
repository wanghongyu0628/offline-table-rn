// 媒体单元格 - 对应 AppFlowy GridMediaCellSkin
// 支持图片缩略图展示 + 点击查看大图（Modal 全屏预览）
import React, { useState } from 'react';
import { View, Text, Image, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CellData } from './types';

interface MediaFile {
  id: string;
  url: string;
  name: string;
  type: 'image' | 'file';
}

interface Props {
  data: CellData;
  onPress?: () => void;
}

export const MediaCell: React.FC<Props> = ({ data }) => {
  const files: MediaFile[] = Array.isArray(data.value) ? data.value : [];
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  if (files.length === 0) {
    return (
      <View className="px-3 py-[9px] justify-center h-[46px]" />
    );
  }

  return (
    <>
      <View className="px-2 py-[6px] flex-row items-center h-[46px] gap-1">
        {files.slice(0, 4).map((file, index) => (
          <TouchableOpacity
            key={file.id || index}
            activeOpacity={0.7}
            onPress={() => file.type === 'image' && setPreviewUrl(file.url)}
          >
            <View className="w-[28px] h-[28px] rounded-md overflow-hidden bg-[#f0f0f0] items-center justify-center">
              {file.type === 'image' ? (
                <Image source={{ uri: file.url }} className="w-full h-full" resizeMode="cover" />
              ) : (
                <Ionicons name="document-outline" size={14} color="#999" />
              )}
            </View>
          </TouchableOpacity>
        ))}
        {files.length > 4 && (
          <Text className="text-[12px] text-[#999]">+{files.length - 4}</Text>
        )}
      </View>

      {/* 全屏图片预览 */}
      <Modal visible={!!previewUrl} transparent animationType="fade" onRequestClose={() => setPreviewUrl(null)}>
        <View style={s.previewOverlay}>
          <TouchableOpacity style={s.previewClose} onPress={() => setPreviewUrl(null)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          {previewUrl && (
            <Image source={{ uri: previewUrl }} style={s.previewImage} resizeMode="contain" />
          )}
        </View>
      </Modal>
    </>
  );
};

const s = StyleSheet.create({
  previewOverlay: {
    flex: 1,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewClose: {
    position: 'absolute',
    top: 50,
    right: 16,
    zIndex: 10,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
});
