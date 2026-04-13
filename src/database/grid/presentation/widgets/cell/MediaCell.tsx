// 媒体单元格 - 对应 AppFlowy GridMediaCellSkin
import React from 'react';
import { View, Text, Image } from 'react-native';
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

  if (files.length === 0) {
    return (
      <View className="px-3 py-[9px] justify-center h-[46px]">
        <Text className="text-[15px] text-[#BDBDBD]" numberOfLines={1}>空</Text>
      </View>
    );
  }

  return (
    <View className="px-2 py-[6px] flex-row items-center h-[46px] gap-1">
      {files.slice(0, 4).map((file, index) => (
        <View key={file.id || index} className="w-[28px] h-[28px] rounded-md overflow-hidden bg-[#f0f0f0] items-center justify-center">
          {file.type === 'image' && file.url.startsWith('http') ? (
            <Image source={{ uri: file.url }} className="w-full h-full" resizeMode="cover" />
          ) : (
            <Ionicons name={file.type === 'image' ? 'image-outline' : 'document-outline'} size={14} color="#999" />
          )}
        </View>
      ))}
      {files.length > 4 && (
        <Text className="text-[12px] text-[#999]">+{files.length - 4}</Text>
      )}
    </View>
  );
};
