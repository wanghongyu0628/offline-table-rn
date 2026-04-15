// 步骤指示器 — 4 步向导，已完成步骤可点击回退
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';

const STEPS = ['选择数据', '选择图片', '扫描中', '结果'];

interface Props {
  currentStep: number; // 0-based
  /** 点击已完成步骤时的回调，index 0-1 可回退（数据库/图片） */
  onStepPress?: (index: number) => void;
}

export const StepIndicator: React.FC<Props> = ({ currentStep, onStepPress }) => {
  // 可回退的步骤：已完成且非"扫描中"（index 2 不可回退，因为需要重新触发扫描）
  const canGoBack = (i: number) => i < currentStep && i <= 1;

  return (
    <View style={s.container}>
      {STEPS.map((label, i) => {
        const isActive = i === currentStep;
        const isDone = i < currentStep;
        const pressable = canGoBack(i) && !!onStepPress;

        const content = (
          <View style={s.step}>
            <View
              style={[
                s.circle,
                isActive ? s.circleActive : null,
                isDone ? s.circleDone : null,
              ]}
            >
              <Text
                style={[
                  s.circleText,
                  isActive || isDone ? s.circleTextActive : null,
                ]}
              >
                {isDone ? '✓' : `${i + 1}`}
              </Text>
            </View>
            <Text
              style={[
                s.label,
                isActive ? s.labelActive : null,
                isDone ? s.labelDone : null,
                pressable ? s.labelPressable : null,
              ]}
              numberOfLines={1}
            >
              {label}
            </Text>
          </View>
        );

        return (
          <React.Fragment key={i}>
            {i > 0 && (
              <View style={[s.line, isDone ? s.lineDone : null]} />
            )}
            {pressable ? (
              <TouchableOpacity onPress={() => onStepPress(i)} activeOpacity={0.6}>
                {content}
              </TouchableOpacity>
            ) : (
              content
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
};

const s = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  step: {
    alignItems: 'center',
    width: 64,
  },
  circle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#E0E0E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActive: {
    backgroundColor: '#007AFF',
  },
  circleDone: {
    backgroundColor: '#34C759',
  },
  circleText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#999',
  },
  circleTextActive: {
    color: '#fff',
  },
  label: {
    fontSize: 10,
    color: '#999',
    marginTop: 4,
    textAlign: 'center',
  },
  labelActive: {
    color: '#007AFF',
    fontWeight: '600',
  },
  labelDone: {
    color: '#34C759',
  },
  labelPressable: {
    textDecorationLine: 'underline',
  },
  line: {
    flex: 1,
    height: 2,
    backgroundColor: '#E0E0E0',
    marginTop: 13,
  },
  lineDone: {
    backgroundColor: '#34C759',
  },
});
