// 浮动导航条 - 对应 AppFlowy 的 RowDetailFab
import React from 'react';
import { View, TouchableOpacity, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface Props {
  currentIndex: number;
  totalCount: number;
  onPrevious: () => void;
  onNext: () => void;
}

export const RowDetailFab = React.memo<Props>(({
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
}) => {
  if (currentIndex < 0 || totalCount === 0) return null;

  const canPrev = currentIndex > 0;
  const canNext = currentIndex < totalCount - 1;

  return (
    <View
      style={{
        position: 'absolute',
        bottom: 24,
        right: 16,
        // 防止 Android 拖影：不透明背景 + overflow hidden + 固定尺寸
        backgroundColor: 'transparent',
        pointerEvents: 'box-none',
      }}
      collapsable={false}
    >
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: '#FFFFFF',
          borderRadius: 24,
          paddingHorizontal: 8,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.15,
          shadowRadius: 8,
          elevation: 8,
          borderWidth: 1,
          borderColor: '#e5e5e5',
          overflow: 'hidden',
        }}
      >
        {/* 上一行 */}
        <TouchableOpacity
          onPress={onPrevious}
          disabled={!canPrev}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          activeOpacity={canPrev ? 0.7 : 1}
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color={canPrev ? '#333' : '#c0c0c0'}
          />
        </TouchableOpacity>

        {/* 计数 */}
        <Text style={{ marginHorizontal: 12, fontSize: 14, fontWeight: '500', color: '#333' }}>
          {currentIndex + 1} / {totalCount}
        </Text>

        {/* 下一行 */}
        <TouchableOpacity
          onPress={onNext}
          disabled={!canNext}
          style={{ width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          activeOpacity={canNext ? 0.7 : 1}
        >
          <Ionicons
            name="chevron-forward"
            size={22}
            color={canNext ? '#333' : '#c0c0c0'}
          />
        </TouchableOpacity>
      </View>
    </View>
  );
});
