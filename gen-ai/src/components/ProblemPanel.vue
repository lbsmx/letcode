<template>
    <div class="problem-panel">
        <!-- 顶部选题栏 -->
        <div class="problem-selector">
            <el-select
                v-model="selectedId"
                placeholder="选择题目"
                size="small"
                popper-class="dark-select-popper"
                @change="handleSelect"
            >
                <el-option
                    v-for="p in problemList"
                    :key="p._id"
                    :label="`${p.order}. ${p.title}`"
                    :value="p._id"
                >
                    <span class="option-label">
                        <span>{{ p.order }}. {{ p.title }}</span>
                        <span :class="['diff-tag', p.difficulty.toLowerCase()]">{{ difficultyLabel(p.difficulty) }}</span>
                    </span>
                </el-option>
            </el-select>
        </div>

        <!-- 题目详情 -->
        <el-scrollbar v-if="problem" class="problem-body">
            <div class="problem-header">
                <h2 class="problem-title">{{ problem.order }}. {{ problem.title }}</h2>
                <span :class="['diff-badge', problem.difficulty.toLowerCase()]">{{ difficultyLabel(problem.difficulty) }}</span>
            </div>
            <div class="problem-desc markdown-body" v-html="renderedDesc"></div>
        </el-scrollbar>

        <div v-else class="problem-empty">
            <span>加载中...</span>
        </div>
    </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue';
import { marked } from 'marked';

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:3001';

const emit = defineEmits(['problem-change']);

const problemList = ref([]);
const selectedId = ref('');
const problem = ref(null);

const difficultyLabel = (d) => ({ Easy: '简单', Medium: '中等', Hard: '困难' }[d] || d);

const renderedDesc = computed(() => {
    if (!problem.value?.description) return '';
    return marked.parse(problem.value.description);
});

const fetchList = async () => {
    try {
        const res = await fetch(`${API_BASE}/api/problems`);
        problemList.value = await res.json();
        if (problemList.value.length > 0) {
            selectedId.value = problemList.value[0]._id;
            await fetchDetail(selectedId.value);
        }
    } catch (err) {
        console.warn('题目列表加载失败:', err.message);
    }
};

const fetchDetail = async (id) => {
    try {
        const res = await fetch(`${API_BASE}/api/problems/${id}`);
        problem.value = await res.json();
        emit('problem-change', problem.value);
    } catch (err) {
        console.warn('题目详情加载失败:', err.message);
    }
};

const handleSelect = (id) => {
    fetchDetail(id);
};

onMounted(fetchList);
</script>

<style scoped>
.problem-panel {
    display: flex;
    flex-direction: column;
    height: 100%;
    background-color: #1e1e1e;
    color: #cccccc;
}

.problem-selector {
    height: 35px;
    padding: 0 12px;
    display: flex;
    align-items: center;
    background-color: #252526;
    border-bottom: 1px solid #2b2b2b;
    flex-shrink: 0;
}

/* Select 输入框暗色 */
.problem-selector :deep(.el-select) {
    width: 100%;
}

.problem-selector :deep(.el-select .el-select__wrapper) {
    background-color: #2d2d2d;
    border-color: #3e3e42;
    box-shadow: none;
    color: #cccccc;
}

.problem-selector :deep(.el-select .el-select__wrapper:hover) {
    border-color: #528bff;
}

.problem-selector :deep(.el-select .el-select__wrapper.is-focused) {
    border-color: #528bff;
    box-shadow: none;
}

.problem-selector :deep(.el-select .el-select__selected-item) {
    color: #e6edf3;
}

.problem-selector :deep(.el-select .el-select__placeholder) {
    color: #6e7681;
}

.problem-selector :deep(.el-select .el-select__suffix) {
    color: #6e7681;
}

.problem-body {
    flex: 1;
    overflow: hidden;
}

.problem-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 16px 16px 0;
}

.problem-title {
    margin: 0;
    font-size: 17px;
    font-weight: 600;
    color: #e6edf3;
}

.diff-badge {
    font-size: 12px;
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: 500;
    flex-shrink: 0;
}
.diff-badge.easy { background: rgba(0, 184, 163, 0.15); color: #00b8a3; }
.diff-badge.medium { background: rgba(255, 192, 30, 0.15); color: #ffc01e; }
.diff-badge.hard { background: rgba(255, 55, 95, 0.15); color: #ff375f; }

.problem-desc {
    padding: 12px 16px 24px;
    font-size: 14px;
    line-height: 1.7;
}

.problem-desc :deep(h2) {
    display: none;
}

.problem-desc :deep(h3) {
    font-size: 14px;
    font-weight: 600;
    color: #e6edf3;
    margin: 20px 0 8px;
}

.problem-desc :deep(p) {
    margin: 8px 0;
    color: #b0b0b0;
}

.problem-desc :deep(code) {
    background: #2d2d2d;
    padding: 2px 5px;
    border-radius: 3px;
    font-size: 13px;
    color: #e06c75;
}

.problem-desc :deep(pre) {
    background: #1a1a1a;
    border: 1px solid #2b2b2b;
    border-radius: 6px;
    padding: 12px;
    overflow-x: auto;
}

.problem-desc :deep(pre code) {
    background: none;
    padding: 0;
    color: #abb2bf;
}

.problem-desc :deep(strong) {
    color: #e6edf3;
}

.problem-desc :deep(ul), .problem-desc :deep(ol) {
    padding-left: 20px;
    color: #b0b0b0;
}

.problem-desc :deep(li) {
    margin: 4px 0;
}

.problem-empty {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    color: #8b949e;
    font-size: 13px;
}
</style>

<!-- 下拉弹出层全局暗色样式（popper 渲染在 body 上，scoped 无法覆盖） -->
<style>
.dark-select-popper {
    background-color: #252526 !important;
    border: 1px solid #3e3e42 !important;
}

.dark-select-popper .el-select-dropdown__list {
    padding: 4px 0;
}

.dark-select-popper .el-select-dropdown__item {
    color: #cccccc;
    background-color: #252526 !important;
    height: 34px;
    line-height: 34px;
    font-size: 13px;
}

.dark-select-popper .el-select-dropdown__item:hover,
.dark-select-popper .el-select-dropdown__item.hover {
    background-color: #2a2d2e !important;
}

.dark-select-popper .el-select-dropdown__item.is-selected {
    color: #528bff;
    font-weight: 500;
}

.dark-select-popper .el-select-dropdown__item.is-selected::after {
    border-color: #528bff;
}

.dark-select-popper .el-popper__arrow::before {
    background-color: #252526 !important;
    border-color: #3e3e42 !important;
}

.dark-select-popper .el-scrollbar__bar.is-horizontal,
.dark-select-popper .el-scrollbar__bar.is-vertical {
    background-color: transparent;
}

.dark-select-popper .el-scrollbar__thumb {
    background-color: rgba(255, 255, 255, 0.15);
}

.option-label {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
}

.diff-tag {
    font-size: 11px;
    padding: 1px 6px;
    border-radius: 3px;
    font-weight: 500;
}
.diff-tag.easy { color: #00b8a3; }
.diff-tag.medium { color: #ffc01e; }
.diff-tag.hard { color: #ff375f; }
</style>