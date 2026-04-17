// 整库备份恢复服务 — 将 SQLite 数据库 + 媒体文件打包为 .otrbk (ZIP) 归档
import * as SQLite from 'expo-sqlite';
import { File, Directory as FsDir, Paths } from 'expo-file-system';
import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import Constants from 'expo-constants';

import {
  getDatabase,
  closeDatabase,
  getDatabasePath,
  getAllGrids,
} from './databaseService';
import { getTotalStorageInfo } from './storageService';
import { ZipExtractor } from '../../modules/expo-zip-extractor/src';

// ==================== 类型定义 ====================

export interface BackupManifest {
  version: number;
  appName: string;
  appVersion: string;
  createdAt: number;
  createdAtISO: string;
  gridCount: number;
  mediaFileCount: number;
  totalSize: number;
  grids: { id: string; name: string; rowCount: number; mediaCount: number }[];
}

export interface BackupProgress {
  phase: 'preparing' | 'database' | 'media' | 'compressing' | 'saving';
  percent: number;
  message: string;
}

export interface RestoreProgress {
  phase: 'selecting' | 'validating' | 'extracting' | 'database' | 'media' | 'reloading';
  percent: number;
  message: string;
}

const APP_MEDIA_FOLDER = 'OfflineTableRn';
const BACKUP_EXT = '.otrbk';

// ==================== 工具函数 ====================

/** file:// URI 转原生路径（供 ZipExtractor 原生模块使用） */
const toNativePath = (uri: string): string => {
  if (uri.startsWith('file:///')) return uri.substring(7);
  if (uri.startsWith('file://')) return uri.substring(6);
  if (uri.startsWith('file:/')) return uri.substring(5);
  return uri;
};

