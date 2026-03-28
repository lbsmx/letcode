import { EventMap } from '../constants/event';
import { useCodeEditor } from '../hooks/useCodeEditor';

const selectionPlugin = {
    install(eventBus) {
        eventBus.on(EventMap.Editor_SELECTION_TO_AI, () => this.handleSelectionToAi(eventBus));
    },
    uninstall(eventBus) {
        eventBus.off(EventMap.Editor_SELECTION_TO_AI, this.handleSelectionToAi);
    },
    // 处理选区信息 - 只负责转发基础选区范围
    handleSelectionToAi(eventBus) {
        const { getSelectionRange } = useCodeEditor();
        
        const selectionRange = getSelectionRange();
        if (!selectionRange) return;

        const { startColumn, endColumn, startLineNumber, endLineNumber } = selectionRange;
        // 判断用户是否有选区
        if (startColumn === endColumn && startLineNumber === endLineNumber) return;

        // 只传递基础选区范围，具体的文件信息由 ChatBox 获取
        eventBus.emit(EventMap.ASSISTANT_SELECTION_TO_AI, {
            startLineNumber,
            endLineNumber,
            startColumn,
            endColumn
        });
    }
};

export default selectionPlugin;