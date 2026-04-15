// expo-modules-core 的 requireNativeModule 在运行时由 Metro 解析
const { requireNativeModule } = require('expo-modules-core') as { requireNativeModule: <T>(name: string) => T };

/** 标注矩形 */
interface AnnotationRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** "#FF0000" 红色(未匹配) 或 "#00CC00" 绿色(匹配) */
  color: string;
  /** 显示在框上方的文字标签 */
  label?: string;
  /** 线宽，默认 4 */
  strokeWidth?: number;
}

/** 图片标注选项 */
interface AnnotateOptions {
  inputPath: string;
  outputPath: string;
  annotations: AnnotationRect[];
  /** 标签文字大小，默认 24 */
  fontSize?: number;
}

type ImageAnnotatorType = {
  annotateImage(options: AnnotateOptions): Promise<string>;
  getImageSize(path: string): Promise<{ width: number; height: number }>;
};

// Android 原生模块；iOS 或未安装时为 null
const NativeModule = (() => {
  try {
    return requireNativeModule<ImageAnnotatorType>('ExpoImageAnnotator');
  } catch {
    return null;
  }
})();

export const ImageAnnotator = {
  /** 是否可用 */
  get isAvailable(): boolean {
    return NativeModule != null;
  },

  /** 在图片上绘制标注矩形和标签，保存为新文件 */
  async annotateImage(options: AnnotateOptions): Promise<string> {
    if (!NativeModule) throw new Error('ExpoImageAnnotator native module not available');
    return NativeModule.annotateImage(options);
  },

  /** 获取图片尺寸（像素） */
  async getImageSize(path: string): Promise<{ width: number; height: number }> {
    if (!NativeModule) throw new Error('ExpoImageAnnotator native module not available');
    return NativeModule.getImageSize(path);
  },
};
