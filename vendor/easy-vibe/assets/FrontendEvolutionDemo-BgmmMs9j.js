import{c as o,e as a,a as e,F as m,r as u,l as h,q as w,T as b,o as i,g,t as l,b as n,f}from"./index-8WbD_6Gy.js";import{_}from"./_plugin-vue_export-helper-DlAUqK2U.js";const y={class:"frontend-evolution-demo"},k={class:"timeline-container"},x=["onClick"],M={class:"node-content"},S={class:"year-badge"},T={class:"node-label"},C={class:"content-wrapper"},V={class:"header-section"},D={class:"stage-index"},I={class:"visualization-grid"},$={class:"mac-window code-window"},j={class:"window-bar"},E={class:"window-title"},L={class:"editor-content"},B={class:"mac-window diagram-window"},F={class:"diagram-canvas"},H={key:0,class:"diagram static"},Q={key:1,class:"diagram jquery"},W={style:{position:"absolute",width:"0",height:"0"}},N={key:2,class:"diagram mvc"},A={key:3,class:"diagram component"},J={__name:"FrontendEvolutionDemo",setup(O){const t=f(0),p=r=>({1:"I",2:"II",3:"III",4:"IV"})[r]||r,d=[{year:"1990s",label:"Static Web",title:"The Static Era",desc:"Web pages were just digital documents. The server sent HTML, and the browser rendered it. Want new content? Refresh the whole page.",codeTitle:"index.html",code:`<html>
<body>
  <h1>Hello World</h1>
  <p>Static content served by server.</p>
</body>
</html>`},{year:"2005+",label:"jQuery Era",title:"Imperative DOM",desc:`JS directly manipulated the DOM. "Find that button, add a click listener, change that div's color". Logic became tangled like "spaghetti".`,codeTitle:"script.js",code:`$('#btn').click(function() {
  // Find & Modify directly
  $('.box').show();
  $('.text').text('Loading...');
  
  // Callback hell...
  $.ajax('/api', function(data) {
    $('.content').html(data);
  });
});`},{year:"2010+",label:"MVC/MVVM",title:"Framework Era",desc:"Separation of concerns. Data (Model) and View were separated. Two-way data binding (like in AngularJS) was magic but performance-heavy.",codeTitle:"controller.js",code:`$scope.user = { name: 'Bob' };

// Magic: Data changes -> View updates
$scope.updateName = function() {
  $scope.user.name = 'Alice';
};`},{year:"2013+",label:"Component",title:"Component Era",desc:'UI is broken into independent "Lego blocks" (Components). Declarative: You define "What it looks like given State X", framework handles the "How".',codeTitle:"ProductCard.vue",code:`<template>
  <div class="card">
    <h3>{{ product.name }}</h3>
    <button @click="buy">Buy</button>
  </div>
</template>

<script>
// State driven
export default {
  props: ['product'],
  methods: { buy() { ... } }
}
<\/script>`}];return(r,s)=>(i(),o("div",y,[a(" Modern Timeline "),e("div",k,[s[1]||(s[1]=e("div",{class:"timeline-track"},null,-1)),(i(),o(m,null,u(d,(v,c)=>e("button",{key:c,class:g(["timeline-node",{active:t.value===c,passed:t.value>c}]),onClick:P=>t.value=c},[s[0]||(s[0]=e("div",{class:"node-dot"},[e("div",{class:"inner-dot"})],-1)),e("div",M,[e("span",S,l(v.year),1),e("span",T,l(v.label),1)])],10,x)),64))]),e("div",C,[h(b,{name:"fade-slide",mode:"out-in"},{default:w(()=>[(i(),o("div",{key:t.value,class:"stage-content"},[e("div",V,[e("h3",null,[e("span",D,l(p(t.value+1))+".",1),n(" "+l(d[t.value].title),1)]),e("p",null,l(d[t.value].desc),1)]),e("div",I,[a(" Code Editor "),e("div",$,[e("div",j,[s[2]||(s[2]=e("div",{class:"traffic-lights"},[e("span",{class:"light red"}),e("span",{class:"light yellow"}),e("span",{class:"light green"})],-1)),e("div",E,l(d[t.value].codeTitle),1)]),e("div",L,[e("pre",null,[e("code",null,l(d[t.value].code),1)])])]),a(" Diagram View "),e("div",B,[s[10]||(s[10]=e("div",{class:"window-bar"},[e("div",{class:"window-title"}," Architecture Pattern ")],-1)),e("div",F,[a(" Stage 0: Static "),t.value===0?(i(),o("div",H,[...s[3]||(s[3]=[e("div",{class:"flow-stack"},[e("div",{class:"concept-box html"},[e("span",{class:"icon"},"📄"),n(" HTML (Content) ")]),e("div",{class:"flow-arrow"}," ↓ "),e("div",{class:"concept-box browser"},[e("span",{class:"icon"},"🌍"),n(" Browser (Display) ")])],-1),e("div",{class:"side-note"}," Server sends complete HTML ",-1)])])):a("v-if",!0),a(" Stage 1: jQuery "),t.value===1?(i(),o("div",Q,[s[5]||(s[5]=e("div",{class:"concept-box dom"},[e("span",{class:"icon"},"🌳"),n(" DOM Tree ")],-1)),s[6]||(s[6]=e("div",{class:"chaos-arrows"},[e("svg",{viewBox:"0 0 100 60",class:"chaos-svg"},[e("path",{d:"M10,10 Q50,5 90,10",class:"arrow-path","marker-end":"url(#arrowhead)"}),e("path",{d:"M90,50 Q50,55 10,50",class:"arrow-path","marker-end":"url(#arrowhead)"}),e("path",{d:"M20,20 Q50,40 80,20",class:"arrow-path dashed","marker-end":"url(#arrowhead)"})]),e("span",{class:"label-action"},"Direct Manipulation"),e("span",{class:"label-event"},"Events")],-1)),s[7]||(s[7]=e("div",{class:"concept-box js"},[e("span",{class:"icon"},"🍝"),n(" jQuery / JS ")],-1)),a(" SVG Marker Definition "),(i(),o("svg",W,[...s[4]||(s[4]=[e("defs",null,[e("marker",{id:"arrowhead",markerWidth:"10",markerHeight:"7",refX:"9",refY:"3.5",orient:"auto"},[e("polygon",{points:"0 0, 10 3.5, 0 7",fill:"#666"})])],-1)])]))])):a("v-if",!0),a(" Stage 2: MVC "),t.value===2?(i(),o("div",N,[...s[8]||(s[8]=[e("div",{class:"mvc-triangle"},[e("div",{class:"concept-box model"}," Model "),e("div",{class:"concept-box view"}," View "),e("div",{class:"concept-box controller"}," Controller "),a(" Connecting Lines "),e("div",{class:"line m-v"}),e("div",{class:"line v-c"}),e("div",{class:"line c-m"})],-1),e("div",{class:"mvc-desc"}," Two-way Binding ",-1)])])):a("v-if",!0),a(" Stage 3: Component "),t.value===3?(i(),o("div",A,[...s[9]||(s[9]=[e("div",{class:"comp-structure"},[e("div",{class:"comp-box root"},[e("span",{class:"comp-label"},"App"),e("div",{class:"comp-children"},[e("div",{class:"comp-box header"}," Header "),e("div",{class:"comp-box list"},[n(" ProductList "),e("div",{class:"comp-children row"},[e("div",{class:"comp-box item"}," Item "),e("div",{class:"comp-box item"}," Item ")])])])])],-1),e("div",{class:"flow-pill"}," State ➔ UI = f(State) ",-1)])])):a("v-if",!0)])])])]))]),_:1})])]))}},R=_(J,[["__scopeId","data-v-86a161a1"]]);export{R as default};
