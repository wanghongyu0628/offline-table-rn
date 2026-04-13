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

export const RowDetailFab: React.FC<Props> = ({
  currentIndex,
  totalCount,
  onPrevious,
  onNext,
}) => {
  if (currentIndex < 0 || totalCount === 0) return null;

  const canPrev = currentIndex > 0;
  const canNext = currentIndex < totalCount - 1;

  return (
    <View className="absolute bottom-6 left-0 right-0 items-center pointer-events-box-none">
      <View
        className="flex-row items-center bg-white rounded-full px-2 shadow-lg border border-[#e5e5e5]"
        style={{ elevation: 8 }}
      >
        {/* 上一行 */}
        <TouchableOpacity
          onPress={onPrevious}
          disabled={!canPrev}
          className="w-12 h-12 items-center justify-center"
          activeOpacity={canPrev ? 0.7 : 1}
        >
          <Ionicons
            name="chevron-back"
            size={22}
            color={canPrev ? '#333' : '#c0c0c0'}
          />
        </TouchableOpacity>

        {/* 计数 */}
        <Text className="mx-3 text-[14px] font-medium text-[#333]">
          {currentIndex + 1} / {totalCount}
        </Text>

        {/* 下一行 */}
        <TouchableOpacity
          onPress={onNext}
          disabled={!canNext}
          className="w-12 h-12 items-center justify-center"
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
};
