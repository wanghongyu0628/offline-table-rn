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
    // createField 内部会生成 field_${Date.now()}，这里用同样的规则预估 ID
    const newFieldId = `field_${Date.now()}`;
    createField(data.name, data.type, {
      numberFormat: data.numberFormat,
      dateFormat: data.dateFormat,
      timeFormat: data.timeFormat,
      includeTime: data.includeTime,
      options: data.options,
    });

    // 插入到指定位置（按 ID 定位）
    if (referenceFieldId && insertDirection) {
      const refIndex = fields.findIndex((f) => f.id === referenceFieldId);
      if (refIndex >= 0) {
        // 插到 referenceField 左边：目标就是 referenceField
        // 插到 referenceField 右边：目标是 referenceField 的下一个字段
        if (insertDirection === 'left') {
          setTimeout(() => reorderField(newFieldId, referenceFieldId), 100);
        } else {
          const nextField = fields[refIndex + 1];
          if (nextField) {
            setTimeout(() => reorderField(newFieldId, nextField.id), 100);
          }
        }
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
