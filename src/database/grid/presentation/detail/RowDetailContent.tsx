// 单行详情内容 - 对应 AppFlowy 的 MobileRowDetailPageContent
// 含：封面图 + 主字段标题 + 属性列表 + 隐藏字段切换 + 新建属性
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Dimensions, Image, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useGridStore } from '@/store/useGridStore';
import { Field, FieldVisibility, isFieldVisible } from '@/types/database';
import { PropertyRow } from './PropertyRow';

const SCREEN_WIDTH = Dimensions.get('window').width;

interface Props {
  rowId: string;
}

export const RowDetailContent: React.FC<Props> = ({ rowId }) => {
  const fields = useGridStore((s) => s.fields);
  const rows = useGridStore((s) => s.rows);
  const updateCell = useGridStore((s) => s.updateCell);
  const createField = useGridStore((s) => s.createField);
  const removeCover = useGridStore((s) => s.removeCover);

  const [showHidden, setShowHidden] = useState(false);
  const [showNewField, setShowNewField] = useState(false);
  const [newFieldName, setNewFieldName] = useState('');
  const [showCoverMenu, setShowCoverMenu] = useState(false);

  const row = rows.find((r) => r.id === rowId);
  if (!row) {
    return (
      <View className="flex-1 items-center justify-center" style={{ width: SCREEN_WIDTH }}>
        <Text className="text-[#999]">行不存在</Text>
      </View>
    );
  }

  // 主字段
  const primaryField = fields.find((f) => f.isPrimary);
  // 可见的非主字段
  const visibleFields = fields.filter(
    (f) => !f.isPrimary && isFieldVisible(f.visibility)
  );
  // 隐藏的非主字段
  const hiddenFields = fields.filter(
    (f) => !f.isPrimary && !isFieldVisible(f.visibility)
  );

  const primaryValue = primaryField
    ? row.cells.get(primaryField.id)?.value ?? ''
    : '';

  const handleCreateField = () => {
    if (!newFieldName.trim()) return;
    createField(newFieldName.trim(), 0);
    setNewFieldName('');
    setShowNewField(false);
  };

  const handleRemoveCover = () => {
    removeCover(rowId);
    setShowCoverMenu(false);
  };

  const isFileCover = row.cover?.coverType === 'file';

  return (
    <ScrollView
      className="flex-1 bg-white"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingBottom: 120 }}
      style={{ width: SCREEN_WIDTH }}
    >
      {/* 封面图 - 对应 AppFlowy 200px cover */}
      {row.cover && row.cover.data && (
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={() => setShowCoverMenu(true)}
          className="w-full overflow-hidden"
          style={{ height: 200 }}
        >
          {isFileCover ? (
            <Image
              source={{ uri: row.cover.data }}
              className="w-full h-full"
              resizeMode="cover"
              defaultSource={undefined}
            />
          ) : (
            <View className="w-full h-full" style={{ backgroundColor: row.cover.data }} />
          )}
        </TouchableOpacity>
      )}

      {/* 主字段 - 大号可编辑标题 */}
      {primaryField && (
        <View className="px-4 pt-4 pb-2">
          <TextInput
            className="text-[23px] font-medium text-[#333]"
            value={typeof primaryValue === 'string' ? primaryValue : String(primaryValue ?? '')}
            onChangeText={(text) => updateCell(rowId, primaryField.id, text)}
            placeholder="无标题"
            placeholderTextColor="#c0c0c0"
            multiline
          />
        </View>
      )}

      {/* 分隔线 */}
      <View className="h-[1px] bg-[#e0e0e0] mx-4 mb-1" />

      {/* 可见属性列表 */}
      {visibleFields.map((field) => {
        const cellValue = row.cells.get(field.id)?.value;
        return (
          <PropertyRow
            key={field.id}
            field={field}
            value={cellValue}
            onUpdate={(value) => updateCell(rowId, field.id, value)}
          />
        );
      })}

      {/* 显示/隐藏已隐藏字段 */}
      {hiddenFields.length > 0 && (
        <TouchableOpacity
          className="px-4 py-3"
          onPress={() => setShowHidden(!showHidden)}
        >
          <Text className="text-[14px] text-[#007AFF]">
            {showHidden
              ? '隐藏已隐藏的属性'
              : `显示 ${hiddenFields.length} 个已隐藏属性`}
          </Text>
        </TouchableOpacity>
      )}

      {/* 隐藏属性列表（条件显示） */}
      {showHidden &&
        hiddenFields.map((field) => {
          const cellValue = row.cells.get(field.id)?.value;
          return (
            <PropertyRow
              key={field.id}
              field={field}
              value={cellValue}
              onUpdate={(value) => updateCell(rowId, field.id, value)}
            />
          );
        })}

      {/* 新建属性 */}
      {!showNewField ? (
        <TouchableOpacity
          className="flex-row items-center px-4 py-4 gap-2"
          onPress={() => setShowNewField(true)}
        >
          <Ionicons name="add" size={20} color="#007AFF" />
          <Text className="text-[15px] text-[#007AFF]">新建属性</Text>
        </TouchableOpacity>
      ) : (
        <View className="px-4 py-3 border-t border-[#e0e0e0]">
          <TextInput
            className="border border-[#e0e0e0] rounded-lg px-3 py-2.5 text-[15px] mb-2"
            value={newFieldName}
            onChangeText={setNewFieldName}
            placeholder="属性名称"
            autoFocus
            returnKeyType="done"
            onSubmitEditing={handleCreateField}
          />
          <View className="flex-row gap-2">
            <TouchableOpacity
              className="px-4 py-2 rounded-lg bg-[#f5f5f5]"
              onPress={() => {
                setShowNewField(false);
                setNewFieldName('');
              }}
            >
              <Text className="text-[14px] text-[#666]">取消</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="px-4 py-2 rounded-lg bg-[#007AFF]"
              onPress={handleCreateField}
            >
              <Text className="text-[14px] text-white font-medium">创建</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* 封面操作菜单 - 对应 AppFlowy 点击封面弹出的删除选项 */}
      <Modal visible={showCoverMenu} transparent animationType="fade" onRequestClose={() => setShowCoverMenu(false)}>
        <TouchableOpacity
          className="flex-1 bg-black/30 justify-end"
          activeOpacity={1}
          onPress={() => setShowCoverMenu(false)}
        >
          <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4">
            <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />
            <Text className="text-[17px] font-semibold text-[#333] mb-4">封面操作</Text>
            <TouchableOpacity
              className="flex-row items-center justify-center py-3 rounded-xl bg-[#FFF0F0] gap-2"
              onPress={handleRemoveCover}
            >
              <Ionicons name="trash-outline" size={20} color="#FF3B30" />
              <Text className="text-[15px] text-[#FF3B30] font-medium">删除封面</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>
    </ScrollView>
  );
};
