// Checklist 单元格 - 显示进度条 + 完成比例
// 数据格式: value 为 JSON { items: [{ id, text, checked }] }
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { CellData } from './types';

interface ChecklistItem {
  id: string;
  text: string;
  checked: boolean;
}

interface ChecklistValue {
  items: ChecklistItem[];
}

function parseChecklistValue(value: any): ChecklistValue {
  if (!value) return { items: [] };
  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch {
      return { items: [] };
    }
  }
  if (typeof value === 'object' && Array.isArray(value.items)) {
    return value as ChecklistValue;
  }
  return { items: [] };
}

interface Props {
  data: CellData;
  onPress?: () => void;
}

export const ChecklistCell = React.memo<Props>(({ data, onPress }) => {
  const { items } = parseChecklistValue(data.value);
  const total = items.length;
  const checked = items.filter((item) => item.checked).length;
  const percent = total > 0 ? Math.round((checked / total) * 100) : 0;

  return (
    <View style={styles.container}>
      {/* 进度条 */}
      <View style={styles.progressTrack}>
        <View
          style={[
            styles.progressFill,
            { width: `${percent}%` },
            percent === 100 && total > 0 && styles.progressComplete,
          ]}
        />
      </View>

      {/* 文本 */}
      <Text style={styles.label}>
        {total > 0 ? `${checked}/${total}` : '—'}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 8,
  },
  progressTrack: {
    flex: 1,
    height: 6,
    backgroundColor: '#E8E8E8',
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#007AFF',
    borderRadius: 3,
  },
  progressComplete: {
    backgroundColor: '#34C759',
  },
  label: {
    fontSize: 13,
    color: '#666',
    fontWeight: '500',
    minWidth: 32,
    textAlign: 'right',
  },
});
