import{c as a,a as t,t as s,u as n,b as r,F as l,r as m,l as v,q as f,T as h,d as b,o as i,g as z,e as u,f as J}from"./index-8WbD_6Gy.js";import{u as k}from"./useI18n-C1dsnnEq.js";import{c as C}from"./index-DrV637NN.js";import{_ as g}from"./_plugin-vue_export-helper-DlAUqK2U.js";import"./vitepress-B_nV2KMk.js";const x={class:"zustand-jotai-demo"},A={class:"demo-header"},y={class:"title"},S={class:"subtitle"},j={class:"intro-text"},B={class:"highlight"},I={class:"demo-content"},N={class:"demo-tabs"},T=["onClick"],V={class:"tab-icon"},w={class:"tab-name"},D={key:0,class:"feature-showcase"},Z={class:"feature-icon"},F={class:"feature-title"},L={class:"feature-desc"},P={key:1,class:"code-example"},q={class:"code-block"},E={key:2,class:"feature-showcase"},H={class:"feature-icon"},M={class:"feature-title"},$={class:"feature-desc"},G={key:3,class:"code-example"},K={class:"code-block"},O={class:"info-box"},Q={__name:"ZustandJotaiDemo",setup(R){const{t:o,messages:_}=k(C),c=J("zustand"),p=b(()=>_.value.zustandJotai.tabs);return(U,d)=>(i(),a("div",x,[t("div",A,[d[0]||(d[0]=t("span",{class:"icon"},"🐻",-1)),t("span",y,s(n(o)("zustandJotai.title")),1),t("span",S,s(n(o)("zustandJotai.subtitle")),1)]),t("div",j,[r(s(n(o)("zustandJotai.introPrefix")),1),t("span",B,s(n(o)("zustandJotai.introHighlight")),1),r(s(n(o)("zustandJotai.introSuffix")),1)]),t("div",I,[t("div",N,[(i(!0),a(l,null,m(p.value,e=>(i(),a("button",{key:e.id,class:z(["tab-button",{active:c.value===e.id}]),onClick:W=>c.value=e.id},[t("span",V,s(e.icon),1),t("span",w,s(e.name),1)],10,T))),128))]),v(h,{name:"fade",mode:"out-in"},{default:f(()=>[(i(),a("div",{key:c.value,class:"tab-content"},[c.value==="zustand"?(i(),a("div",D,[(i(!0),a(l,null,m(n(o)("zustandJotai.features.zustand"),e=>(i(),a("div",{key:e.title,class:"feature-card"},[t("span",Z,s(e.icon),1),t("span",F,s(e.title),1),t("span",L,s(e.desc),1)]))),128))])):u("v-if",!0),c.value==="zustand"?(i(),a("div",P,[t("pre",q,[t("code",null,`// Zustand Store
import { create } from 'zustand'

const useStore = create((set) => ({
  bears: 0,
  increasePopulation: () => set((state) => ({
    bears: state.bears + 1
  }))
}))

// `+s(n(o)("zustandJotai.codeComments.useInComponent"))+`
function BearCounter() {
  const bears = useStore((state) => state.bears)
  return <div>{bears} bears around here</div>
}`,1)])])):u("v-if",!0),c.value==="jotai"?(i(),a("div",E,[(i(!0),a(l,null,m(n(o)("zustandJotai.features.jotai"),e=>(i(),a("div",{key:e.title,class:"feature-card"},[t("span",H,s(e.icon),1),t("span",M,s(e.title),1),t("span",$,s(e.desc),1)]))),128))])):u("v-if",!0),c.value==="jotai"?(i(),a("div",G,[t("pre",K,[t("code",null,`// Jotai Atom
import { atom } from 'jotai'

// `+s(n(o)("zustandJotai.codeComments.baseAtom"))+`
const countAtom = atom(0)

// `+s(n(o)("zustandJotai.codeComments.derivedAtom"))+`
const doubleAtom = atom((get) => get(countAtom) * 2)

// `+s(n(o)("zustandJotai.codeComments.useInComponent"))+`
function Counter() {
  const [count, setCount] = useAtom(countAtom)
  const [double] = useAtom(doubleAtom)
  return (
    <div>
      <span>{count}</span>
      <span>{double}</span>
    </div>
  )
}`,1)])])):u("v-if",!0)]))]),_:1})]),t("div",O,[d[1]||(d[1]=t("span",{class:"icon"},"💡",-1)),t("strong",null,s(n(o)("common.recommendation")),1),r(s(n(o)("zustandJotai.idea")),1)])]))}},ot=g(Q,[["__scopeId","data-v-c97a65f9"]]);export{ot as default};
