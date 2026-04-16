// 步骤4: 结果展示 — 统计面板 + 标注图片预览 + 未匹配列表 + 导出
import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  Image,
  TouchableOpacity,
  Dimensions,
  Alert,
  Modal,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Gesture, GestureHandlerRootView, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
  runOnJS,
} from 'react-native-reanimated';
import * as Sharing from 'expo-sharing';
import * as Clipboard from 'expo-clipboard';
import { CompareReport, ImageCompareResult, mergeRegionResults } from '@/services/qrCompareService';
import { scanImageRegion } from '@/services/qrScanService';
import { QrScanResult } from '@/services/qrScanService';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// ── 可缩放图片组件 ──
// Gesture 新 API：Pinch 缩放 + Pan 拖动 + 双击切换

const ZoomableImage: React.FC<{ uri: string }> = ({ uri }) => {
  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedX = useSharedValue(0);
  const savedY = useSharedValue(0);

  const pinch = Gesture.Pinch()
    .onStart(() => {
      savedScale.value = scale.value;
    })
    .onUpdate((e) => {
      scale.value = Math.min(Math.max(savedScale.value * e.scale, 0.5), 6);
    })
    .onEnd(() => {
      // 缩小到接近 1 时弹回
      if (scale.value < 1) {
        scale.value = withSpring(1);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      }
    });

  const pan = Gesture.Pan()
    .onStart(() => {
      savedX.value = translateX.value;
      savedY.value = translateY.value;
    })
    .onUpdate((e) => {
      // 任意缩放比例下都能拖动
      translateX.value = savedX.value + e.translationX;
      translateY.value = savedY.value + e.translationY;
    });

  const doubleTap = Gesture.Tap()
    .numberOfTaps(2)
    .onEnd((_e, success) => {
      if (!success) return;
      if (scale.value > 1.01) {
        scale.value = withSpring(1);
        translateX.value = withSpring(0);
        translateY.value = withSpring(0);
      } else {
        scale.value = withSpring(2.5);
      }
    });

  // 组合手势：双击 + 同时缩放拖动
  const composed = Gesture.Simultaneous(doubleTap, Gesture.Simultaneous(pinch, pan));

  const animStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <GestureDetector gesture={composed}>
      <Animated.View style={s.fullImageContainer}>
        <Animated.Image
          source={{ uri }}
          style={[s.fullImage, animStyle]}
          resizeMode="contain"
        />
      </Animated.View>
    </GestureDetector>
  );
};

interface Props {
  report: CompareReport;
  dbCodeSet: Set<string>;
  onBack: () => void;
  onReselectImages?: () => void;
  onReportUpdate?: (report: CompareReport) => void;
}

