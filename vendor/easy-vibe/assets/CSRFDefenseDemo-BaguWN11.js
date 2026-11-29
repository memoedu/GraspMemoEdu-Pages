import{u as g}from"./useI18n-C1dsnnEq.js";import{a as x}from"./index-Cq-WahAL.js";import{_ as C}from"./_plugin-vue_export-helper-DlAUqK2U.js";import{c,a as s,t as e,u as a,e as T,F as S,r as w,f as y,d as i,o as n,b as O}from"./index-8WbD_6Gy.js";import"./vitepress-B_nV2KMk.js";const D={class:"csrf-demo"},F={class:"header"},R={class:"title"},B={class:"subtitle"},N={class:"controls"},P=["disabled"],V=["disabled"],q=["disabled"],I={key:0,class:"progress"},L={class:"grid"},M={class:"card"},E={class:"card-title"},X={class:"desc"},j={class:"box"},z={class:"box-title"},A={class:"card"},G={class:"card-title"},H={class:"code"},J={class:"desc"},K={class:"card"},Q={class:"card-title"},U={class:"list"},W={class:"warn"},Y={class:"warn-title"},Z={class:"warn-text"},l=4,$={__name:"CSRFDefenseDemo",setup(ss){const{t:o,messages:d}=g(x),t=y(0),v=i(()=>d.value.csrf.steps),f=i(()=>d.value.csrf.defenses),_=i(()=>v.value[t.value-1]),p=i(()=>t.value===0?o("csrf.clickStart"):t.value===1?`POST https://bank.com/api/transfer
Origin: https://evil.com
Content-Type: application/x-www-form-urlencoded

to=attacker&amount=1000`:t.value===2?`POST /api/transfer
Origin: https://evil.com
Cookie: session_id=abc123

to=attacker&amount=1000`:t.value===3?o("csrf.cookieOnlyResult"):`POST /api/transfer
Origin: https://evil.com
Cookie: session_id=abc123
X-CSRF-Token: <missing or invalid>

→ 403 Forbidden`),m=()=>{t.value=1},h=()=>{t.value=Math.min(l,t.value+1)},b=()=>{t.value=Math.max(1,t.value-1)},k=()=>{t.value=0};return(es,u)=>(n(),c("div",D,[s("div",F,[s("div",R,e(a(o)("csrf.title")),1),s("div",B,e(a(o)("csrf.subtitle")),1)]),s("div",N,[s("button",{class:"btn primary",disabled:t.value!==0,onClick:m},e(a(o)("csrf.start")),9,P),s("button",{class:"btn",disabled:t.value<=1,onClick:b},e(a(o)("csrf.prev")),9,V),s("button",{class:"btn primary",disabled:t.value===0||t.value>=l,onClick:h},e(a(o)("csrf.next")),9,q),s("button",{class:"btn",onClick:k},e(a(o)("csrf.reset")),1)]),t.value>0?(n(),c("div",I,e(a(o)("csrf.progress",{step:t.value,maxStep:l,title:_.value?.title})),1)):T("v-if",!0),s("div",L,[s("div",M,[s("div",E,e(a(o)("csrf.scenarioTitle")),1),s("div",X,e(a(o)("csrf.scenario")),1),s("div",j,[s("div",z,e(a(o)("csrf.cookieTitle")),1),u[0]||(u[0]=s("code",{class:"mono"},"Cookie: session_id=abc123",-1))])]),s("div",A,[s("div",G,e(a(o)("csrf.requestTitle")),1),s("pre",H,[s("code",null,e(p.value),1)]),s("div",J,e(_.value?.desc),1)])]),s("div",K,[s("div",Q,e(a(o)("csrf.defenseTitle")),1),s("ol",U,[(n(!0),c(S,null,w(f.value,r=>(n(),c("li",{key:r.strong},[s("strong",null,e(r.strong),1),O(e(r.text),1)]))),128))]),s("div",W,[s("div",Y,e(a(o)("csrf.warning")),1),s("div",Z,e(a(o)("csrf.warningText")),1)])])]))}},ns=C($,[["__scopeId","data-v-e1a567aa"]]);export{ns as default};
