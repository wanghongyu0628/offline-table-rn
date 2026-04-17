// expo-modules-core 的 requireNativeModule 在运行时由 Metro 解析
// 通过 dynamic require 确保 Metro 能正确打包
const { requireNativeModule } = require('expo-modules-core') as { requireNativeModule: <T>(name: string) => T };

type ZipExtractorType = {
  getExternalFilesDir(): string;
  getExternalPublicDir(type: string): string;
  saveBase64ToFile(base64: string, destPath: string): Promise<string>;
  copyFileToExternal(srcUri: string, destPath: string): Promise<string>;
  deleteDir(dirPath: string): Promise<boolean>;
  extractZip(zipPath: string, destDir: string): Promise<number>;
  createZip(sourceDirPath: string, destZipPath: string): Promise<number>;
};

// Android 原生模块；iOS 或未安装时为 null
const NativeModule = (() => {
  try {
    const mod = requireNativeModule<ZipExtractorType>('ExpoZipExtractor');
    console.log('[ZipExtractor] 原生模块加载成功');
    return mod;
  } catch (e) {
    console.warn('[ZipExtractor] 原生模块不可用:', e);
    return null;
  }
})();

export const ZipExtractor = {
  /** 是否可用（当前仅 Android） */
  get isAvailable(): boolean {
    return NativeModule != null;
  },

  /** 获取外部存储目录路径 */
  getExternalFilesDir(): string {
    if (!NativeModule) return '';
    return NativeModule.getExternalFilesDir();
  },

  /** 获取公共目录路径（用户在文件管理器中可见）*/
  getExternalPublicDir(type: 'pictures' | 'download' | 'documents' = 'pictures'): string {
    if (!NativeModule) return '';
    return NativeModule.getExternalPublicDir(type);
  },

  /** 将 base64 数据保存到外部存储文件，返回 file:// URI */
  async saveBase64ToFile(base64: string, destPath: string): Promise<string> {
    if (!NativeModule) throw new Error('ExpoZipExtractor native module not available');
    return NativeModule.saveBase64ToFile(base64, destPath);
  },

  /** 复制文件到外部存储，返回 file:// URI */
  async copyFileToExternal(srcUri: string, destPath: string): Promise<string> {
    if (!NativeModule) throw new Error('ExpoZipExtractor native module not available');
    return NativeModule.copyFileToExternal(srcUri, destPath);
  },

  /** 删除目录（递归） */
  async deleteDir(dirPath: string): Promise<boolean> {
    if (!NativeModule) return false;
    return NativeModule.deleteDir(dirPath);
  },

  /** 流式解压 ZIP 到目标目录，返回文件数量 */
  async extractZip(zipPath: string, destDir: string): Promise<number> {
    if (!NativeModule) throw new Error('ExpoZipExtractor native module not available');
    return NativeModule.extractZip(zipPath, destDir);
  },

  /** 流式创建 ZIP：遍历源目录所有文件逐个写入 ZIP，不加载到 JS 内存，返回文件数量 */
  async createZip(sourceDirPath: string, destZipPath: string): Promise<number> {
    if (!NativeModule) throw new Error('ExpoZipExtractor native module not available');
    return NativeModule.createZip(sourceDirPath, destZipPath);
  },
};
