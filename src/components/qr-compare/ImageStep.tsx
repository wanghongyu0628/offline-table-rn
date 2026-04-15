// 步骤2: 多图选择 + 拍照
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Image,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';

interface Props {
  onStart: (imageUris: string[]) => void;
  onBack: () => void;
}

export const ImageStep: React.FC<Props> = ({ onStart, onBack }) => {
  const [images, setImages] = useState<string[]>([]);

  const pickImages = useCallback(async () => {
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 1,
      });
      if (result.canceled) return;
      const newUris = result.assets.map((a) => a.uri);
      setImages((prev) => [...prev, ...newUris]);
    } catch {
      Alert.alert('错误', '无法选择图片');
    }
  }, []);

  const takePhoto = useCallback(async () => {
    try {
      const result = await ImagePicker.launchCameraAsync({ quality: 1 });
      if (result.canceled) return;
      setImages((prev) => [...prev, result.assets[0].uri]);
    } catch {
      Alert.alert('错误', '无法打开相机');
    }
  }, []);

  const removeImage = (index: number) => {
    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const handleStart = () => {
    if (images.length === 0) {
      Alert.alert('提示', '请至少选择一张图片');
      return;
    }
    onStart(images);
  };

  const renderImageItem = ({
    item,
    index,
  }: {
    item: string;
    index: number;
  }) => (
    <View style={s.thumbWrap}>
      <Image source={{ uri: item }} style={s.thumb} resizeMode="cover" />
      <TouchableOpacity
        style={s.removeBtn}
        onPress={() => removeImage(index)}
        activeOpacity={0.7}
      >
        <Ionicons name="close-circle" size={20} color="#FF3B30" />
      </TouchableOpacity>
      <Text style={s.thumbIndex}>{index + 1}</Text>
    </View>
  );

  return (
    <View style={s.container}>
      {/* 说明 */}
      <Text style={s.hint}>选择或拍摄包含二维码的图片</Text>

      {/* 入口按钮 */}
      <View style={s.actionRow}>
        <TouchableOpacity style={s.actionBtn} onPress={pickImages} activeOpacity={0.7}>
          <Ionicons name="images-outline" size={24} color="#007AFF" />
          <Text style={s.actionBtnText}>选择图片</Text>
          <Text style={s.actionBtnSub}>支持多选</Text>
        </TouchableOpacity>
        <TouchableOpacity style={s.actionBtn} onPress={takePhoto} activeOpacity={0.7}>
          <Ionicons name="camera-outline" size={24} color="#007AFF" />
          <Text style={s.actionBtnText}>拍照</Text>
          <Text style={s.actionBtnSub}>直接拍摄</Text>
        </TouchableOpacity>
      </View>

      {/* 图片列表 */}
      {images.length > 0 && (
        <FlatList
          data={images}
          keyExtractor={(_, i) => `img-${i}`}
          renderItem={renderImageItem}
          numColumns={3}
          columnWrapperStyle={s.row}
          style={s.imageList}
        />
      )}

      {/* 已选数量 */}
      {images.length > 0 && (
        <Text style={s.countText}>已选择 {images.length} 张图片</Text>
      )}

      {/* 底部操作栏 */}
      <View style={s.bottomBar}>
        <TouchableOpacity style={s.backBtn} onPress={onBack} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={18} color="#666" />
          <Text style={s.backBtnText}>上一步</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[s.startBtn, images.length === 0 && s.startBtnDisabled]}
          onPress={handleStart}
          disabled={images.length === 0}
          activeOpacity={0.7}
        >
          <Text style={s.startBtnText}>开始对比</Text>
          <Ionicons name="arrow-forward" size={18} color="#fff" />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const s = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  hint: {
    fontSize: 14,
    color: '#999',
    marginBottom: 12,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  actionBtn: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#E0E0E0',
    borderStyle: 'dashed',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#007AFF',
    marginTop: 6,
  },
  actionBtnSub: {
    fontSize: 12,
    color: '#999',
    marginTop: 2,
  },
  imageList: {
    maxHeight: 320,
  },
  row: {
    gap: 8,
  },
  thumbWrap: {
    width: 100,
    height: 100,
    margin: 4,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#F5F5F5',
  },
  thumb: {
    width: '100%',
    height: '100%',
  },
  removeBtn: {
    position: 'absolute',
    top: 2,
    right: 2,
    zIndex: 1,
  },
  thumbIndex: {
    position: 'absolute',
    bottom: 4,
    left: 6,
    fontSize: 11,
    color: '#fff',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 8,
  },
  countText: {
    fontSize: 14,
    color: '#666',
    textAlign: 'center',
    marginTop: 8,
  },
  bottomBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    paddingBottom: 20,
    gap: 12,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  backBtnText: {
    fontSize: 15,
    color: '#666',
  },
  startBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
  },
  startBtnDisabled: {
    backgroundColor: '#B0C4DE',
  },
  startBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
