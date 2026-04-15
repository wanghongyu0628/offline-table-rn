// 步骤指示器 — 4 步向导
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

const STEPS = ['选择数据', '选择图片', '扫描中', '结果'];

interface Props {
  currentStep: number; // 0-based
}

export const StepIndicator: React.FC<Props> = ({ currentStep }) => {
  return (
    <View style={s.container}>
      {STEPS.map((label, i) => {
        const isActive = i === currentStep;
        const isDone = i < currentStep;
        return (
          <React.Fragment key={i}>
            {i > 0 && (
              <View
                style={[s.line, isDone ? s.lineDone : null]}
              />
            )}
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
                ]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </View>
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
