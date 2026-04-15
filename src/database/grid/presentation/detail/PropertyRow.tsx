// 属性行组件 - 对应 AppFlowy 的 _PropertyCell
// 文本类型：TextInput 始终挂载 + pointerEvents 控制交互
// 其他类型：Select/Date/Media 用 Modal，Checkbox 直接切换
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Modal,
  Image,
  Linking,
  Alert,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  ToastAndroid,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { File as FsFile } from 'expo-file-system';
import { Field, FieldType, MediaFile, SelectOption } from '@/types/database';
import { getFieldIcon, getFieldColor } from '../widgets/cell/fieldIcon';
import { useGridStore } from '@/store/useGridStore';
import { ensureMediaDir } from '@/services/storageService';
import { scanImageForQrCode } from '@/services/qrScanService';
import * as Clipboard from 'expo-clipboard';
import * as Sharing from 'expo-sharing';

interface Props {
  rowId: string;
  field: Field;
  value: any;
  /** Zustand store 的 updateCell 函数，签名 (rowId, fieldId, value) => void */
  onUpdate: (rowId: string, fieldId: string, value: any) => void;
}

// --- 模块级 CellContainer，避免每次渲染创建新组件类型导致子树卸载+重挂载 ---
const CellContainer = ({ children, onPress, showChevron = false }: {
  children: React.ReactNode;
  onPress: () => void;
  showChevron?: boolean;
}) => (
  <TouchableOpacity
    className="min-h-[48px] flex-row items-center rounded-[14px] border border-[#E5E5E5] px-3 py-2.5 bg-white"
    onPress={onPress}
    activeOpacity={0.7}
  >
    <View className="flex-1">{children}</View>
    {showChevron && (
      <Ionicons name="chevron-down" size={16} color="#BDBDBD" />
    )}
  </TouchableOpacity>
);

