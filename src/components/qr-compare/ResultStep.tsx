// 步骤4: 结果展示 — 统计面板 + 标注图片预览 + 未匹配列表 + 导出
import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  Dimensions,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { CompareReport, ImageCompareResult } from '@/services/qrCompareService';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

interface Props {
  report: CompareReport;
  onBack: () => void;
}

export const ResultStep: React.FC<Props> = ({ report, onBack }) => {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);

  const currentImage = report.images[selectedImageIndex];

  const copyCode = useCallback(async (code: string) => {
    await Clipboard.setStringAsync(code);
    Alert.alert('已复制', code);
  }, []);

  const saveImage = useCallback(async () => {
    const uri = currentImage?.annotatedUri || currentImage?.imageUri;
    if (!uri) return;
    try {
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(uri, {
          mimeType: 'image/jpeg',
          dialogTitle: '保存图片',
        });
      }
    } catch (e) {
      console.warn('保存失败:', e);
    }
  }, [currentImage]);

  return (
    <View style={s.container}>
      <FlatList
        data={report.images}
        keyExtractor={(_, i) => `result-${i}`}
        ListHeaderComponent={
          <>
            {/* 统计面板 */}
            <View style={s.statsPanel}>
              <Text style={s.statsTitle}>对比结果</Text>
              <View style={s.statsRow}>
                <View style={[s.statBox, { backgroundColor: '#F0FFF4' }]}>
                  <Text style={s.statNum}>{report.totalQrCodes}</Text>
                  <Text style={s.statLabel}>识别总数</Text>
                </View>
                <View style={[s.statBox, { backgroundColor: '#E8F5E9' }]}>
                  <Text style={[s.statNum, { color: '#34C759' }]}>
                    {report.totalMatched}
                  </Text>
                  <Text style={s.statLabel}>匹配</Text>
                </View>
                <View style={[s.statBox, { backgroundColor: '#FFF3E0' }]}>
                  <Text style={[s.statNum, { color: '#FF9800' }]}>
                    {report.totalUnmatched}
                  </Text>
                  <Text style={s.statLabel}>未匹配</Text>
                </View>
              </View>
            </View>

            {/* 标注图片预览 */}
            {currentImage && (
              <View style={s.previewSection}>
                <View style={s.previewHeader}>
                  <Text style={s.sectionTitle}>
                    {currentImage.annotatedUri ? '标注图片' : '原始图片'}
                    {report.images.length > 1
                      ? ` (${selectedImageIndex + 1}/${report.images.length})`
                      : ''}
                  </Text>
                  <TouchableOpacity onPress={saveImage} activeOpacity={0.7}>
                    <Ionicons name="share-outline" size={22} color="#007AFF" />
                  </TouchableOpacity>
                </View>
                <View style={s.imagePreviewWrap}>
                  <Image
                    source={{ uri: currentImage.annotatedUri || currentImage.imageUri }}
                    style={s.previewImage}
                    resizeMode="contain"
                  />
                </View>

                {/* 当前图片的二维码列表 */}
                <View style={s.qrList}>
                  {currentImage.qrCodes.map((qr, qi) => (
                    <TouchableOpacity
                      key={qi}
                      style={[
                        s.qrTag,
                        qr.matched ? s.qrTagMatched : s.qrTagUnmatched,
                      ]}
                      onPress={() => copyCode(qr.content)}
                      activeOpacity={0.6}
                    >
                      <Ionicons
                        name={qr.matched ? 'checkmark-circle' : 'close-circle'}
                        size={14}
                        color={qr.matched ? '#34C759' : '#FF3B30'}
                      />
                      <Text
                        style={[
                          s.qrTagText,
                          qr.matched ? s.qrTagTextMatched : s.qrTagTextUnmatched,
                        ]}
                        numberOfLines={1}
                      >
                        {qr.content}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            )}

            {/* 未匹配编码列表 */}
            {report.unmatchedCodes.length > 0 && (
              <View style={s.unmatchedSection}>
                <Text style={s.sectionTitle}>
                  未匹配编码 ({report.unmatchedCodes.length})
                </Text>
                {report.unmatchedCodes.map((code, i) => (
                  <TouchableOpacity
                    key={i}
                    style={s.unmatchedRow}
                    onPress={() => copyCode(code)}
                    activeOpacity={0.6}
                  >
                    <Ionicons name="close-circle" size={16} color="#FF3B30" />
                    <Text style={s.unmatchedCode} numberOfLines={1}>
                      {code}
                    </Text>
                    <Ionicons
                      name="copy-outline"
                      size={16}
                      color="#CCC"
                      style={s.copyIcon}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </>
        }
        renderItem={() => null}
        ListFooterComponent={
          <View style={s.footer}>
            <TouchableOpacity style={s.backFullBtn} onPress={onBack} activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={18} color="#666" />
              <Text style={s.backFullBtnText}>返回首页</Text>
            </TouchableOpacity>
          </View>
        }
      />

      {/* 多图选择器 */}
      {report.images.length > 1 && (
        <View style={s.imageSelector}>
          <FlatList
            horizontal
            data={report.images}
            keyExtractor={(_, i) => `sel-${i}`}
            showsHorizontalScrollIndicator={false}
            renderItem={({ item, index }) => {
              const isSelected = index === selectedImageIndex;
              return (
                <TouchableOpacity
                  style={[s.selThumb, isSelected && s.selThumbActive]}
                  onPress={() => setSelectedImageIndex(index)}
                  activeOpacity={0.7}
                >
                  <Image
                    source={{ uri: item.annotatedUri || item.imageUri }}
                    style={s.selThumbImg}
                    resizeMode="cover"
                  />
                  <Text
                    style={[s.selThumbLabel, isSelected && s.selThumbLabelActive]}
                  >
                    {item.matchedCount}/{item.totalQrCodes}
                  </Text>
                </TouchableOpacity>
              );
            }}
          />
        </View>
      )}
    </View>
  );
};

const s = StyleSheet.create({
  container: {
    flex: 1,
  },
  // 统计面板
  statsPanel: {
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#333',
    marginBottom: 12,
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
  },
  statNum: {
    fontSize: 24,
    fontWeight: '700',
    color: '#333',
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 2,
  },
  // 图片预览
  previewSection: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#333',
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  imagePreviewWrap: {
    height: 280,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#F5F5F5',
  },
  previewImage: {
    width: '100%',
    height: '100%',
  },
  noAnnotationWrap: {
    flex: 1,
    position: 'relative',
  },
  noAnnotationOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  noAnnotationText: {
    fontSize: 12,
    color: '#fff',
    textAlign: 'center',
  },
  // 二维码标签列表
  qrList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  qrTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
    maxWidth: '48%',
  },
  qrTagMatched: {
    backgroundColor: '#E8F5E9',
  },
  qrTagUnmatched: {
    backgroundColor: '#FFEBEE',
  },
  qrTagText: {
    fontSize: 11,
    flexShrink: 1,
  },
  qrTagTextMatched: {
    color: '#2E7D32',
  },
  qrTagTextUnmatched: {
    color: '#C62828',
    fontWeight: '600',
  },
  // 未匹配列表
  unmatchedSection: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  unmatchedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#F0F0F0',
    gap: 8,
  },
  unmatchedCode: {
    flex: 1,
    fontSize: 14,
    color: '#C62828',
    fontWeight: '500',
  },
  copyIcon: {
    marginLeft: 'auto',
  },
  // 底部操作栏
  footer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 30,
    gap: 12,
  },
  backFullBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  backFullBtnText: {
    fontSize: 15,
    color: '#666',
  },
  shareBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 6,
  },
  shareBtnText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#fff',
  },
  // 多图选择器
  imageSelector: {
    borderTopWidth: 0.5,
    borderTopColor: '#E0E0E0',
    backgroundColor: '#FAFAFA',
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  selThumb: {
    width: 56,
    height: 56,
    borderRadius: 8,
    overflow: 'hidden',
    marginHorizontal: 4,
    borderWidth: 2,
    borderColor: 'transparent',
    position: 'relative',
  },
  selThumbActive: {
    borderColor: '#007AFF',
  },
  selThumbImg: {
    width: '100%',
    height: '100%',
  },
  selThumbLabel: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    fontSize: 9,
    color: '#fff',
    textAlign: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    paddingVertical: 1,
  },
  selThumbLabelActive: {
    backgroundColor: 'rgba(0,122,255,0.7)',
  },
});
