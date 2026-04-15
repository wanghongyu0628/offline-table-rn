import "@/global.css";
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Updates from 'expo-updates';
import { useEffect } from 'react';
import { Alert, Platform } from 'react-native';

function useAutoUpdate() {
  useEffect(() => {
    if (__DEV__ || Platform.OS === 'web') return;

    const checkUpdate = async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          const result = await Updates.fetchUpdateAsync();
          if (result.isNew) {
            Alert.alert(
              '更新可用',
              '发现新版本，建议立即更新以获得更好的体验。',
              [
                { text: '稍后', style: 'cancel' },
                {
                  text: '立即更新',
                  onPress: () => Updates.reloadAsync(),
                },
              ]
            );
          }
        }
      } catch {
        // 静默失败，不影响正常使用
      }
    };

    checkUpdate();
  }, []);
}

export default function RootLayout() {
  useAutoUpdate();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="grid/[id]" />
        <Stack.Screen name="trash" />
        <Stack.Screen name="qr-compare" />
      </Stack>
    </GestureHandlerRootView>
  );
}
