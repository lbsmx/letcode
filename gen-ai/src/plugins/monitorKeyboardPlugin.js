import { EventMap } from '../constants/event.js';

const monitorKeyboardPlugin = {
    install(eventBus) {
        document.addEventListener('keydown', (e) => {
            const code = e.code;

            // 选区提问AI
            if ((e.metaKey || e.ctrlKey) && code === 'KeyP') {
                e.preventDefault();
                eventBus.emit(EventMap.Editor_SELECTION_TO_AI);
                return;
            }
        });
    },
};

export default monitorKeyboardPlugin;
