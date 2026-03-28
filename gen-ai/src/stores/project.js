import { defineStore } from 'pinia';
import { ref } from 'vue';

export const useProjectStore = defineStore('project', () => {
    // 当前编辑器中的代码内容
    const code = ref('');
    // 当前语言
    const language = ref('javascript');

    const setCode = (value) => {
        code.value = value;
    };

    const setLanguage = (lang) => {
        language.value = lang;
    };

    return {
        code,
        language,
        setCode,
        setLanguage,
    };
});