export const ResultStep: React.FC<Props> = ({ report, dbCodeSet, onBack, onReselectImages, onReportUpdate }) => {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  // ── 框选状态 ──
  const [selecting, setSelecting] = useState(false);
  const [drawMode, setDrawMode] = useState(false);
  const [regions, setRegions] = useState<{ x: number; y: number; w: number; h: number }[]>([]);
  const [curRect, setCurRect] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [scanning, setScanning] = useState(false);

  // curRect 的 ref 镜像，避免 onTouchEnd 闭包读到 stale state
  const curRectRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  // 缩放/拖动 — Reanimated shared values（60fps，不触发 React 重渲染）
  const selZoom = useSharedValue(1);
  const selPanX = useSharedValue(0);
  const selPanY = useSharedValue(0);

  const selAnimStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: selPanX.value },
      { translateY: selPanY.value },
      { scale: selZoom.value },
    ],
  }));

  // 手势追踪 refs
  const gestureRef = useRef<'none' | 'draw' | 'pan' | 'pinch'>('none');
  const drawStartRef = useRef<{ x: number; y: number } | null>(null);
  const panStartRef = useRef<{ sx: number; sy: number; px: number; py: number } | null>(null);
  const pinchRef = useRef<{ startDist: number; startZoom: number } | null>(null);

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
                <TouchableOpacity
                  style={s.imagePreviewWrap}
                  onPress={() => setFullscreen(true)}
                  activeOpacity={0.8}
                >
                  <Image
                    source={{ uri: currentImage.annotatedUri || currentImage.imageUri }}
                    style={s.previewImage}
                    resizeMode="contain"
                  />
                </TouchableOpacity>

                {/* 手动框选按钮 */}
                <View style={s.actionRow}>
                  <TouchableOpacity
                    style={s.selectRegionBtn}
                    onPress={() => {
                      setSelecting(true);
                      setDrawMode(false);
                      setRegions([]);
                      setCurRect(null);
                      selZoom.value = 1;
                      selPanX.value = 0;
                      selPanY.value = 0;
                    }}
                    activeOpacity={0.7}
                  >
                    <Ionicons name="crop-outline" size={16} color="#007AFF" />
                    <Text style={s.selectRegionBtnText}>手动框选补扫</Text>
                  </TouchableOpacity>
                </View>

                {/* 当前图片的二维码列表（去重显示） */}
                {(() => {
                  const counts = new Map<string, { matched: boolean; count: number }>();
                  for (const qr of currentImage.qrCodes) {
                    const prev = counts.get(qr.content);
                    if (prev) {
                      prev.count++;
                      if (!qr.matched) prev.matched = false;
                    } else {
                      counts.set(qr.content, { matched: qr.matched, count: 1 });
                    }
                  }
                  const entries = Array.from(counts.entries());
                  return (
                    <View style={s.qrList}>
                      {entries.map(([content, { matched, count }], qi) => (
                        <TouchableOpacity
                          key={qi}
                          style={[
                            s.qrTag,
                            matched ? s.qrTagMatched : s.qrTagUnmatched,
                          ]}
                          onPress={() => copyCode(content)}
                          activeOpacity={0.6}
                        >
                          <Ionicons
                            name={matched ? 'checkmark-circle' : 'close-circle'}
                            size={14}
                            color={matched ? '#34C759' : '#FF3B30'}
                          />
                          <Text
                            style={[
                              s.qrTagText,
                              matched ? s.qrTagTextMatched : s.qrTagTextUnmatched,
                            ]}
                            numberOfLines={1}
                          >
                            {content}{count > 1 ? ` x${count}` : ''}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  );
                })()}
              </View>
            )}

            {/* 对比报告 — 单列表，按数据库顺序 */}
            {(() => {
              const matchedSet = new Set(report.matchedCodes);
              const extraCodes = report.unmatchedCodes.filter((c) => !matchedSet.has(c));

              // 查找图片中所有以 dbCode 为前缀的码，统计各前缀长度出现次数
              const getMatchDetail = (dbCode: string): string | null => {
                const matches: string[] = [];
                for (const [imgCode, count] of Object.entries(report.imageCodeCounts)) {
                  if (imgCode === dbCode || imgCode.startsWith(dbCode) || dbCode.startsWith(imgCode)) {
                    // 取共同前缀的简短表示
                    const prefix = imgCode.length <= dbCode.length ? imgCode : imgCode.slice(0, 8);
                    matches.push(`${prefix} x${count}`);
                  }
                }
                if (matches.length === 0) return null;
                return matches.join(' + ');
              };

              type Row = { code: string; status: string; color: string };
              const allRows: Row[] = report.dbCodes.map((code) => {
                const detail = getMatchDetail(code);
                if (detail) {
                  return { code, status: detail, color: '#34C759' };
                }
                return { code, status: '未扫描到', color: '#FF9800' };
              });
              extraCodes.forEach((code) => {
                allRows.push({ code, status: '多余码', color: '#FF3B30' });
              });

              const matchedCount = report.matchedCodes.length;
              const missingCount = report.dbOnlyCodes.length;
              const extraCount = extraCodes.length;
              return (
                <View style={s.reportSection}>
                  <Text style={s.reportTitle}>
                    对比报告（{report.dbTotalCount} 条数据）
                  </Text>
                  <View style={s.reportSummary}>
                    {matchedCount > 0 && <Text style={[s.summaryTag, { color: '#34C759' }]}>已匹配 {matchedCount}</Text>}
                    {missingCount > 0 && <Text style={[s.summaryTag, { color: '#FF9800' }]}>未扫描到 {missingCount}</Text>}
                    {extraCount > 0 && <Text style={[s.summaryTag, { color: '#FF3B30' }]}>多余码 {extraCount}</Text>}
                  </View>
                  {allRows.map((row, i) => (
                    <TouchableOpacity
                      key={`r-${i}`}
                      style={s.reportRow}
                      onPress={() => copyCode(row.code)}
                      activeOpacity={0.6}
                    >
                      <Text style={s.reportCode} numberOfLines={1}>{row.code}</Text>
                      <Text style={[s.reportStatus, { color: row.color }]} numberOfLines={1}>{row.status}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              );
            })()}
          </>
        }
        renderItem={() => null}
        ListFooterComponent={
          <View style={s.footer}>
            <TouchableOpacity style={s.backFullBtn} onPress={onBack} activeOpacity={0.7}>
              <Ionicons name="arrow-back" size={18} color="#666" />
              <Text style={s.backFullBtnText}>返回首页</Text>
            </TouchableOpacity>
            {onReselectImages && (
              <TouchableOpacity style={s.reselectBtn} onPress={onReselectImages} activeOpacity={0.7}>
                <Ionicons name="images-outline" size={18} color="#007AFF" />
                <Text style={s.reselectBtnText}>重新选图</Text>
              </TouchableOpacity>
            )}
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

      {/* 全屏预览（双指缩放 + 拖动） */}
      <Modal visible={fullscreen} transparent animationType="fade" onRequestClose={() => setFullscreen(false)}>
        <GestureHandlerRootView style={s.fullOverlay}>
          <TouchableOpacity style={s.fullClose} onPress={() => setFullscreen(false)}>
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>
          <TouchableOpacity style={s.fullSave} onPress={saveImage}>
            <Ionicons name="share-outline" size={24} color="#fff" />
          </TouchableOpacity>
          {currentImage && (
            <ZoomableImage
              uri={currentImage.annotatedUri || currentImage.imageUri}
            />
          )}
        </GestureHandlerRootView>
      </Modal>

      {/* 手动框选 Modal */}
      <Modal visible={selecting} transparent animationType="fade" onRequestClose={() => setSelecting(false)}>
        <View style={s.selectOverlay}>
          {/* 关闭按钮 */}
          <TouchableOpacity
            style={s.selCloseBtn}
            onPress={() => setSelecting(false)}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={28} color="#fff" />
          </TouchableOpacity>

          {/* 图片区域：触摸事件统一处理缩放/拖动/画框 */}
          <View
            style={s.selectImageContainer}
            onTouchStart={(e) => {
              const touches = e.nativeEvent.touches;
              if (touches.length >= 2) {
                gestureRef.current = 'pinch';
                const dx = touches[1].pageX - touches[0].pageX;
                const dy = touches[1].pageY - touches[0].pageY;
                pinchRef.current = {
                  startDist: Math.sqrt(dx * dx + dy * dy),
                  startZoom: selZoom.value,
                };
              } else if (drawMode) {
                gestureRef.current = 'draw';
                const { locationX, locationY } = e.nativeEvent;
                drawStartRef.current = { x: locationX, y: locationY };
                setCurRect(null);
              } else {
                gestureRef.current = 'pan';
                const { locationX, locationY } = e.nativeEvent;
                panStartRef.current = { sx: locationX, sy: locationY, px: selPanX.value, py: selPanY.value };
              }
            }}
            onTouchMove={(e) => {
              const g = gestureRef.current;
              const touches = e.nativeEvent.touches;

              if (g === 'pinch' && pinchRef.current && touches.length >= 2) {
                const dx = touches[1].pageX - touches[0].pageX;
                const dy = touches[1].pageY - touches[0].pageY;
                const dist = Math.sqrt(dx * dx + dy * dy);
                selZoom.value = Math.min(Math.max(
                  pinchRef.current.startZoom * (dist / pinchRef.current.startDist), 1), 5);
              } else if (g === 'draw' && drawStartRef.current && touches.length === 1) {
                const start = drawStartRef.current;
                const { locationX, locationY } = e.nativeEvent;
                const rect = {
                  x: Math.min(start.x, locationX),
                  y: Math.min(start.y, locationY),
                  w: Math.abs(locationX - start.x),
                  h: Math.abs(locationY - start.y),
                };
                curRectRef.current = rect;
                setCurRect(rect);
              } else if (g === 'pan' && panStartRef.current && touches.length === 1) {
                const { locationX, locationY } = e.nativeEvent;
                const s = panStartRef.current;
                selPanX.value = s.px + (locationX - s.sx);
                selPanY.value = s.py + (locationY - s.sy);
              }
            }}
            onTouchEnd={() => {
              const rect = curRectRef.current;
              if (gestureRef.current === 'draw' && rect && rect.w > 10 && rect.h > 10) {
                const ix = (rect.x - selPanX.value) / selZoom.value;
                const iy = (rect.y - selPanY.value) / selZoom.value;
                const iw = rect.w / selZoom.value;
                const ih = rect.h / selZoom.value;
                setRegions((prev) => [...prev, { x: ix, y: iy, w: iw, h: ih }]);
              }
              curRectRef.current = null;
              setCurRect(null);
              gestureRef.current = 'none';
              drawStartRef.current = null;
            }}
            collapsable={false}
          >
            {/* 图片 + 已画矩形（Animated 驱动，60fps） */}
            <Animated.View pointerEvents="none" style={[{ width: SCREEN_WIDTH, height: SCREEN_WIDTH }, selAnimStyle]}>
              <Image
                source={{ uri: currentImage?.annotatedUri || currentImage?.imageUri }}
                style={{ width: '100%', height: '100%' }}
                resizeMode="contain"
              />
              {/* 已确认的框（图片坐标系） */}
              {regions.map((r, i) => (
                <View
                  key={`r-${i}`}
                  style={[s.selRectFinal, { left: r.x, top: r.y, width: r.w, height: r.h }]}
                  pointerEvents="none"
                >
                  <Text style={s.selRectLabel}>{i + 1}</Text>
                </View>
              ))}
            </Animated.View>
            {/* 当前正在画的框（屏幕坐标系） */}
            {curRect && curRect.w > 5 && curRect.h > 5 && (
              <View
                style={[
                  s.selRectOverlay,
                  { left: curRect.x, top: curRect.y, width: curRect.w, height: curRect.h },
                ]}
                pointerEvents="none"
              />
            )}
          </View>

          {/* 底部浮动工具栏 */}
          {!scanning && (
            <View style={s.selToolbar}>
              <TouchableOpacity
                style={[s.selToolBtn, drawMode && s.selToolBtnActive]}
                onPress={() => setDrawMode(!drawMode)}
                activeOpacity={0.7}
              >
                <Ionicons name={drawMode ? 'create' : 'create-outline'} size={20} color={drawMode ? '#fff' : '#007AFF'} />
                <Text style={[s.selToolText, drawMode && s.selToolTextActive]}>
                  {drawMode ? '框选中' : '框选'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.selToolBtn}
                onPress={() => { setRegions([]); selZoom.value = 1; selPanX.value = 0; selPanY.value = 0; }}
                activeOpacity={0.7}
              >
                <Ionicons name="trash-outline" size={20} color="#FF3B30" />
                <Text style={[s.selToolText, { color: '#FF3B30' }]}>清除</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[s.selToolBtn, s.selScanBtn, regions.length === 0 && { opacity: 0.4 }]}
                onPress={async () => {
                  if (regions.length === 0 || !currentImage) return;
                  setScanning(true);
                  try {
                    const origW = currentImage.imageWidth || 3072;
                    const origH = currentImage.imageHeight || 3072;
                    // resizeMode="contain" 在正方形容器中的实际映射
                    const containerSize = SCREEN_WIDTH;
                    const scaleFactor = Math.min(containerSize / origW, containerSize / origH);
                    const displayW = origW * scaleFactor;
                    const displayH = origH * scaleFactor;
                    // contain 居中后的 letterbox 偏移
                    const offsetX = (containerSize - displayW) / 2;
                    const offsetY = (containerSize - displayH) / 2;

                    let totalNew = 0;
                    let updatedReport = report;

                    for (const r of regions) {
                      // 图片坐标（Animated.View 空间） → 原图像素坐标
                      const toOrigX = (vx: number) => Math.round(((vx - offsetX) / scaleFactor));
                      const toOrigY = (vy: number) => Math.round(((vy - offsetY) / scaleFactor));
                      const region = {
                        left: Math.max(0, toOrigX(r.x)),
                        top: Math.max(0, toOrigY(r.y)),
                        right: Math.min(origW, toOrigX(r.x + r.w)),
                        bottom: Math.min(origH, toOrigY(r.y + r.h)),
                      };
                      if (region.right - region.left < 20 || region.bottom - region.top < 20) continue;

                      const newQrCodes = await scanImageRegion(currentImage.imageUri, region);
                      if (newQrCodes.length > 0) {
                        updatedReport = await mergeRegionResults(updatedReport, selectedImageIndex, newQrCodes, dbCodeSet);
                        totalNew += newQrCodes.length;
                      }
                    }

                    onReportUpdate?.(updatedReport);
                    Alert.alert('补扫完成', `共新识别 ${totalNew} 个二维码`);
                  } catch (e) {
                    Alert.alert('补扫失败', String(e));
                  } finally {
                    setScanning(false);
                    setSelecting(false);
                    setRegions([]);
                  }
                }}
                disabled={regions.length === 0}
                activeOpacity={0.7}
              >
                <Ionicons name="scan-outline" size={20} color="#fff" />
                <Text style={s.selScanText}>扫描({regions.length})</Text>
              </TouchableOpacity>
            </View>
          )}

          {scanning && (
            <View style={s.selScanningBar}>
              <Text style={s.selScanningText}>正在扫描 {regions.length} 个区域...</Text>
            </View>
          )}
        </View>
      </Modal>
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
  // 对比报告
  reportSection: {
    paddingHorizontal: 20,
    marginTop: 20,
  },
  reportTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#333',
    marginBottom: 8,
  },
  reportSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  summaryTag: {
    fontSize: 13,
    fontWeight: '600',
  },
  reportRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: '#F0F0F0',
  },
  reportCode: {
    fontSize: 13,
    color: '#333',
    flex: 1,
  },
  reportStatus: {
    fontSize: 12,
    fontWeight: '500',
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
  reselectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  reselectBtnText: {
    fontSize: 15,
    color: '#007AFF',
    fontWeight: '500',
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
  // 全屏预览
  fullOverlay: {
    flex: 1,
    backgroundColor: '#000',
  },
  fullClose: {
    position: 'absolute',
    top: 50,
    right: 16,
    zIndex: 1,
  },
  fullSave: {
    position: 'absolute',
    top: 50,
    right: 56,
    zIndex: 1,
  },
  fullImageContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  fullImage: {
    width: SCREEN_WIDTH,
    height: SCREEN_WIDTH,
  },
  // 手动框选按钮
  actionRow: {
    flexDirection: 'row',
    marginTop: 10,
  },
  selectRegionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#007AFF',
    gap: 4,
  },
  selectRegionBtnText: {
    fontSize: 13,
    color: '#007AFF',
    fontWeight: '500',
  },
  // 框选 Modal
  selectOverlay: {
    flex: 1,
    backgroundColor: '#000',
  },
  selCloseBtn: {
    position: 'absolute',
    top: 50,
    left: 16,
    zIndex: 10,
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectImageContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  selRectOverlay: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#FF3B30',
    backgroundColor: 'rgba(255,59,48,0.12)',
  },
  selRectFinal: {
    position: 'absolute',
    borderWidth: 2,
    borderColor: '#007AFF',
    backgroundColor: 'rgba(0,122,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  selRectLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#007AFF',
    backgroundColor: 'rgba(255,255,255,0.8)',
    paddingHorizontal: 4,
    borderRadius: 4,
  },
  // 底部浮动工具栏
  selToolbar: {
    position: 'absolute',
    bottom: 40,
    left: 16,
    right: 16,
    flexDirection: 'row',
    backgroundColor: 'rgba(30,30,30,0.9)',
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 8,
  },
  selToolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 4,
  },
  selToolBtnActive: {
    backgroundColor: '#007AFF',
  },
  selToolText: {
    fontSize: 14,
    color: '#007AFF',
    fontWeight: '500',
  },
  selToolTextActive: {
    color: '#fff',
  },
  selScanBtn: {
    marginLeft: 'auto',
    backgroundColor: '#007AFF',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  selScanText: {
    fontSize: 14,
    color: '#fff',
    fontWeight: '600',
  },
  selScanningBar: {
    position: 'absolute',
    bottom: 40,
    left: 16,
    right: 16,
    backgroundColor: 'rgba(30,30,30,0.9)',
    borderRadius: 16,
    paddingVertical: 16,
    alignItems: 'center',
  },
  selScanningText: {
    color: '#fff',
    fontSize: 15,
  },
});
