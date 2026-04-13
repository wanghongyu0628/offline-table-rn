// 编辑属性全屏页面 - 对应 AppFlowy 的 MobileEditPropertyScreen
// 路由参数: fieldId
import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NewPropertyEditor, PropertySaveData } from '@/database/grid/presentation/detail/NewPropertyEditor';
import { FieldType } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';

export default function EditPropertyScreen() {
  const { fieldId } = useLocalSearchParams<{ fieldId: string }>();
  const fields = useGridStore((s) => s.fields);
  const updateField = useGridStore((s) => s.updateField);
  const field = fields.find((f) => f.id === fieldId);

  if (!field) {
    // 字段不存在，返回
    router.back();
    return null;
  }

  const handleSave = (data: PropertySaveData) => {
    updateField(field.id, {
      name: data.name,
      type: data.type,
      numberFormat: data.numberFormat,
      dateFormat: data.dateFormat,
      timeFormat: data.timeFormat,
      includeTime: data.includeTime,
      options: data.options,
    });
    router.back();
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <NewPropertyEditor
        initialType={field.type}
        existingField={field}
        onSave={handleSave}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}
