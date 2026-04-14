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
          {/* 全屏图片预览 */}
          <Modal visible={!!previewUrl} transparent animationType="fade" onRequestClose={() => setPreviewUrl(null)}>
            <View className="flex-1 bg-black justify-center items-center">
              <TouchableOpacity className="absolute top-[50px] right-4 z-10 w-11 h-11 items-center justify-center" onPress={() => setPreviewUrl(null)}>
                <Ionicons name="close" size={28} color="#fff" />
              </TouchableOpacity>
              {previewUrl && (
                <Image source={{ uri: previewUrl }} className="w-full h-full" resizeMode="contain" />
              )}
            </View>
          </Modal>
        </>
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
// 支持：拍照 + 相册 + 文件系统 + 网络URL + 文件列表管理
// ============================================================

export const MediaEditor: React.FC<{
  value: any;
  onSave: (value: any) => void;
  onClose: () => void;
}> = ({ value, onSave, onClose }) => {
  const files: MediaFile[] = Array.isArray(value) ? value : [];
  const [urlInput, setUrlInput] = useState('');
  const [tab, setTab] = useState<'upload' | 'network'>('upload');

  // 判断是否为图片 URL
  const isImageUrl = (url: string) =>
    /\.(jpg|jpeg|png|gif|webp|bmp|svg)(\?.*)?$/i.test(url);

  // 添加文件到列表（本地图片自动压缩 + 持久化到统一媒体目录）
  const addFile = async (url: string, name: string) => {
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
        // 确保 manipulateAsync 返回有效 URI
        if (result?.uri) {
          finalUrl = result.uri;
        }
      } catch (e) {
        console.warn('图片压缩失败，使用原图:', e);
      }
    }
    // 最终安全检查：确保 URL 非空
    if (!finalUrl) {
      console.warn('addFile: URL 为空，跳过');
      return;
    }
    // 本地文件 → 持久化到统一媒体目录（避免 temp URI 被系统清理）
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
        // 降级：继续使用 temp URI
      }
    }
    const newFile: MediaFile = {
      id: `media_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      url: finalUrl,
      name,
      type: isImage ? 'image' : 'file',
    };
    onSave([...files, newFile]);
  };

  const removeFile = (id: string) => {
    onSave(files.filter((f) => f.id !== id));
  };

  // 拍照 - 对应 AppFlowy ImagePicker().pickMultiImage() 之外的相机功能
  // 在 AppFlowy 基础上新增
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
        await addFile(asset.uri, `拍照_${new Date().toLocaleTimeString()}.jpg`);
      }
    } catch (e) {
      console.warn('Camera error:', e);
    }
  };

  // 从相册选择 - 对应 AppFlowy _uploadFileFromGallery (ImagePicker.pickMultiImage)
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
          await addFile(asset.uri, name);
        }
      }
    } catch (e) {
      console.warn('Gallery error:', e);
    }
  };

  // 从文件系统选择 - 对应 AppFlowy _uploadFile (FilePickerService.pickFiles)
  const handleFilePicker = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        multiple: true,
      });
      if (!result.canceled && result.assets) {
        for (const asset of result.assets) {
          await addFile(asset.uri, asset.name);
        }
      }
    } catch (e) {
      console.warn('File picker error:', e);
    }
  };

  // 网络URL添加 - 对应 AppFlowy _FileUploadNetwork
  const handleAddUrl = async () => {
    const url = urlInput.trim();
    if (!url) return;
    // URL 验证 - 对应 AppFlowy checkUrlValidity
    const urlRegex = /^https?:\/\/(www\.)?[a-zA-Z0-9\-\.]+\.[a-zA-Z]{2,}(\/[^\s]*)?$/;
    if (!urlRegex.test(url)) {
      Alert.alert('无效链接', '请输入有效的 HTTP/HTTPS 链接');
      return;
    }
    const name = url.split('/').pop() || url.split('/').filter(Boolean).pop() || 'file';
    await addFile(url, name);
    setUrlInput('');
  };

  return (
    <View className="flex-1 justify-end bg-black/30">
      <TouchableOpacity className="flex-1" activeOpacity={1} onPress={onClose} />
      <View className="bg-white rounded-t-3xl" style={{ height: 460 }}>
        <View className="w-9 h-1 bg-[#c0c0c0] rounded-full self-center mt-2 mb-3" />

        {/* 标题栏 - 对应 AppFlowy MobileMediaCellEditor header */}
        <View className="px-5 pb-3 border-b border-[#e0e0e0] flex-row items-center justify-between">
          <Text className="text-[17px] font-semibold text-[#333]">媒体</Text>
          <TouchableOpacity className="p-1" onPress={onClose}>
            <Ionicons name="close" size={22} color="#999" />
          </TouchableOpacity>
        </View>

        {/* Tab 切换 - 对应 AppFlowy MobileFileUploadMenu tabs */}
        <View className="flex-row bg-[#f5f5f5] mx-5 mt-3 rounded-lg p-1">
          <TouchableOpacity
            className={`flex-1 py-2 rounded-md items-center ${tab === 'upload' ? 'bg-white shadow-sm' : ''}`}
            onPress={() => setTab('upload')}
          >
            <Text className={`text-[14px] ${tab === 'upload' ? 'text-[#333] font-medium' : 'text-[#999]'}`}>
              上传
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            className={`flex-1 py-2 rounded-md items-center ${tab === 'network' ? 'bg-white shadow-sm' : ''}`}
            onPress={() => setTab('network')}
          >
            <Text className={`text-[14px] ${tab === 'network' ? 'text-[#333] font-medium' : 'text-[#999]'}`}>
              网络链接
            </Text>
          </TouchableOpacity>
        </View>

        {/* 上传 Tab - 对应 AppFlowy _FileUploadLocal */}
        {tab === 'upload' && (
          <View className="px-5 py-4 border-b border-[#f0f0f0]">
            {/* 相册按钮 - 对应 AppFlowy Gallery */}
            <TouchableOpacity
              className="flex-row items-center py-3 gap-3 border-b border-[#f0f0f0]"
              onPress={handleGallery}
              activeOpacity={0.7}
            >
              <View className="w-9 h-9 rounded-lg bg-[#E8F4FD] items-center justify-center">
                <Ionicons name="images-outline" size={20} color="#007AFF" />
              </View>
              <Text className="text-[15px] text-[#333]">从相册选择</Text>
            </TouchableOpacity>

            {/* 文件系统按钮 - 对应 AppFlowy Browse */}
            <TouchableOpacity
              className="flex-row items-center py-3 gap-3 border-b border-[#f0f0f0]"
              onPress={handleFilePicker}
              activeOpacity={0.7}
            >
              <View className="w-9 h-9 rounded-lg bg-[#E8F4FD] items-center justify-center">
                <Ionicons name="folder-outline" size={20} color="#007AFF" />
              </View>
              <Text className="text-[15px] text-[#333]">浏览文件</Text>
            </TouchableOpacity>

            {/* 拍照按钮 - 在 AppFlowy 基础上新增 */}
            <TouchableOpacity
              className="flex-row items-center py-3 gap-3"
              onPress={handleCamera}
              activeOpacity={0.7}
            >
              <View className="w-9 h-9 rounded-lg bg-[#E8F4FD] items-center justify-center">
                <Ionicons name="camera-outline" size={20} color="#007AFF" />
              </View>
              <Text className="text-[15px] text-[#333]">拍照</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 网络 Tab - 对应 AppFlowy _FileUploadNetwork */}
        {tab === 'network' && (
          <View className="px-5 py-4 border-b border-[#f0f0f0]">
            <TextInput
              className="border border-[#e0e0e0] rounded-lg px-3 py-2.5 text-[14px] mb-3"
              value={urlInput}
              onChangeText={setUrlInput}
              placeholder="https://example.com/image.jpg"
              placeholderTextColor="#BDBDBD"
              autoCapitalize="none"
              keyboardType="url"
              returnKeyType="done"
              onSubmitEditing={handleAddUrl}
            />
            <TouchableOpacity
              className="py-2.5 rounded-lg bg-[#007AFF] items-center"
              onPress={handleAddUrl}
            >
              <Text className="text-[14px] text-white font-medium">嵌入链接</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 已有文件列表 - 对应 AppFlowy MobileMediaCellEditor file list */}
        <ScrollView className="flex-1 px-5 py-2" keyboardShouldPersistTaps="handled">
          {files.length === 0 && (
            <View className="py-6 items-center">
              <Ionicons name="images-outline" size={36} color="#D0D0D0" />
              <Text className="text-[14px] text-[#999] mt-2">暂无媒体文件</Text>
            </View>
          )}
          {files.map((file) => (
            <View key={file.id} className="flex-row items-center py-2.5 border-b border-[#f0f0f0]">
              {/* 缩略图 */}
              <View className="w-[40px] h-[40px] rounded-lg overflow-hidden bg-[#f0f0f0] items-center justify-center mr-3">
                {file.type === 'image' ? (
                  <Image source={{ uri: file.url }} className="w-full h-full" resizeMode="cover" />
                ) : (
                  <Ionicons name="document-outline" size={20} color="#999" />
                )}
              </View>
              {/* 文件名 */}
              <Text className="flex-1 text-[14px] text-[#333]" numberOfLines={1}>{file.name}</Text>
              {/* 删除 */}
              <TouchableOpacity className="p-2" onPress={() => removeFile(file.id)}>
                <Ionicons name="close-circle" size={20} color="#999" />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      </View>
    </View>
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
