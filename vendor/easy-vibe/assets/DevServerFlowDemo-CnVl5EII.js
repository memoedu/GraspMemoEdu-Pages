import{u as _}from"./useI18n-C1dsnnEq.js";import{p as S}from"./index-BJAMPwSv.js";import{_ as y}from"./_plugin-vue_export-helper-DlAUqK2U.js";import{c as v,a as e,F,r as b,t as l,u as a,g as p,e as f,b as u,d as T,f as h,o as d}from"./index-8WbD_6Gy.js";import"./vitepress-B_nV2KMk.js";const k={class:"devserver-flow-demo"},x={class:"control-panel"},D={class:"step-indicators"},V=["onClick"],C={class:"control-btns"},A=["disabled"],L={class:"visualization-area"},E={class:"step-title"},I={class:"flow-layout"},N={class:"panel-header"},$={class:"panel-title"},P={class:"terminal-content"},B={class:"arrow-col"},z={class:"arrow-label"},H={class:"panel-header"},J={class:"panel-title"},j={class:"browser-content"},G={key:0,class:"browser-url-bar"},R={key:1,class:"browser-empty"},W={key:2,class:"browser-page"},q={class:"step-desc"},K={class:"http-explain"},M={class:"http-title"},O={class:"http-analogy"},Q={class:"analogy-item"},U={class:"analogy-text"},X={class:"analogy-item"},Y={class:"analogy-text"},Z={class:"analogy-item"},ee={class:"analogy-text"},se={class:"info-box"},te={__name:"DevServerFlowDemo",setup(le){const{t:s}=_(S),o=h(0),r=h(!1),n=T(()=>[{title:s("devServerFlow.step1Title"),terminal:`$ npm run dev

> vite

  准备就绪...`,desc:s("devServerFlow.step1Desc"),highlight:"terminal"},{title:s("devServerFlow.step2Title"),terminal:`$ npm run dev

> vite

  VITE v5.4.0  ready in 200 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.1.10:5173/`,desc:s("devServerFlow.step2Desc"),highlight:"server"},{title:s("devServerFlow.step3Title"),terminal:`$ npm run dev

> vite

  VITE v5.4.0  ready in 200 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.1.10:5173/`,browser:"http://localhost:5173",desc:s("devServerFlow.step3Desc"),highlight:"browser"},{title:s("devServerFlow.step4Title"),terminal:`$ npm run dev

> vite

  VITE v5.4.0  ready in 200 ms

  ➜  Local:   http://localhost:5173/
  ➜  Network: http://192.168.1.10:5173/

  10:30:01 [200] /
  10:30:01 [200] /src/main.js
  10:30:01 [200] /src/App.vue`,browser:"http://localhost:5173",page:s("devServerFlow.pageAppeared"),desc:s("devServerFlow.step4Desc"),highlight:"page"},{title:s("devServerFlow.step5Title"),terminal:`$ npm run dev

  VITE v5.4.0  ready in 200 ms

  ➜  Local:   http://localhost:5173/

  10:30:01 [200] /
  10:35:22 [vite] hmr update /src/App.vue`,browser:"http://localhost:5173",page:s("devServerFlow.pageRefreshed"),desc:s("devServerFlow.step5Desc"),highlight:"hmr"}]);async function g(){if(!r.value){r.value=!0,o.value=0;for(let i=0;i<n.value.length;i++)o.value=i,await new Promise(t=>setTimeout(t,1800));r.value=!1}}function w(i){o.value=i}function m(){o.value=0,r.value=!1}return(i,t)=>(d(),v("div",k,[e("div",x,[e("div",D,[(d(!0),v(F,null,b(n.value,(oe,c)=>(d(),v("div",{key:c,class:p(["step-dot",{active:o.value>=c,current:o.value===c}]),onClick:ae=>w(c)},l(c+1),11,V))),128))]),e("div",C,[e("button",{class:"action-btn",disabled:r.value,onClick:g},l(r.value?a(s)("devServerFlow.playing"):a(s)("devServerFlow.autoPlay")),9,A),e("button",{class:"action-btn ghost",onClick:m},l(a(s)("devServerFlow.reset")),1)])]),e("div",L,[e("div",E,l(n.value[o.value].title),1),e("div",I,[e("div",{class:p(["panel terminal-panel",{highlight:n.value[o.value].highlight==="terminal"}])},[e("div",N,[t[0]||(t[0]=e("span",{class:"dot red"},null,-1)),t[1]||(t[1]=e("span",{class:"dot yellow"},null,-1)),t[2]||(t[2]=e("span",{class:"dot green"},null,-1)),e("span",$,l(a(s)("devServerFlow.terminal")),1)]),e("pre",P,l(n.value[o.value].terminal),1)],2),e("div",B,[e("div",{class:p(["flow-arrow",{active:o.value>=1}])},[e("span",z,l(a(s)("devServerFlow.listening")),1),t[3]||(t[3]=e("span",{class:"arrow-char"},"↕",-1))],2)]),e("div",{class:p(["panel browser-panel",{highlight:n.value[o.value].highlight==="browser"||n.value[o.value].highlight==="page"||n.value[o.value].highlight==="hmr"}])},[e("div",H,[t[4]||(t[4]=e("span",{class:"dot red"},null,-1)),t[5]||(t[5]=e("span",{class:"dot yellow"},null,-1)),t[6]||(t[6]=e("span",{class:"dot green"},null,-1)),e("span",J,l(a(s)("devServerFlow.browser")),1)]),e("div",j,[n.value[o.value].browser?(d(),v("div",G,l(n.value[o.value].browser),1)):(d(),v("div",R,"等待你打开"+l(a(s)("devServerFlow.browser"))+"...",1)),n.value[o.value].page?(d(),v("div",W,l(n.value[o.value].page),1)):f("v-if",!0)])],2)]),e("div",q," 💡 "+l(n.value[o.value].desc),1)]),e("div",K,[e("div",M,l(a(s)("devServerFlow.httpTitle")),1),e("div",O,[e("div",Q,[t[8]||(t[8]=e("span",{class:"analogy-icon"},"🏪",-1)),e("div",U,[e("strong",null,l(a(s)("devServerFlow.httpAnalogy1")),1),t[7]||(t[7]=e("span",null,'HTTP 服务器就像一个"永远开着的服务窗口"——它一直等在那里，有人来问就回答，没人来就静静等着。',-1))])]),e("div",X,[t[10]||(t[10]=e("span",{class:"analogy-icon"},"📋",-1)),e("div",Y,[e("strong",null,l(a(s)("devServerFlow.httpAnalogy2")),1),t[9]||(t[9]=e("span",null,[u("这个窗口只听得懂 HTTP 协议的请求格式（比如 "),e("code",null,"GET /index.html"),u("），然后把对应的文件内容返回给你。")],-1))])]),e("div",Z,[t[11]||(t[11]=e("span",{class:"analogy-icon"},"⚙️",-1)),e("div",ee,[e("strong",null,l(a(s)("devServerFlow.httpAnalogy3")),1),e("span",null,'Vite、Webpack 的开发服务器不只是"原样返回文件"，它还会即时编译你的代码（Vue → JS、TS → JS、Sass → CSS），然后再返回给'+l(a(s)("devServerFlow.browser"))+"。",1)])])])]),e("div",se,[e("strong",null,l(a(s)("devServerFlow.summary")),1),u(l(a(s)("devServerFlow.summaryContent")),1)])]))}},ce=y(te,[["__scopeId","data-v-7f2118af"]]);export{ce as default};