// --- 主组件 ---
export const PropertyRow = React.memo(({ rowId, field, value, onUpdate }: Props) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editingValue, setEditingValue] = useState('');
  const [showSelectEditor, setShowSelectEditor] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showMediaEditor, setShowMediaEditor] = useState(false);
  const [showQrEditor, setShowQrEditor] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const textInputRef = useRef<TextInput>(null);

  const iconColor = getFieldColor(field.type);

  const handleValuePress = useCallback(() => {
    if (field.type === FieldType.Checkbox) {
      const checked = value === true || value === 'true';
      onUpdate(rowId, field.id, !checked);
    } else if (
      field.type === FieldType.SingleSelect ||
      field.type === FieldType.MultiSelect
    ) {
      setShowSelectEditor(true);
    } else if (field.type === FieldType.DateTime) {
      setShowDatePicker(true);
    } else if (field.type === FieldType.Media) {
      setShowMediaEditor(true);
    } else if (field.type === FieldType.QRCode) {
      setShowQrEditor(true);
    } else if (field.type === FieldType.URL && value) {
      const url = String(value);
      if (url.startsWith('http')) {
        Linking.openURL(url).catch(() => {});
      } else {
        setEditingValue(url);
        setIsEditing(true);
      }
    }
    // 文本类型由 TextInput onFocus 驱动，不走 handleValuePress
  }, [rowId, field.type, field.id, value, onUpdate]);

  const renderValue = () => {
    // Checkbox
    if (field.type === FieldType.Checkbox) {
      const checked = value === true || value === 'true';
      return (
        <CellContainer onPress={handleValuePress}>
          <TouchableOpacity onPress={() => onUpdate(rowId, field.id, !checked)}>
            <Ionicons
              name={checked ? 'checkbox' : 'square-outline'}
              size={22}
              color={checked ? '#007AFF' : '#999'}
            />
          </TouchableOpacity>
        </CellContainer>
      );
    }

    // Select
    if (field.type === FieldType.SingleSelect || field.type === FieldType.MultiSelect) {
      const options = Array.isArray(value) ? value : [];
      return (
        <CellContainer onPress={handleValuePress} showChevron>
          {options.length === 0 ? (
            <Text className="text-[15px] text-[#BDBDBD]">选择选项</Text>
          ) : (
            <View className="flex-row flex-wrap gap-1">
              {options.map((opt: any) => (
                <View key={opt.id} className="px-2.5 py-1 rounded-md"
                  style={{ backgroundColor: opt.color || '#E0E0E0' }}>
                  <Text className="text-[14px] text-[#333]">{opt.name}</Text>
                </View>
              ))}
            </View>
          )}
        </CellContainer>
      );
    }

    // DateTime
    if (field.type === FieldType.DateTime) {
      return (
        <CellContainer onPress={handleValuePress}>
          {value ? (
            <Text className="text-[15px] text-[#333]">{formatDate(value)}</Text>
          ) : (
            <Text className="text-[15px] text-[#BDBDBD]">选择日期</Text>
          )}
        </CellContainer>
      );
    }

    // Media - 对应 AppFlowy GridMediaCellSkin
    if (field.type === FieldType.Media) {
      const files: any[] = Array.isArray(value) ? value : [];
      return (
        <>
          <CellContainer onPress={handleValuePress} showChevron={files.length === 0}>
            {files.length === 0 ? (
              <Text className="text-[15px] text-[#BDBDBD]">添加媒体</Text>
            ) : (
              <View className="flex-row flex-wrap gap-1.5">
                {files.map((file: any, index: number) => (
                  <TouchableOpacity key={file.id || index} activeOpacity={0.7} onPress={() => file.type === 'image' && setPreviewUrl(file.url)}>
                    <View className="w-[28px] h-[28px] rounded-md overflow-hidden bg-[#f0f0f0] items-center justify-center">
                      {file.type === 'image' ? (
                        <Image source={{ uri: file.url }} className="w-full h-full" resizeMode="cover" />
                      ) : (
                        <Ionicons name="document-outline" size={16} color="#999" />
                      )}
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </CellContainer>
          {/* 全屏图片预览 + 下载 */}
          <Modal visible={!!previewUrl} transparent animationType="fade" onRequestClose={() => setPreviewUrl(null)}>
            <View className="flex-1 bg-black justify-center items-center">
              <View className="absolute top-[50px] right-4 z-10 flex-row gap-3">
                <TouchableOpacity className="w-11 h-11 items-center justify-center" onPress={async () => {
                  if (!previewUrl) return;
                  try {
                    const isAvailable = await Sharing.isAvailableAsync();
                    if (isAvailable) await Sharing.shareAsync(previewUrl, { mimeType: 'image/jpeg', dialogTitle: '保存图片' });
                  } catch (e) { console.warn('保存失败:', e); }
                }}>
                  <Ionicons name="download-outline" size={24} color="#fff" />
                </TouchableOpacity>
                <TouchableOpacity className="w-11 h-11 items-center justify-center" onPress={() => setPreviewUrl(null)}>
                  <Ionicons name="close" size={28} color="#fff" />
                </TouchableOpacity>
              </View>
              {previewUrl && (
                <Image source={{ uri: previewUrl }} className="w-full h-full" resizeMode="contain" />
              )}
            </View>
          </Modal>
        </>
      );
    }

    // QRCode - 二维码类型，存储解码文本，点击可打开 URL 或编辑
    if (field.type === FieldType.QRCode) {
      return (
        <CellContainer onPress={handleValuePress} showChevron={!value}>
          {value ? (
            <Text
              className={`text-[15px] numberOfLines={1}`}
              style={{ color: /^https?:\/\//i.test(String(value)) ? '#007AFF' : '#333' }}
              numberOfLines={2}
            >
              {String(value)}
            </Text>
          ) : (
            <Text className="text-[15px] text-[#BDBDBD]">扫描二维码</Text>
          )}
        </CellContainer>
      );
    }

    // URL - 对应 AppFlowy URLCell
    if (field.type === FieldType.URL) {
      return (
        <CellContainer onPress={handleValuePress}>
          {value ? (
            <Text className="text-[15px] text-[#007AFF]" numberOfLines={1}>{String(value)}</Text>
          ) : (
            <Text className="text-[15px] text-[#BDBDBD]">输入链接</Text>
          )}
        </CellContainer>
      );
    }

    // 通用文本 — 对应 AppFlowy: 始终渲染 TextField，onFocus/onBlur 驱动编辑态
    // 无条件渲染切换，无 pointerEvents hack，无 useEffect focus
    const displayText = value ? String(value) : '';
    return (
      <View
        className={`min-h-[48px] flex-row items-center rounded-[14px] border px-3 py-2.5 bg-white ${isEditing ? 'border-[#007AFF]' : 'border-[#E5E5E5]'}`}
      >
        <TextInput
          ref={textInputRef}
          className="flex-1 text-[15px] text-[#333] p-0"
          value={isEditing ? editingValue : (displayText || '')}
          onChangeText={setEditingValue}
          onFocus={() => {
            if (!isEditing) {
              setEditingValue(displayText);
              setIsEditing(true);
            }
          }}
          onBlur={() => {
            if (isEditing) {
              onUpdate(rowId, field.id, editingValue);
              setIsEditing(false);
            }
          }}
          returnKeyType="done"
          style={{ padding: 0 }}
          placeholder="空"
          placeholderTextColor="#BDBDBD"
        />
      </View>
    );
  };

  return (
    <>
      <View className="px-4 mb-[22px]">
        <View className="flex-row items-center mb-1.5">
          <Ionicons name={getFieldIcon(field.type) as any} size={16} color={iconColor} />
          <Text className="ml-1.5 text-[14px] text-[#666] leading-[16px]" numberOfLines={1}>
            {field.name}
          </Text>
        </View>
        {renderValue()}
      </View>

      {/* Select 编辑器 */}
      <Modal visible={showSelectEditor} transparent animationType="slide" onRequestClose={() => setShowSelectEditor(false)}>
        <SelectEditor field={field} value={value} onSave={(v: any) => onUpdate(rowId, field.id, v)} onClose={() => setShowSelectEditor(false)} />
      </Modal>

      {/* Date 编辑器 */}
      <Modal visible={showDatePicker} transparent animationType="slide" onRequestClose={() => setShowDatePicker(false)}>
        <CalendarDatePicker value={value} onSave={(v: string) => onUpdate(rowId, field.id, v)} onClose={() => setShowDatePicker(false)} />
      </Modal>

      {/* Media 编辑器 */}
      <Modal visible={showMediaEditor} transparent animationType="slide" onRequestClose={() => setShowMediaEditor(false)}>
        <MediaEditor value={value} onSave={(v: any) => onUpdate(rowId, field.id, v)} onClose={() => setShowMediaEditor(false)} />
      </Modal>

      {/* QRCode 编辑器 */}
      <Modal visible={showQrEditor} transparent animationType="slide" onRequestClose={() => setShowQrEditor(false)}>
        <QrCodeRowEditor value={String(value || '')} onSave={(v: string) => { onUpdate(rowId, field.id, v); setShowQrEditor(false); }} onClose={() => setShowQrEditor(false)} />
      </Modal>
    </>
  );
});

// --- 格式化日期 ---
function formatDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  } catch { return dateStr; }
}

// ============================================================
// Select 编辑器 - 对应 AppFlowy MobileSelectOptionEditor
// 选项来源：field.options（字段定义）+ 当前选中值
// ============================================================
const OPTION_COLORS = [
  '#FFE0B2', '#C8E6C9', '#BBDEFB', '#F8BBD0',
  '#E1BEE7', '#B2EBF2', '#FFF9C4', '#FFCCBC',
  '#D7CCC8', '#CFD8DC', '#FFCDD2', '#C5CAE9',
];

export const SelectEditor: React.FC<{
  field: Field;
  value: any;
  onSave: (value: any) => void;
  onClose: () => void;
}> = ({ field, value, onSave, onClose }) => {
  const isMulti = field.type === FieldType.MultiSelect;
  const selectedOptions: any[] = Array.isArray(value) ? [...value] : [];
  const [searchText, setSearchText] = useState('');
  const [moreOption, setMoreOption] = useState<any>(null);

  // 选项来源：字段定义的 options + 当前已选（防止孤立）
  // 对应 AppFlowy: _loadAllOptions 从 TypeOptionPB 读取
  const fieldOptions: SelectOption[] = field.options || [];
  const allOptions = (() => {
    const map = new Map<string, any>();
    // 先放字段定义的选项
    for (const opt of fieldOptions) map.set(opt.id, { ...opt });
    // 再补充当前已选但不在字段定义中的选项
    for (const opt of selectedOptions) {
      if (!map.has(opt.id)) map.set(opt.id, { ...opt });
    }
    return Array.from(map.values());
  })();

  const filtered = searchText.trim()
    ? allOptions.filter((o) => o.name.toLowerCase().includes(searchText.toLowerCase()))
    : allOptions;

  const canCreate = searchText.trim() &&
    !allOptions.some((o) => o.name.toLowerCase() === searchText.trim().toLowerCase());

  const toggleOption = (option: any) => {
    const exists = selectedOptions.find((o: any) => o.id === option.id);
    if (isMulti) {
      onSave(exists ? selectedOptions.filter((o: any) => o.id !== option.id) : [...selectedOptions, option]);
    } else {
      onSave(exists ? [] : [option]);
    }
  };

  const createOption = () => {
    const newOpt = {
      id: `opt_${Date.now()}`,
      name: searchText.trim(),
      color: OPTION_COLORS[Math.floor(Math.random() * OPTION_COLORS.length)],
    };
    onSave(isMulti ? [...selectedOptions, newOpt] : [newOpt]);
    setSearchText('');
  };

  const isSelected = (opt: any) => selectedOptions.some((s: any) => s.id === opt.id);

  if (moreOption) {
    return <OptionMoreEditor option={moreOption} onSave={onSave} selectedOptions={selectedOptions} onBack={() => setMoreOption(null)} onClose={onClose} />;
  }

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl" style={{ height: 420 }}>
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mt-2 mb-3" />
        <View className="px-5 pb-3 border-b border-[#e0e0e0]">
          <Text className="text-[17px] font-semibold text-[#333]">{isMulti ? '多选' : '单选'}</Text>
        </View>

        {/* 搜索栏 */}
        <View className="px-5 py-3 border-b border-[#f0f0f0]">
          <View className="flex-row items-center bg-[#f5f5f5] rounded-lg px-3 py-2.5 gap-2">
            <Ionicons name="search" size={18} color="#999" />
            <TextInput
              className="flex-1 text-[15px] text-[#333]"
              value={searchText}
              onChangeText={setSearchText}
              placeholder="搜索或创建选项"
              placeholderTextColor="#BDBDBD"
              autoFocus
              returnKeyType="done"
              onSubmitEditing={canCreate ? createOption : undefined}
            />
          </View>
        </View>

        {/* 选项列表 */}
        <ScrollView className="flex-1 px-5 py-2" keyboardShouldPersistTaps="handled">
          {canCreate && (
            <TouchableOpacity className="flex-row items-center py-3 border-b border-[#f0f0f0]" onPress={createOption}>
              <View className="w-6 h-6 rounded-full border border-[#e0e0e0] items-center justify-center mr-3">
                <Ionicons name="add" size={14} color="#007AFF" />
              </View>
              <Text className="text-[15px] text-[#007AFF]">创建「{searchText.trim()}」</Text>
            </TouchableOpacity>
          )}

          {filtered.map((option) => {
            const selected = isSelected(option);
            return (
              <View key={option.id} className="flex-row items-center py-3 border-b border-[#f0f0f0]">
                <TouchableOpacity className="flex-1 flex-row items-center" onPress={() => toggleOption(option)} activeOpacity={0.7}>
                  <View className="w-6 h-6 rounded-full mr-3 items-center justify-center"
                    style={selected ? { backgroundColor: option.color || '#007AFF' } : { borderWidth: 1.5, borderColor: '#D0D0D0' }}>
                    {selected && <Ionicons name="checkmark" size={14} color="#fff" />}
                  </View>
                  <View className="px-2.5 py-1 rounded-md" style={{ backgroundColor: option.color || '#E0E0E0' }}>
                    <Text className="text-[14px] text-[#333]">{option.name}</Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity className="p-2 ml-1" onPress={() => setMoreOption(option)}>
                  <Ionicons name="ellipsis-horizontal" size={18} color="#999" />
                </TouchableOpacity>
              </View>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
};

// --- 选项更多操作 ---
export const OptionMoreEditor: React.FC<{
  option: any;
  onSave: (value: any) => void;
  selectedOptions: any[];
  onBack: () => void;
  onClose: () => void;
}> = ({ option, onSave, selectedOptions, onBack, onClose }) => {
  const [editName, setEditName] = useState(option.name);
  const [editColor, setEditColor] = useState(option.color);

  const handleRename = () => {
    const updated = selectedOptions.map((o: any) =>
      o.id === option.id ? { ...o, name: editName } : o
    );
    onSave(updated);
    onBack();
  };

  const handleColorChange = (color: string) => {
    setEditColor(color);
    const updated = selectedOptions.map((o: any) =>
      o.id === option.id ? { ...o, color } : o
    );
    onSave(updated);
  };

  const handleDelete = () => {
    onSave(selectedOptions.filter((o: any) => o.id !== option.id));
    onClose();
  };

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onBack} />
      <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4">
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />
        <TouchableOpacity className="flex-row items-center mb-4 gap-1" onPress={onBack}>
          <Ionicons name="chevron-back" size={20} color="#007AFF" />
          <Text className="text-[15px] text-[#007AFF]">返回</Text>
        </TouchableOpacity>
        <Text className="text-[13px] text-[#666] mb-2">名称</Text>
        <TextInput
          className="border border-[#e0e0e0] rounded-lg px-3 py-2.5 text-[15px] mb-4"
          value={editName}
          onChangeText={setEditName}
          onBlur={handleRename}
          returnKeyType="done"
        />
        <Text className="text-[13px] text-[#666] mb-2">颜色</Text>
        <View className="flex-row flex-wrap gap-2.5 mb-6">
          {OPTION_COLORS.map((color) => (
            <TouchableOpacity
              key={color}
              className="w-9 h-9 rounded-full items-center justify-center"
              style={{ backgroundColor: color, borderWidth: editColor === color ? 2 : 0, borderColor: '#333' }}
              onPress={() => handleColorChange(color)}
            >
              {editColor === color && <Ionicons name="checkmark" size={16} color="#333" />}
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          className="flex-row items-center justify-center py-3 rounded-xl bg-[#FFF0F0] gap-2"
          onPress={handleDelete}
        >
          <Ionicons name="trash-outline" size={20} color="#FF3B30" />
          <Text className="text-[15px] text-[#FF3B30] font-medium">删除选项</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// ============================================================
// Media 编辑器 - 对应 AppFlowy MobileFileUploadMenu + MobileMediaCellEditor
// 支持：拍照 + 相册 + 文件系统 + 网络URL + 图片二维码自动识别
// ============================================================

export const MediaEditor: React.FC<{
  value: any;
  onSave: (value: any) => void;
  onClose: () => void;
}> = ({ value, onSave, onClose }) => {
  const files: MediaFile[] = Array.isArray(value) ? value : [];
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // 保存图片到本地（通过系统分享面板）
  const handleDownload = async () => {
    if (!previewUrl) return;
    try {
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        await Sharing.shareAsync(previewUrl, {
          mimeType: 'image/jpeg',
          dialogTitle: '保存图片',
        });
      }
    } catch (e) {
      console.warn('保存失败:', e);
    }
  };

  // 判断是否为图片 URL
  const isImageUrl = (url: string) =>
    /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?.*)?$/i.test(url);

  // 添加文件到列表（本地图片自动压缩 + 持久化到统一媒体目录）
  const addFile = async (url: string, name: string, qrData?: string) => {
    let finalUrl = url;
    const isImage = isImageUrl(url) || /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(name);
    const isLocal = url.startsWith('file://') || url.startsWith('content://');
    // 本地图片 → 压缩到最大 1200px，质量 0.7
    if (isImage && isLocal) {
      try {
        const result = await manipulateAsync(
          url,
          [{ resize: { width: 1200 } }],
          { compress: 0.7, format: SaveFormat.JPEG },
        );
        if (result?.uri) {
          finalUrl = result.uri;
        }
      } catch (e) {
        console.warn('图片压缩失败，使用原图:', e);
      }
    }
    if (!finalUrl) {
      console.warn('addFile: URL 为空，跳过');
      return;
    }
    // 本地文件 → 持久化到统一媒体目录
    if (isLocal) {
      try {
        const dbName = useGridStore.getState().viewName || 'default';
        const mediaDir = ensureMediaDir(dbName);
        const ext = name.split('.').pop() || (isImage ? 'jpg' : 'bin');
        const safeName = `media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
        const destFile = new FsFile(mediaDir, safeName);
        destFile.create({ overwrite: true });
        const srcFile = new FsFile(finalUrl);
        const data = await srcFile.base64();
        destFile.write(data, { encoding: 'base64' });
        finalUrl = destFile.uri;
      } catch (e) {
        console.warn('持久化媒体文件失败，使用临时 URI:', e);
      }
    }
    const newFile: MediaFile = {
      id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      url: finalUrl,
      name,
      type: isImage ? 'image' : 'file',
      ...(qrData ? { qrData } : {}),
    };
    onSave([...files, newFile]);
    return newFile;
  };

  // 添加图片后静默扫描二维码 → 检测到则更新该文件的 qrData + 提示
  const addFileWithQrScan = async (url: string, name: string) => {
    const newFile = await addFile(url, name);
    if (!newFile) return;
    const isImage = isImageUrl(url) || /\.(jpg|jpeg|png|gif|webp|bmp)$/i.test(name);
    if (!isImage) return;

    // 异步扫描，不阻塞 UI
    scanImageForQrCode(newFile.url || url).then((qrData) => {
      if (!qrData) return;
      onSave([...files, { ...newFile, qrData }]);
      // 非阻断提示
      const short = qrData.length > 30 ? qrData.substring(0, 30) + '...' : qrData;
      if (Platform.OS === 'android') {
        ToastAndroid.show(`识别到二维码: ${short}`, ToastAndroid.SHORT);
      } else {
        Alert.alert('识别到二维码', short);
      }
    }).catch(() => {});
  };

  const removeFile = (id: string) => {
    onSave(files.filter((f) => f.id !== id));
  };

  // 拍照
  const handleCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相机权限才能拍照');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['images'],
        quality: 0.8,
      });
      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        await addFileWithQrScan(asset.uri, `拍照_${new Date().toLocaleTimeString()}.jpg`);
      }
    } catch (e) {
      console.warn('Camera error:', e);
    }
  };

  // 从相册选择
  const handleGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('权限不足', '需要相册权限才能选择图片');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        quality: 0.8,
      });
      if (!result.canceled) {
        for (const asset of result.assets) {
          const name = asset.fileName || asset.uri.split('/').pop() || 'image.jpg';
          await addFileWithQrScan(asset.uri, name);
        }
      }
    } catch (e) {
      console.warn('Gallery error:', e);
    }
  };

  // 从文件系统选择
  const handleFilePicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        multiple: true,
      });
      if (!result.canceled && result.assets) {
        for (const asset of result.assets) {
          await addFileWithQrScan(asset.uri, asset.name);
        }
      }
    } catch (e) {
      console.warn('File picker error:', e);
    }
  };

  // 查看二维码内容 → 复制或打开链接
  const handleViewQr = (qrData: string) => {
    const isUrl = /^https?:\/\//i.test(qrData);
    Alert.alert(
      '二维码内容',
      qrData.length > 200 ? qrData.substring(0, 200) + '...' : qrData,
      [
        { text: '复制', onPress: () => Clipboard.setStringAsync(qrData) },
        ...(isUrl ? [{ text: '打开链接', onPress: () => Linking.openURL(qrData).catch(() => {}) }] : []),
        { text: '关闭', style: 'cancel' as const },
      ],
    );
  };

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl" style={{ height: 460 }}>
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mt-2 mb-3" />
        <View className="px-5 pb-3 border-b border-[#e0e0e0] flex-row items-center justify-between">
          <Text className="text-[17px] font-semibold text-[#333]">媒体</Text>
          <TouchableOpacity className="p-1" onPress={onClose}>
            <Ionicons name="close" size={22} color="#999" />
          </TouchableOpacity>
        </View>

        <ScrollView className="flex-1 px-5 py-3" keyboardShouldPersistTaps="handled">
          {/* 上传按钮 — 横排布局，与 QR 编辑器风格一致 */}
          <View className="flex-row gap-2.5 mb-4">
            <TouchableOpacity
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl bg-[#E8F4FD] gap-1.5"
              onPress={handleCamera} activeOpacity={0.7}
            >
              <Ionicons name="camera-outline" size={18} color="#007AFF" />
              <Text className="text-[14px] text-[#007AFF]">拍照</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl bg-[#E8F4FD] gap-1.5"
              onPress={handleGallery} activeOpacity={0.7}
            >
              <Ionicons name="images-outline" size={18} color="#007AFF" />
              <Text className="text-[14px] text-[#007AFF]">相册</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl bg-[#E8F4FD] gap-1.5"
              onPress={handleFilePicker} activeOpacity={0.7}
            >
              <Ionicons name="folder-outline" size={18} color="#007AFF" />
              <Text className="text-[14px] text-[#007AFF]">文件</Text>
            </TouchableOpacity>
          </View>

          {/* 已有文件列表 */}
          {files.length === 0 && (
            <View className="py-6 items-center">
              <Ionicons name="images-outline" size={36} color="#D0D0D0" />
              <Text className="text-[14px] text-[#999] mt-2">暂无媒体文件</Text>
            </View>
          )}
          {files.map((file) => (
            <TouchableOpacity
              key={file.id}
              className="flex-row items-center py-2.5 border-b border-[#f0f0f0]"
              activeOpacity={file.type === 'image' ? 0.7 : 1}
              onPress={file.type === 'image' && file.url ? () => setPreviewUrl(file.url) : undefined}
            >
              <View className="w-[40px] h-[40px] rounded-lg overflow-hidden bg-[#f0f0f0] items-center justify-center mr-3">
                {file.type === 'image' && file.url ? (
                  <Image source={{ uri: file.url }} className="w-full h-full" resizeMode="cover" />
                ) : (
                  <Ionicons name="document-outline" size={20} color="#999" />
                )}
              </View>
              <View className="flex-1 mr-2">
                <Text className="text-[14px] text-[#333]" numberOfLines={1}>{file.name}</Text>
                {file.qrData && (
                  <TouchableOpacity onPress={() => handleViewQr(file.qrData!)} activeOpacity={0.6}>
                    <Text className="text-[12px] text-[#FF9800]" numberOfLines={1}>
                      QR: {file.qrData.length > 40 ? file.qrData.substring(0, 40) + '...' : file.qrData}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
              <TouchableOpacity className="p-2" onPress={() => removeFile(file.id)}>
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* 图片预览 + 下载 */}
      <Modal visible={!!previewUrl} transparent animationType="fade" onRequestClose={() => setPreviewUrl(null)}>
        <View className="flex-1 bg-black justify-center items-center">
          <View className="absolute top-[50px] right-4 z-10 flex-row gap-3">
            <TouchableOpacity className="w-11 h-11 items-center justify-center" onPress={handleDownload}>
              <Ionicons name="download-outline" size={24} color="#fff" />
            </TouchableOpacity>
            <TouchableOpacity className="w-11 h-11 items-center justify-center" onPress={() => setPreviewUrl(null)}>
              <Ionicons name="close" size={28} color="#fff" />
            </TouchableOpacity>
          </View>
          {previewUrl && (
            <Image source={{ uri: previewUrl }} className="w-full h-full" resizeMode="contain" />
          )}
        </View>
      </Modal>
    </View>
  );
};

// ============================================================
// QRCode 行详情编辑器 — 拍照/相册/文件扫描 + 手动编辑
// ============================================================

export const QrCodeRowEditor: React.FC<{
  value: string;
  onSave: (value: string) => void;
  onClose: () => void;
}> = ({ value, onSave, onClose }) => {
  const [text, setText] = useState(value);
  const [scanning, setScanning] = useState(false);

  const isUrl = /^https?:\/\//i.test(text);

  const scanFromImage = async (uri: string) => {
    setScanning(true);
    try {
      const result = await scanImageForQrCode(uri);
      if (result) {
        setText(result);
      } else {
        Alert.alert('提示', '未检测到二维码');
      }
    } catch {
      Alert.alert('错误', '扫描失败');
    } finally {
      setScanning(false);
    }
  };

  const handleCamera = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') { Alert.alert('权限不足', '需要相机权限'); return; }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled && result.assets[0]) await scanFromImage(result.assets[0].uri);
    } catch (e) { console.warn('Camera error:', e); }
  };

  const handleGallery = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') { Alert.alert('权限不足', '需要相册权限'); return; }
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      if (!result.canceled && result.assets[0]) await scanFromImage(result.assets[0].uri);
    } catch (e) { console.warn('Gallery error:', e); }
  };

  const handleFilePicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: 'image/*' });
      if (!result.canceled && result.assets[0]) await scanFromImage(result.assets[0].uri);
    } catch (e) { console.warn('File picker error:', e); }
  };

  return (
    <KeyboardAvoidingView
      className="flex-1 justify-end"
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <TouchableOpacity className="flex-1 absolute top-0 left-0 right-0 bottom-0 bg-black/30" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl" style={{ maxHeight: 420 }}>
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mt-2 mb-3" />
        <View className="px-5 pb-3 border-b border-[#e0e0e0] flex-row items-center justify-between">
          <Text className="text-[17px] font-semibold text-[#333]">二维码</Text>
          <View className="flex-row gap-3">
            <TouchableOpacity className="p-1" onPress={() => onSave(text)}>
              <Text className="text-[16px] text-[#007AFF] font-medium">保存</Text>
            </TouchableOpacity>
            <TouchableOpacity className="p-1" onPress={onClose}>
              <Ionicons name="close" size={22} color="#999" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView className="max-h-[340px] px-5 py-3" keyboardShouldPersistTaps="handled">
          {/* 扫描按钮 */}
          <Text className="text-[13px] text-[#666] mb-2">扫描图片识别二维码</Text>
          <View className="flex-row gap-2.5 mb-4">
            <TouchableOpacity
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl bg-[#E8F4FD] gap-1.5"
              onPress={handleCamera} disabled={scanning} activeOpacity={0.7}
            >
              <Ionicons name="camera-outline" size={18} color="#007AFF" />
              <Text className="text-[14px] text-[#007AFF]">拍照</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl bg-[#E8F4FD] gap-1.5"
              onPress={handleGallery} disabled={scanning} activeOpacity={0.7}
            >
              <Ionicons name="images-outline" size={18} color="#007AFF" />
              <Text className="text-[14px] text-[#007AFF]">相册</Text>
            </TouchableOpacity>
            <TouchableOpacity
              className="flex-1 flex-row items-center justify-center py-3 rounded-xl bg-[#E8F4FD] gap-1.5"
              onPress={handleFilePicker} disabled={scanning} activeOpacity={0.7}
            >
              <Ionicons name="folder-outline" size={18} color="#007AFF" />
              <Text className="text-[14px] text-[#007AFF]">文件</Text>
            </TouchableOpacity>
          </View>

          {scanning && <Text className="text-[13px] text-[#FF9800] mb-2">正在扫描...</Text>}

          {/* 编辑区 */}
          <View className="flex-row items-center justify-between mb-2">
            <Text className="text-[13px] text-[#666]">二维码内容</Text>
            {text ? (
              <View className="flex-row gap-3">
                <TouchableOpacity className="flex-row items-center gap-1" onPress={() => { Clipboard.setStringAsync(text); Alert.alert('已复制'); }}>
                  <Ionicons name="copy-outline" size={13} color="#007AFF" />
                  <Text className="text-[12px] text-[#007AFF]">复制</Text>
                </TouchableOpacity>
                {isUrl && (
                  <TouchableOpacity className="flex-row items-center gap-1" onPress={() => Linking.openURL(text).catch(() => {})}>
                    <Ionicons name="open-outline" size={13} color="#007AFF" />
                    <Text className="text-[12px] text-[#007AFF]">打开</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity className="flex-row items-center gap-1" onPress={() => setText('')}>
                  <Ionicons name="close-circle-outline" size={13} color="#FF3B30" />
                  <Text className="text-[12px] text-[#FF3B30]">清除</Text>
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
          <TextInput
            className="border border-[#e0e0e0] rounded-xl px-3 py-2.5 text-[15px] text-[#333] mb-2"
            style={{ minHeight: 80, textAlignVertical: 'top' }}
            value={text}
            onChangeText={setText}
            placeholder="扫描或手动输入"
            placeholderTextColor="#C7C7CC"
            multiline
          />
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
};

// ============================================================
// Date 编辑器 - 对应 AppFlowy MobileAppFlowyDatePicker
// ============================================================
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

export const CalendarDatePicker: React.FC<{
  value: string;
  onSave: (value: string) => void;
  onClose: () => void;
}> = ({ value, onSave, onClose }) => {
  const today = new Date();
  const initialDate = value ? new Date(value) : today;
  const [viewYear, setViewYear] = useState(initialDate.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialDate.getMonth());
  const [selectedDate, setSelectedDate] = useState<Date | null>(value ? initialDate : null);

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(viewYear - 1); }
    else setViewMonth(viewMonth - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(viewYear + 1); }
    else setViewMonth(viewMonth + 1);
  };

  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const selectDay = (day: number) => {
    const d = new Date(viewYear, viewMonth, day);
    setSelectedDate(d);
    const formatted = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    onSave(formatted);
  };

  const isToday = (day: number) =>
    viewYear === today.getFullYear() && viewMonth === today.getMonth() && day === today.getDate();

  const isSelected = (day: number) =>
    selectedDate && viewYear === selectedDate.getFullYear() && viewMonth === selectedDate.getMonth() && day === selectedDate.getDate();

  const clearDate = () => {
    setSelectedDate(null);
    onSave('');
    onClose();
  };

  const calendarRows: (number | null)[][] = [];
  let row: (number | null)[] = [];
  for (let i = 0; i < firstDay; i++) row.push(null);
  for (let day = 1; day <= daysInMonth; day++) {
    row.push(day);
    if (row.length === 7) { calendarRows.push(row); row = []; }
  }
  if (row.length > 0) { while (row.length < 7) row.push(null); calendarRows.push(row); }

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl px-5 pb-8 pt-4">
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mb-4" />
        <View className="flex-row items-center justify-between mb-4">
          <TouchableOpacity className="p-2" onPress={prevMonth}>
            <Ionicons name="chevron-back" size={22} color="#333" />
          </TouchableOpacity>
          <Text className="text-[17px] font-semibold text-[#333]">{viewYear}年 {MONTHS[viewMonth]}</Text>
          <TouchableOpacity className="p-2" onPress={nextMonth}>
            <Ionicons name="chevron-forward" size={22} color="#333" />
          </TouchableOpacity>
        </View>
        <View className="flex-row mb-2">
          {WEEKDAYS.map((d) => (
            <View key={d} className="flex-1 items-center">
              <Text className="text-[13px] text-[#999]">{d}</Text>
            </View>
          ))}
        </View>
        {calendarRows.map((week, wi) => (
          <View key={wi} className="flex-row">
            {week.map((day, di) => (
              <TouchableOpacity
                key={di}
                className="flex-1 items-center py-2.5"
                onPress={() => day && selectDay(day)}
                disabled={!day}
              >
                {day ? (
                  <View className={`w-9 h-9 rounded-full items-center justify-center ${isSelected(day) ? 'bg-[#007AFF]' : isToday(day) ? 'bg-[#E8F4FD]' : ''}`}>
                    <Text className={`text-[15px] ${isSelected(day) ? 'text-white font-medium' : isToday(day) ? 'text-[#007AFF] font-medium' : 'text-[#333]'}`}>
                      {day}
                    </Text>
                  </View>
                ) : (
                  <Text className="text-[15px] text-transparent">0</Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        ))}
        <TouchableOpacity
          className="flex-row items-center justify-center py-3 mt-3 rounded-xl bg-[#f5f5f5] gap-2"
          onPress={clearDate}
        >
          <Ionicons name="close-circle-outline" size={18} color="#666" />
          <Text className="text-[15px] text-[#666]">清除日期</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};
