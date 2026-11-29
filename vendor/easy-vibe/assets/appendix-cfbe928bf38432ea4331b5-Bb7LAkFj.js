import o from"./Tabs-BRjWdCGi.js";import t from"./TabItem-BhwBEe-n.js";import{K as a,o as r,q as s,l as u,a as n,b as e}from"./index-8WbD_6Gy.js";import"./_plugin-vue_export-helper-DlAUqK2U.js";const b={__name:"appendix-cfbe928bf38432ea4331b5",setup(p){return(i,l)=>(r(),a(o,null,{default:s(()=>[u(t,{label:"原生 HTML + CSS"},{default:s(()=>[...l[0]||(l[0]=[n("pre",null,[n("code",{"v-pre":""},`my-website/
├── index.html              # 页面结构
├── about.html
├── css/
│   ├── reset.css           # 重置样式
│   ├── layout.css          # 布局样式
│   ├── components.css      # 组件样式
│   └── style.css           # 主样式（可能上千行）
├── js/
│   └── main.js
└── images/
    └── logo.png
`)],-1),n("p",null,[n("strong",null,"特点"),e("：")],-1),n("ul",null,[n("li",null,"CSS 集中在一个或几个文件"),n("li",null,"改样式要来回切换 HTML 和 CSS 文件"),n("li",null,"样式容易互相冲突")],-1)])]),_:1}),u(t,{label:"Vue + 原生 CSS"},{default:s(()=>[...l[1]||(l[1]=[n("pre",null,[n("code",{"v-pre":""},`src/
├── components/             # 组件文件夹
│   ├── Button/
│   │   ├── Button.vue      # 模板 + 样式 + 逻辑
│   │   └── Button.test.js
│   ├── Header/
│   │   └── Header.vue
│   └── Footer/
│       └── Footer.vue
├── views/                  # 页面文件夹
│   ├── Home.vue
│   └── About.vue
├── App.vue                 # 根组件
└── main.js                 # 入口文件
`)],-1),n("p",null,[n("strong",null,"Button.vue 内部结构"),e("：")],-1),n("pre",null,[n("code",{"v-pre":"",class:"language-vue"},`<template>
  <button class="btn">点击</button>
</template>

<script>
export default { name: 'Button' }
<\/script>

<style scoped>              <!-- scoped 样式只影响当前组件 -->
.btn { background: #3b82f6; }
</style>
`)],-1)])]),_:1}),u(t,{label:"Vue + SCSS"},{default:s(()=>[...l[2]||(l[2]=[n("pre",null,[n("code",{"v-pre":""},`src/
├── assets/
│   └── styles/
│       ├── _variables.scss     # 变量：颜色、间距等
│       ├── _mixins.scss        # 混入：复用代码块
│       ├── _functions.scss     # 函数：颜色计算等
│       └── global.scss         # 全局样式入口
├── components/
│   ├── Button/
│   │   └── Button.vue          # 组件内用 @import 引入变量
│   └── Card/
│       └── Card.vue
├── views/
│   ├── Home.vue
│   └── About.vue
├── App.vue
└── main.js
`)],-1),n("p",null,[n("strong",null,"_variables.scss"),e("：")],-1),n("pre",null,[n("code",{"v-pre":"",class:"language-scss"},`$primary: #3b82f6;
$secondary: #64748b;
$spacing-sm: 8px;
$spacing-md: 16px;
`)],-1),n("p",null,[n("strong",null,"Button.vue"),e("：")],-1),n("pre",null,[n("code",{"v-pre":"",class:"language-vue"},`<style scoped lang="scss">
@import '@/assets/styles/variables';

.btn {
  background: $primary;      // 使用变量
  padding: $spacing-md;
}
</style>
`)],-1)])]),_:1}),u(t,{label:"Vue + Tailwind CSS"},{default:s(()=>[...l[3]||(l[3]=[n("pre",null,[n("code",{"v-pre":""},`src/
├── components/
│   ├── Button.vue          # 不需要 style 块
│   ├── Card.vue
│   └── Header.vue
├── views/
│   ├── Home.vue
│   └── About.vue
├── App.vue
└── main.js

# 配置文件（根目录）
tailwind.config.js          # 主题配置
tailwind.css                # 基础样式入口
`)],-1),n("p",null,[n("strong",null,"Button.vue"),e("（没有 style 块）：")],-1),n("pre",null,[n("code",{"v-pre":"",class:"language-vue"},`<template>
  <button class="bg-blue-500 hover:bg-blue-600 px-4 py-2 rounded">
    点击
  </button>
</template>
`)],-1),n("p",null,[n("strong",null,"特点"),e("：")],-1),n("ul",null,[n("li",null,"没有单独的样式文件"),n("li",null,[e("类名就是样式（"),n("code",null,"bg-blue-500"),e(" = 蓝色背景）")]),n("li",null,[e("配置集中在 "),n("code",null,"tailwind.config.js")])],-1)])]),_:1})]),_:1}))}};export{b as default};
