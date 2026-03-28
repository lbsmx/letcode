<template>
    <div class="code-viewer">
        <div class="title-bar">
            <div class="title-bar-left"></div>
            <div class="title-bar-center">JS Playground</div>
            <div class="title-bar-right">
                <div v-if="authStore.user" class="user-menu" @click="showMenu = !showMenu">
                    <img class="user-avatar" :src="authStore.user.avatar" :alt="authStore.user.displayName" />
                    <span class="user-name">{{ authStore.user.displayName }}</span>
                    <div v-if="showMenu" class="dropdown-menu">
                        <div class="dropdown-item" @click.stop="handleLogout">退出登录</div>
                    </div>
                </div>
            </div>
        </div>

        <el-container class="editor-layout">
            <el-container class="main-container">
                <el-splitter style="height: 100%; width: 100%">
                    <!-- 左侧题目面板 -->
                    <el-splitter-panel
                        size="25%"
                        :min="260"
                    >
                        <ProblemPanel @problem-change="handleProblemChange" />
                    </el-splitter-panel>

                    <!-- 编辑器区域 -->
                    <el-splitter-panel
                        size="45%"
                        :min="350"
                    >
                        <EditorGroup
                            ref="editorGroupRef"
                            :problem="currentProblem"
                            @active-change="handleEditorActiveChange"
                        />
                    </el-splitter-panel>

                    <!-- 右侧 AI 助手区域 -->
                    <el-splitter-panel :min="300">
                        <ChatBox
                            :context-code="selectedCode"
                            :current-language="currentLanguage"
                            :current-filename="currentFilename"
                            :problem-id="currentProblem?._id"
                        />
                    </el-splitter-panel>
                </el-splitter>
            </el-container>
        </el-container>
    </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue';
import ChatBox from '../components/ChatBox.vue';
import EditorGroup from '../components/EditorGroup.vue';
import ProblemPanel from '../components/ProblemPanel.vue';
import useBridge from '../hooks/useBridge.js';
import { useAuthStore } from '../stores/auth';

const authStore = useAuthStore();

const editorGroupRef = ref(null);
const currentLanguage = ref('javascript');
const selectedCode = ref('');
const showMenu = ref(false);
const currentProblem = ref(null);
const currentFilename = computed(() => currentProblem.value ? `problem_${currentProblem.value._id}.js` : 'solution.js');

const handleProblemChange = (problem) => {
    currentProblem.value = problem;
};

const { init } = useBridge();

const handleEditorActiveChange = (fileContext) => {
    if (fileContext) {
        currentLanguage.value = fileContext.language || 'javascript';
        selectedCode.value = fileContext.content;
    } else {
        selectedCode.value = '';
    }
};

const handleLogout = () => {
    authStore.logout();
    // 留在当前页，ChatBox 会自动显示登录框
    window.location.reload();
};

const closeMenu = (e) => {
    if (!e.target.closest('.user-menu')) showMenu.value = false;
};
onMounted(() => document.addEventListener('click', closeMenu));
onUnmounted(() => document.removeEventListener('click', closeMenu));

init();
</script>

<style scoped>
.code-viewer {
    height: 100%;
    width: 100%;
    overflow: hidden;
    margin: 0;
    padding: 0;
    background: #1e1e1e;
}

.editor-layout {
    height: 100%;
    width: 100%;
    background: #1e1e1e;
}

.main-container {
    height: calc(100vh - 30px);
    position: relative;
    background: #1e1e1e;
}

.el-splitter >>> .el-splitter-bar__dragger:before {
    background-color: #3e3e42;
    transition: background 0.3s;
}

.el-splitter >>> .el-splitter-bar__dragger:hover:before {
    background-color: #1876ff;
}

/* Title Bar */
.title-bar {
    height: 30px;
    background-color: #3c3c3c;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 8px;
    color: #cccccc;
    font-size: 13px;
    user-select: none;
}

.title-bar-left, .title-bar-right {
    flex: 1;
    display: flex;
    align-items: center;
}

.title-bar-right {
    justify-content: flex-end;
}

.title-bar-center {
    font-weight: 500;
    color: #ffffff;
}

.user-menu {
    position: relative;
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    padding: 2px 6px;
    border-radius: 4px;
    transition: background 0.2s;
}

.user-menu:hover {
    background: rgba(255, 255, 255, 0.1);
}

.user-avatar {
    width: 20px;
    height: 20px;
    border-radius: 50%;
}

.user-name {
    font-size: 12px;
    color: #cccccc;
    max-width: 100px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.dropdown-menu {
    position: absolute;
    top: 100%;
    right: 0;
    margin-top: 4px;
    background: #252526;
    border: 1px solid #3e3e42;
    border-radius: 4px;
    box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
    z-index: 100;
    min-width: 100px;
}

.dropdown-item {
    padding: 6px 12px;
    font-size: 12px;
    color: #cccccc;
    cursor: pointer;
    white-space: nowrap;
}

.dropdown-item:hover {
    background: #094771;
    color: #ffffff;
}
</style>