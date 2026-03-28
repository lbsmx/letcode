import { defineStore } from 'pinia';
import { ref, computed } from 'vue';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001';
const TOKEN_KEY = 'auth_token';
const PENDING_MSG_KEY = 'pending_message';

export const useAuthStore = defineStore('auth', () => {
    const token = ref(localStorage.getItem(TOKEN_KEY) || '');
    const user = ref(null);
    const loading = ref(false);

    const isLoggedIn = computed(() => !!token.value);

    /**
     * 保存 token 到 localStorage 和 state
     */
    function setToken(newToken) {
        token.value = newToken;
        localStorage.setItem(TOKEN_KEY, newToken);
    }

    /**
     * 获取当前用户信息
     */
    async function fetchUser() {
        if (!token.value) return false;
        loading.value = true;
        try {
            const res = await fetch(`${API_BASE}/api/auth/me`, {
                headers: { Authorization: `Bearer ${token.value}` },
            });
            if (!res.ok) {
                logout();
                return false;
            }
            user.value = await res.json();
            return true;
        } catch {
            logout();
            return false;
        } finally {
            loading.value = false;
        }
    }

    /**
     * 跳转 GitHub 授权页
     */
    function loginWithGithub() {
        // 使用href的方式请求接口是为了保证触发浏览器的顶层导航请求，如果通过接口的方式去请求无法对页面进行重定向
        window.location.href = `${API_BASE}/api/auth/github`;
    }

    /**
     * 退出登录
     */
    function logout() {
        token.value = '';
        user.value = null;
        localStorage.removeItem(TOKEN_KEY);
    }

    /**
     * 获取 Authorization header（供 API 调用使用）
     */
    function getAuthHeaders() {
        if (!token.value) return {};
        return { Authorization: `Bearer ${token.value}` };
    }

    /**
     * 保存待发送消息（登录前暂存）
     */
    function setPendingMessage(msg) {
        if (msg) {
            localStorage.setItem(PENDING_MSG_KEY, msg);
        } else {
            localStorage.removeItem(PENDING_MSG_KEY);
        }
    }

    /**
     * 取出并清除待发送消息
     */
    function consumePendingMessage() {
        const msg = localStorage.getItem(PENDING_MSG_KEY);
        localStorage.removeItem(PENDING_MSG_KEY);
        return msg;
    }

    return {
        token,
        user,
        loading,
        isLoggedIn,
        setToken,
        fetchUser,
        loginWithGithub,
        logout,
        getAuthHeaders,
        setPendingMessage,
        consumePendingMessage,
    };
});