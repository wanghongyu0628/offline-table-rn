// 布局尺寸配置 - 100% 对应 AppFlowy 的 layout/sizes.dart
import { Dimensions, Platform } from 'react-native';

export class GridSize {
  // 横向内边距 - 对应 mobile_grid_page.dart:16
  static get horizontalHeaderPadding(): number {
    return Platform.OS === 'ios' || Platform.OS === 'android' ? 16 : 40;
  }

  // 表头高度 - 对应 sizes.dart
  static get headerHeight(): number {
    return 36;
  }

  // 单元格高度 - 对应 mobile_row.dart:106
  static get cellHeight(): number {
    return 52;
  }

  // 行高
  static get rowHeight(): number {
    return 52;
  }

  // FAB 按钮尺寸 - 对应 mobile_fab.dart
  static get fabDimension(): number {
    return 56;
  }

  static get fabBorderRadius(): number {
    return 20;
  }

  static get fabSpacing(): number {
    return 16;
  }

  // 卡片圆角
  static get cardBorderRadius(): number {
    return 12;
  }

  // 字段默认宽度 - 对应 mobile_grid_page.dart:463
  static get defaultFieldWidth(): number {
    return 200;
  }

  // 获取移动端Grid内容宽度
  static getMobileGridContentWidth(fieldCount: number): number {
    return (fieldCount + 1) * this.defaultFieldWidth + this.horizontalHeaderPadding * 2;
  }

  // 获取屏幕宽度
  static get screenWidth(): number {
    return Dimensions.get('window').width;
  }

  // 获取屏幕高度
  static get screenHeight(): number {
    return Dimensions.get('window').height;
  }
}
