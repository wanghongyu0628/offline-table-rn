// 新建属性全屏页面 - 对应 AppFlowy 的 MobileNewPropertyScreen
// 路由参数: fieldTypeId, referenceFieldId?, insertDirection?
import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NewPropertyEditor, PropertySaveData } from '@/database/grid/presentation/detail/NewPropertyEditor';
import { FieldType } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';

export default function NewPropertyScreen() {
  const { fieldTypeId, referenceFieldId, insertDirection } = useLocalSearchParams<{
    fieldTypeId: string;
    referenceFieldId?: string;
    insertDirection?: string;
  }>();
  const initialType = fieldTypeId ? (Number(fieldTypeId) as FieldType) : FieldType.RichText;
  const createField = useGridStore((s) => s.createField);
  const reorderField = useGridStore((s) => s.reorderField);

  const handleSave = (data: PropertySaveData) => {
    const fields = useGridStore.getState().fields;
    createField(data.name, data.type, {
      numberFormat: data.numberFormat,
      dateFormat: data.dateFormat,
      timeFormat: data.timeFormat,
      includeTime: data.includeTime,
      options: data.options,
    });

    // 插入到指定位置
    if (referenceFieldId && insertDirection) {
      const currentIndex = fields.findIndex((f) => f.id === referenceFieldId);
      if (currentIndex >= 0) {
        const targetIndex = insertDirection === 'left' ? currentIndex : currentIndex + 1;
        const fromIndex = fields.length; // createField 追加到末尾
        setTimeout(() => reorderField(fromIndex, targetIndex), 100);
      }
    }

    router.back();
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <NewPropertyEditor
        initialType={initialType}
        onSave={handleSave}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}
