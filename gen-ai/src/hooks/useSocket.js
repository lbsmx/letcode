import { ref, onBeforeUnmount } from 'vue';
import { io } from 'socket.io-client';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001';

// 单例 socket 连接
let socket = null;
const connected = ref(false);

function getSocket() {
    if (!socket) {
        const token = localStorage.getItem('auth_token') || '';
        socket = io(API_BASE, {
            autoConnect: true,
            auth: { token },
        });
        socket.on('connect', () => {
            connected.value = true;
            console.log('🔌 WebSocket connected');
        });
        socket.on('disconnect', () => {
            connected.value = false;
            console.log('🔌 WebSocket disconnected');
        });
    }
    return socket;
}

export function useSocket() {
    const sock = getSocket();

    /**
     * 监听事件（组件卸载时自动清理）
     */
    const onEvent = (event, handler) => {
   sock.on(event, handler);
     onBeforeUnmount(() => {
            sock.off(event, handler);
        });
    };

    return {
        socket: sock,
        connected,
        onEvent,
    };
}