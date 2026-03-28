import { shallowRef } from 'vue';
import Bridge from '../middleware/index.js';

const bridge = shallowRef();

export default function useBridge() {
    const init = () => {
        if (bridge.value) return;
        bridge.value = new Bridge();
    };

    const on = (event, callback) => {
        bridge.value.eventBus.on(event, callback);
    };

    const emit = (event, ...args) => {
        bridge.value.eventBus.emit(event, ...args);
    };
    
    return {
        bridge,
        init,
        on,
        emit
    };
}