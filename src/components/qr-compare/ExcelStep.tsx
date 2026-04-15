// 步骤1: 选择已有数据库 → 选择编码列
import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGridStore } from '@/store/useGridStore';
import * as db from '@/services/databaseService';
import { Field } from '@/types/database';

interface Props {
  onNext: (gridId: string, fieldId: string, codeCount: number) => void;
}

export const ExcelStep: React.FC<Props> = ({ onNext }) => {
  const grids = useGridStore((s) => s.grids);
  const loadGrids = useGridStore((s) => s.loadGrids);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedGridId, setSelectedGridId] = useState('');
  const [fields, setFields] = useState<Field[]>([]);
  const [codeMap, setCodeMap] = useState<Map<string, Set<string>>>(new Map());
  const [loading, setLoading] = useState(false);
  const [selectedFieldId, setSelectedFieldId] = useState('');

  useEffect(() => {
    loadGrids();
  }, []);

  // 过滤数据库
  const filteredGrids = searchQuery.trim()
    ? grids.filter((g) => g.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : grids;

  // 选择数据库
  const selectGrid = useCallback(async (gridId: string) => {
    setSelectedGridId(gridId);
    setSelectedFieldId('');
    setSearchQuery('');
    setLoading(true);

    try {
      const [fetchedFields, rows] = await Promise.all([
        db.getFields(gridId),
        db.getRows(gridId),
      ]);
      setFields(fetchedFields);

      const map = new Map<string, Set<string>>();
      for (const field of fetchedFields) {
        const values = new Set<string>();
        for (const row of rows) {
          const val = row.cells.get(field.id)?.value;
          if (val != null && String(val).trim() !== '') {
            values.add(String(val).trim().replace(/\.0+$/, ''));
          }
        }
        map.set(field.id, values);
      }
      setCodeMap(map);
    } catch {
      // ignore
    }
    setLoading(false);
  }, []);

  const handleNext = () => {
    if (!selectedGridId || !selectedFieldId) return;
    const count = codeMap.get(selectedFieldId)?.size ?? 0;
    onNext(selectedGridId, selectedFieldId, count);
  };

  const selectedGrid = grids.find((g) => g.id === selectedGridId);
  const selectedCount = codeMap.get(selectedFieldId)?.size ?? 0;

  const renderGridItem = ({ item }: { item: typeof grids[0] }) => {
    const isSelected = item.id === selectedGridId;
    return (
      <TouchableOpacity
        style={[s.gridItem, isSelected && s.gridItemActive]}
        onPress={() => selectGrid(item.id)}
        activeOpacity={0.7}
      >
        <Ionicons
          name="grid-outline"
          size={20}
          color={isSelected ? '#007AFF' : '#666'}
        />
        <Text
          style={[s.gridName, isSelected && s.gridNameActive]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
        {isSelected && <Ionicons name="checkmark" size={18} color="#007AFF" />}
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      style={s.scroll}
      contentContainerStyle={s.container}
      keyboardShouldPersistTaps="handled"
    >
      {/* 选择数据库 */}
      <Text style={s.sectionTitle}>选择数据库</Text>

      {/* 搜索框 */}
      {!selectedGridId && (
        <View style={s.searchBar}>
          <Ionicons name="search" size={16} color="#999" />
          <TextInput
            style={s.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="搜索数据库"
            placeholderTextColor="#BDBDBD"
            returnKeyType="done"
          />
          {searchQuery ? (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#CCC" />
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {/* 已选数据库 — 折叠显示，可重新选择 */}
      {selectedGridId && selectedGrid ? (
        <TouchableOpacity
          style={s.selectedGridCard}
          onPress={() => {
            setSelectedGridId('');
            setFields([]);
            setCodeMap(new Map());
            setSelectedFieldId('');
          }}
          activeOpacity={0.7}
        >
          <Ionicons name="grid-outline" size={20} color="#007AFF" />
          <Text style={s.selectedGridName} numberOfLines={1}>
            {selectedGrid.name}
          </Text>
          <Text style={s.selectedGridChange}>切换</Text>
        </TouchableOpacity>
      ) : (
        <FlatList
          data={filteredGrids}
          keyExtractor={(item) => item.id}
          renderItem={renderGridItem}
          scrollEnabled={false}
          style={s.gridList}
          ListEmptyComponent={
            <Text style={s.emptyHint}>
              {searchQuery ? '未找到匹配的数据库' : '暂无数据库'}
            </Text>
          }
        />
      )}

      {loading && (
        <View style={s.loadingRow}>
          <ActivityIndicator size="small" color="#007AFF" />
          <Text style={s.loadingText}>加载中...</Text>
        </View>
      )}

      {/* 选择列 */}
      {selectedGrid && fields.length > 0 && !loading && (
        <View style={s.columnSection}>
          <Text style={s.sectionTitle}>选择编码列</Text>
          <Text style={s.sectionHint}>
            哪一列包含用于匹配的编码/二维码值？
          </Text>
          <View style={s.columnGrid}>
            {fields.map((field) => {
              const isSelected = selectedFieldId === field.id;
              const count = codeMap.get(field.id)?.size ?? 0;
              return (
                <TouchableOpacity
                  key={field.id}
                  style={[s.columnItem, isSelected && s.columnItemActive]}
                  onPress={() => setSelectedFieldId(field.id)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[s.columnLabel, isSelected && s.columnLabelActive]}
                    numberOfLines={1}
                  >
                    {field.name}
                  </Text>
                  <Text style={s.columnCount}>{count}个值</Text>
                  {isSelected && (
                    <Ionicons
                      name="checkmark"
                      size={14}
                      color="#007AFF"
                      style={s.columnCheck}
                    />
                  )}
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      )}

      {selectedFieldId && (
        <View style={s.codeCountBox}>
          <Text style={s.codeCountText}>
            已提取 <Text style={s.codeCountNum}>{selectedCount}</Text> 个编码
          </Text>
        </View>
      )}

      <TouchableOpacity
        style={[s.nextBtn, !selectedFieldId && s.nextBtnDisabled]}
        onPress={handleNext}
        disabled={!selectedFieldId}
        activeOpacity={0.7}
      >
        <Text style={s.nextBtnText}>下一步</Text>
        <Ionicons name="arrow-forward" size={18} color="#fff" />
      </TouchableOpacity>
    </ScrollView>
  );
};

const s = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  container: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  sectionHint: {
    fontSize: 13,
    color: '#999',
    marginTop: 4,
  },
  // 搜索框
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 8,
    paddingHorizontal: 10,
    height: 36,
    backgroundColor: '#F2F2F7',
    borderRadius: 10,
    gap: 6,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#333',
    paddingVertical: 0,
  },
  // 数据库列表
  gridList: {
    marginTop: 8,
  },
  gridItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    backgroundColor: '#F8F9FA',
    marginBottom: 6,
    gap: 10,
  },
  gridItemActive: {
    backgroundColor: '#E3F2FD',
    borderWidth: 1.5,
    borderColor: '#007AFF',
  },
  gridName: {
    flex: 1,
    fontSize: 15,
    color: '#333',
  },
  gridNameActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  emptyHint: {
    fontSize: 14,
    color: '#CCC',
    textAlign: 'center',
    marginTop: 20,
  },
  // 已选数据库卡片（折叠状态）
  selectedGridCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    backgroundColor: '#E3F2FD',
    borderRadius: 10,
    gap: 10,
  },
  selectedGridName: {
    flex: 1,
    fontSize: 15,
    color: '#007AFF',
    fontWeight: '600',
  },
  selectedGridChange: {
    fontSize: 13,
    color: '#007AFF',
  },
  // 加载
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
    gap: 8,
  },
  loadingText: {
    fontSize: 14,
    color: '#666',
  },
  // 列选择
  columnSection: {
    marginTop: 20,
  },
  columnGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginTop: 12,
    gap: 8,
  },
  columnItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#F2F2F7',
    maxWidth: '48%',
  },
  columnItemActive: {
    backgroundColor: '#E3F2FD',
    borderWidth: 1.5,
    borderColor: '#007AFF',
  },
  columnLabel: {
    fontSize: 13,
    color: '#333',
  },
  columnLabelActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  columnCount: {
    fontSize: 11,
    color: '#999',
    marginLeft: 6,
  },
  columnCheck: {
    marginLeft: 4,
  },
  codeCountBox: {
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#FFF8E1',
    borderRadius: 8,
  },
  codeCountText: {
    fontSize: 14,
    color: '#666',
  },
  codeCountNum: {
    fontWeight: '700',
    color: '#F57C00',
  },
  nextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#007AFF',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 24,
    gap: 6,
  },
  nextBtnDisabled: {
    backgroundColor: '#B0C4DE',
  },
  nextBtnText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
