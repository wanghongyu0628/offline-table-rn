import "@/global.css";
import { Stack } from 'expo-router';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { Alert, Platform, View, Text, TouchableOpacity } from 'react-native';
import { checkApkUpdate, downloadApk, installApk } from '@/services/apkUpdateService';

function useAutoUpdate() {
  useEffect(() => {
    console.log('[Update] __DEV__:', __DEV__, 'platform:', Platform.OS);
    if (__DEV__ || Platform.OS === 'web') return;

    const check = async () => {
      // 1. 优先检查 APK 更新（从远程 JSON 拉取）
      const apkInfo = await checkApkUpdate();
      console.log('[Update] APK 检查:', JSON.stringify(apkInfo));
      if (apkInfo.hasUpdate) {
        showApkUpdateDialog(apkInfo.url, apkInfo.note);
        return;
      }

      // 2. 无 APK 更新时走 OTA（JS 热更新）
      try {
        console.log('[Update] 开始 OTA 检查, channel:', Updates.channel, 'runtime:', Updates.runtimeVersion);
        const update = await Updates.checkForUpdateAsync();
        console.log('[Update] OTA 结果:', JSON.stringify(update));
        if (update.isAvailable) {
          const result = await Updates.fetchUpdateAsync();
          console.log('[Update] 下载结果:', JSON.stringify({ isNew: result.isNew }));
          if (result.isNew) {
            Alert.alert(
              '更新可用',
              '发现新版本，建议立即更新以获得更好的体验。',
              [
                { text: '稍后', style: 'cancel' },
                { text: '立即更新', onPress: () => Updates.reloadAsync() },
              ]
            );
          }
        }
      } catch (e) {
        console.warn('[Update] OTA 失败:', e);
      }
    };

    check();
  }, []);
}

/** 弹出 APK 更新对话框 → 下载 → 安装 */
const showApkUpdateDialog = (url: string, note: string) => {
  Alert.alert(
    '发现新版本',
    note || '有新的版本可供下载安装。',
    [
      { text: '稍后', style: 'cancel' },
      {
        text: '立即更新',
        onPress: () => downloadAndInstall(url),
      },
    ]
  );
};

const downloadAndInstall = async (url: string) => {
  try {
    const fileUri = await downloadApk(url);
    await installApk(fileUri);
  } catch (e) {
    console.warn('[APK Update] 下载/安装失败:', e);
    Alert.alert('更新失败', '下载或安装过程中出错，请稍后重试。');
  }
};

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
