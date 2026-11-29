import{c as a,a as e,t as n,u as i,b as l,g as u,F as v,r as m,l as p,q as x,T as _,f,o,e as P}from"./index-8WbD_6Gy.js";import{u as b}from"./useI18n-C1dsnnEq.js";import{c as g}from"./index-DrV637NN.js";import{_ as h}from"./_plugin-vue_export-helper-DlAUqK2U.js";import"./vitepress-B_nV2KMk.js";const k={class:"vuex-pinia-demo"},C={class:"demo-header"},N={class:"title"},T={class:"subtitle"},y={class:"intro-text"},V={class:"highlight"},S={class:"demo-content"},E={class:"comparison-cards"},I={class:"card-header"},B={class:"card-badge"},D={class:"card-body"},M={class:"feature-list"},j={class:"card-header"},F={class:"card-badge recommended"},L={class:"card-body"},R={class:"feature-list"},$={key:"vuex",class:"code-example"},q={class:"code-title"},w={key:"pinia",class:"code-example"},z={class:"code-title"},H={class:"info-box"},A={__name:"VuexPiniaDemo",setup(G){const{t}=b(g),d=f("pinia");return(J,s)=>(o(),a("div",k,[e("div",C,[s[2]||(s[2]=e("span",{class:"icon"},"🍍",-1)),e("span",N,n(i(t)("vuexPinia.title")),1),e("span",T,n(i(t)("vuexPinia.subtitle")),1)]),e("div",y,[l(n(i(t)("vuexPinia.introPrefix")),1),e("span",V,n(i(t)("vuexPinia.introHighlight")),1),l(n(i(t)("vuexPinia.introSuffix")),1)]),e("div",S,[e("div",E,[e("div",{class:u(["card vuex-card",{active:d.value==="vuex"}]),onClick:s[0]||(s[0]=c=>d.value="vuex")},[e("div",I,[s[3]||(s[3]=e("span",{class:"card-icon"},"🌿",-1)),s[4]||(s[4]=e("span",{class:"card-title"},"Vuex",-1)),e("span",B,n(i(t)("vuexPinia.classic")),1)]),e("div",D,[e("div",M,[(o(!0),a(v,null,m(i(t)("vuexPinia.cards.vuex"),(c,r)=>(o(),a("div",{key:r,class:"feature-item"},n(c),1))),128))])])],2),e("div",{class:u(["card pinia-card",{active:d.value==="pinia"}]),onClick:s[1]||(s[1]=c=>d.value="pinia")},[e("div",j,[s[5]||(s[5]=e("span",{class:"card-icon"},"🍍",-1)),s[6]||(s[6]=e("span",{class:"card-title"},"Pinia",-1)),e("span",F,n(i(t)("vuexPinia.recommended")),1)]),e("div",L,[e("div",R,[(o(!0),a(v,null,m(i(t)("vuexPinia.cards.pinia"),(c,r)=>(o(),a("div",{key:r,class:"feature-item"},n(c),1))),128))])])],2)]),p(_,{name:"fade",mode:"out-in"},{default:x(()=>[d.value==="vuex"?(o(),a("div",$,[e("div",q,n(i(t)("vuexPinia.vuexCodeTitle")),1),s[7]||(s[7]=e("pre",{class:"code-block"},[e("code",null,`// store/index.js
export default createStore({
  state: { count: 0 },
  mutations: {
    INCREMENT(state) {
      state.count++
    }
  },
  actions: {
    increment({ commit }) {
      commit('INCREMENT')
    }
  }
})`)],-1))])):d.value==="pinia"?(o(),a("div",w,[e("div",z,n(i(t)("vuexPinia.piniaCodeTitle")),1),s[8]||(s[8]=e("pre",{class:"code-block"},[e("code",null,`// stores/counter.js
export const useCounterStore = defineStore('counter', () => {
  const count = ref(0)

  function increment() {
    count.value++
  }

  return { count, increment }
})`)],-1))])):P("v-if",!0)]),_:1})]),e("div",H,[s[9]||(s[9]=e("span",{class:"icon"},"💡",-1)),e("strong",null,n(i(t)("common.recommendation")),1),l(n(i(t)("vuexPinia.idea")),1)])]))}},X=h(A,[["__scopeId","data-v-988ab490"]]);export{X as default};
