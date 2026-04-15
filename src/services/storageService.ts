// 存储统计服务 — 计算数据库和媒体文件占用空间 + 统一媒体目录管理
import { File, Directory as FsDir, Paths } from 'expo-file-system';
import { getDatabase } from './databaseService';

const APP_MEDIA_FOLDER = 'OfflineTableRn';

/** 获取指定数据库的媒体存储目录（不创建） */
export const getMediaDir = (dbName: string): FsDir => {
  const safeName = dbName.replace(/[\\/:*?"<>|]/g, '_').trim() || 'default';
  return new FsDir(Paths.document, APP_MEDIA_FOLDER, safeName);
};

/** 确保媒体目录存在并返回 */
export const ensureMediaDir = (dbName: string): FsDir => {
  const dir = getMediaDir(dbName);
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
};

/** 获取导入临时目录 */
export const getImportTempDir = (): FsDir => {
  const dir = new FsDir(Paths.document, APP_MEDIA_FOLDER, 'import_temp');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
};

export interface StorageInfo {
  dbSize: number;      // bytes — SQLite 数据库文件大小
  mediaSize: number;   // bytes — 当前 Grid 引用的本地媒体文件总大小
  mediaCount: number;  // 媒体文件数量
}

// 格式化字节为可读字符串
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

// 获取单个文件大小（安全）
const getFileSize = (uri: string): number => {
  try {
    const file = new File(uri);
    const info = file.info();
    if ((info as any).exists && (info as any).size) {
      return (info as any).size as number;
    }
  } catch {
    // 文件可能已被清理或不可访问
  }
  return 0;
};

// 从 JSON cells 中提取所有本地媒体 URI 的文件大小
const calcMediaSize = (cells: { value: string }[]): { size: number; count: number } => {
  let totalSize = 0;
  let count = 0;

  for (const cell of cells) {
    try {
      const data = JSON.parse(cell.value || '[]');
      if (!Array.isArray(data)) continue;

      for (const item of data) {
        const url = item?.url;
        if (typeof url !== 'string') continue;
        if (!url.startsWith('file://') && !url.startsWith('content://')) continue;

        const size = getFileSize(url);
        if (size > 0) {
          totalSize += size;
          count++;
        }
      }
    } catch {
      // 非 JSON 或非媒体数据，跳过
    }
  }

  return { size: totalSize, count };
};

// 获取单个 Grid 的存储统计（仅该 Grid 的数据量 + 媒体文件）
export const getGridStorageInfo = async (gridId: string): Promise<StorageInfo> => {
  const db = await getDatabase();

  // 该 Grid 的数据大小 = cells + fields + rows 的实际内容字节数
  let dbSize = 0;
  try {
    // cells 数据量
    const cellSize = await db.getFirstAsync<{ total: number }>(
      'SELECT COALESCE(SUM(LENGTH(value)), 0) as total FROM cells WHERE grid_id = ?',
      [gridId]
    );
    // fields 元数据量
    const fieldSize = await db.getFirstAsync<{ total: number }>(
      `SELECT COALESCE(SUM(LENGTH(name) + LENGTH(options) + LENGTH(number_format) + LENGTH(date_format) + LENGTH(time_format)), 0) as total FROM fields WHERE grid_id = ?`,
      [gridId]
    );
    dbSize = (cellSize?.total || 0) + (fieldSize?.total || 0);
  } catch {
    // 查询失败时保持 0
  }

  // 媒体文件大小
  let mediaSize = 0;
  let mediaCount = 0;
  try {
    const cells = await db.getAllAsync<{ value: string }>(
      "SELECT value FROM cells WHERE grid_id = ? AND data_type = 'json'",
      [gridId]
    );
    const result = calcMediaSize(cells);
    mediaSize = result.size;
    mediaCount = result.count;
  } catch {
    // 查询失败时保持 0
  }

  return { dbSize, mediaSize, mediaCount };
};

// 批量获取所有 Grid 的存储统计（一次查询优化性能）
export const getAllGridsStorageInfo = async (): Promise<Map<string, StorageInfo>> => {
  const db = await getDatabase();
  const map = new Map<string, StorageInfo>();

  try {
    // 一次性查询每个 Grid 的 cells 数据量
    const cellSizes = await db.getAllAsync<{ grid_id: string; total: number }>(
      'SELECT grid_id, COALESCE(SUM(LENGTH(value)), 0) as total FROM cells GROUP BY grid_id'
    );
    // 一次性查询每个 Grid 的 fields 元数据量
    const fieldSizes = await db.getAllAsync<{ grid_id: string; total: number }>(
      `SELECT grid_id, COALESCE(SUM(LENGTH(name) + LENGTH(options) + LENGTH(number_format) + LENGTH(date_format) + LENGTH(time_format)), 0) as total FROM fields GROUP BY grid_id`
    );

    // 合并数据量
    const dbSizeMap = new Map<string, number>();
    for (const row of cellSizes) dbSizeMap.set(row.grid_id, (dbSizeMap.get(row.grid_id) || 0) + row.total);
    for (const row of fieldSizes) dbSizeMap.set(row.grid_id, (dbSizeMap.get(row.grid_id) || 0) + row.total);

    for (const [gridId, size] of dbSizeMap) {
      map.set(gridId, { dbSize: size, mediaSize: 0, mediaCount: 0 });
    }

    // 媒体文件统计
    const mediaCells = await db.getAllAsync<{ grid_id: string; value: string }>(
      "SELECT grid_id, value FROM cells WHERE data_type = 'json'"
    );
    // 按 grid_id 分组计算媒体大小
    const mediaByGrid = new Map<string, { value: string }[]>();
    for (const cell of mediaCells) {
      if (!mediaByGrid.has(cell.grid_id)) mediaByGrid.set(cell.grid_id, []);
      mediaByGrid.get(cell.grid_id)!.push(cell);
    }
    for (const [gridId, cells] of mediaByGrid) {
      const result = calcMediaSize(cells);
      const existing = map.get(gridId) || { dbSize: 0, mediaSize: 0, mediaCount: 0 };
      map.set(gridId, { ...existing, mediaSize: result.size, mediaCount: result.count });
    }
  } catch {
    // 查询失败返回空 map
  }

  return map;
};

// 获取总存储统计（所有 Grid 的数据库 + 全部媒体）
export const getTotalStorageInfo = async (): Promise<StorageInfo> => {
  const db = await getDatabase();

  // 数据库文件大小（PRAGMA）
  let dbSize = 0;
  try {
    const pc = await db.getFirstAsync<{ page_count: number }>('PRAGMA page_count');
    const ps = await db.getFirstAsync<{ page_size: number }>('PRAGMA page_size');
    dbSize = (pc?.page_count || 0) * (ps?.page_size || 0);
  } catch {}

  // 全部媒体文件大小
  let mediaSize = 0;
  let mediaCount = 0;
  try {
    const cells = await db.getAllAsync<{ value: string }>(
      "SELECT value FROM cells WHERE data_type = 'json'"
    );
    const result = calcMediaSize(cells);
    mediaSize = result.size;
    mediaCount = result.count;
  } catch {}

  return { dbSize, mediaSize, mediaCount };
};