/** 格式化时间戳为文件名安全的字符串 */
const formatTimestamp = (ts: number): string => {
  const d = new Date(ts);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

/** 格式化文件大小 */
const formatSize = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// ==================== 备份 ====================

/**
 * 创建整库备份
 *
 * 新流程（避免 JS 内存爆炸）：
 * 1. 序列化 DB → 写入临时目录
 * 2. 将媒体文件逐个复制到临时目录（磁盘操作，不加载到 JS 内存）
 * 3. 用原生模块流式打包 ZIP（逐文件从磁盘读 → 写 ZIP，内存占用极低）
 */
export const createBackup = async (
  onProgress: (progress: BackupProgress) => void,
): Promise<string> => {
  const ts = Date.now();
  const fileName = `OfflineTableRn_Backup_${formatTimestamp(ts)}${BACKUP_EXT}`;

  // 1) 准备 — 序列化数据库
  onProgress({ phase: 'preparing', percent: 5, message: '正在序列化数据库...' });
  const db = await getDatabase();
  const dbBytes = await db.serializeAsync('main');

  // 收集 Grid 元数据
  const grids = await getAllGrids();
  const storageInfo = await getTotalStorageInfo();

  // 2) 在缓存中创建临时打包目录
  onProgress({ phase: 'preparing', percent: 8, message: '正在准备打包目录...' });
  const stagingDir = new FsDir(Paths.cache, `backup_staging_${ts}`);
  if (stagingDir.exists) stagingDir.delete();
  stagingDir.create({ intermediates: true });

  const dbStagingDir = new FsDir(stagingDir, 'database');
  dbStagingDir.create();
  const mediaStagingDir = new FsDir(stagingDir, 'media');
  mediaStagingDir.create();

  // 3) 写入数据库文件到临时目录
  onProgress({ phase: 'database', percent: 10, message: '正在写入数据库...' });
  const dbFile = new File(dbStagingDir, 'offline_grid.db');
  dbFile.create({ overwrite: true });
  dbFile.write(dbBytes);

  // 4) 复制媒体文件到临时目录（磁盘复制，不经过 JS 内存）
  const mediaBaseDir = new FsDir(Paths.document, APP_MEDIA_FOLDER);
  let mediaFileCount = 0;
  let totalMediaFiles = 0;

  // 4a) 预扫描：统计总文件数 + 收集复制任务
  const copyTasks: { src: File; destDir: FsDir }[] = [];
  if (mediaBaseDir.exists) {
    const gridDirs = mediaBaseDir.list().filter((e): e is FsDir => e instanceof FsDir);
    for (const gridDir of gridDirs) {
      const files = gridDir.list().filter((e): e is File => e instanceof File);
      const destGridDir = new FsDir(mediaStagingDir, gridDir.name);
      for (const file of files) {
        copyTasks.push({ src: file, destDir: destGridDir });
      }
    }
    totalMediaFiles = copyTasks.length;
  }

  // 4b) 逐个复制（10% ~ 70%）
  for (let i = 0; i < copyTasks.length; i++) {
    const { src, destDir } = copyTasks[i];
    try {
      if (!destDir.exists) destDir.create({ intermediates: true });
      src.copy(new File(destDir, src.name));
      mediaFileCount++;

      if (mediaFileCount % 20 === 0 || mediaFileCount === totalMediaFiles) {
        const p = 10 + Math.round((mediaFileCount / Math.max(totalMediaFiles, 1)) * 60);
        onProgress({
          phase: 'media',
          percent: Math.min(p, 70),
          message: `正在收集媒体文件 (${mediaFileCount}/${totalMediaFiles})...`,
        });
      }
    } catch {
      console.warn(`[Backup] 跳过无法复制的文件: ${src.uri}`);
    }
  }

  // 5) 写入 manifest
  const manifest: BackupManifest = {
    version: 1,
    appName: 'offline-table-rn',
    appVersion: Constants.expoConfig?.version ?? '0.0.0',
    createdAt: ts,
    createdAtISO: new Date(ts).toISOString(),
    gridCount: grids.length,
    mediaFileCount,
    totalSize: dbBytes.length + storageInfo.mediaSize,
    grids: grids.map((g) => ({ id: g.id, name: g.name, rowCount: 0, mediaCount: 0 })),
  };
  const manifestFile = new File(stagingDir, 'manifest.json');
  manifestFile.create({ overwrite: true });
  manifestFile.write(JSON.stringify(manifest, null, 2));

  // 6) 用原生模块流式打包 ZIP（不加载到 JS 内存）
  onProgress({ phase: 'compressing', percent: 75, message: '正在打包备份文件...' });

  const cacheFile = new File(Paths.cache, fileName);
  cacheFile.create({ overwrite: true });

  if (ZipExtractor.isAvailable) {
    await ZipExtractor.createZip(
      toNativePath(stagingDir.uri),
      toNativePath(cacheFile.uri),
    );
  } else {
    // 降级：用 JSZip（仅在小量文件或 iOS 时使用）
    const zip = new JSZip();
    // 递归读取 stagingDir 并添加到 zip
    const addDirToZip = async (dir: FsDir, prefix: string) => {
      const entries = dir.list();
      for (const entry of entries) {
        if (entry instanceof FsDir) {
          await addDirToZip(entry, `${prefix}${entry.name}/`);
        } else {
          const bytes = await entry.bytes();
          zip.file(`${prefix}${entry.name}`, bytes);
        }
      }
    };
    await addDirToZip(stagingDir, '');
    const zipBytes = await zip.generateAsync(
      { type: 'uint8array', compression: 'DEFLATE', compressionOptions: { level: 3 } },
    );
    cacheFile.write(zipBytes);
  }

  // 7) 清理临时打包目录
  onProgress({ phase: 'saving', percent: 95, message: '正在清理临时文件...' });
  try { if (stagingDir.exists) stagingDir.delete(); } catch {}

  onProgress({ phase: 'saving', percent: 100, message: '备份完成' });

  // 7) 分享给用户
  onProgress({ phase: 'saving', percent: 100, message: '备份完成' });

  return cacheFile.uri;
};

// ==================== 恢复 ====================

/**
 * 选择并验证备份文件（不执行恢复）
 *
 * 返回 manifest 信息，供 UI 展示确认
 */
export const validateBackup = async (): Promise<{
  manifest: BackupManifest;
  fileUri: string;
} | null> => {
  // 选择备份文件
  const result = await DocumentPicker.getDocumentAsync({
    type: [
      'application/zip',
      'application/octet-stream',
      'application/x-zip-compressed',
    ],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets?.[0]) return null;

  const fileUri = result.assets[0].uri;

  try {
    // 读取文件内容到 JSZip 并提取 manifest
    const file = new File(fileUri);
    const fileBytes = await file.bytes();
    const zip = await JSZip.loadAsync(fileBytes);

    const manifestStr = await zip.file('manifest.json')?.async('string');
    if (!manifestStr) {
      throw new Error('无效的备份文件：缺少 manifest.json');
    }

    const manifest: BackupManifest = JSON.parse(manifestStr);

    if (!manifest.version || manifest.appName !== 'offline-table-rn') {
      throw new Error('无效的备份文件：不兼容的格式');
    }

    return { manifest, fileUri };
  } catch (error) {
    throw new Error(
      `无法读取备份文件：${error instanceof Error ? error.message : '未知错误'}`,
    );
  }
};

/**
 * 从备份文件恢复数据
 *
 * 流程：解压 → 关闭 DB → 原子替换 DB 文件 → 恢复媒体 → 重新初始化
 *
 * 注意：此函数调用后需要由上层调用 reloadAllData() 刷新 UI
 */
export const restoreBackup = async (
  fileUri: string,
  onProgress: (progress: RestoreProgress) => void,
): Promise<void> => {
  const ts = Date.now();

  // 1) 解压到临时目录
  onProgress({ phase: 'extracting', percent: 5, message: '正在解压备份文件...' });

  const tempDir = new FsDir(Paths.cache, `restore_${ts}`);
  if (tempDir.exists) tempDir.delete();
  tempDir.create({ intermediates: true });

  const nativeZipPath = toNativePath(fileUri);
  const nativeTempPath = toNativePath(tempDir.uri);

  if (ZipExtractor.isAvailable) {
    // 优先使用原生模块流式解压（性能更好）
    await ZipExtractor.extractZip(nativeZipPath, nativeTempPath);
  } else {
    // 降级：JSZip 解压
    const file = new File(fileUri);
    const fileBytes = await file.bytes();
    const zip = await JSZip.loadAsync(fileBytes);

    for (const [path, entry] of Object.entries(zip.files)) {
      if (entry.dir) {
        const dir = new FsDir(tempDir, ...path.split('/'));
        if (!dir.exists) dir.create({ intermediates: true });
      } else {
        const data = await entry.async('uint8array');
        const outFile = new File(tempDir, ...path.split('/'));
        if (!outFile.parentDirectory.exists) {
          outFile.parentDirectory.create({ intermediates: true });
        }
        outFile.create({ overwrite: true });
        outFile.write(data);
      }
    }
  }

  onProgress({ phase: 'extracting', percent: 20, message: '解压完成' });

  // 2) 验证解压结果
  const dbBackupFile = new File(tempDir, 'database', 'offline_grid.db');
  if (!dbBackupFile.exists) {
    // 清理临时目录
    try { if (tempDir.exists) tempDir.delete(); } catch {}
    throw new Error('备份文件中缺少数据库');
  }

  // 3) 关闭当前数据库连接
  onProgress({ phase: 'database', percent: 25, message: '正在关闭数据库...' });
  await closeDatabase();

  // 4) 原子替换数据库文件
  onProgress({ phase: 'database', percent: 30, message: '正在恢复数据库...' });

  const currentDbPath = getDatabasePath();
  const bakPath = `${currentDbPath}.bak`;
  const tmpPath = `${currentDbPath}.tmp`;

  try {
    // 写入 .tmp
    const dbBytes = await dbBackupFile.bytes();
    const tmpFile = new File(tmpPath);
    tmpFile.create({ overwrite: true });
    tmpFile.write(dbBytes);

    // 旧文件重命名为 .bak（move 会更新 uri 属性，所以每次都要 new File）
    const currentFile = new File(currentDbPath);
    if (currentFile.exists) {
      const bakFile = new File(bakPath);
      currentFile.move(bakFile);
    }

    // .tmp 重命名为正式文件
    const tmpFile2 = new File(tmpPath);
    const currentFile2 = new File(currentDbPath);
    tmpFile2.move(currentFile2);

    // 删除 .bak
    const bakFile2 = new File(bakPath);
    if (bakFile2.exists) {
      bakFile2.delete();
    }
  } catch (error) {
    // 恢复失败，尝试从 .bak 回滚
    try {
      const bakFile = new File(bakPath);
      const currentFile = new File(currentDbPath);
      if (bakFile.exists && !currentFile.exists) {
        bakFile.move(currentFile);
      }
    } catch {}
    // 清理临时文件
    try {
      const tmpFile = new File(tmpPath);
      if (tmpFile.exists) tmpFile.delete();
    } catch {}
    try { if (tempDir.exists) tempDir.delete(); } catch {}

    throw new Error(`数据库恢复失败：${error instanceof Error ? error.message : '未知错误'}。已尝试回滚。`);
  }

  // 5) 恢复媒体文件
  onProgress({ phase: 'media', percent: 40, message: '正在恢复媒体文件...' });

  const mediaBackupDir = new FsDir(tempDir, 'media');
  const mediaTargetBase = new FsDir(Paths.document, APP_MEDIA_FOLDER);

  // 清除旧的媒体目录
  if (mediaTargetBase.exists) {
    mediaTargetBase.delete();
  }

  if (mediaBackupDir.exists) {
    mediaTargetBase.create({ intermediates: true });

    const gridDirs = mediaBackupDir.list().filter((e): e is FsDir => e instanceof FsDir);
    let restoredCount = 0;
    const totalDirs = gridDirs.length;

    for (let i = 0; i < gridDirs.length; i++) {
      const gridDir = gridDirs[i];
      const targetGridDir = new FsDir(mediaTargetBase, gridDir.name);
      targetGridDir.create({ intermediates: true });

      const files = gridDir.list().filter((e): e is File => e instanceof File);
      for (const file of files) {
        try {
          file.copy(new File(targetGridDir, file.name));
          restoredCount++;
        } catch {
          console.warn(`[Restore] 跳过无法恢复的媒体文件: ${file.name}`);
        }
      }

      const p = 40 + Math.round(((i + 1) / totalDirs) * 50);
      onProgress({
        phase: 'media',
        percent: Math.min(p, 90),
        message: `正在恢复媒体文件 (${restoredCount} 个)...`,
      });
    }
  }

  // 6) 清理临时目录
  onProgress({ phase: 'reloading', percent: 95, message: '正在清理临时文件...' });
  try {
    if (tempDir.exists) tempDir.delete();
  } catch {}

  // 7) 重新初始化数据库
  onProgress({ phase: 'reloading', percent: 100, message: '恢复完成' });
};
