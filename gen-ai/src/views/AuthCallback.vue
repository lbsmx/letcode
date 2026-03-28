<template>
    <div class="callback-page">
        <div class="callback-loading">
            <div class="spinner"></div>
            <span>登录中...</span>
        </div>
    </div>
</template>

<script setup>
import { onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '../stores/auth';

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

onMounted(async () => {
    const token = route.query.token;
    if (token) {
        authStore.setToken(token);
        const success = await authStore.fetchUser();
        if (success) {
            // 登录成功，始终回到编辑页（如有待发送消息，ChatBox 会自动续发）
            router.replace('/');
            return;
        }
    }
    // token 无效或缺失，回到首页
    router.replace('/');
});
</script>

<style scoped>
.callback-page {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 100vh;
    background-color: #0d1117;
}

.callback-loading {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 16px;
    color: #8b949e;
    font-size: 14px;
}

.spinner {
    width: 32px;
    height: 32px;
    border: 3px solid #30363d;
    border-top-color: #58a6ff;
    border-radius: 50%;
    animation: spin 0.8s linear infinite;
}

@keyframes spin {
    to { transform: rotate(360deg); }
}
</style>