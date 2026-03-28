<template>
    <div v-if="selections.length > 0" class="selection-context-tags">
        <div 
            v-for="item in selections" 
            :key="item.id" 
            class="selection-tag"
            :title="getTooltip(item)"
        >
            <el-icon class="tag-icon"><Document /></el-icon>
            <span class="tag-text">{{ formatTagText(item) }}</span>
            <el-icon class="tag-close" @click="handleRemove(item.id)"><Close /></el-icon>
        </div>
        <!-- 当有多个选区时显示清空按钮 -->
        <el-button 
            v-if="selections.length > 1" 
            class="clear-all-btn"
            link 
            size="small"
            @click="handleClearAll"
        >
            Clear all
        </el-button>
    </div>
</template>

<script setup>
import { Document, Close } from '@element-plus/icons-vue';

/**
 * 选区项数据结构
 * @typedef {Object} SelectionItem
 * @property {string} id - 唯一标识
 * @property {string} fileName - 文件名
 * @property {string} [filePath] - 完整文件路径（用于tooltip）
 * @property {number} [startLine] - 起始行号（部分选择时必填）
 * @property {number} [endLine] - 结束行号（部分选择时必填）
 * @property {string} [code] - 选中的代码内容
 * @property {boolean} [isFullFile] - 是否为全选文件
 */

const props = defineProps({
    /**
     * 选区列表
     * @type {SelectionItem[]}
     */
    selections: {
        type: Array,
        default: () => []
    }
});

const emit = defineEmits(['remove', 'clear-all']);

/**
 * 格式化标签显示文本
 * @param {SelectionItem} item 
 * @returns {string}
 */
const formatTagText = (item) => {
    const fileName = item.fileName || 'Untitled';
    
    // 全选文件，不显示行号
    if (item.isFullFile) {
        return `#${fileName}`;
    }
    
    // 部分选择，显示行号范围
    if (item.startLine != null && item.endLine != null) {
        // 如果只选了一行
        if (item.startLine === item.endLine) {
            return `#${fileName}[${item.startLine}]`;
        }
        return `#${fileName}[${item.startLine}-${item.endLine}]`;
    }
    
    // 默认只显示文件名
    return `#${fileName}`;
};

/**
 * 生成 tooltip 内容
 * @param {SelectionItem} item 
 * @returns {string}
 */
const getTooltip = (item) => {
    const parts = [];
    
    if (item.filePath) {
        parts.push(item.filePath);
    } else if (item.fileName) {
        parts.push(item.fileName);
    }
    
    if (!item.isFullFile && item.startLine != null) {
        if (item.startLine === item.endLine) {
            parts.push(`Line ${item.startLine}`);
        } else {
            parts.push(`Lines ${item.startLine}-${item.endLine}`);
        }
    }
    
    if (item.isFullFile) {
        parts.push('(Full file)');
    }
    
    return parts.join(' · ');
};

/**
 * 移除单个选区
 * @param {string} id 
 */
const handleRemove = (id) => {
    emit('remove', id);
};

/**
 * 清空所有选区
 */
const handleClearAll = () => {
    emit('clear-all');
};
</script>

<style scoped>
.selection-context-tags {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    margin-bottom: 8px;
}

.selection-tag {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 4px 10px;
    background-color: #2d333b;
    border: 1px solid #444c56;
    border-radius: 6px;
    font-size: 12px;
    color: #58a6ff;
    max-width: 200px;
    cursor: default;
    transition: border-color 0.2s;
}

.selection-tag:hover {
    border-color: #58a6ff;
}

.selection-tag .tag-icon {
    color: #8b949e;
    flex-shrink: 0;
    font-size: 14px;
}

.selection-tag .tag-text {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-family: 'Consolas', 'Monaco', monospace;
}

.selection-tag .tag-close {
    color: #8b949e;
    cursor: pointer;
    flex-shrink: 0;
    font-size: 12px;
    transition: color 0.2s;
}

.selection-tag .tag-close:hover {
    color: #f85149;
}

.clear-all-btn {
    color: #8b949e !important;
    font-size: 11px;
    padding: 2px 6px;
}

.clear-all-btn:hover {
    color: #f85149 !important;
}
</style>