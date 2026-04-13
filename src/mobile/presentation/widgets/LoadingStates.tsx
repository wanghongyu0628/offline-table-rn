// 加载和错误状态组件 - 对应 AppFlowy 的 FlowyMobileStateContainer
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface LoadingStateProps {
  size?: 'small' | 'large';
  color?: string;
  message?: string;
}

export const LoadingState: React.FC<LoadingStateProps> = ({
  size = 'large',
  color = '#007AFF',
  message,
}) => {
  return (
    <View style={styles.container}>
      <ActivityIndicator size={size} color={color} />
      {message && <Text style={styles.message}>{message}</Text>}
    </View>
  );
};

interface ErrorStateProps {
  emoji?: string;
  title: string;
  description?: string;
  errorMsg?: string;
  onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  emoji = '😔',
  title,
  description,
  errorMsg,
  onRetry,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={styles.errorTitle}>{title}</Text>
      {description && (
        <Text style={styles.errorDescription}>{description}</Text>
      )}
      {errorMsg && <Text style={styles.errorMessage}>{errorMsg}</Text>}
      {onRetry && (
        <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
          <Ionicons name="refresh-outline" size={20} color="#007AFF" />
          <Text style={styles.retryButtonText}>重试</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

interface EmptyStateProps {
  emoji?: string;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  emoji = '📋',
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <View style={styles.container}>
      <Text style={styles.emoji}>{emoji}</Text>
      <Text style={styles.emptyTitle}>{title}</Text>
      {description && (
        <Text style={styles.emptyDescription}>{description}</Text>
      )}
      {actionLabel && onAction && (
        <TouchableOpacity style={styles.actionButton} onPress={onAction}>
          <Text style={styles.actionButtonText}>{actionLabel}</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

// 数据库专用的空状态
export const DatabaseEmptyState: React.FC<{
  onCreateRow?: () => void;
}> = ({ onCreateRow }) => {
  return (
    <EmptyState
      emoji="📊"
      title="还没有数据"
      description="创建第一行开始使用表格"
      actionLabel="新建行"
      onAction={onCreateRow}
    />
  );
};

// 数据库专用的加载状态
export const DatabaseLoadingState: React.FC = () => {
  return <LoadingState message="正在加载..." />;
};

// 数据库专用的错误状态
export const DatabaseErrorState: React.FC<{
  error?: string;
  onRetry?: () => void;
}> = ({ error, onRetry }) => {
  return (
    <ErrorState
      emoji="😔"
      title="抱歉，出错了"
      description="加载数据时遇到问题"
      errorMsg={error}
      onRetry={onRetry}
    />
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    backgroundColor: '#fff',
  },
  message: {
    marginTop: 16,
    fontSize: 15,
    color: '#666',
  },
  emoji: {
    fontSize: 64,
    marginBottom: 16,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  errorDescription: {
    fontSize: 15,
    color: '#666',
    marginBottom: 16,
    textAlign: 'center',
  },
  errorMessage: {
    fontSize: 13,
    color: '#999',
    marginBottom: 24,
    textAlign: 'center',
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#f5f5f5',
    borderRadius: 8,
    gap: 8,
  },
  retryButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#007AFF',
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: '600',
    color: '#333',
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyDescription: {
    fontSize: 15,
    color: '#666',
    marginBottom: 24,
    textAlign: 'center',
  },
  actionButton: {
    paddingHorizontal: 24,
    paddingVertical: 12,
    backgroundColor: '#007AFF',
    borderRadius: 8,
  },
  actionButtonText: {
    fontSize: 15,
    fontWeight: '500',
    color: '#fff',
  },
});
