import '../src/env.js';
import mongoose from 'mongoose';
import Problem from '../src/models/Problem.js';

const problems = [
    {
        order: 1,
        title: '两数之和',
        difficulty: 'Easy',
        description: `## 两数之和

给定一个整数数组 \`nums\` 和一个整数目标值 \`target\`，请你在该数组中找出和为目标值的那 **两个** 整数，并返回它们的数组下标。

你可以假设每种输入只会对应一个答案，并且你不能使用两次相同的元素。

你可以按任意顺序返回答案。

### 示例

**输入：** nums = [2,7,11,15], target = 9
**输出：** [0,1]
**解释：** 因为 nums[0] + nums[1] == 9，返回 [0, 1]

**输入：** nums = [3,2,4], target = 6
**输出：** [1,2]

### 提示

- \`2 <= nums.length <= 10^4\`
- \`-10^9 <= nums[i] <= 10^9\`
- 只会存在一个有效答案`,
        template: `/**
 * @param {number[]} nums
 * @param {number} target
 * @return {number[]}
 */
function twoSum(nums, target) {
  // 在此处编写你的代码
}`,
        testCases: [
            { input: [[2, 7, 11, 15], 9], expected: [0, 1] },
            { input: [[3, 2, 4], 6], expected: [1, 2] },
            { input: [[3, 3], 6], expected: [0, 1] },
        ],
    },
    {
        order: 2,
        title: '数组扁平化',
        difficulty: 'Medium',
        description: `## 数组扁平化

实现一个 \`flatten\` 函数，将多层嵌套的数组转换为只有一层的数组。

### 示例

**输入：** [1, [2, [3, [4]], 5]]
**输出：** [1, 2, 3, 4, 5]

**输入：** [1, [2, 3], [4, [5, 6]]]
**输出：** [1, 2, 3, 4, 5, 6]

### 要求

- 不使用 \`Array.prototype.flat()\`
- 支持任意层级的嵌套`,
        template: `/**
 * @param {Array} arr - 多层嵌套数组
 * @return {Array} 扁平化后的数组
 */
function flatten(arr) {
  // 在此处编写你的代码
}`,
        testCases: [
            { input: [[1, [2, [3, [4]], 5]]], expected: [1, 2, 3, 4, 5] },
            { input: [[1, [2, 3], [4, [5, 6]]]], expected: [1, 2, 3, 4, 5, 6] },
            { input: [[[1], [[2]], [[[3]]]]], expected: [1, 2, 3] },
        ],
    },
    {
        order: 3,
        title: '深拷贝',
        difficulty: 'Medium',
        description: `## 深拷贝

实现一个 \`deepClone\` 函数，完整复制一个对象或数组，使得修改拷贝后的值不会影响原始值。

### 示例

\`\`\`javascript
const obj = { a: 1, b: { c: 2 }, d: [3, 4] };
const cloned = deepClone(obj);
cloned.b.c = 999;
console.log(obj.b.c); // 2（原始值不受影响）
\`\`\`

### 要求

- 支持对象、数组、基本类型
- 支持 \`Date\`、\`RegExp\` 类型
- 处理循环引用`,
        template: `/**
 * @param {any} obj - 需要深拷贝的值
 * @return {any} 深拷贝后的值
 */
function deepClone(obj) {
  // 在此处编写你的代码
}`,
        testCases: [
            { input: [{ a: 1, b: { c: 2 } }], expected: { a: 1, b: { c: 2 } } },
            { input: [[1, [2, 3], { a: 4 }]], expected: [1, [2, 3], { a: 4 }] },
            { input: [null], expected: null },
        ],
    },
    {
        order: 4,
        title: '函数柯里化',
        difficulty: 'Medium',
        description: `## 函数柯里化

实现一个 \`curry\` 函数，将一个多参数函数转换为支持链式单参数调用的形式。

当传入的参数数量达到原函数所需的参数数量时，立即执行并返回结果。

### 示例

\`\`\`javascript
function add(a, b, c) {
  return a + b + c;
}

const curriedAdd = curry(add);
curriedAdd(1)(2)(3);    // 6
curriedAdd(1, 2)(3);    // 6
curriedAdd(1)(2, 3);    // 6
curriedAdd(1, 2, 3);    // 6
\`\`\`

### 要求

- 支持多参数一次传入
- 支持参数逐个传入
- 参数数量达到后自动执行`,
        template: `/**
 * @param {Function} fn - 需要柯里化的函数
 * @return {Function} 柯里化后的函数
 */
function curry(fn) {
  // 在此处编写你的代码
}`,
        testCases: [
            { input: ["(a, b, c) => a + b + c", [1, 2, 3]], expected: 6 },
            { input: ["(a, b) => a * b", [3, 4]], expected: 12 },
        ],
    },
    {
        order: 5,
        title: 'Promise.all 实现',
        difficulty: 'Hard',
        description: `## Promise.all 实现

手动实现 \`Promise.all\` 的功能。

接收一个 Promise 可迭代对象（数组），返回一个新的 Promise：
- 当所有 Promise 都成功时，返回所有结果组成的数组（**保持顺序**）
- 当任一 Promise 失败时，立即返回该失败原因

### 示例

\`\`\`javascript
const p1 = Promise.resolve(1);
const p2 = Promise.resolve(2);
const p3 = Promise.resolve(3);

promiseAll([p1, p2, p3]).then(console.log); // [1, 2, 3]
\`\`\`

\`\`\`javascript
const p1 = Promise.resolve(1);
const p2 = Promise.reject('error');

promiseAll([p1, p2]).catch(console.log); // 'error'
\`\`\`

### 要求

- 结果数组顺序必须和输入一致
- 非 Promise 值视为 \`Promise.resolve(value)\`
- 空数组返回 \`Promise.resolve([])\``,
        template: `/**
 * @param {Array<Promise|any>} promises
 * @return {Promise<Array>}
 */
function promiseAll(promises) {
  // 在此处编写你的代码
}`,
        testCases: [
            { input: [[1, 2, 3]], expected: [1, 2, 3] },
        ],
    },
];

async function seed() {
    await mongoose.connect(process.env.MONGODB_URI);
    await Problem.deleteMany({});
    await Problem.insertMany(problems);
    console.log(`Seeded ${problems.length} problems`);
    await mongoose.disconnect();
}

seed().catch(err => {
    console.error('Seed failed:', err);
    process.exit(1);
});