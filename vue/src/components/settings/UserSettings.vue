<template>
  <div class="user-settings">
    <h2 class="section-title">
      用户设置
    </h2>
    
    <div class="user-form">
      <!-- 头像上传 -->
      <div class="avatar-section">
        <div class="avatar-preview">
          <img
            :src="avatarUrl"
            alt="用户头像"
            @error="handleAvatarError"
          >
        </div>
        <div class="avatar-actions">
          <label class="upload-btn">
            <input
              type="file"
              accept="image/*"
              hidden
              @change="handleAvatarUpload"
            >
            <span>📷 上传头像</span>
          </label>
          <button
            v-if="formData.avatar"
            class="remove-btn"
            @click="removeAvatar"
          >
            <span>🗑️ 移除头像</span>
          </button>
        </div>
      </div>

      <!-- 用户名 -->
      <div class="form-group">
        <label class="form-label">用户名</label>
        <input
          v-model="formData.name"
          type="text"
          class="form-input"
          placeholder="请输入用户名"
        >
      </div>

      <!-- 邮箱 -->
      <div class="form-group">
        <label class="form-label">邮箱</label>
        <input
          v-model="formData.email"
          type="email"
          class="form-input"
          placeholder="请输入邮箱"
        >
      </div>

      <!-- 语言选择 -->
      <div class="form-group">
        <label class="form-label">语言</label>
        <select
          v-model="formData.language"
          class="form-select"
        >
          <option value="zh-CN">
            简体中文
          </option>
          <option value="en-US">
            English
          </option>
        </select>
      </div>

      <!-- 操作按钮 -->
      <div class="form-actions">
        <button
          class="btn btn-primary"
          :disabled="saving"
          @click="handleSave"
        >
          {{ saving ? '保存中...' : '💾 保存' }}
        </button>
        <button
          class="btn btn-secondary"
          @click="handleReset"
        >
          🔄 重置
        </button>
      </div>

      <!-- 保存状态 -->
      <div
        v-if="saveMessage"
        :class="['save-message', saveMessage.type]"
      >
        {{ saveMessage.text }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue';
import { useConfigStore } from '../../stores/config';

interface UserConfig {
  name: string;
  email: string;
  avatar: string;
  language: 'zh-CN' | 'en-US';
}

const configStore = useConfigStore();

// 表单数据
const formData = ref<UserConfig>({
  name: '',
  email: '',
  avatar: '',
  language: 'zh-CN',
});

// 头像预览 URL
const avatarUrl = computed(() => {
  if (formData.value.avatar) {
    return formData.value.avatar;
  }
  // 默认头像
  return 'data:image/svg+xml,' + encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="48" fill="#4a9eff" opacity="0.2"/>
      <circle cx="50" cy="50" r="45" fill="none" stroke="#4a9eff" stroke-width="2"/>
      <circle cx="35" cy="40" r="5" fill="#4a9eff"/>
      <circle cx="65" cy="40" r="5" fill="#4a9eff"/>
      <path d="M 30 60 Q 50 75 70 60" stroke="#4a9eff" stroke-width="3" fill="none" stroke-linecap="round"/>
    </svg>
  `);
});

// 保存状态
const saving = ref(false);
const saveMessage = ref<{ type: 'success' | 'error'; text: string } | null>(null);

// 初始化表单
onMounted(() => {
  const user = configStore.config.user;
  formData.value = {
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
    language: (user?.language as 'zh-CN' | 'en-US') || 'zh-CN',
  };
});

// 头像上传处理
const handleAvatarUpload = (e: Event) => {
  const target = e.target as HTMLInputElement;
  const file = target.files?.[0];
  if (!file) return;

  // 检查文件大小（最大 5MB）
  if (file.size > 5 * 1024 * 1024) {
    saveMessage.value = { type: 'error', text: '头像大小不能超过 5MB' };
    return;
  }

  // 检查文件类型
  if (!file.type.startsWith('image/')) {
    saveMessage.value = { type: 'error', text: '请上传图片文件' };
    return;
  }

  // 读取文件为 Base64
  const reader = new FileReader();
  reader.onload = (e) => {
    formData.value.avatar = e.target?.result as string;
  };
  reader.readAsDataURL(file);
};

// 头像加载错误处理
const handleAvatarError = () => {
  formData.value.avatar = '';
};

// 移除头像
const removeAvatar = () => {
  formData.value.avatar = '';
};

// 保存
const handleSave = async () => {
  saving.value = true;
  saveMessage.value = null;

  try {
    // 更新配置 store
    configStore.updateUser({
      name: formData.value.name,
      email: formData.value.email,
      avatar: formData.value.avatar,
      language: formData.value.language,
    });

    // TODO: 调用 API 保存到服务器
    // await api.updateUser(formData.value);

    saveMessage.value = { type: 'success', text: '✅ 保存成功！' };
  } catch (error) {
    saveMessage.value = { type: 'error', text: '❌ 保存失败，请重试' };
  } finally {
    saving.value = false;
  }
};

// 重置
const handleReset = () => {
  const user = configStore.config.user;
  formData.value = {
    name: user?.name || '',
    email: user?.email || '',
    avatar: user?.avatar || '',
    language: (user?.language as 'zh-CN' | 'en-US') || 'zh-CN',
  };
  saveMessage.value = null;
};
</script>

<style scoped>
.user-settings {
  padding: 0;
}

.section-title {
  font-size: 24px;
  font-weight: 600;
  color: #333;
  margin-bottom: 24px;
}

.user-form {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.avatar-section {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 24px;
  background: #f8f9fa;
  border-radius: 12px;
  border: 1px solid #e0e0e0;
}

.avatar-preview {
  width: 100px;
  height: 100px;
  border-radius: 50%;
  overflow: hidden;
  border: 3px solid #1976d2;
  flex-shrink: 0;
}

.avatar-preview img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.avatar-actions {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.upload-btn,
.remove-btn {
  padding: 10px 20px;
  border-radius: 8px;
  font-size: 14px;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.upload-btn {
  background: #1976d2;
  color: white;
}

.upload-btn:hover {
  background: #1565c0;
}

.remove-btn {
  background: #e0e0e0;
  color: #666;
}

.remove-btn:hover {
  background: #ff4757;
  color: white;
}

.form-group {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.form-label {
  font-size: 14px;
  font-weight: 500;
  color: #555;
}

.form-input,
.form-select {
  padding: 12px 16px;
  border-radius: 8px;
  border: 1px solid #ccc;
  background: #fff;
  color: #333;
  font-size: 14px;
  transition: all 0.2s;
}

.form-input:focus,
.form-select:focus {
  outline: none;
  border-color: #1976d2;
}

.form-input::placeholder {
  color: #999;
}

.form-actions {
  display: flex;
  gap: 12px;
  padding-top: 12px;
}

.btn {
  padding: 12px 24px;
  border-radius: 8px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s;
  border: none;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.btn-primary {
  background: #1976d2;
  color: white;
}

.btn-primary:hover {
  background: #1565c0;
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-secondary {
  background: #e0e0e0;
  color: #666;
}

.btn-secondary:hover {
  background: #d0d0d0;
  color: #333;
}

.save-message {
  padding: 12px 16px;
  border-radius: 8px;
  font-size: 14px;
  text-align: center;
}

.save-message.success {
  background: rgba(76, 175, 80, 0.1);
  color: #2e7d32;
  border: 1px solid #4caf50;
}

.save-message.error {
  background: rgba(244, 67, 54, 0.1);
  color: #c62828;
  border: 1px solid #f44336;
}
</style>
