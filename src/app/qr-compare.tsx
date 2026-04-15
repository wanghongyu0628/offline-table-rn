// 二维码对比工具 — 独立页面
// 流程: 选择数据库 → 选择编码列 → 选择图片 → 扫描对比 → 结果展示
import React, { useState, useCallback, useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { TouchableOpacity, Text } from 'react-native';
import { StepIndicator } from '@/components/qr-compare/StepIndicator';
import { ExcelStep } from '@/components/qr-compare/ExcelStep';
import { ImageStep } from '@/components/qr-compare/ImageStep';
import { ProcessingStep, ImageProgress } from '@/components/qr-compare/ProcessingStep';
import { ResultStep } from '@/components/qr-compare/ResultStep';
import { runCompare, CompareReport } from '@/services/qrCompareService';

type Step = 'database' | 'images' | 'processing' | 'results';

export default function QrCompareScreen() {
  const [step, setStep] = useState<Step>('database');
  const [report, setReport] = useState<CompareReport | null>(null);

  // 选中的数据库和字段
  const gridIdRef = useRef('');
  const fieldIdRef = useRef('');

  // 进度状态
  const [progress, setProgress] = useState(0);
  const [progressMsg, setProgressMsg] = useState('');
  const [imageProgresses, setImageProgresses] = useState<ImageProgress[]>([]);

  const stepIndex = (s: Step) =>
    ['database', 'images', 'processing', 'results'].indexOf(s);

  // 数据库 + 列选择完成
  const handleDatabaseNext = useCallback(
    (gridId: string, fieldId: string, _codeCount: number) => {
      gridIdRef.current = gridId;
      fieldIdRef.current = fieldId;
      setStep('images');
    },
    [],
  );

  // 图片选择完成，开始扫描
  const handleStartCompare = useCallback(async (imageUris: string[]) => {
    setStep('processing');
    setProgress(0);
    setProgressMsg('准备扫描...');
    setImageProgresses(
      imageUris.map((uri) => ({
        uri,
        status: 'pending' as const,
        qrCount: 0,
        matched: 0,
        unmatched: 0,
      })),
    );

    try {
      const result = await runCompare(
        gridIdRef.current,
        fieldIdRef.current,
        imageUris,
        (percent, msg) => {
          setProgress(percent);
          setProgressMsg(msg);

          if (msg.includes('扫描图片')) {
            const match = msg.match(/(\d+)\/(\d+)/);
            if (match) {
              const current = parseInt(match[1], 10) - 1;
              setImageProgresses((prev) =>
                prev.map((p, i) => {
                  if (i < current) return { ...p, status: 'done' as const };
                  if (i === current) return { ...p, status: 'scanning' as const };
                  return p;
                }),
              );
            }
          }
        },
      );

      setImageProgresses((prev) =>
        prev.map((p) =>
          p.status === 'scanning' ? { ...p, status: 'done' as const } : p,
        ),
      );

      setReport(result);
      setStep('results');
    } catch {
      setStep('images');
    }
  }, []);

  const handleBackToHome = useCallback(() => {
    router.back();
  }, []);

  return (
    <SafeAreaView style={s.container}>
      <View style={s.header}>
        <TouchableOpacity onPress={handleBackToHome} activeOpacity={0.7}>
          <Ionicons name="arrow-back" size={24} color="#333" />
        </TouchableOpacity>
        <Text style={s.headerTitle}>二维码对比</Text>
        <View style={s.headerRight} />
      </View>

      <StepIndicator
        currentStep={stepIndex(step)}
        onStepPress={(i) => {
          if (i === 0) setStep('database');
          else if (i === 1) setStep('images');
        }}
      />

      {step === 'database' && <ExcelStep onNext={handleDatabaseNext} />}
      {step === 'images' && (
        <ImageStep
          onStart={handleStartCompare}
          onBack={() => setStep('database')}
        />
      )}
      {step === 'processing' && (
        <ProcessingStep
          percent={progress}
          message={progressMsg}
          imageProgresses={imageProgresses}
        />
      )}
      {step === 'results' && report && (
        <ResultStep
          report={report}
          dbCodeSet={report.dbCodeSet ?? new Set()}
          onBack={handleBackToHome}
          onReselectImages={() => setStep('images')}
          onReportUpdate={(newReport) => setReport(newReport)}
        />
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: '#E0E0E0',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#333',
  },
  headerRight: {
    width: 24,
  },
});
