import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '../stores/auth';
import CodeViewer from '../views/CodeViewer.vue';
import AuthCallback from '../views/AuthCallback.vue';

const routes = [
    {
        path: '/auth/callback',
        name: 'AuthCallback',
        component: AuthCallback,
    },
    {
        path: '/',
        name: 'CodeViewer',
        component: CodeViewer,
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

// 路由守卫：有 token 时预加载用户信息
router.beforeEach(async () => {
    const authStore = useAuthStore();
    if (authStore.isLoggedIn && !authStore.user) {
        await authStore.fetchUser();
    }
});

export default router;