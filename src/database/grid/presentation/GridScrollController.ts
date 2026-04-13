// 联动滚动控制器 - 对应 AppFlowy 的 grid_scroll.dart
// 用于控制表头和内容的水平滚动同步

import { RefObject, useRef } from 'react';
import { ScrollView, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';

export class GridScrollController {
  private controllers: RefObject<ScrollView | null>[] = [];
  private isProgrammaticScroll = false;
  private scrollX: number = 0;

  // 创建一个新的联动滚动控制器
  createRef(): RefObject<ScrollView | null> {
    const ref = useRef<ScrollView | null>(null);
    this.controllers.push(ref);
    return ref;
  }

  // 同步滚动事件
  onScroll(
    sourceRef: RefObject<ScrollView>,
    event: NativeSyntheticEvent<NativeScrollEvent>
  ) {
    // 如果是程序触发的滚动，忽略以避免循环
    if (this.isProgrammaticScroll) {
      return;
    }

    // 获取滚动位置
    this.scrollX = event.nativeEvent.contentOffset.x;

    // 标记为程序触发滚动
    this.isProgrammaticScroll = true;

    // 同步所有其他 ScrollView
    this.controllers.forEach((ref) => {
      if (ref !== sourceRef && ref.current) {
        ref.current.scrollTo({
          x: this.scrollX,
          animated: false,
        });
      }
    });

    // 使用 setTimeout 重置标志，确保所有滚动都已完成
    setTimeout(() => {
      this.isProgrammaticScroll = false;
    }, 100);
  }

  // 手动设置滚动位置（用于初始化或外部控制）
  scrollTo(x: number) {
    this.scrollX = x;
    this.isProgrammaticScroll = true;

    this.controllers.forEach((ref) => {
      if (ref.current) {
        ref.current.scrollTo({
          x,
          animated: false,
        });
      }
    });

    setTimeout(() => {
      this.isProgrammaticScroll = false;
    }, 100);
  }

  // 获取当前滚动位置
  getScrollX(): number {
    return this.scrollX;
  }

  // 清理所有控制器
  dispose() {
    this.controllers = [];
    this.scrollX = 0;
  }
}
