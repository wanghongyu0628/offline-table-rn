// 新建属性全屏页面 - 对应 AppFlowy 的 MobileNewPropertyScreen
// 路由参数: fieldTypeId (FieldType enum value)
import React from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NewPropertyEditor } from '@/database/grid/presentation/detail/NewPropertyEditor';
import { FieldType } from '@/types/database';
import { useGridStore } from '@/store/useGridStore';

export default function NewPropertyScreen() {
  const { fieldTypeId } = useLocalSearchParams<{ fieldTypeId: string }>();
  const initialType = fieldTypeId ? (Number(fieldTypeId) as FieldType) : FieldType.RichText;
  const createField = useGridStore((s) => s.createField);

  return (
    <SafeAreaView className="flex-1 bg-white">
      <NewPropertyEditor
        initialType={initialType}
        onSave={(name, type) => {
          createField(name, type);
          router.back();
        }}
        onCancel={() => router.back()}
      />
    </SafeAreaView>
  );
}
