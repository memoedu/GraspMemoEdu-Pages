// Original visual experiments. Only the selected model is presented inside the sandbox.
import {gitStart, gitStep} from './git-model.js?v=f442651ef9368a5d';

const gitOps=m=>['branch feature','checkout feature','commit','checkout main','commit',['merge feature','rebase feature','checkout C2'][m]];

function gitBoards() {
  return [0, 1, 2].map(m => {
    const boards = [gitStart()];
    for (const op of gitOps(m)) boards.push(gitStep(boards.at(-1), 'git ' + op));
    return boards;
  });
}

const shell = `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; form-action 'none'; base-uri 'none'">
<style>
:root{color-scheme:light;--bg:#f2f5f8;--paper:#ffffff;--ink:#152d40;--sub:#546b7e;--line:#dbe4eb;--soft:#f4f7fa;--accent:#007968;--wash:#e6f6f1;--edge:#b8d9d3;--blue:#2965cf;--amber:#ba5b14;--purple:#8057be;--red:#c2415b;--grid:#dce6ee;--shade:#297ba509}
:root.dark{color-scheme:dark;--bg:#0f1824;--paper:#162333;--ink:#e7f0fb;--sub:#a0b6ca;--line:#2b4052;--soft:#1c2e40;--accent:#51e1c3;--wash:#173d40;--edge:#2d6866;--blue:#80afff;--amber:#ffb572;--purple:#b7a1ff;--red:#ff8da2;--grid:#30465b;--shade:#080f1a35}
*{box-sizing:border-box}
body{margin:0;background:var(--bg);color:var(--ink);font:14px/1.55 "Segoe UI","Microsoft YaHei UI",system-ui,sans-serif;font-variant-numeric:tabular-nums}
button,input,select{font:inherit;color:inherit;accent-color:var(--accent)}
button,select{cursor:pointer;background:none;border:1px solid transparent;border-radius:9px;min-height:36px;padding:6px 10px;display:inline-flex;align-items:center;justify-content:center;gap:7px;white-space:nowrap;transition:background .15s}
button:hover,select:hover{background:var(--soft);color:var(--accent)}
button:disabled{opacity:.35;cursor:default}
button:focus-visible,select:focus-visible,input:focus-visible{outline:3px solid var(--blue);outline-offset:2px}
.border,select{border-color:var(--line);background:var(--paper)}
svg,b{display:block;flex-shrink:0}
header{background:var(--paper);border-bottom:1px solid var(--line)}
.pending{color:var(--amber)}.focusMode header,.focusMode footer{display:none}.wrap{width:min(1200px,94vw);margin:auto}
.row,.logo,.tools,.head,#filters,footer,.options,#extras,.sliderTop{display:flex;align-items:center;gap:8px}
header .row{height:62px}
.logo{font-size:20px;font-weight:670;letter-spacing:-.65px}
.logo svg{color:var(--accent)}
.sub{border-left:1px solid var(--line);padding-left:16px;margin-left:10px;color:var(--sub);font-weight:500}
i{flex:1}
#count,#clock,footer{font-size:12px;color:var(--sub)}
.head,footer,.sliderTop{justify-content:space-between}
.head{margin:22px 0 17px}
h1,h2,p,h3{margin:0}
h1{font-size:clamp(22px,2vw,29px);line-height:1.3;letter-spacing:-.45px;font-weight:660}
h2{font-size:16px;font-weight:650}
.meta{font-size:13px;font-weight:560;color:var(--accent);margin-bottom:5px}
.board{display:grid;grid-template-columns:minmax(0,1fr) clamp(300px,27%,352px);gap:16px}
.mainpanel,aside,.player{background:var(--paper);border:1px solid var(--line);border-radius:16px;box-shadow:0 4px 15px var(--shade);overflow:hidden}
.mainpanel,aside{display:flex;flex-direction:column;min-width:0}
#stats{display:grid;grid-template-columns:repeat(3,1fr);padding:19px 0 17px;border-bottom:1px solid var(--line)}
#stats>div{padding:0 22px;min-width:0}
#stats>div+div{border-left:1px solid var(--line)}
#stats span{color:var(--sub);font-size:13px}
#stats strong{display:block;font-size:clamp(17px,1.65vw,23px);font-weight:620;line-height:1.35;letter-spacing:-.4px;margin-top:4px;overflow-wrap:anywhere}
#stats strong.sm{font-size:16px}#stats span sub{display:inline}
#stats>div:first-child strong{color:var(--accent)}
.figure{flex:1;display:grid;place-items:center;min-height:0;background:radial-gradient(ellipse at center,var(--shade),transparent 78%)}
canvas{display:block;width:100%;max-height:max(320px,calc(100dvh - 433px));aspect-ratio:760/420;object-fit:contain;touch-action:pan-y}
canvas.drag{cursor:grab;touch-action:none}canvas.drag:active{cursor:grabbing}
#desc{padding:13px 21px;display:flex;gap:14px;align-items:center;border-top:1px solid var(--line);min-height:61px}
#phase{font-size:12px;font-weight:650;color:var(--accent);background:var(--wash);padding:4px 9px;border-radius:6px;white-space:nowrap}
aside{padding:18px 21px;gap:16px}
aside>.row{border-bottom:1px solid var(--line);padding-bottom:10px}
.text{color:var(--sub);font-size:13px}
#controls{display:grid;gap:18px}
#controls.paired{grid-template-columns:repeat(2,minmax(0,1fr));gap:14px}
.paired>.sliderTop{gap:2px}
.paired>div:not(:last-child) .sliderTop{gap:1px;flex-wrap:wrap}
.paired>div:not(:last-child) input[type=number]{width:58px}
.paired>div:last-child{grid-column:span 2}
sub,sup{font-size:.72em;line-height:0}
@media(min-width:901px) and (max-width:1100px){#controls.paired{gap:9px}.paired>div:not(:last-child) .sliderTop{font-size:12px}.paired>div:not(:last-child) input[type=number]{width:51px}}
@media(min-width:901px) and (min-height:791px) and (max-height:865px){aside{gap:11px;padding:15px 17px}#controls{gap:12px}.head{margin:15px 0}.player{margin-top:12px}.sliderTop{margin-bottom:5px}}
.sliderTop{margin-bottom:8px;font-size:13px;font-weight:520}
input[type=range]{display:block;width:100%;margin:0;height:19px;cursor:pointer}
input[type=number]{font-weight:600;font-size:14px;color:var(--accent);background:var(--soft);border:1px solid var(--line);border-radius:6px;text-align:right;width:79px;padding:3px 2px;max-width:100%}
.num{color:var(--sub);white-space:nowrap;font-size:12px}
.options,#extras,#filters{flex-wrap:wrap;gap:6px}
.options{background:var(--soft);padding:4px;border-radius:10px}
.options button,#filters button{padding:5px 9px;font-size:13px;min-height:32px}
.options button{flex:auto}
button.active{font-weight:600;color:var(--accent);background:var(--paper);border-color:var(--edge);box-shadow:0 2px 4px var(--shade)}
#extras button{font-size:13px;flex:auto;border-color:var(--edge);color:var(--accent)}
#extras:empty{display:none}
#ask{background:var(--soft);padding:14px;border-radius:10px;color:var(--sub);margin-top:auto}
#ask>div{font-size:12px;font-weight:650;color:var(--accent);margin-bottom:4px}
#ask p{font-size:14px;line-height:1.7}

html,body {background:transparent;overflow:hidden}
main {padding:3px}
.board {gap:10px;grid-template-columns:minmax(0,1fr) minmax(240px,30%)}
aside {padding:12px;gap:10px}
aside>.row {padding-bottom:4px}
#controls {gap:10px}
#stats {padding:10px 0}
#stats>div {padding:0 10px}
#stats strong {font-size:18px}
#stats strong.sm {font-size:15px}
#desc {min-height:40px;padding:10px;gap:8px}
.figure {flex:1}
canvas {max-height:none;min-height:0}
.playback {padding:9px 0}
.playback .strong {background:#007968;color:#fff;min-width:94px}
.playback input {min-width:32px;flex:1}
.math {color:var(--ink);padding:10px 14px;background:var(--soft);border-radius:10px}
.math summary {color:var(--accent);cursor:pointer;font-weight:600}
.math p {margin-top:10px;white-space:pre-wrap;overflow-wrap:anywhere}
#equation {font:18px/1.7 'Cambria Math','Segoe UI',sans-serif}
#ask {padding:10px}
@media(max-width:850px) {
 .board {grid-template-columns:1fr}
 #controls {grid-template-columns:repeat(auto-fit,minmax(min(210px,100%),1fr))}
 #controls.paired {grid-template-columns:repeat(2,minmax(0,1fr))}
 #extras button {flex:initial}
 #ask p {line-height:1.5}
}
@media(max-width:500px) {
 #stats strong, #stats strong.sm {font-size:14px}
 #stats span {font-size:11px}
 #stats>div {padding:0 5px}
 #desc {font-size:13px}
 #controls {gap:9px}
 .sliderTop {margin-bottom:3px}
 .options button {padding:3px 6px}
}
</style></head><body><main><section class="board">
<div class="mainpanel"><div id="stats"></div>
<div class="figure"><canvas id="view" width="1520" height="840" role="img"></canvas></div>
<div id="desc"><span id="phase"></span><span id="explain"></span></div></div>
<aside><div class="row"><h2>交互参数</h2><i></i><button id="reset" class="text">重置</button></div>
<div id="controls"></div><div id="extras"></div>
<div id="ask"><div>观察问题</div><p id="question"></p></div></aside>
</section>

<div class="row playback">
<button class="strong" id="play">播放演示</button>
<input type="range" min="0" max="1000" id="range" aria-label="演示进度">
<button class="border" id="step">下一步</button>
</div>
<details class="math"><summary>公式与模型说明</summary><p id="equation"></p><p id="detail"></p></details>
</main>`;

export function visualDocument(id, dark = false) {
  if (!Number.isInteger(id) || id < -1 || id > 60) throw new RangeError('Unknown lab');
  const boards = id === 52 ? gitBoards() : [];
  const start = dark ? shell.replace('<html ', '<html class="dark" ') : shell;
  const params = JSON.stringify([id, boards]).replaceAll('<', '\\u003c');
  return start + '<script>(' + run.toString() + ')(...' + params + ');</script></body></html>';
}

function run(id, boards) {
  const gitOps=m=>['branch feature','checkout feature','commit','checkout main','commit',['merge feature','rebase feature','checkout C2'][m]];
  "use strict";
  const lessons={}, {PI,cos,sin,tan,sqrt,hypot,exp,log,abs,pow,atan2,floor,ceil,round,min,max,tanh,acos}=Math, TAU=2*PI, deg=PI/180;
  const seq=(n,fn=i=>i)=>Array.from({length:n},(_,i)=>fn(i)), sum=a=>a.reduce((x,y)=>x+y,0), clamp=(x,l=0,h=1)=>min(h,max(l,x)), mix=(a,b,t)=>a+(b-a)*t;
  const fmt=(v,n=2)=>!Number.isFinite(v)?'—':(abs(v)<.5*10**-n?0:v).toFixed(n), pct=v=>fmt(v*100,1)+'%', point=(x,y,r,a)=>[x+r*cos(a),y+r*sin(a)];
  const add=(a,b)=>a.map((v,i)=>v+b[i]), sub=(a,b)=>a.map((v,i)=>v-b[i]), mul=(a,t)=>a.map(v=>v*t), dot=(a,b)=>sum(a.map((v,i)=>v*b[i])), norm=a=>hypot(...a), unit=a=>mul(a,1/(norm(a)||1)), rot=([x,y],a)=>[x*cos(a)-y*sin(a),x*sin(a)+y*cos(a)];
  function random(seed=41){return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}
  function lesson(id,formula,detail,controls,frames,render,extra={}) {
   if(lessons[id])throw Error('repeated scene '+id);
   lessons[id]={id,formula,detail,controls,frames,render,extra};
  }
  const range=(name,min,max,step=1,suffix='')=>({name,min,max,step,suffix}), choice=(name,...labels)=>({...range(name,0,labels.length-1),labels});
  const arr=(a,b,n=100)=>seq(n+1,i=>mix(a,b,i/n)), curve=(fn,l=0,h=1,n=100)=>arr(l,h,n).map(fn);
  function smooth(t){t=clamp(t);return t*t*(3-2*t)}
  function quant(c,v){return +clamp(c.min+round((v-c.min)/c.step)*c.step,c.min,c.max).toFixed(6)}
  function frame(l,t){
   const u=clamp(t)*(l.frames.length-1),k=min(l.frames.length-2,floor(u)),s=u-k;
   return l.controls.map((c,i)=>quant(c,mix(l.frames[k][i],l.frames[k+1][i],c.labels?+(s>=.55):smooth((s-.08)/.79))));
  }
  let ctx,ink,muted,grid,paper,soft,teal,blue,orange,purple,red,palette,metrics,caption,draggers,viewAngle=[-.55,.38,1],phase=0;
  function colors(css){
   [ink,muted,grid,paper,soft,teal,blue,orange,purple,red]=['ink','sub','grid','paper','soft','accent','blue','amber','purple','red'].map(k=>css.getPropertyValue('--'+k).trim());
   palette=[teal,blue,orange,purple,red];
  }
  function report(...v){metrics=v}
  function say(v){caption=v}
  function alpha(c,q){return c+clamp(round(255*q),0,255).toString(16).padStart(2,'0')}
  function line(p,c=ink,w=2,dash=[],fill){
   if(p.length<2)return;
   ctx.beginPath();ctx.moveTo(...p[0]);for(let i=1;i<p.length;i++)ctx.lineTo(...p[i]);
   if(fill){ctx.closePath();ctx.fillStyle=fill;ctx.fill()}
   if(w){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
  }
  function poly(p,c=teal,q=.12,w=2){line(p,c,w,[],alpha(c,q))}
  function rect(x,y,w,h,c=soft,r=6,stroke=null,lw=1){
   ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=c;ctx.fill();
   if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lw;ctx.stroke()}
  }
  function circle(p,r=5,c=teal,stroke=null,w=1.5){
   ctx.beginPath();ctx.arc(...p,max(0,r),0,TAU);
   if(c){ctx.fillStyle=c;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke()}
  }
  function txt(t,x,y,c=ink,s=16,align='center',weight=500,width=740){
   ctx.font=weight+' '+s+'px "Segoe UI","Microsoft YaHei UI",sans-serif';ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=c;ctx.fillText(String(t),x,y,width)
  }
  function label(t,p,c=ink,dx=0,dy=-17,s=15){
   ctx.font='600 '+s+'px "Segoe UI","Microsoft YaHei UI",sans-serif';let w=ctx.measureText(String(t)).width+10,x=clamp(p[0]+dx,6+w/2,754-w/2),y=clamp(p[1]+dy,14,406);
   rect(x-w/2,y-s*.74,w,s*1.48,alpha(paper,.9),5);txt(t,x,y,c,s,'center',600)
  }
  function arrow(a,b,c=teal,w=2.8,dash=[]){
   let dx=b[0]-a[0],dy=b[1]-a[1],d=hypot(dx,dy);if(d<.1)return;
   let theta=atan2(dy,dx),r=min(9+w,d*.6);line([a,point(...b,-r*.64,theta)],c,w,dash);
   line([b,point(...b,-r,theta-.4),point(...b,-r,theta+.4)],c,0,[],c)
  }
  function node(p,t,c=teal,r=19,filled=false){circle(p,r,filled?c:paper,c,2);txt(t,...p,filled?paper:c,16,'center',650,r*1.8)}
  function captionAt(t,x,y,c=ink,width=310){txt(t,x,y,c,16,'center',630,width)}
  function key(x,y,items,spacing=156){
   items.forEach(([t,c],i)=>{let X=x+i*spacing;line([[X,y],[X+19,y]],c,3);circle([X+9.5,y],3.6,c);txt(t,X+27,y,muted,14,'left',500,spacing-30)})
  }
  function clip(x,y,w,h,fn){ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();fn();ctx.restore()}
  function plot(x0,x1,y0,y1,box=[60,48,654,320],xname='x',yname='y',ticks=5){
   const [x,y,w,h]=box,X=z=>x+w*(z-x0)/(x1-x0),Y=z=>y+h-h*(z-y0)/(y1-y0),P=(u,v)=>[X(u),Y(v)];
   const tick=(l,r,n)=>{let d=(r-l)/n,m=10**floor(Math.log10(d));return ([1,2,2.5,5,10].find(v=>v>=d/m-1e-7)||10)*m};
   if(ticks){
   const ax=clamp(X(0),x,x+w),ay=clamp(Y(0),y,y+h),dx=tick(x0,x1,ticks+1),dy=tick(y0,y1,ticks);
   for(let k=ceil(x0/dx-1e-6);k<=x1/dx+1e-6;k++){let u=k*dx;line([[X(u),y],[X(u),y+h]],grid,1);txt(+fmt(u,4),X(u),y+h+16,muted,13)}
   for(let k=ceil(y0/dy-1e-6);k<=y1/dy+1e-6;k++){let v=k*dy;line([[x,Y(v)],[x+w,Y(v)]],grid,1);txt(+fmt(v,4),x-8,Y(v),muted,13,'right')}
   line([[x,ay],[x+w,ay]],muted,1.35);line([[ax,y],[ax,y+h]],muted,1.35);
   if(xname)txt(xname,x+w+7,ay,min(760-x-w,36)<30?muted:ink,14,'left',550,max(22,750-x-w));
   if(yname)txt(yname,ax,y-16,ink,14,'center',560,min(2*ax-4,142));
   }
   P.x=X;P.y=Y;P.inv=([u,v])=>[x0+(u-x)*(x1-x0)/w,y0+(y+h-v)*(y1-y0)/h];P.inside=f=>clip(x,y,w,h,f);
   P.fn=(fn,c=teal,l=x0,h=x1,lw=2.8,dash=[])=>P.inside(()=>line(curve(u=>P(u,fn(u)),l,h,220),c,lw,dash));
   P.path=(a,c=teal,lw=2.6,d=[])=>P.inside(()=>line(a.map(v=>P(...v)),c,lw,d));
   return P
  }
  function square(size=3,cx=380,cy=212,r=165,xname="x",yname="y"){return plot(-size,size,-size,size,[cx-r,cy-r,2*r,2*r],xname,yname)}
  function draggable(p,fn,r=22){draggers.push({p,fn,r})}
  function handle(p,fn,c=teal){circle(p,13,alpha(c,.12));circle(p,7,c,paper,2);draggable(p,fn)}
  function area(fn){draggable([380,210],fn,1000)}
  function tickLine(p1,p2,c=muted){line([p1,p2],c,1.4,[5,5])}
  function boxText(x,y,w,h,t,c=teal,on=true){rect(x,y,w,h,on?alpha(c,.13):paper,8,on?c:grid,1.3);txt(t,x+w/2,y+h/2,on?c:muted,16,'center',600,w-9)}
  function drawScene(l,args,t){
   metrics=[];caption='';draggers=[];phase=t;ctx.clearRect(0,0,760,420);ctx.lineJoin='round';ctx.lineCap='round';
   ctx.save();try{l.render(...args)}finally{ctx.restore()}
  }

  "use strict";
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x],ex=[1,0,0],ey=[0,1,0],ez=[0,0,1],zero=[0,0,0],south=[0,0,-1];
  function spin(p,axis,a){let n=unit(axis);return add(add(mul(p,cos(a)),mul(cross(n,p),sin(a))),mul(n,dot(n,p)*(1-cos(a))))}
  function space(x=278,y=209,r=144){
   const [yaw,el,z]=viewAngle,R=r*z,project=([a,b,c])=>{let u=a*cos(yaw)-b*sin(yaw),v=a*sin(yaw)+b*cos(yaw);return [x+R*u,y-R*(c*cos(el)+v*sin(el)),v*cos(el)-c*sin(el)]};
   let P=v=>project(v).slice(0,2);
   P.arc=(pts,c=teal,w=2.6,hidden=true)=>{
   let group=[],last;
   for(let pt of pts){let back=hidden&&project(pt)[2]>0,q=P(pt);if(group.length&&back!==last){group.push(q);line(group,last?alpha(c,.42):c,w,last?[4,5]:[]);group=[]}group.push(q);last=back}
   line(group,last?alpha(c,.42):c,w,last?[4,5]:[])
   };
   P.vec=(v,c,t='',base=zero,w=3)=>{let a=P(base),b=P(v);arrow(a,b,c,w);if(t)label(t,b,c,(b[0]<x?-1:1)*12,b[1]<y?-14:14)};
   P.ball=(axes=true)=>{
   let g=ctx.createRadialGradient(x-R*.4,y-R*.5,R*.04,x,y,R);
   g.addColorStop(0,alpha(blue,.015));g.addColorStop(.8,alpha(blue,.065));g.addColorStop(1,alpha(blue,.14));circle([x,y],R,g,alpha(blue,.38),1.5);
   for(let k=-2;k<=2;k++){let b=k*PI/6;P.arc(curve(a=>[cos(a)*cos(b),sin(a)*cos(b),sin(b)],0,TAU),k?alpha(muted,.29):alpha(muted,.7),k?1:1.4)}
   for(let k=0;k<6;k++)P.arc(curve(a=>[cos(a)*cos(k*PI/6),cos(a)*sin(k*PI/6),sin(a)],0,TAU),alpha(muted,.27),1);
   if(axes)[ex,ey,ez].forEach((a,i)=>{tickLine(P(mul(a,-1.08)),P(zero));P.vec(mul(a,1.2),muted,'xyz'[i],zero,1.4)})
   };
   return P
  }
  function spinball(){let P=space(271,211,143);P.ball();label('|0⟩',P(ez),ink,-26,-5);label('|1⟩',P(south),ink,-26,6);return P}
  function infoList(list,x=495,y=78,dy=63){
   list.forEach(([name,val,c=teal],i)=>{let h=y+i*dy;rect(x,h,4,39,c,2);txt(name,x+15,h+7,muted,14,'left',500,725-x);txt(val,x+15,h+30,c,18,'left',630,728-x)})
  }
  function spinDisk(x,y,r,vectors){
   circle([x,y],r,alpha(teal,.04),grid,2);tickLine([x-r-6,y],[x+r+6,y]);tickLine([x,y-r-6],[x,y+r+6]);
   vectors.forEach(a=>arrow([x,y],point(x,y,r*.93,-a),alpha(blue,.42),1.8));
   let m=vectors.length,X=sum(vectors.map(cos))/m,Y=sum(vectors.map(sin))/m;
   arrow([x,y],[x+X*r,y-Y*r],teal,5);circle([x,y],4,ink);return hypot(X,Y)
  }

  "use strict";
  lesson(-1,'δ = ω₀ − ω     Ω_eff = √(Ω² + δ²)\nP_flip = (Ω/Ω_eff)² sin²(Ω_eff t/2)\nT = 2π/Ω_eff','初态 |1⟩ 在南极，|0⟩ 在北极。驱动相位为零，取旋波近似。横向驱动沿 x 轴，偏共振沿 z 轴。输入以普通频率标注，计算相位时乘以 2π。矢量分量共用绘图比例。',[range('驱动强度 Ω/(2π)',1,20,.5,'MHz'),range('偏共振 δ/(2π)',-20,20,.5,'MHz'),range('演化时间 t',0,600,1,'ns')],[[6,8,25],[6,8,150],[6,-8,240],[6,0,417],[6,0,583]],(o,d,t)=>{
   let f=hypot(o,d),p=(o/f)**2,ang=TAU*f*t/1000,axis=[o,0,d],r=spin(south,axis,ang),P=spinball(),v=mul(axis,1.1/f),a=[v[0],0,0],b=[0,0,v[2]];
   P.arc(curve(q=>spin(south,axis,q),0,TAU),teal,2.8);
   P.vec(a,blue);P.vec(b,orange);tickLine(P(a),P(v),orange);tickLine(P(b),P(v),blue);P.vec(v,purple,'Ω_eff',zero,3.5);
   P.vec(r,teal,'n(t)',zero,4);circle(P(r),6,teal,paper);circle(P(zero),4,ink);
   infoList([['横向驱动 · x',fmt(o,1)+' MHz',blue],['纵向失谐 · z',fmt(d,1)+' MHz',orange],['当前跃迁概率',pct((1+r[2])/2),teal]],496,48,57);
   let Q=plot(0,2,0,1,[493,264,218,89],'t/T','P',2);
   Q.fn(x=>p*sin(PI*x)**2);circle(Q((ang/TAU)%2,(1+r[2])/2),5,teal,paper);tickLine(Q(0,p),Q(2,p),purple);
   txt('拖动旋转视角  ·  滚轮缩放',268,400,muted,14);
   report('Ω_eff /(2π)',fmt(f)+' MHz','最大跃迁概率',pct(p),'进动周期 T',fmt(1000/f,1)+' ns');
   say(d===0?'共振时转轴落在赤道面上，轨迹可以到达北极。':'失谐让转轴倾斜。对比当前概率与轨迹能达到的最大值。')
  },{space:true,actions:[['重置共振',v=>[v[0],0,0]],['讲义算例',()=>[6,8,25]]]});
  lesson(1,'Φ = ∫ y(t) δ(t) dt     y(t) = ±1\n|⟨exp(iΦ)⟩| = 横向相干幅度','取 21 个等间隔失谐的自旋。理想瞬时 π 脉冲改变拨动绘景中的相位积累符号。时变示例叠加线性漂移。横轴为演化时长，π 脉冲不消除任意噪声。',[range('π 脉冲位置',10,90,1,'%'),choice('失谐类型','静态','线性漂移'),range('时间 t',0,100,1,'μs')],[[50,0,0],[50,0,50],[50,0,100],[28,0,100],[50,1,100]],(m,k,t)=>{
   let phi=(v,x)=>v*.105*(x+.012*k*x*x),angles=x=>seq(21,i=>2*phi(i/10-1,min(m,x))-phi(i/10-1,x)),amp=x=>{let a=angles(x);return hypot(sum(a.map(cos)),sum(a.map(sin)))/a.length};
   spinDisk(182,194,126,angles(t));captionAt('旋转坐标系 · 拨动相位',182,35);
   let P=plot(0,100,0,1,[375,91,329,217],'t / μs','相干幅度',4);P.fn(amp);tickLine(P(m,0),P(m,1),orange);handle(P(m,1),q=>[P.inv(q)[0],k,t],orange);circle(P(t,amp(t)),6,teal,paper);label('π',P(m,.09),orange,15,0);
   key(68,374,[['单个自旋',blue],['平均矢量',teal],['π 脉冲',orange]],218);report('相位积累符号',t<m?'+1':'−1','当前相干幅度',fmt(amp(t),3),'末态相干幅度',fmt(amp(100),3));say(k?'时间对称的脉冲也无法完全抵消线性漂移。':m===50?'脉冲前后各 50 μs，静态相位在终点抵消。':'移动橙色脉冲，比较两段自由演化的时长。')
  });
  function curie(b,B){
   const g=x=>tanh(b*(x+B))-x,u=b>1?Math.acosh(sqrt(b))/b:0,A=[-1,...[-u-B,u-B].filter(x=>abs(x)<1),1].sort((a,b)=>a-b),roots=[];
   for(let i=1;i<A.length;i++){let l=A[i-1],r=A[i];if(abs(g(l))<1e-10)roots.push(l);if(g(l)*g(r)<0){for(let j=0;j<52;j++){let m=(l+r)/2;if(g(m)*g(l)>0)l=m;else r=m}roots.push((l+r)/2)}}
   return roots.filter((a,i)=>!i||abs(a-roots[i-1])>1e-6)
  }
  lesson(3,'m = tanh[β(m + B)]     β_c = 1  (B = 0)\nG(m) = s(m) + β(m²/2 + Bm)','使用讲义的无量纲耦合。稳定性由鞍点指数 G 的局部极大判断。外场不为零时，局部稳定解可能是亚稳态。曲线由数值求根得到。',[range('冷度 β',.3,2.2,.01),range('外场 B',-.32,.32,.01)],[[.6,0],[1,0],[1.2,0],[1.55,0],[1.55,.18]],(b,B)=>{
   let P=plot(-1,1,-1,1,[62,65,274,274],'m','',4),Q=plot(.3,2.2,-1,1,[437,65,272,274],'β','m',4),roots=curie(b,B);
   captionAt('自洽曲线与直线',196,23);captionAt('磁化度分支',578,23);P.fn(x=>x,muted,-1,1,1.6,[5,4]);P.fn(x=>tanh(b*(x+B)),blue);tickLine(Q(b,-1),Q(b,1),purple);
   for(let x=.3;x<2.2;x+=.009)for(let y of curie(x,B))circle(Q(x,y),1.65,x*(1-y*y)<1?teal:orange);
   for(let m of roots){let c=b*(1-m*m)<1?teal:orange;circle(P(m,m),6,c,paper);circle(Q(b,m),6,c,paper)}
   key(67,389,[['tanh[β(m+B)]',blue],['局部稳定',teal],['临界或不稳定',orange]],222);
   report('冷度 β',fmt(b),'自洽解数',roots.length,'磁化度 m',roots.map(x=>fmt(x,3)).join(' / '));say(B?'外场打破正负磁化的对称性。':b<=1?'零场临界冷度为 1。观察原点处的斜率。':'零解仍然存在，但两条对称的非零分支更稳定。')
  },{actions:[['临界点',()=>[1,0]],['零场低温',()=>[1.2,0]]]});
  lesson(7,'x² + y² = L²     xẋ + yẏ = 0\n(v_B − v_A) · eₙ = 0','示例取 A=(L cos θ,0)，B=(0,L sin θ)。θ 从水平导轨起量，θ 的变化率为 ω。eₙ 从 A 指向 B，沿杆投影记为 v_An 和 v_Bn。两环无摩擦，杆长固定。同一画面中的速度箭头共用比例，反向运动时按视野自动缩放。',[range('构形角 θ',5,85,1,'°'),range('角度变化率 ω',-2,2,.1,'rad/s'),range('杆长 L',1.5,3,.1,'m')],[[18,1,3],[45,1,3],[75,1,3],[40,-1.5,3]],(a,w,L)=>{
   let x=L*cos(a*deg),y=L*sin(a*deg),A=[160+98*x,350],B=[160,350-98*y],v=mul([-x,-y],1/L),d=w*x*y/L;
   line([[160,32],[160,350],[566,350]],grid,12);line([[160,32],[160,350],[566,350]],muted,1.3);line([A,B],ink,7);let scale=w<0?min(25,(395-B[1])/(-w*x)):25,va=[-w*y*scale,0],vb=[0,-w*x*scale];
   for(let [p,z,c,t] of [[A,va,blue,'A'],[B,vb,orange,'B']]){let end=add(p,z),foot=add(p,mul(v,d*scale));tickLine(end,foot);arrow(p,end,c,4);arrow(p,foot,teal,4);handle(p,q=>[acos(clamp((p===A?q[0]-160:350-q[1])/(98*L)))/deg*(p===A?1:-1)+(p===A?0:90),w,L],c);label(t,p,c,p===A?0:-22,p===A?23:0)}
   infoList([['沿杆投影 v_An',fmt(d)+' m/s',blue],['沿杆投影 v_Bn',fmt(d)+' m/s',orange],['沿杆相对速度','0 m/s',teal]],550,88,76);
   report('A 的水平速度',fmt(-w*y)+' m/s','B 的竖直速度',fmt(w*x)+' m/s','杆长 L',fmt(L)+' m');say('拖动 A 或 B。两端速度可以不同，绿色投影始终相同。')
  });
  const csMul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],Fpair=([a,b])=>[mul(add(a,b),Math.SQRT1_2),mul(sub(a,b),Math.SQRT1_2)];
  function braid(v,j){let p=j?Fpair(v):v,r=[csMul(p[0],[cos(-PI/8),sin(-PI/8)]),csMul(p[1],[cos(3*PI/8),sin(3*PI/8)])];return j?Fpair(r):r}
  lesson(10,'F = [[1, 1], [1, −1]] / √2\nR = diag(e^(−iπ/8), e^(3iπ/8))\nB₁ = R     B₂ = F⁻¹RF','三个 Ising σ 任意子，总荷为 σ。基底按前两个 σ 先聚变的信道 1、ψ 排列。时间向上，交换均为正向。选右侧聚变基只改变坐标。',[choice('交换顺序','先左后右','先右后左'),range('已完成交换',0,2),choice('聚变基','(σσ)σ','σ(σσ)')],[[0,0,0],[0,1,0],[0,2,0],[1,2,0],[1,2,1]],(k,n,f)=>{
   let xs=[100,214,328],xs2=[...xs],s=[[1,0],[0,0]];
   for(let i=0;i<2;i++){let j=i^k,y=340-136*i,old=[...xs2];[xs2[j],xs2[j+1]]=[xs2[j+1],xs2[j]];if(i<n)s=braid(s,j);
   for(let a of [2,1,0].sort((a,b)=>+(a===j)-+(b===j))){let path=curve(t=>[mix(xs[a],xs[xs2.indexOf(old[a])],smooth(t)),y-136*t]);line(path,paper,15);line(path,i<n?palette[old[a]]:grid,7)}
   label('B'+(j+1),[48,y-68],i<n?ink:muted,0,0)}
   xs.forEach((x,i)=>node([x,349],'σ',palette[i]));captionAt('时间 ↑   ·   世界线',210,27);if(f)s=Fpair(s);
   let ax=f?601:525;for(let i=0;i<3;i++){let x=487+76*i;txt('σ',x,72,ink,21);line([[x,88],i===2*(1-f)?[x,136]:[ax,136],[563,182]],teal,2.5)}
   label('1 或 ψ',[ax,136],purple,f?50:-50,0);txt('σ',563,194);let cs=s.map(([x,y])=>fmt(x)+(y>=0?' + ':' − ')+fmt(abs(y))+'i');
   infoList([['信道 1 的振幅',cs[0],teal],['信道 ψ 的振幅',cs[1],purple]],475,237,66);
   for(let i=0;i<2;i++)draggable([48,272-i*136],()=>[k,i+1,f],36);report('已完成',n+' / 2','信道 1 概率',pct(norm(s[0])**2),'信道 ψ 概率',pct(norm(s[1])**2));say('点击左侧的交换编号，逐步比较振幅。即使测量概率相同，相对相位仍可能不同。')
  });

  lesson(11,'P_flip = Ω² sin²(Ω_eff t/2) / Ω_eff²\nP_Ramsey = [1 + cos(δT)]/2','Rabi 扫脉宽固定为共振，扫频用共振 π 脉宽。Ramsey 取理想瞬时脉冲，末轴为 −X。图中频率均除以 2π，时间用 μs。',[choice('实验','扫脉宽','扫频','Ramsey'),range('Ω/(2π)',5,40,1,'kHz'),range('自由时间 T',20,160,1,'μs')],[[0,20,40],[1,20,40],[2,20,40],[2,20,140]],(k,f,T)=>{
   let P=plot(k?-60:0,k?60:200,0,1,[64,55,632,290],'','P',5),pi=500/f;
   let func=x=>k===0?sin(PI*f*x/1000)**2:k===2?(1+cos(TAU*x*T/1000))/2:(f/hypot(f,x)*sin(PI*pi*hypot(f,x)/1000))**2;
   P.fn(func,k===2?purple:teal);tickLine(P(k?-60:0,.5),P(k?60:200,.5));let x=k===2?250/T:k?.798685*f:pi;circle(P(x,func(x)),6,orange);if(k)circle(P(-x,func(-x)),6,orange);
   txt(k?'δ/(2π)  ·  kHz':'脉冲时长 t  ·  μs',380,392);report('π 脉宽',fmt(pi,1)+' μs',k?'半高全宽':'振荡周期',k?fmt(2*x)+' kHz':fmt(2*pi)+' μs',k?'中心概率':'首峰概率',pct(func(k?0:pi)));say(['固定频率，橙点是第一次完全翻转。','橙点标记半高位置，比较它们的间距。','两脉冲间等待越久，条纹越密。'][k])
  });
  function tracePulse(k,e,n){let a=1,v=zero;for(let i=0;i<n;i++){let h=(PI+e)/2,u=mul(k&&i%2?ey:ex,sin(h));[a,v]=[a*cos(h)-dot(u,v),add(add(mul(v,cos(h)),mul(u,a)),cross(u,v))]}return abs(a)}
  lesson(12,'y(t) = (−1)ⁿ⁽ᵗ⁾     F_tr = |tr(U_ideal† U)| / 2\n1−F_tr ≈ 2ε² (CP4) 或 ε⁴/8 (XY4)','四次脉冲时刻为 T/8、3T/8、5T/8、7T/8。上图取理想翻号，下图用四元数计算共振下四个同误差脉冲的迹幅损失。近似式中的 ε 用弧度。',[choice('脉冲相位','CP4','XY4'),range('共同过旋 ε',-25,25,.5,'°')],[[0,2],[0,20],[1,20],[1,6]],(k,e)=>{
   let X=i=>80+74*i,d=[];for(let i=0;i<8;i++){let y=78-27*(-1)**floor((i+1)/2);d.push([X(i),y],[X(i+1),y]);if(i%2){line([[X(i),37],[X(i),120]],orange,4);txt(k&&i%4===3?'Y':'X',X(i),23,orange)}}
   line(d,teal,2.5);txt('y(t)',43,76);txt('T',692,54);
   let P=plot(-25,25,0,.38,[88,179,582,163],'ε°','1−F_tr',4);let loss=(j,x)=>1-tracePulse(j,x*deg,4);
   for(let j=0;j<2;j++){let c=j?purple:blue;P.fn(x=>loss(j,x),c,-25,25,k===j?4:1.5);circle(P(e,loss(j,e)),6,c,paper)}
   key(224,390,[['CP4',blue],['XY4',purple]],210);
   report('有符号时长','0','CP4 损失',fmt(loss(0,e),6),'XY4 损失',fmt(loss(1,e),6));say('两序列的翻号时刻相同。改变转轴次序会改变共同过旋的累积。')
  });
  lesson(13,'Uₐ(θ) = exp(−iθSₐ)\nn′ = Rₐ(θ)n','从南极 |1⟩ 出发，采用右手旋转。先作用的门在矩阵乘积的最右边。紫色虚线保留另一种次序的轨迹。',[choice('先后顺序','X → Y','Y → X'),range('每次转角 θ',0,180,1,'°'),range('两步进度',0,2,.01)],[[0,90,0],[0,90,1],[0,90,2],[1,90,2],[1,135,2]],(k,a,t)=>{
   let P=spinball(),v=(q,u)=>spin(spin(south,q?ey:ex,min(u,1)*a*deg),q?ex:ey,max(0,u-1)*a*deg);
   let r=v(k,t),b=v(1-k,2);line(curve(x=>P(v(1-k,x)),0,2),purple,2,[5,5]);circle(P(b),5,purple);P.arc(curve(x=>v(k,x),0,t),teal,3);P.vec(r,teal,'n');infoList([['所选次序',k?'Y → X':'X → Y',teal],['对照次序',k?'X → Y':'Y → X',purple],['两种末态夹角',fmt(acos(clamp(dot(v(k,2),b),-1,1))/deg,1)+'°',blue]],493,85,85);
   report('nₓ',fmt(r[0]),'nᵧ',fmt(r[1]),'n_z',fmt(r[2]));say('相同的旋转角度，交换两个轴的先后顺序，比较两个终点。')
  },{space:true});
  function bessel(n,x){let r=1;for(let j=1;j<=abs(n);j++)r*=x/(2*j);let v=r;for(let i=1;i<29;i++){r*=-x*x/(4*i*(abs(n)+i));v+=r}return n<0&&n%2?-v:v}
  lesson(14,'χ = Ω_z / ω_z     Ωₙ = Jₙ(χ)Ω\nωₙ = ω + nω_z','上图显示 cos[ωt + χ sin(ω_z t)]，载频 60 kHz。下图展示相对载频的偏移及带符号振幅，功率与振幅平方成正比。',[range('调制频率 ω_z/(2π)',2,9,.5,'kHz'),range('调制指数 χ',0,5,.05),range('边带阶数 n',-5,5)],[[4,0,1],[4,2.4,1],[9,2.4,1],[7,4,3]],(f,a,n)=>{
   let P=plot(0,500,-1,1,[68,40,614,95],'μs','驱动',2),Q=plot(-54,54,-.65,1.1,[68,205,614,157],'kHz','Jₙ',4);
   P.path(curve(t=>[t,cos(TAU*.06*t+a*sin(TAU*f*t/1000))],0,500,1100),blue,1.6);
   for(let j=-5;j<=5;j++){let c=j===n?orange:teal;line([Q(j*f,0),Q(j*f,bessel(j,a))],c,5);circle(Q(j*f,bessel(j,a)),4,c)}
   report('调制指数',fmt(a),'第 '+n+' 阶偏移',fmt(n*f,1)+' kHz','Jₙ(χ)',fmt(bessel(n,a),3));say('保持 χ 不变，改变调制频率时，边带振幅保持不变，谱线间隔随之改变。')
  });
  lesson(15,'E = −Σ Jᵢⱼ σᵢ σⱼ      σᵢ = ±1','三角环上零外场的最近邻模型。负耦合偏好相反方向。点击任一自旋翻转它，观察受挫边和所有构型的能量。',[range('构型编号',0,7),choice('边 AB','反铁磁','铁磁')],[[0,0],[1,0],[3,0],[3,1],[4,1]],(n,k)=>{
   let pts=[[199,58],[62,301],[337,301]],spinAt=(m,i)=>m>>i&1?1:-1,en=(m,i)=>spinAt(m,i)*spinAt(m,(i+1)%3)*(i||!k?1:-1),ener=seq(8,m=>sum(seq(3,i=>en(m,i))));
   pts.forEach((p,i)=>{let f=en(n,i)>0;line([p,pts[(i+1)%3]],f?red:teal,4,f?[9,6]:[])});
   pts.forEach((p,i)=>{node(p,spinAt(n,i)>0?'↑':'↓',blue,24);draggable(p,()=>[n^(1<<i),k],29);label('ABC'[i],p,ink,0,i?42:-38)});
   captionAt('八种构型的能量',558,44);ener.forEach((e,i)=>{let x=442+35*i,c=i===n?orange:blue;rect(x,199-max(0,e*34),23,abs(e)*34,c,3);txt(e,x+11,199-e*34-16*Math.sign(e),c);txt(i,x+11,340,i===n?orange:muted)});line([[427,199],[725,199]],muted);key(110,391,[['满足',teal],['受挫',red],['当前构型',orange]],201);
   report('能量 E',ener[n],'受挫边',(ener[n]+3)/2,'基态简并度',ener.filter(x=>x===min(...ener)).length);say(k?'AB 改为铁磁后，三个耦合可以同时满足。':'点击圆圈翻转自旋。全反铁磁三角环至少有一条边受挫。')
  });

  lesson(16,'q(t) = t + ε sin(πt)\nS = ∫ q̇²/2 dt = 1/2 + π²ε²/4','单位质量自由粒子，时间与端点均固定为 0 和 1。这里驻值恰好是极小值，一般的驻作用量原则只要求一阶变分为零。',[range('微扰幅度 ε',-.8,.8,.01)],[[.65],[0],[-.65],[0]],a=>{
   let P=plot(0,1,-.5,1.5,[60,65,263,272],'t','q',4),Q=plot(-.8,.8,0,2.3,[437,65,261,272],'ε','S',4),f=x=>.5+(PI*x)**2/4;
   P.fn(x=>x,muted,0,1,2,[6,4]);P.fn(x=>x+a*sin(PI*x));handle(P(.5,.5+a),p=>[P.inv(p)[1]-.5]);Q.fn(f,blue);circle(Q(a,f(a)),6,orange);captionAt('端点固定的试探路径',192,391);captionAt('作用量与微扰幅度',561,391);
   report('微扰幅度',fmt(a),'作用量 S',fmt(f(a),3),'dS/dε',fmt(PI*PI*a/2,3));say('拖动路径中点。比较正负两次等幅微扰，观察驻值附近的斜率。')
  });
  lesson(17,'E = v₀²/2 − 1     J = v₀\nr(φ) = J² / [1 + (J²−1)cosφ]','取质量 m、引力参数和初始距离均为 1。初速度沿切向，E 为能量，J 为角动量大小。轨迹标记按极角推进，非匀时采样。输入 1.4142 时按临界值 √2 计算。逃逸时只显示有限视野。',[range('切向初速 v₀',.5,1.8,.0001),range('轨道进度',0,100,1,'%')],[[1,0],[1,100],[1.24,60],[1.4142,100],[1.65,90]],(s,t)=>{
   let v=s===1.4142?sqrt(2):s,H=v*v,E=H/2-1,e=abs(H-1),limit=E< -1e-8?TAU:acos(-1/e)-.005,r=a=>H/(1+(H-1)*cos(a)),R=E<-.01?min(6,max(1.5,H/(2-H)*1.07)):4;
   let P=square(R,206,205,151),pos=a=>mul([cos(a),sin(a)],r(a));P.path(curve(pos,0,limit,380));circle(P(0,0),9,orange);circle(P(1,0),5,purple);let u=limit*t/100,rr=r(u);P.inside(()=>circle(P(...pos(u)),7,blue,paper));
   let Q=plot(.18,5,-1.2,1,[444,86,252,229],'r','',3);Q.fn(x=>H/(2*x*x)-1/x,purple);Q.fn(()=>E,orange);circle(Q(min(rr,5),E),5,blue);captionAt('有效势 V_eff 与能量 E',568,44);key(120,391,[['轨道',teal],['有效势',purple],['能量 E',orange]],185);
   report('轨道',abs(E)<1e-8?'抛物线':E>0?'双曲线':e<1e-7?'圆':'椭圆','能量 E',fmt(E,3),'偏心率 e',fmt(e,3));say(rr>R?'轨迹已超出左图视野。能量线的交点给出允许半径的边界。':'圆轨道初速为 1，刚好逃逸的临界初速为 √2。')
  },{actions:[['圆轨道',()=>[1,25]],['逃逸临界',()=>[1.4142,40]]]});
  function spring(a,b,y,c){line([[a,y],...seq(25,i=>[mix(a+12,b-12,i/24),y+8*cos(i*PI)]),[b,y]],c,2)}
  lesson(18,'q¹ = Q₊ + Q₋     q² = Q₊ − Q₋\nQ₊ = A cos t     Q₋ = B cos(ω₋ t + φ)','取广义坐标 q¹、q² 表示两个等质量振子的位移。用 ± 标注两个简正模式 α，A=1−B。时间按同相模态角频率归一化。叠加近频模态，在两侧位移曲线上寻找缓慢变化的包络。',[range('反相振幅 B',0,1,.05),range('反相频率 ω₋',1,1.5,.01),range('相位 φ',0,180,5,'°'),range('时间 t',0,64,.1)],[[0,1.12,0,0],[1,1.12,0,10],[.5,1.12,0,34],[.5,1.2,60,62]],(b,f,h,t)=>{
   let v=(x,k)=>(1-b)*cos(x)+k*b*cos(x*f+h*deg),a=238+81*v(t,1),d=522+81*v(t,-1);
   spring(54,a,93,blue);spring(a,d,93,ink);spring(d,706,93,teal);[54,706].forEach(x=>rect(x-4,57,8,72,muted));node([a,93],'1',blue,24,true);node([d,93],'2',teal,24,true);
   for(let i=0;i<2;i++){let P=plot(0,64,-1.1,1.1,[73,171+i*120,605,83],'t',i?'q²':'q¹',2);P.path(curve(x=>[x,v(x,1-2*i)],0,64,600),i?teal:blue,1.8);circle(P(t,v(t,1-2*i)),5,orange)}
   report('同相振幅 A',fmt(1-b),'位移 q¹',fmt(v(t,1)),'位移 q²',fmt(v(t,-1)));say('B 取 0 或 1 只剩一个简正模式。取 0.5 时观察两侧包络交替起伏。')
  });
  lesson(19,'q̈ + 2βq̇ + ω₀²q = J₀ cos(Ωt)\n|A| = J₀ / √[(ω₀²−Ω²)² + 4β²Ω²]','取复驱动的实部，只显示稳态。自然角频率 ω₀ 与驱动幅度 J₀ 归一化为 1。位移 q 相对驱动力滞后 δ。',[range('驱动角频率 Ω',.1,2,.01),range('阻尼系数 β',.05,.9,.01)],[[.38,.12],[.99,.12],[1.5,.12],[1,.48]],(w,g)=>{
   let A=x=>1/hypot(1-x*x,2*g*x),f=atan2(2*g*w,1-w*w),u=sqrt(max(0,1-2*g*g)),P=plot(0,2,0,max(1.4,A(u)*1.1),[61,74,269,257],'Ω','|A|',4),Q=plot(0,4*PI,-max(1.2,A(w)),max(1.2,A(w)),[427,74,267,257],'Ωt','q',4);
   P.fn(A);tickLine(P(w,0),P(w,A(w)));handle(P(w,A(w)),p=>[P.inv(p)[0],g]);Q.fn(cos,orange);Q.fn(x=>A(w)*cos(x-f),blue);key(78,388,[['振幅响应',teal],['驱动力',orange],['稳态位移',blue]],230);
   report('稳态振幅 |A|',fmt(A(w)),'相位滞后 δ',fmt(f/deg,1)+'°','振幅峰位置',u?fmt(u):'零频');say('拖动左侧振幅曲线上的圆点，观察右图位移相对驱动力的滞后。')
  });
  lesson(20,'φ = t     θ(t) = θ₀ + Δθ sin(νt)\nω = φ̇ e_z + θ̇ e_φ + ψ̇ ē₃','给定欧拉角的运动学示意，竖直轴为固定参考方向。取 ν=3、ψ̇=cos θ₀，主惯量为 (1,1,0.5)。方向箭头分别缩放，大小以顶部读数为准。无章动时可对应自由对称陀螺。加入章动时用惯量张量计算瞬时角动量，外力矩可使 J 改变。',[range('进动角 φ',0,720,1,'°'),range('平均倾角 θ₀',20,55,1,'°'),range('章动幅度 Δθ',0,18,1,'°'),choice('高亮方向','全部','ē₃','ω','J')],[[0,30,0,0],[250,30,0,1],[360,35,12,2],[550,35,12,3],[720,35,12,0]],(a,b,c,k)=>{
   let P=space(279,216,145),t=a*deg,th=x=>(b+c*sin(3*x))*deg,n=x=>[cos(x)*sin(th(x)),sin(x)*sin(th(x)),cos(th(x))],N=n(t),e=[-sin(t),cos(t),0],w=add(add(ez,mul(e,c*deg*3*cos(3*t))),mul(N,cos(b*deg))),L=sub(w,mul(N,.5*dot(w,N)));
   P.vec(mul(ez,1.17),muted,'z');P.arc(curve(n,0,TAU,250),purple,2);P.arc(curve(n,0,t,280),teal,3);
   let ring=(u,v)=>add(mul(N,u),mul(spin(e,N,v+t*cos(b*deg)),.46));
   for(let j=0;j<44;j++){let v=j*TAU/44,h=(j+1)*TAU/44;poly([P(mul(N,-.51)),P(ring(.27,v)),P(ring(.27,h))],blue,.15,.6)}
   P.arc(curve(v=>ring(.27,v),0,TAU),blue,2,false);circle(P(ring(.27,0)),6,red,paper);let vectors=[[N,teal,'ē₃'],[mul(w,.55),orange,'ω'],[L,purple,'J']];
   vectors.forEach(([v,col,s],i)=>{if(k&&k!==i+1)arrow(P(zero),P(v),alpha(col,.34),2);else P.vec(v,col,s,zero,k?4:3)});
   key(117,393,[['对称轴 ē₃',teal],['角速度 ω',orange],['角动量 J',purple]],188);
   infoList([['刚体轴 · 倾角',fmt(th(t)/deg,1)+'°',teal],['进动角 φ',a+'°',blue],['章动速率 θ̇',fmt(3*c*deg*cos(3*t)),orange]],500,92,80);
   report('角速度模长',fmt(norm(w)),'角动量模长',fmt(norm(L)),'倾角变化',c?'有章动':'无章动');say(['红点随刚体自转，绿色轴端绕竖直方向运动。拖动旋转视角。','对称轴 ē₃ 的端点描出进动轨迹，倾角的周期性变化就是章动。','角速度 ω 由进动、章动和自转的贡献相加得到。','角动量 J 由惯量张量作用于 ω 得到，通常与 ω 不平行。'][k])
  },{space:true});
  lesson(21,'L(v) = av²/2     p = L′(v∗) = av∗\nH(p) = pv∗ − L(v∗) = p²/(2a)','曲线上斜率为 p 的切线与纵轴交点为 −H(p)。严格凸二次函数保证切点唯一。',[range('切点 v∗',-1.9,1.9,.01),range('曲率 a',.4,1.8,.05)],[[1.5,1],[-1.4,1],[0,1],[1.2,1.7]],(x,a)=>{
   let P=plot(-2,2,-3.5,3.5,[61,66,267,277],'v','L',4),Q=plot(-3.5,3.5,0,3.5,[435,66,265,277],'p','H',4),p=x*a,v=p*x/2;P.fn(u=>a*u*u/2);P.fn(u=>p*u-v,orange);Q.fn(u=>u*u/(2*a),blue);circle(P(0,-v),5,purple);handle(P(x,v),q=>[P.inv(q)[0],a]);circle(Q(p,v),6,blue);key(70,392,[['拉格朗日量 L',teal],['支撑切线',orange],['哈密顿量 H',blue]],230);
   report('斜率 p',fmt(p),'纵截距',fmt(-v),'H(p)',fmt(v));say('拖动左图切点。右图用切线斜率作横坐标，纵坐标是截距的相反数。')
  });
  lesson(22,'q̇ = p    ṗ = −q − 2γp\n面积比 = exp(−2γt)','单位简谐振子。图中用精确的线性演化矩阵移动初始矩形的每个点，相同时间下比较有无摩擦。',[range('演化时间 t',0,10,.05),range('摩擦 γ',0,.55,.01)],[[0,0],[6.3,0],[2,.15],[9,.15]],(t,g)=>{
   let P=square(2.5,288,211,171,'q','p'),u=sqrt(1-g*g),move=(a,b,s)=>{let c=cos(u*s),d=sin(u*s)/u;return mul([a*(c+g*d)+b*d,b*(c-g*d)-a*d],exp(-g*s))};
   P.path(curve(s=>move(1.4,0,s),0,t,250),orange,1.7,[4,4]);let box=[[.9,-.55],[1.9,-.55],[1.9,.55],[.9,.55]];poly(box.map(p=>P(...p)),blue,.08);poly(box.map(p=>P(...move(...p,t))),teal,.15);
   for(let a of arr(.9,1.9,11))for(let b of arr(-.55,.55,11))circle(P(...move(a,b,t)),2.6,teal);
   infoList([['坐标','q 水平 · p 竖直',muted],['初始面积','1.10',blue],['当前面积',fmt(1.1*exp(-2*g*t),4),teal]],533,86,80);
   report('时间 t',fmt(t),'相空间面积比',pct(exp(-2*g*t)),'散度',fmt(-2*g));say(g?'摩擦使相空间收缩。此时不再满足该哈密顿流的条件。':'观察四角和中心，哈密顿演化保持相面积。')
  });

  lesson(23,'x⁰ = ct     η = diag(1, −1, −1, −1)\nct′ = γ(ct − vx/c)     x′ = γ(x − vt)','取事件 A 为原点，B 固定在图中。只显示一个空间维度。光锥内的类时分离、光锥上的类光分离与锥外类空分离具有不同的时间次序性质。',[range('相对速度 v/c',-.94,.94,.01),choice('事件间隔','类空','类光','类时')],[[0,0],[.8,0],[.8,1],[.8,2],[-.65,2]],(b,k)=>{
   let P=square(3,254,211,170,'x','ct'),[x,t]=[[2,.9],[1.7,1.7],[1,2]][k],g=1/sqrt(1-b*b);
   for(let j of [-3,3])poly([P(-3,j),P(0,0),P(3,j)],blue,.09,1);
   P.fn(z=>b*z,teal);line([P(-3*b,-3),P(3*b,3)],orange,2.5);P.fn(z=>b*(z-x)+t,purple,-3,3,2,[5,5]);circle(P(x,t),6,purple);label('B',P(x,t));label('A',P(0,0),ink,-14,17);
   infoList([['蓝色区域','光锥内部',blue],['运动系时间轴','x′ = 0',orange],['过 A 的同时线','ct′ = 0',teal],['过 B 的同时线','ct′ = '+fmt(g*(t-b*x)),purple]],495,64,74);
   report('ct′ 的差',fmt(g*(t-b*x)),'x′ 的差',fmt(g*(x-b*t)),'间隔平方',fmt(t*t-x*x));say('横轴 x，纵轴 ct。两条同时线重合时，两事件在运动系中同时发生。')
  },{actions:[['类空同时',()=>[.45,0]]]});
  lesson(24,'Δα = ∫∫ K dA     单位球 K = 1\n球面三角形面积 = 两条经线的夹角（弧度）','从赤道出发沿赤道、经线、另一条经线回到起点。每段大圆上用绕大圆法向的三维旋转平行移动切向量。平面对照路径的切向量方向不变。',[range('经度差 α',15,155,1,'°'),range('路径进度',0,3,.01),choice('曲面','球面','平面')],[[75,0,0],[75,1.25,0],[75,3,0],[133,3,0],[133,3,1]],(a,t,k)=>{
   let h=a*deg,B=[cos(h),sin(h),0],P=space(270,208,150);
   function travel(q,v){for(let [i,u,ang] of [[0,ez,h],[1,cross(B,ez),PI/2],[2,ey,PI/2]])v=spin(v,u,ang*clamp(q-i));return v}
   if(!k){P.ball(false);P.arc(curve(q=>travel(q,ex),0,3,240),blue);let p=travel(t,ex),v=travel(t,ey);P.vec(add(ex,mul(ey,.36)),orange,'起点',ex);P.vec(add(p,mul(v,.36)),teal,'当前',p);circle(P(p),5,teal)}
   else{let A=[[99,331],[416,331],[256,77],[99,331]],j=min(2,floor(t)),p=add(A[j],mul(sub(A[j+1],A[j]),t-j));poly(A,blue);arrow(A[0],add(A[0],[0,-62]),orange);arrow(p,add(p,[0,-62]),teal)}
   infoList([['路径','第 '+min(3,floor(t)+1)+' 段',blue],['初始方向','参考箭头',orange],['平行移动','当前箭头',teal]],513,86,79);
   report('曲面',k?'平面':'单位球面','闭合后转角',k?'0°':a+'°','曲率积分',fmt(k?0:h));say('绕一圈回到同一点后，比较橙色和绿色箭头。')
  },{space:true,actions:[['走完整圈',v=>[v[0],3,v[2]]]]});
  lesson(25,'D²ξᵢ/dτ² = κᵢ ξᵢ\n局部示例 κᵢ = (2κ, −κ, −κ)','在自由下落的局部正交标架中，用一阶测地偏离近似。短时间内将真空潮汐矩阵视为常量，图示径向与一个横向分量，初始相对速度为零。',[range('固有时 τ',0,1.35,.01),choice('环境','平直','真空潮汐'),range('潮汐强度 κ',.1,.9,.05)],[[0,1,.6],[1.3,1,.6],[1.3,0,.6],[1.25,1,.9]],(t,k,a)=>{
   let x=Math.cosh(sqrt(2*k*a)*t),y=cos(sqrt(k*a)*t),p=[302,211];circle(p,81,null,muted);tickLine([36,211],[568,211]);tickLine([302,56],[302,366]);
   for(let q of arr(0,TAU,28)){let z=add(p,[81*x*cos(q),81*y*sin(q)]);line([point(...p,81,q),z],grid);circle(z,6,teal,paper)}
   circle(p,6,orange);label('中心球',p,orange,0,19);captionAt('径向 →',300,389);infoList([['径向伸长比',fmt(x),teal],['横向伸长比',fmt(y),blue],['矩阵迹','0',orange]],602,85,78);
   report('径向 ξ₁/ξ₁₀',fmt(x),'横向 ξ₂/ξ₂₀',fmt(y),'体积比',fmt(x*y*y));say('跟踪中心球周围的距离变化。潮汐矩阵无迹并不保证有限时间内体积恒定。')
  });

  "use strict";
  const boundary=(x,k)=>k?2-.8*x+.7*exp(-2.5*x*x)+.15*(x-.2)**4:1+.5*(x-1)**2;
  function dual(l,k){
   let x=1-l,v=boundary(x,0)+l*x;
   if(k){v=Infinity;for(let i=0;i<=1400;i++){let y=-1.5+i/400,s=boundary(y,1)+l*y;if(s<v){x=y;v=s}}}
   return [x,v]
  }
  const bestDual=(()=>{let a=0,b=2.5;for(let i=0;i<32;i++){let m=(a+b)/2;if(dual(m,1)[0]>0)a=m;else b=m}return (a+b)/2})();
  lesson(0,'q(λ) = minᵤ [b(u) + λu]     λ ≥ 0\nd⋆ = max q(λ) ≤ p⋆     t = q(λ) − λu','沿用附件示例。凸边界 b(u)=1+(u−1)²/2。非凸示例在 [−1.5, 2] 上取 b(u)=2−0.8u+0.7 exp(−2.5u²)+0.15(u−0.2)⁴，数值近似求包络。此例在 u≤0 上的最小值位于 0。非凸并不必然产生正对偶间隙。',[range('拉格朗日乘子 λ',0,2.5,.001),choice('值集','凸 · 强对偶','非凸示例')],[[.35,0],[1,0],[1.65,1],[bestDual,1]],(l,k)=>{
   let P=plot(-1.65,2.1,0,4,[55,44,434,307],'u','t',5),[x,q]=dual(l,k),p=boundary(0,k),b=k?bestDual:1,d=dual(b,k)[1],r=k?2:2.1;
   P.inside(()=>{poly([P(-1.5,4),...curve(u=>P(u,boundary(u,k)),-1.5,r),P(r,4)],blue,.11,0);P.fn(z=>boundary(z,k),blue,-1.5,r);P.fn(u=>q-l*u,teal);circle(P(x,boundary(x,k)),6,teal,paper)});
   if(k)line([P(0,p),P(0,d)],red,5);circle(P(0,p),5,orange);circle(P(0,q),5,teal);label('p⋆',P(0,p),orange,-24,-12);label('q(λ)',P(0,q),teal,28,12);
   infoList([['乘子 λ',fmt(l,3),teal],['原最优值 p⋆',fmt(p,3),orange],['对偶最优 d⋆',fmt(d,3),purple],['最优乘子 λ⋆',fmt(b,3),blue]],551,53,74);
   key(57,393,[['下边界 b(u)',blue],['支撑直线',teal],['原最优',orange],['对偶间隙',red]],176);
   report('纵截距 q(λ)',fmt(q,3),'当前差 p⋆ − q',fmt(p-q,3),'间隙 p⋆ − d⋆',fmt(p-d,3));say(k?'此例的最优支撑线仍低于原最优点，红色线段给出对偶间隙。':'把支撑直线的纵截距推到最高。当前差随 λ 改变，本例的最优对偶间隙始终为零。')
  },{actions:[['跳至最优 λ⋆',v=>[v[1]?bestDual:1,v[1]]]]});
  const cloud=(()=>{let r=random(52);return seq(16,()=>{let x=(r()-.5)*5,y=.62*x+(r()-.5)*1.5;return [x,y]}).flatMap(v=>[v,mul(v,-1)])})();
  const pcAngle=atan2(2*sum(cloud.map(([x,y])=>x*y)),sum(cloud.map(([x,y])=>x*x-y*y)))/deg/2;
  lesson(2,'C = XᵀX/(n−1)     方差 = vᵀCv\n重建误差平方和 = Σ ‖xᵢ−(xᵢ·v)v‖²','示例使用已中心化的二维数据，v 是单位方向。这里不另做标准化，以保留各维原尺度。投影方差最大时，正交重建误差最小。',[range('投影轴角度',-90,90,.01,'°'),choice('显示方式','投影与残差','只看投影')],[[78,0],[-55,0],[pcAngle,0],[pcAngle,1]],(a,k)=>{
   let v=[cos(a*deg),sin(a*deg)],P=square(3.45,255,210,166),proj=cloud.map(p=>dot(p,v)),ss=sum(proj.map(x=>x*x)),err=sum(cloud.map(p=>dot(p,p)))-ss;
   P.path([mul(v,-5),mul(v,5)],teal,2.4);cloud.forEach((p,i)=>{let z=P(...mul(v,proj[i]));if(!k){line([P(...p),z],alpha(orange,.63),1.3);circle(P(...p),4.8,blue,paper)}circle(z,3.7,teal,paper,1)});
   let fn=q=>{let [x,y]=P.inv(q),z=atan2(y,x)/deg;return [z>90?z-180:z< -90?z+180:z,k]};
   handle(P(...mul(v,3.16)),fn);area(fn);infoList([['当前轴方向',fmt(a,1)+'°',teal],['第一主成分方向',fmt(pcAngle,1)+'°',blue],['投影保留方差',pct(ss/(ss+err)),purple]],508,60,70);
   line([[483,318],[712,318]],grid,2);for(let x of proj)circle([597+x*36,318],4.5,teal,paper,1);txt('一维投影',595,354,muted,14);
   report('投影样本方差',fmt(ss/31,3),'残差平方和',fmt(err,2),'解释方差比',pct(ss/(ss+err)));say('拖动投影轴，观察投影点的分散程度和各段橙色残差的长度平方和。')
  },{actions:[['对齐第一主成分',v=>[pcAngle,v[1]]]]});
  lesson(4,'min ‖β−b‖²     b = (2, 0.8)\nLasso 约束 ‖β‖₁ ≤ r     Ridge 约束 ‖β‖₂ ≤ r','使用正交设计的简化最小二乘例子。约束半径 r 直接控制可行域，不能把它当作惩罚系数 λ。橙色等高线经过最优点。',[range('约束半径 r',.15,2.8,.01),range('目标第二分量',-.01+0.01,1.6,.01)],[[2.7,.8],[1.65,.8],[.9,.8],[.9,1.4]],(r,b)=>{
   let x=[2,b],m=norm(x),L=r>=2+b?x:r<=2-b?[r,0]:[(r+2-b)/2,(r-2+b)/2],R=mul(x,min(1,r/m));
   [L,R].forEach((v,i)=>{let P=square(3,190+380*i,210,146);captionAt(i?'Ridge · L2':'Lasso · L1',190+380*i,24);P.inside(()=>{poly((i?curve(q=>[r*cos(q),r*sin(q)],0,TAU):[[0,r],[r,0],[0,-r],[-r,0]]).map(z=>P(...z)),teal);for(let d of [.5,1,1.5,2])circle(P(...x),d*146/3,null,grid,1);circle(P(...x),norm(sub(x,v))*146/3,null,orange,2.7);circle(P(...x),5,orange);circle(P(...v),6,teal,paper)})});
   report('Lasso 的 β₂',fmt(L[1]),'Ridge 的 β₂',fmt(R[1]),'半径 r',fmt(r));say('收紧约束。菱形顶点对应一个系数为零，圆形边界通常在两轴之间相切。')
  });
  lesson(5,'A = U Σ Vᵀ     Σ = diag(σ₁, σ₂)\n面积伸缩倍数 = σ₁ σ₂','示例取 Vᵀ 顺时针旋转 35°，U 逆时针旋转 60°。追踪同一个橙色标记和两条直径，避免把单位圆旋转误认为没变化。',[choice('应用到哪一步','单位圆','Vᵀ','Σ Vᵀ','U Σ Vᵀ'),range('σ₁',1,2.4,.05),range('σ₂',0,1,.05)],[[0,2,.65],[1,2,.65],[2,2,.65],[3,2,.65],[3,2,0]],(k,a,b)=>{
   let P=square(2.6,261,208,167),map=v=>{let p=k?rot(v,-35*deg):v;if(k>1)p=[p[0]*a,p[1]*b];return k===3?rot(p,60*deg):p};
   circle(P(0,0),167/2.6,null,muted);poly(curve(t=>P(...map([cos(t),sin(t)])),0,TAU),teal,.1,3);
   for(let j=0;j<2;j++){let q=(35+90*j)*deg,v=map([cos(q),sin(q)]);arrow(P(0,0),P(...v),j?purple:blue,3)}
   circle(P(...map([1,0])),6,orange,paper);infoList([['01   Vᵀ','旋转坐标',k>=1?blue:muted],['02   Σ','沿主轴伸缩',k>=2?teal:muted],['03   U','旋转到目标方向',k>=3?purple:muted]],510,83,80);
   report('当前面积 / π',fmt(k<2?1:a*b),'矩阵 A 的秩',b===0?1:2,'条件数',b?fmt(a/b):'∞');say(['观察单位圆上的橙点。','正交变换保长度，圆上的标记已经转动。','沿两个垂直方向分别伸缩。','再次旋转。把第二个奇异值降至零，观察椭圆。'][k])
  });
  lesson(6,'ẋ = −rx     x₀ = 1     xₖ₊₁ = (1−hr)xₖ\nx(t) = exp(−rt)     稳定衰减条件 0 < hr < 2','冻结标量衰减率 r。前向 Euler 在每一步左端计算速度。倍率为 −1 时等幅振荡，更大的步长会导致发散。',[range('步长 h',.05,1.4,.01),range('衰减率 r',.5,2.5,.05),range('步数',4,20)],[[.1,2,14],[.55,2,14],[1,2,14],[1.08,2,14]],(h,r,n)=>{
   let a=1-h*r,H=max(1.25,abs(a)**n*1.12),P=plot(0,n*h,-H,H,[80,54,610,300],'t','x',5);P.fn(t=>exp(-r*t));let d=seq(n+1,i=>[i*h,a**i]);P.path(d,orange);d.forEach(z=>circle(P(...z),4,orange,paper,1));key(150,397,[['精确解',teal],['显式 Euler',orange]],277);
   report('每步倍率',fmt(a,3),'末值 xₙ',abs(a)**n>999?(a**n).toExponential(1):fmt(a**n,4),'数值行为',abs(a+1)<1e-7?'等幅振荡':a< -1?'发散':a<0?'振荡衰减':a===0?'一步归零':'单调衰减');say('连续解始终衰减。把 h 调过 2/r，比较离散轨迹。')
  },{actions:[['稳定边界',()=>[1,2,10]]]});
  lesson(26,'min ½[(x−2)² + (y−1)²]     x ≤ b\nx⋆ = min(2,b)     λ⋆ = max(0,2−b)','不等式写成 x−b ≤ 0。KKT 互补松弛条件 λ⋆(x⋆−b)=0。边界恰好通过无约束最小点时，约束取等而乘子为零。',[range('边界 b',-1.5,3.5,.01)],[[3.1],[2],[.5],[-1.2],[2]],b=>{
   let x=min(2,b),P=plot(-2,4,-1.5,3.5,[72,55,360,300],'x','y');
   P.inside(()=>{poly([P(-2,-2),P(b,-2),P(b,4),P(-2,4)],teal,.11,0);for(let r of [.5,1,1.5,2,2.5,3])circle(P(2,1),60*r,null,grid);circle(P(2,1),60*(2-x),null,orange,2.6);line([P(b,-2),P(b,4)],teal,3);circle(P(2,1),6,orange);arrow(P(x,1),P(2,1),purple)});
   handle(P(b,2.65),p=>[P.inv(p)[0]]);circle(P(x,1),6,teal,paper);infoList([['无约束极小点','(2, 1)',orange],['约束极小点','('+fmt(x)+', 1)',teal],['互补乘积','0',purple]],515,86,78);
   report('乘子 λ⋆',fmt(2-x),'松弛量',fmt(b-x),'最优值',fmt(.5*(2-x)**2));say(b===2?'边界恰好经过原极小点，乘子仍为零。':'拖动绿色边界，比较约束起作用前后的最小点。')
  },{actions:[['恰好相切',()=>[2]]]});
  lesson(27,'f(x,y) = (x²+10y²)/2\nvₖ₊₁ = μ vₖ − η ∇f     zₖ₊₁ = zₖ + vₖ₊₁','固定起点 (2.5,1.6)，初速度为零。左图取 μ=0。超出窗口时保留实际目标函数读数。',[range('学习率 η',.02,.25,.005),range('动量 μ',0,.95,.05),range('迭代数',1,35)],[[.08,.7,1],[.08,.7,23],[.19,.7,18],[.214,.7,18]],(h,m,n)=>{
   let costs=[0,m].map((k,i)=>{let X=192+378*i,P=square(3,X,211,146),a=[2.5,1.6],v=[0,0],path=[a];for(let j=0;j<n;j++){v=sub(mul(v,k),mul([a[0],10*a[1]],h));a=add(a,v);path.push(a)}
   for(let r of [.6,1.4,2.4,3.6,4.7,5.8])P.path(curve(t=>[r*cos(t),r*sin(t)/sqrt(10)],0,TAU),grid,1.3);
   P.path(path,i?teal:blue,2);P.inside(()=>path.forEach((p,j)=>circle(P(...p),j===n?6:3,j===n?orange:i?teal:blue)));captionAt(i?'带动量':'普通梯度下降',X,24);return .5*(a[0]**2+10*a[1]**2)});
   report('普通损失',fmt(costs[0],4),'动量损失',fmt(costs[1],4),'迭代数',n);say('对照两条路径靠近原点的速度。越出视野表示迭代可能正在发散。')
  });

  lesson(28,'Av = λv     v ≠ 0\nA = diag(2, λ₂)','二维对角例子。叉积的有向面积为零时，v 与 Av 线性相关。λ₂=0 时非零向量也可能被映到零。',[range('方向 θ',0,180,.5,'°'),range('第二特征值 λ₂',-2,2,.1)],[[32,1],[0,1],[90,-1.5],[150,-1.5]],(a,b)=>{
   let P=square(2.25,268,210,166),v=rot([1,0],a*deg),z=[2*v[0],b*v[1]],d=abs(v[0]*z[1]-v[1]*z[0]);circle(P(0,0),166/2.25,null,grid);tickLine(P(...mul(v,-2)),P(...mul(v,2)));arrow(P(0,0),P(...z),orange,5);arrow(P(0,0),P(...v),teal);handle(P(...v),q=>[(atan2(...P.inv(q).reverse())/deg+180)%180,b]);infoList([['原向量 v',v.map(n=>fmt(n)).join(' , '),teal],['变换后 Av',z.map(n=>fmt(n)).join(' , '),orange],['判定',d<1e-6?'特征方向':'方向改变',blue]],513,91,77);
   report('方向',a+'°','像的长度',fmt(norm(z)),'特征值 λ',d<1e-6?fmt(dot(v,z)):'—');say('拖动单位向量。负特征值使箭头反向，但它仍落在原直线上。')
  });
  lesson(29,'u₂ = v₂ − projᵤ₁(v₂)\nprojᵤ₁(v₂) = (v₂·u₁)u₁ / (u₁·u₁)','示例取 u₁=(2,0)。当 v₂ 与 u₁ 共线，第二个正交余量为零，不能再单位化。',[range('v₂ 横坐标',-2.5,2.5,.05),range('v₂ 纵坐标',-2.5,2.5,.05),choice('步骤','输入','投影','减去投影')],[[1.5,1.8,0],[1.5,1.8,1],[1.5,1.8,2],[2,0,2]],(x,y,k)=>{
   let P=square(3,277,210,168),O=P(0,0),v=P(x,y);arrow(O,P(2,0),muted,5);arrow(O,v,blue);if(k){tickLine(v,P(x,0),orange);arrow(O,P(x,0),orange,3)}if(k===2){tickLine(v,P(0,y));arrow(O,P(0,y),teal,4)}handle(v,p=>[...P.inv(p),k],blue);
   infoList([['输入 v₂','('+fmt(x,1)+', '+fmt(y,1)+')',blue],['投影','('+fmt(x,1)+', 0)',orange],['余量 u₂','(0, '+fmt(y,1)+')',teal]],508,88,78);report('‖v₂‖',fmt(hypot(x,y)),'‖u₂‖',fmt(abs(y)),'正交基维数',y?2:1);say(y?'拖动蓝色向量。橙色投影与绿色余量之和还原输入。':'余量为零，两向量不能张成二维空间。')
  });
  lesson(30,'Q = 2x² + 2bxy + y²\ntan(2θ) = 2b     λ± = (3 ± √(1+4b²))/2','把坐标轴逆时针转动 θ，令交叉项系数为零可读出主轴。图中画出正负等值线。',[range('交叉项参数 b',-2,2,.01),range('坐标轴 θ',-60,60,.01,'°')],[[0,0],[1,0],[1,31.72],[1.8,37.24]],(b,t)=>{
   let P=square(3,252,211,167),a=t*deg,u=atan2(2*b,1)/2,l=1.5+hypot(.5,b),r=3-l;
   P.inside(()=>{for(let k of [-2,-1,1,2,4,6])for(let sign of [-1,1]){let pts=[];for(let q of arr(0,TAU,640)){let d=l*cos(q)**2+r*sin(q)**2;if(k/d>0&&abs(k/d)<40){pts.push(P(...rot(mul([cos(q),sin(q)],sqrt(k/d)),u)))}else{line(pts,k>0?blue:orange,2);pts=[]}}line(pts,k>0?blue:orange,2);break}
   for(let i=0;i<2;i++){let v=rot([3,0],a+i*PI/2);arrow(P(...mul(v,-1)),P(...v),teal)}});
   infoList([['第一主轴角度',fmt(u/deg)+'°',teal],['旋转后交叉项',fmt(2*b*cos(2*a)-sin(2*a),3),purple],['等值线',r>0?'椭圆':'双曲线',blue]],489,87,80);
   report('λ₊',fmt(l),'λ₋',fmt(r),'型态',r>0?'正定':'不定');say('绿色为所选坐标轴。对准主轴后，交叉项消失。')
  },{actions:[['对齐主轴',v=>[v[0],atan2(2*v[0],1)/deg/2]]]});
  lesson(31,'X ∼ Exp(1)     X̄ = Σ Xᵢ/n\nE[X̄] = 1     SD(X̄) = 1/√n','固定随机种子，从指数分布独立抽样。每次取 n 个值，显示首组原始样本和所有组的均值。最右柱包含超出图示范围的样本。',[range('每组样本量 n',1,60),range('重复组数',20,1200,20),range('随机种子',1,25)],[[1,100,3],[1,1000,3],[8,1000,3],[45,1000,3]],(n,N,seed)=>{
   let rand=random(seed),first=[],means=seq(N,j=>sum(seq(n,()=>{let v=-log(1-rand());if(!j)first.push(v);return v}))/n),m=sum(means)/N;
   [null,first,means].forEach((data,i)=>{let x=39+i*248,A=seq(18,k=>i?0:exp(-k/5));if(i)data.forEach(v=>A[min(17,floor(v*5))]++);let top=max(...A);A.forEach((v,j)=>{let h=v/top*211;rect(x+j*11,325-h,10,h,palette[i],2)});line([[x,325],[x+198,325]],muted);tickLine([x+55,88],[x+55,325]);captionAt(['总体密度','第一组样本','均值分布'][i],x+99,48);[0,1,2,3].forEach(v=>txt(v,x+v*55,346,muted,13))});
   txt('同一横轴 · 柱高按各图峰值归一化',380,389,muted,14);
   report('均值的平均值',fmt(m,3),'实测标准差',fmt(sqrt(sum(means.map(v=>(v-m)**2))/(N-1)),3),'理论标准差',fmt(1/sqrt(n),3));say('增大 n 会压缩均值分布。增加组数主要使它更平滑。')
  });
  lesson(32,'P(A∣B) = P(A∩B)/P(B)\nP(B∣A) = P(A∩B)/P(A)','在均匀平面上按面积取概率。两圆半径分别为 110 和 78，交叠透镜由两段圆弓形组成。',[range('圆心距离',0,210),choice('给定条件','已知 B','已知 A')],[[170,0],[72,0],[72,1],[20,1]],(d,k)=>{
   let a=110,b=78,A=[232-d/2,207],B=[232+d/2,207],f=(x,y)=>{let v=acos(clamp((x*x+d*d-y*y)/(2*d*x),-1,1));return x*x*(v-sin(v)*cos(v))},I=d<=32?PI*b*b:d>=188?0:f(a,b)+f(b,a),p=I/(PI*b*b),q=I/(PI*a*a);
   circle(A,a,alpha(blue,k?.22:.05),blue,2.5);circle(B,b,alpha(orange,k?.05:.22),orange,2.5);ctx.save();ctx.beginPath();ctx.arc(...A,a,0,TAU);ctx.clip();circle(B,b,alpha(teal,.6));ctx.restore();label('A',A,blue,-77,0);label('B',B,orange,55,0);handle(B,z=>[2*(z[0]-232),k],orange);
   infoList([['交集占 B',pct(p),orange],['交集占 A',pct(q),blue],['给定集合',k?'A':'B',teal]],515,80,80);
   report('P(A∣B)',pct(p),'P(B∣A)',pct(q),'当前条件概率',pct(k?q:p));say('拖动橙色圆心改变重叠面积，再切换条件，比较同一交集占两个集合的比例。')
  });
  lesson(33,'pᵧ(y) = Σₓ p(x,y)\np(y∣x) = p(x,y)/Σᵧ p(x,y)','行对应 X，列对应 Y。先对矩阵按列求和得到 Y 的边缘分布，再把指定一行除以行和得到条件分布。',[choice('选中 X','第 1 行','第 2 行','第 3 行'),range('左上角权重',1,30)],[[0,12],[1,12],[2,12],[0,30]],(k,w)=>{
   let A=[[w,8,3],[3,10,15],[5,20,24]],S=sum(A.flat()),m=seq(3,j=>sum(A.map(row=>row[j]))/S),r=sum(A[k]);
   A.forEach((row,i)=>row.forEach((a,j)=>{let x=55+j*93,y=91+i*79;rect(x,y,85,70,alpha(teal,.06+.68*a/30),8,i===k?teal:grid,2);txt(fmt(a/S,3),x+42,y+35,ink,17);draggable([x+42,y+35],()=>[i,w],44)}));
   captionAt('联合分布 p(x,y)',185,42);captionAt('Y 的三种取值',546,42);
   m.forEach((v,j)=>{let x=415+j*98;[v,A[k][j]/r].forEach((z,i)=>{rect(x+i*34,320-z*315,31,z*315,i?teal:blue);txt(fmt(z,2),x+i*34+15,306-z*315,ink,13)});txt('Y = '+(j+1),x+33,342,muted,14)});
   key(395,389,[['边缘概率',blue],['条件概率',teal]],174);
   report('P(X = '+(k+1)+')',fmt(r/S,3),'首列边缘概率',fmt(m[0],3),'首列条件概率',fmt(A[k][0]/r,3));say('点击表格的一行。原行之和一般小于 1，条件化之后三根绿柱的高度之和为 1。')
  });
  lesson(34,'a/b = (a×k)/(b×k)     k > 0','固定整个长条的长度，每一份等分为 k 小份。颜色覆盖的总长度不变。',[range('分母 b',2,10),range('涂色份数 a',0,10),range('细分倍数 k',1,8)],[[2,1,1],[2,1,4],[5,3,4],[5,3,7]],(b,a,k)=>{
   for(let j of [1,k]){let y=j===1&&k!==1?94:254;for(let r=0;r<2;r++){if(k!==1&&r)break;let z=k===1?94+r*160:y;seq(b*j,i=>rect(70+i*620/(b*j),z,620/(b*j)-1,72,i<a*j?teal:soft,1,grid));txt(a*j+' / '+b*j,380,z-31,ink,24)}}
   report('原分数',a+'/'+b,'等值分数',a*k+'/'+(b*k),'着色比例',pct(a/b));say(a>b?'此例仅展示一个整体，请减小涂色份数。':'检查两条色块的右端是否重合。每份被等分，着色比例保持不变。')
  },{normalize:v=>[v[0],min(v[1],v[0]),v[2]]});
  lesson(35,'|x| = √(x²) = |−x|','数轴上的绝对值是点到原点的距离，距离不会是负数。',[range('数轴上的点 x',-6,6,.1)],[[4.5],[0],[-4.5],[-1.5]],x=>{
   let X=a=>380+a*50;arrow([48,205],[719,205],muted,2);for(let i=-6;i<=6;i++){line([[X(i),197],[X(i),213]],muted);txt(i,X(i),236,muted)}
   for(let j of [1,-1]){let z=X(x*j),y=j===1?119:299,c=j===1?teal:blue;tickLine([z,205],[z,y]);tickLine([380,205],[380,y]);arrow([380,y],[z,y],c,4);label('距离 '+fmt(abs(x),1),[(380+z)/2,y],c,0,-24,18);circle([z,205],6,c)}
   handle([X(x),205],q=>[(q[0]-380)/50]);area(q=>[(q[0]-380)/50]);report('x',fmt(x,1),'相反数',fmt(-x,1),'绝对值',fmt(abs(x),1));say('把绿色点拖过原点。两个点到原点的距离始终相等。')
  });
  lesson(36,'∫₀¹ 2x f(x²) dx = ∫₀¹ f(u) du\n∫₀¹ −2x f(1−x²) dx = ∫₁⁰ f(u) du','取 f(u)=u+1。橙色区间在两幅图中一一对应，显示的是精确有向积分，递减换元时右图由大到小积分。',[range('分割点 x',.05,.9,.01),choice('变量替换','u = x²','u = 1−x²')],[[.1,0],[.87,0],[.87,1],[.26,1]],(a,k)=>{
   let u=x=>k?1-x*x:x*x,b=a+.1,v=u(a),w=u(b),F=x=>x+x*x/2;
   for(let j=0;j<2;j++){let P=plot(0,1,j||!k?0:-2.6,j?2.2:k?.3:4.2,[58+370*j,69,279,272],j?'u':'x','',4),fn=x=>j?1+x:(k?-2:2)*x*(1+u(x)),z=j?v:a,d=j?w:b;
   poly([P(z,0),...curve(x=>P(x,fn(x)),z,d),P(d,0)],orange,.35);P.fn(fn,j?blue:teal);arrow(P(z,0),P(d,0),orange,4);captionAt(j?'换元后 · '+(k?'1 → 0':'0 → 1'):'换元前 · 0 → 1',194+370*j,26);if(!j)handle(P(a,fn(a)),p=>[P.inv(p)[0],k])}
   report('Δx','0.10','Δu',fmt(w-v,3),'局部有向积分',fmt(F(w)-F(v),4));say('拖动分割点。两块区域宽度不同，对应的有向积分相等。')
  });

  function tiles(a,b){
   let x=0,y=0,rows=[];
   while(a*b){let l=max(a,b),s=min(a,b),q=floor(l/s),r=l%s;
   rows.push({x,y,a,b,l,s,q,r});if(a>=b){x+=q*s;a=r}else{y+=q*s;b=r}}
   return rows
  }
  lesson(37,'a = qb + r     gcd(a,b) = gcd(b,r)','每轮去掉 q 个边长为 b 的正方形。余数 r 为 0 时，最后一个正方形的边长就是最大公因数。',[range('第一条边 a',4,40),range('另一边 b',2,25),range('轮次',1,8)],[[34,21,1],[34,21,7],[28,16,1],[28,16,3]],(a,b,k)=>{
   let rows=tiles(a,b),d=min(392/a,310/b),X=220-d*a/2,Y=210-d*b/2,t=rows[k-1];
   rect(X,Y,a*d,b*d,soft,0,muted);captionAt(a,220,Y-18);txt(b,X-11,210);
   rows.forEach(({x,y,a,b,l,s,q,r},j)=>{let c=palette[j%5];
   if(j<k)for(let i=0;i<q;i++){let u=X+(x+(a>=b?i*s:0))*d,v=Y+(y+(a<b?i*s:0))*d;rect(u,v,s*d,s*d,alpha(c,j===k-1?.25:.1),0,c);if(s*d>25)txt(s,u+s*d/2,v+s*d/2,c,16)}
   boxText(461,49+j*43,255,36,l+' = '+q+' × '+s+' + '+r,c,j<k)});
   report('商 q',t.q,'余数 r',t.r,'最大公因数',t.r?'继续分割':t.s);say(t.r?'空白窄条的边长为 '+t.s+' 和 '+t.r+'，下一轮只需处理它。':'余数为零。最后一个正方形的边长 '+t.s+' 同时整除两条初始边。')
  },{normalize:([a,b,k])=>[a,b,min(k,tiles(a,b).length)],actions:[['再铺一轮',([a,b,k])=>[a,b,k+1]]]});
  lesson(38,'|G| = |G·x| × |Stab(x)|     G = D₄','D₄ 有 4 个旋转和 4 个反射。稳定子由保持原着色不变的所有操作组成。',[choice('顶点着色','单点','对角','相邻','同色'),range('群元素编号',0,7)],[[0,0],[0,7],[1,1],[1,6],[2,3],[3,7]],(k,j)=>{
   let a=['1000','1010','1100','1111'][k],act=i=>seq(4,n=>a[(i<4?n+i:12-n-i)%4]).join(''),states=seq(8,act),names=['e','r','r²','r³','s','rs','r²s','r³s'],stable=names.filter((v,i)=>states[i]===a);
   function shape(x,y,r,z){let p=seq(4,t=>point(x,y,r,PI*.5*t-PI*.75));poly(p,muted,.05);p.forEach((u,i)=>circle(u,r*.16,z[i]==1?orange:blue,paper,2))}
   shape(155,191,111,states[j]);captionAt('当前操作  '+names[j],155,44);captionAt('稳定子  { '+stable.join(', ')+' }',155,341,teal,280);
   states.forEach((s,i)=>{let x=365+i%4*95,y=117+175*floor(i/4);if(i===j)rect(x-43,y-57,86,123,soft,8,teal);shape(x,y,41,s);txt(names[i],x,y+46,s===a?teal:muted,17);draggable([x,y],()=>[k,i],44)});
   report('群的阶',8,'轨道大小',new Set(states).size,'稳定子大小',stable.length);say('点击右侧图形施加操作。绿色标记的操作保留初始着色，相同的图形只算一个轨道元素。')
  });
  lesson(39,'X ×ₛ Y = { (x,y) ∈ X × Y ∣ f(x) = g(y) }','左上角是满足等式的元素对。向右再向下与向下再向右的终点相同，才属于纤维积。',[choice('f(b) 的像','0','1','2'),choice('选取 x','a','b','c'),choice('选取 y','u','v','w','z')],[[0,0,0],[1,1,1],[2,1,1],[2,1,3],[0,2,2]],(b,x,y)=>{
   let f=[0,b,2],g=[0,1,2,2],X='abc',Y='uvwz',n=0;
   for(let i=0;i<3;i++){txt(X[i]+' → '+f[i],69,130+i*74);for(let j=0;j<4;j++){let p=[145+68*j,130+74*i],ok=f[i]===g[j];n+=ok;boxText(p[0]-30,p[1]-29,60,58,ok?'✓':'×',teal,ok);if(i===x&&j===y)rect(p[0]-31,p[1]-30,62,60,'transparent',7,orange,3);draggable(p,()=>[b,i,j],32);if(!i)txt(Y[j]+'→'+g[j],p[0],68,muted,14)}}
   let u=f[x],v=g[y],ok=u===v;captionAt('X × Y',201,351);let pts=[[481,103],[667,103],[481,265],[667,265]];
   for(let [a,d,c] of [[0,1,blue],[0,2,purple],[1,3,blue],[2,3,purple]])arrow(pts[a],add(pts[d],mul(unit(sub(pts[a],pts[d])),34)),c);
   pts.forEach((p,i)=>node(p,['('+X[x]+','+Y[y]+')',X[x],Y[y],ok?u:u+'≠'+v][i],i===3&&!ok?red:teal,32));txt('f',689,183,blue);txt('g',574,283,purple);captionAt(ok?'两条路径相等':'两条路径不等',574,351,ok?teal:red);
   report('f(x)',u,'g(y)',v,'纤维积大小',n);say('点选左侧任意一格检查两条路径。改变 f(b) 只会影响中间一行。')
  });
  lesson(40,'sᵤ∣U∩V = sᵥ∣U∩V  ⇒  存在唯一胶合截面','在连续函数层中，两个局部函数在整个交集上一致，才能原样拼为覆盖区域上的函数。开端点用空心圆表示。',[range('V 的左端点',1,5.9,.1),choice('局部函数','一致','只交一点','平移')],[[2,0],[4,1],[1,1],[4.5,2],[2.8,0]],(a,k)=>{
   let P=plot(0,9,-3,3,[70,51,617,264],'x','s'),f=x=>sin(x),g=x=>f(x)+(k===1?.5*(x-(a+6)/2):k===2?.8:0);
   rect(P.x(a),51,P.x(6)-P.x(a),264,alpha(teal,.08),0);P.fn(f,blue,0,6,4);P.fn(g,orange,a,9,3,[7,5]);for(let [l,r,F,c,y,t] of [[0,6,f,blue,362,'U'],[a,9,g,orange,393,'V']]){line([[P.x(l),y],[P.x(r),y]],c,4);txt(t,42,y,c);for(let z of [l,r]){circle(P(z,F(z)),5,paper,c);circle([P.x(z),y],6,paper,c)}}
   handle([P.x(a),393],p=>[P.inv(p)[0],k],orange);captionAt('U ∩ V',(P.x(a)+P.x(6))/2,33,teal);
   report('交集宽度',fmt(6-a,1),'交集上相等',k? k===1?'一处':'零处':'处处','能否胶合',k?'否':'是');say(k?'局部函数必须保留原值。交集内任意一点有两个值，就无法胶合。':'在重叠区域任选一条曲线都给出同一个值。')
  });

  const samples=[[1,2],[1.4,3],[2,1],[2.3,2.4],[2.6,4],[3,2.8],[2,7],[3.1,8],[2.2,8.7],[4,7.3],[4.3,5],[5,5.7],[6,3],[6.5,1.8],[7,3.5],[7.8,2],[8.7,3.1],[7,7],[6.7,8.2],[8,6],[8.8,7.5],[8,8.6],[9,9]];
  function divider(P,[a,b],c,d=[]){let v=sub(a,b),m=mul(add(a,b),.5),u=mul(rot(unit(v),PI/2),16);if(norm(v))P.path([add(m,u),sub(m,u)],c,2,d)}
  lesson(41,'J = Σᵢ ‖xᵢ − μ_{cᵢ}‖²     μⱼ = Σ_{cᵢ=j} xᵢ / nⱼ','奇数步分配样本，偶数步将每个质心移到对应样本的均值。遇到空簇保留原质心。',[range('μ₁ 横坐标',0,10,.1),range('μ₁ 纵坐标',0,10,.1),range('μ₂ 横坐标',0,10,.1),range('μ₂ 纵坐标',0,10,.1),range('操作步数',0,10)],[[1,2,3,4,0],[1,2,3,4,8],[3,8,4,1,0],[3,8,4,1,6]],(a,b,c,d,k)=>{
   let P=plot(0,10,0,10,[63,42,335,335]),centers=[[a,b],[c,d]],prev=centers,labels=[],history=[];
   for(let i=0;i<k;i++){
   if(i%2===0)labels=samples.map(p=>+(norm(sub(p,centers[0]))>norm(sub(p,centers[1]))));
   else{prev=centers;centers=centers.map((u,j)=>{let pts=samples.filter((p,t)=>labels[t]===j);return pts.length?mul(pts.reduce(add),1/pts.length):u})}
   history.push(sum(samples.map((p,j)=>norm(sub(p,centers[labels[j]]))**2)))}
   let C=[teal,orange];divider(P,prev,muted,[4,6]);divider(P,centers,ink);
   samples.forEach((p,i)=>{if(k)line([P(...p),P(...centers[labels[i]])],alpha(C[labels[i]],.19),1.3);circle(P(...p),5,C[labels[i]]||muted)});
   [[a,b],[c,d]].forEach((p,i)=>{circle(P(...p),11,null,C[i]);draggable(P(...p),u=>i?[a,b,...P.inv(u),0]:[...P.inv(u),c,d,0])});
   centers.forEach((p,i)=>node(P(...p),'μ'+(i+1),C[i],16,true));
   captionAt('簇内平方和 J',580,68);let T=plot(0,10,0,max(50,...history)*1.1,[482,101,222,172],'步','',4);T.path(history.map((v,i)=>[i+1,v]));history.forEach((v,i)=>circle(T(i+1,v),4,i%2?orange:teal));
   key(466,340,[['分配样本',teal],['更新质心',orange]],134);report('操作',!k?'初始化':k%2?'分配':'更新','两簇样本数',k?labels.filter(v=>!v).length+' / '+sum(labels):'—','J',k?fmt(history.at(-1)):'—');say('拖动初始质心重设分组。更新后，空心圈表示初始位置，虚线表示上次边界。')
  },{actions:[['重新分配',([a,b,c,d,k])=>[a,b,c,d,min(9,k+(k%2?2:1))]],['更新质心',([a,b,c,d,k])=>[a,b,c,d,k+(k%2?1:2)]]]});
  lesson(42,'wᵀx + b = 0     间隔宽度 = 2 / ‖w‖','两类各有一个 y=0 的最近点，其他点都位于两侧外部。两凸包的距离在本例恰为横坐标之差。',[range('负类支撑点 x',-3,-.1,.1),range('正类支撑点 x',.1,3,.1),range('远点 x',3.2,5,.1)], [[-1,1,4],[-1,1,3.2],[-2.8,1,4.9],[-.5,.3,4]],(a,b,c)=>{
   let P=plot(-5.5,5.5,-3,3,[67,50,626,310],'x₁','x₂'),m=(a+b)/2;
   rect(P.x(a),50,P.x(b)-P.x(a),310,alpha(teal,.08),0);
   for(let x of [a,b,m])P.path([[x,-3],[x,3]],x===m?teal:muted,2,x===m?[]:[6,4]);
   for(let s of [-1,1])for(let [x,y] of [[3.5,-1],[4,2],[4.7,-2],[3.2,.6],[5,.5]])circle(P(s*x,s*y),6,s<0?blue:orange);
   handle(P(a,0),p=>[P.inv(p)[0],b,c],blue);handle(P(b,0),p=>[a,P.inv(p)[0],c],orange);handle(P(c,-1.4),p=>[a,b,P.inv(p)[0]],orange);
   arrow(P(a,1.5),P(b,1.5));arrow(P(b,1.5),P(a,1.5));label('间隔 '+fmt(b-a,1),P(m,1.5),teal);label('远点',P(c,-1.4),orange);
   report('分界线 x₁',fmt(m),'‖w‖',fmt(2/(b-a)),'间隔宽度',fmt(b-a));say('移动橙色远点，间隔保持不变。沿横轴拖动任一支撑点，分界线随之移动。')
  });
  lesson(43,'ŷ = arg maxₖ Σ_{i∈N_K(x)} 1[yᵢ = k]','欧氏距离排序，等距时按样本索引选取。色块由网格采样得到，圆与计票按实际查询点精确计算。',[range('查询点 x',0,10,.1),range('查询点 y',0,10,.1),range('邻居数 K',1,15,2)],[[4,5,1],[7,3,3],[4.5,5.2,5],[4,2,13]],(x,y,k)=>{
   let P=plot(0,10,0,10,[62,41,336,336]),C=[blue,orange],s=samples.map(([x,y],i)=>({x,y,c:+((x>5)!==(i===14||i===5))})),near=(a,b)=>s.map(p=>({...p,d:(p.x-a)**2+(p.y-b)**2})).sort((a,b)=>a.d-b.d).slice(0,k),votes=n=>sum(n.map(t=>t.c)),n=near(x,y),v=votes(n),c=C[+(v>k/2)];
   for(let i=0;i<30;i++)for(let j=0;j<30;j++)rect(P.x(i/3),P.y((j+1)/3),11.5,11.5,alpha(C[+(votes(near((i+.5)/3,(j+.5)/3))>k/2)],.095),0);
   P.inside(()=>circle(P(x,y),sqrt(n.at(-1).d)*33.6,alpha(c,.05),c));
   s.forEach(t=>circle(P(t.x,t.y),5,C[t.c]));n.forEach(t=>circle(P(t.x,t.y),9,null,C[t.c]));handle(P(x,y),p=>[...P.inv(p),k],ink);
   area(p=>[...P.inv(p),k]);captionAt('最近的 '+k+' 名邻居',577,107);[k-v,v].forEach((a,i)=>{boxText(468,152+88*i,64,44,(i?'乙':'甲')+' '+a,C[i]);rect(544,160+88*i,166*a/k,28,C[i])});
   report('甲类票数',k-v,'乙类票数',v,'预测类别',v>k/2?'乙':'甲');say('拖动查询点，带外圈的样本参与投票。观察局部异类样本附近的边界如何随 K 变化。')
  });
  const scores=[.94,.91,.85,.8,.74,.7,.65,.56,.52,.46,.43,.37,.31,.29,.23,.15,.12,.04],truth=[1,1,0,1,1,0,1,1,0,0,1,0,0,1,0,0,0,0];
  lesson(44,'TPR = TP/(TP+FN)     FPR = FP/(FP+TN)\nPrecision = TP/(TP+FP)     Recall = TPR','固定类别内的分数分布，以重复负例调整正例比例。预测分数不小于阈值时判正，无预测正例时精确率未定义，曲线以 1 作端点约定。',[range('分数阈值',0,1,.01),choice('负例重复倍数','1 倍','4 倍','12 倍')],[[.95,0],[.2,0],[.5,0],[.5,2],[.8,2]],(t,i)=>{
   let w=[1,4,12][i],calc=t=>{let a=sum(truth.map((v,i)=>v*+(scores[i]>=t))),b=w*(scores.filter(v=>v>=t).length-a);return [a,b,8-a,10*w-b,a/8,b/(10*w),a+b?a/(a+b):1]},vals=calc(t),[a,b,c,d,r,f,p]=vals;
   captionAt('实际 ↓     预测 →',131,73);['正','负'].forEach((s,i)=>{txt(s,110+i*85,122);txt(s,44,176+i*81)});['TP','FN','FP','TN'].forEach((s,i)=>boxText(70+i%2*85,139+floor(i/2)*81,80,75,s+' '+[a,c,b,d][i],i%3?orange:teal));
   for(let j=0;j<2;j++){let X=300+j*235,P=plot(0,1,0,1,[X,107,172,172],j?'R':'FPR',j?'P':'TPR',2);captionAt(j?'PR':'ROC',X+86,54);let pairs=[1,...scores].map(v=>{let t=calc(v);return j?[t[4],t[6]]:[t[5],t[4]]});P.path(pairs,blue);circle(P(...(j?[r,p]:[f,r])),7,orange,paper,2)}
   let X=v=>60+v*640;line([[60,361],[700,361]],muted);scores.forEach((v,j)=>circle([X(v),361],6,truth[j]?teal:orange));handle([X(t),341],p=>[(p[0]-60)/640,i]);line([[X(t),341],[X(t),379]],ink);txt('0',40,360);txt('1',720,360);
   report('TPR',pct(r),'FPR',pct(f),'精确率',a+b?pct(p):'无预测正例');say('拖动下方阈值，右侧样本判正。当前正例占 '+pct(8/(8+10*w))+'，增加负例时 ROC 上的点不动。')
  });

  lesson(45,'γᵢₖ = πₖ φₖ(xᵢ) / Σⱼ πⱼ φⱼ(xᵢ)\nμₖ ← Σᵢ γᵢₖ xᵢ / Σᵢ γᵢₖ','一维双高斯混合。E 步计算责任度，M 步更新均值、方差和混合权重。σ 下限为 0.15。',[range('初始 μ₁',-4,0,.1),range('初始 μ₂',0,4,.1),range('半步编号',0,16)], [[-3,.2,0],[-3,.2,8],[-.3,3,0],[-.3,3,13]],(a,b,k)=>{
   let S=[-3,-2.7,-2.3,-2,-1.8,-1.4,-1,-.4,.1,.6,1.1,1.5,1.8,2.1,2.3,2.7,3.1],M=[[a,1.5,.5],[b,1.5,.5]],D=(x,[m,s,w])=>w*exp(-.5*((x-m)/s)**2)/(s*sqrt(TAU)),L=x=>sum(M.map(m=>D(x,m))),R=[];
   for(let j=1;j<=max(1,k);j++)if(j%2)R=S.map(x=>D(x,M[0])/L(x));else M=M.map((_,i)=>{let W=R.map(v=>i?1-v:v),n=sum(W),m=dot(W,S)/n;return [m,max(.15,sqrt(dot(W,S.map(x=>(x-m)**2))/n)),n/S.length]});
   let P=plot(-5,5,0,max(.35,...M.map(m=>D(m[0],m)*1.2)),[60,61,648,229],'x','p(x)');P.fn(L,ink);M.forEach((m,i)=>{P.fn(x=>D(x,m),palette[i]);tickLine(P(m[0],0),P(m[0],D(m[0],m)),palette[i])});
   S.forEach((x,i)=>{circle(P(x,0),4,ink);rect(P.x(x)-6,334,12,58,blue,2);if(k)rect(P.x(x)-6,334,12,58*R[i],teal,2);else rect(P.x(x)-6,334,12,58,grid,2)});
   key(186,23,[['分量 1',teal],['分量 2',blue],['混合密度',ink]]);report('阶段',k?k%2?'E 步':'M 步':'初始','μ₁ / μ₂',fmt(M[0][0])+' / '+fmt(M[1][0]),'对数似然',fmt(sum(S.map(x=>log(L(x))))));say('下方每根色条对应一个样本。E 步改变颜色比例，M 步用这组比例重新估计两条曲线。')
  },{actions:[['执行下一半步',([a,b,k])=>[a,b,(k+1)%17]]]});
  lesson(46,'Gini = 1 − Σₖ pₖ²     G = (nₗGₗ + nᵣGᵣ)/n','二分类示意，左右分别收集 x ≤ t 和 x > t 的样本。遍历相邻样本中点选取最优切分。',[range('切分阈值 t',1.5,17.5,.5)],[[2.5],[9.5],[14.5],[5.5]],t=>{
   let s=[0,0,1,0,0,0,0,1,1,1,1,0,1,1,1,1,1,1],G=v=>2*sum(v)/v.length*(1-sum(v)/v.length),cost=t=>{let n=floor(t);return (n*G(s.slice(0,n))+(18-n)*G(s.slice(n)))/18},best=seq(17,i=>1.5+i).sort((a,b)=>cost(a)-cost(b))[0],P=plot(0,19,0,.5,[62,48,638,163],'t','G');
   P.path(seq(17,i=>[i+1.5,cost(i+1.5)]),blue);circle(P(best,cost(best)),8,orange);label('最佳 '+best,P(best,cost(best)),orange,0,-22);
   s.forEach((c,i)=>{circle([P.x(i+1),284],9,c?orange:blue);txt(i+1,P.x(i+1),307,muted,13)});line([[P.x(t),45],[P.x(t),303]],teal);handle(P(t,cost(t)),p=>[P.inv(p)[0]]);area(p=>[P.inv(p)[0]]);
   [s.slice(0,t),s.slice(t)].forEach((v,i)=>{let x=90+i*332;rect(x,351,240,22,blue);rect(x,351,240*sum(v)/v.length,22,orange);txt((i?'右':'左')+'侧 '+v.length+' 个样本',x+120,394)});
   report('左侧 Gini',fmt(G(s.slice(0,t)),3),'右侧 Gini',fmt(G(s.slice(t)),3),'加权不纯度',fmt(cost(t),3));say('拖动绿线。橙点是候选中点里不纯度最低的位置，左右样本量无需相等。')
  });
  lesson(47,'h = tanh(w₁x₁ + w₂x₂)     yⱼ = vⱼh\nL = ½ Σⱼ (yⱼ−tⱼ)²     ∂L/∂wᵢ = xᵢ(1−h²) Σⱼ vⱼ(yⱼ−tⱼ)','x=(1,−0.8)，v=(1.4,−0.7)，目标 t=(0.6,0.3)。中心差分使用步长 0.0001。',[choice('求导对象','w₁','w₂'),range('选中权重',-2,2,.05),choice('计算过程','前向','路径一','路径二','求和')],[[0,.3,0],[0,.3,1],[0,.3,2],[0,.3,3],[1,-.6,3],[1,1,3]],(i,w,k)=>{
   let X=[1,-.8],W=i?[.3,w]:[w,.6],v=[1.4,-.7],H=u=>tanh(dot(X,W)+X[i]*(u-w)),h=H(w),delta=u=>sub(mul(v,H(u)),[.6,.3]),L=u=>norm(delta(u))**2/2,g=mul(delta(w).map((e,j)=>e*v[j]),X[i]*(1-h*h)),d=(L(w+.0001)-L(w-.0001))/.0002;
   let A=[290,206],B=[671,206];for(let j=0;j<2;j++){let p=[74,106+201*j],q=[500,p[1]],c=k===3||k===j+1?palette[j]:muted;
   for(let [u,r,on] of [[p,A,i===j?teal:muted],[A,q,c],[q,B,c]]){if(k)[u,r]=[r,u];arrow(u,add(r,mul(unit(sub(u,r)),37)),on,3)}
   node(p,'x'+(j+1),j===i?teal:muted,29);node(q,fmt(v[j]*h),c,36);let y=j?284:129;
   boxText(130,y-19,97,38,'w'+(j+1)+' '+fmt(W[j]),teal,j===i);draggable([180,y],()=>[j,W[j],k],45);
   txt('v'+(j+1)+' = '+v[j],370,y+(j?18:-18),c);captionAt('路径 '+(j+1)+'    '+(c===muted?'待回传':fmt(g[j],5)),491,j?380:37,c)}
   node(A,'h '+fmt(h),teal,41,true);node(B,'L',orange,33,true);report('损失 L',fmt(L(w),5),'解析梯度',k===3?fmt(sum(g),5):'待求和','中心差分',fmt(d,5));say(k===3?'两条路径的贡献相加，结果与中心差分一致。':'点击左侧权重，观察前向数值，再沿每条路径反向传递偏导数。')
  });
  lesson(48,'A = softmax(QKᵀ / √dₖ + M)     O = AV','演示单头注意力。Q=K 为二维示例向量，V 是标量列 (1,−1,2,0.5)。分数倍率作用于 QKᵀ/√dₖ，默认取 1。启用因果掩码时 j>i 的分数置为负无穷。',[choice('查询词元','我','在','读','书'),choice('因果掩码','关闭','开启'),range('分数倍率',.2,3,.1)],[[1,0,1],[1,1,1],[2,1,2],[3,1,.4],[2,0,1]],(i,k,t)=>{
   let Q=[[1,0],[0,1],[1,1],[1.2,-.2]],V=[1,-1,2,.5],S='我在读书',A=Q.map((p,r)=>{let w=Q.map((q,j)=>k&&j>r?0:exp(t*dot(p,q)/sqrt(2)));return mul(w,1/sum(w))});
   A.forEach((a,r)=>{let y=98+r*77;txt(S[r],54,y,i===r?teal:muted,21);if(r===i)rect(78,y-38,325,76,'transparent',7,teal,2);a.forEach((v,j)=>{let x=121+j*80;if(!r)txt(S[j],x,35);rect(x-37,y-33,74,66,v?alpha(teal,.06+.54*v):soft);txt(v?fmt(v):'×',x,y,v?ink:muted,17);draggable([x,y],()=>[r,k,t],40)})});
   captionAt('权重 × V',575,37);A[i].forEach((v,j)=>{let y=98+j*77;txt(S[j]+'  '+fmt(v)+' × '+V[j],501,y);rect(570,y-10,abs(80*v*V[j]),20,V[j]>0?teal:orange)});
   report('可见位置',k?i+1:4,'权重和',fmt(sum(A[i])),'输出 O',fmt(dot(A[i],V),3));say('点击热图选择查询行。掩码排除未来词元后，剩余分数重新归一化。')
  });
  lesson(49,'dx/dt = −x/τ + f(A−x)     τ_sys = τ/(1+τf)\nx∞ = Af τ_sys','单神经元简化示例。A=1，初态为 0。输入持续期的 f 为常数，撤去输入后 f=0，按本征时间常数衰减。',[range('输入 f',0,4,.1,'s⁻¹'),range('持续时间',.5,7,.1,'s'),range('本征 τ',.2,3,.1,'s')],[[.3,3,2],[3,3,2],[3,5,2],[.5,5,1]],(f,T,t)=>{
   let a=t/(1+t*f),b=f*a,X=u=>b*(1-exp(-min(T,u)/a))*exp(-max(0,u-T)/t),P=plot(0,10,0,1,[57,66,634,277],'t / s','x');
   rect(P.x(0),66,P.x(T)-57,277,alpha(blue,.06),0);P.fn(X);P.path([[0,b],[T,b]],orange,2,[6,5]);P.path([[0,1],[10,1]],red,1.6,[4,5]);tickLine(P(T,0),P(T,1));handle(P(T,X(T)),p=>[f,P.inv(p)[0],t]);key(140,26,[['神经元状态',teal],['输入期平衡值',orange],['上界 A',red]]);txt('输入撤去',P.x(T),392,blue);
   report('τ_sys',fmt(a,3)+' s','平衡值',fmt(b,3),'撤去时状态',fmt(X(T),3));say('拖动曲线上的点改变持续时间。增大 f 会缩短有效时间常数，同时提高输入期的平衡值。')
  });

  const letters='ABCDEF',Gpos=[[63,198],[205,75],[205,320],[357,75],[357,320],[478,198]];
  const edges=w=>[[0,1,2],[0,2,3],[1,3,w],[1,4,1],[2,4,2],[3,4,2],[3,5,1],[4,5,6]];
  function drawGraph(E,selected,visited,queue=[],values=null){
   E.forEach(([a,b,c],i)=>{let on=selected.includes(i),m=mul(add(Gpos[a],Gpos[b]),.5);line([Gpos[a],Gpos[b]],on?teal:grid,on?4:3);label(c,m,i===2?orange:on?teal:muted,0,0);if(i===2)circle(m,16,null,orange)});
   Gpos.forEach((p,j)=>{let f=visited.includes(j);node(p,letters[j],f?teal:queue.includes(j)?orange:muted,23,f);if(values)txt(values[j]===Infinity?'∞':values[j],p[0],p[1]+41,blue,16)})
  }
  lesson(50,'d(v) ← min{d(v), d(u) + w(u,v)}','A 为源点。BFS 按层扩展，DFS 使用栈，均在首次入队或入栈时标记。Dijkstra 每次取暂定距离最小的顶点。图中数字为当前路径权重。',[choice('算法','BFS','DFS','Dijkstra'),range('边 BD 的权重',1,12),range('取出顶点次数',0,6)],[[0,9,0],[0,9,6],[1,9,0],[1,9,6],[2,9,0],[2,9,6],[2,1,6]],(m,w,k)=>{
   let E=edges(w),q=[0],seen=[],d=seq(6,()=>Infinity),prev=[],par=[];d[0]=0;
   for(let i=0;i<k;i++){let u=q.shift();seen.push(u);
   E.forEach(([a,b,c],j)=>{if(a!==u&&b!==u)return;let v=a+b-u;if(seen.includes(v)||d[v]<Infinity&&(m!==2||d[v]<=d[u]+c))return;
   d[v]=d[u]+c;par[v]=u;prev[v]=j;if(!q.includes(v))m===1?q.unshift(v):q.push(v)});
   if(m===2)q.sort((a,b)=>d[a]-d[b]||a-b)}
   let path=[],trail=[];if(isFinite(d[5]))for(let t=5;t!==undefined;t=par[t]){trail.unshift(letters[t]);if(t)path.push(prev[t])}
   drawGraph(E,path,seen,q,d);captionAt(['队首在上','栈顶在上','最小距离优先'][m],632,48);q.forEach((v,i)=>boxText(553,78+48*i,160,38,letters[v]+'   '+d[v],orange));if(!q.length)txt('已清空',632,122,muted);
   txt('取出顺序',631,304,muted);captionAt(seen.map(i=>letters[i]).join(' → ')||'—',631,337,teal,225);
   report('已取出',k+' / 6','到 F 的路径',trail.join('→')||'待发现','路径总权重',isFinite(d[5])?d[5]:'∞');say(m===2?'只有顶点出队后，其最短距离才确定。改变 BD 权重，比较去 F 的不同路线。':'绿色边是当前发现的 A 到 F 路径。遍历顺序和路径顺序分别显示。')
  },{actions:[['取出下一顶点',([m,w,k])=>[m,w,(k+1)%7]]]});
  lesson(51,'w(T) = Σ_{e∈T} w(e)     |E(T)| = |V| − 1','Kruskal 逐次选择连接不同分量的最轻边，Prim 从 A 出发，选择跨越已选集合的最轻边。同权时两者用不同的编号顺序打破平局。',[choice('构造方法','Kruskal','Prim'),choice('边权','原图','全部同权'),range('已选边数',0,5)],[[0,0,0],[0,0,5],[1,0,0],[1,0,5],[1,1,5],[0,1,5]],(m,t,k)=>{
   let E=edges(4).map(([a,b,c])=>[a,b,t?1:c]),V=[0],comp=seq(6),S=[];
   for(let i=0;i<k;i++){
   let j=seq(8).filter(j=>{let [a,b]=E[j];return m?V.includes(a)!==V.includes(b):comp[a]!==comp[b]}).sort((a,b)=>E[a][2]-E[b][2]||(m?b-a:a-b))[0], [a,b]=E[j];S.push(j);comp=comp.map(c=>c===comp[b]?comp[a]:c);for(let u of [a,b])if(!V.includes(u))V.push(u)}
   drawGraph(E,S,m?V:V.slice(k?0:1).filter(u=>S.some(j=>E[j].slice(0,2).includes(u))));
   captionAt('选边顺序',620,43);S.forEach((j,i)=>{let [a,b,w]=E[j];boxText(548,75+47*i,154,37,letters[a]+letters[b]+'     +'+w)});
   let groups=[...new Set(comp)].map(c=>seq(6).filter(i=>comp[i]===c).map(j=>letters[j]).join(''));captionAt(m?'扩展集  { '+V.map(i=>letters[i]).join(', ')+' }':'连通分量  '+groups.join('  /  '),370,383,teal,652);
   report('已选边',k+' / 5','连通分量',groups.length,'总权重',sum(S.map(i=>E[i][2])));say(t?'同权时改变选边顺序，比较两棵树的边集和总权重。':'每一步都要避免成环。已选 5 条边且只有一个连通分量时就得到生成树。')
  },{actions:[['选下一条边',([m,t,k])=>[m,t,(k+1)%6]]]});

  lesson(52,'HEAD → 分支 → 提交     子提交 → 父提交','使用 GraspMemoEdu 的本地 Git 图模型。假设两支的更改不冲突，比较提交关系，不模拟文件内容或操作真实仓库。',[choice('分叉后的操作','合并','变基','分离 HEAD'),range('命令步数',0,6)],[[0,0],[0,5],[0,6],[1,5],[1,6],[2,6]],(m,k)=>{
   let s=boards[m][k],ops=gitOps(m);
   let {nodes,branches,head}=s.local,tip=branches[head]||head,P={C0:[65,240],C1:[192,240],C2:[324,110],C3:[367,240],C4:[575,240],"C3'":[572,110]};
   for(let [n,L] of Object.entries(nodes))for(let p of L)arrow(P[n],add(P[p],mul(unit(sub(P[n],P[p])),29)),n===tip?teal:muted,2.5);
   Object.keys(nodes).forEach(n=>node(P[n],n,n===tip?teal:blue,28,n===tip));
   for(let [b,t] of Object.entries(branches)){let [x,y]=P[t],h=b==='main'?60:-60;boxText(x-63,y+h-17,126,34,(b===head?'HEAD → ':'')+b,b===head?teal:blue)}
   if(!branches[head])label('HEAD',P[head],orange,69,0);
   rect(71,348,610,49,soft);captionAt(k?'git '+ops[k-1]:'初始化 · main',376,372,teal,580);report('HEAD',head,'当前提交',tip,'父提交',nodes[tip].join(' + ')||'无');say(k<6?'沿箭头从子提交追溯父提交。两个分支各提交一次后，切换最后一步。':['合并提交同时指向两条历史。','变基把 main 上的更改重放到 feature 之后，原提交暂留在图上。','HEAD 直接指向提交，两条分支的指针均保持不动。'][m])
  },{actions:[['查看分叉',v=>[v[0],5]],['执行下一条',([m,k])=>[m,(k+1)%7]]]});
  function fibTrace(n){let frames=[],stack=[],nodes=[];function f(a){let j=nodes.length;nodes.push({a,parent:stack.at(-1),depth:stack.length});stack.push(j);frames.push({stack:stack.slice(),j});let result=a<2?a:f(a-1)+f(a-2);frames.push({stack:stack.slice(),j,result});stack.pop();return result}f(n);return {frames,nodes}}
  lesson(53,'F(0)=0     F(1)=1     F(n)=F(n−1)+F(n−2)','按先左后右的顺序计算。每次进入、返回分别占一帧，返回帧仍显示将出栈的函数。未做记忆化。',[range('输入 n',2,5),range('调用事件',1,30)],[[4,1],[4,18],[5,1],[5,30]],(n,k)=>{
   let {frames,nodes}=fibTrace(n),{stack,j,result}=frames[k-1],past=frames.slice(0,k),pos=[],next=0;
   function place(i){let kids=seq(nodes.length).filter(x=>nodes[x].parent===i),x=kids.length?sum(kids.map(place))/2:next++;pos[i]=[49+x*422/(nodes.length>>1),54+nodes[i].depth*75];return x}place(0);
   nodes.forEach(({a,parent},i)=>{if(i)line([pos[parent],pos[i]],stack.includes(i)?teal:grid,2)});nodes.forEach(({a},i)=>{let done=past.find(f=>f.j===i&&f.result!==undefined),on=stack.includes(i);node(pos[i],done?done.result:'F'+a,i===j?orange:done||on?teal:muted,20,!!done||on)});
   captionAt('调用栈',624,40);stack.forEach((z,i)=>boxText(538,318-i*50,178,41,'F('+nodes[z].a+')'+(z===j&&result!==undefined?' → '+result:''),z===j?orange:teal));captionAt(k+' / '+frames.length,631,388,muted);
   report('当前事件',(result===undefined?'进入 ':'返回 ')+'F('+nodes[j].a+')','栈深',stack.length,'返回值',result??'待计算');say('高亮路径对应调用栈，完成的节点改为返回值。相同参数会在不同分支中反复计算。')
  },{normalize:([n,k])=>[n,min(k,fibTrace(n).frames.length)],actions:[['下一事件',([n,k])=>[n,k%fibTrace(n).frames.length+1]]]});

  lesson(8,'Qᴅ = 50 − d(Pᵦ−50)     Qѕ = 50 + s(Pₛ−50)\nPᵦ − Pₛ = t     买方负担比例 = s/(s+d)','线性供需，税前均衡 (Q,P)=(50,50)。d 和 s 分别为税前均衡点需求价格弹性的绝对值和供给价格弹性。税收为 tQ。',[range('需求弹性 |εᴅ|',.2,3,.1),range('供给弹性 εѕ',.2,3,.1),range('单位税 t',0,25)], [[1,1,0],[1,1,20],[.3,2,20],[2.8,.4,20]],(d,s,t)=>{
   let b=50+t*s/(s+d),p=b-t,q=50-d*(b-50),P=plot(0,100,0,100,[60,55,506,306],'Q','P');rect(P.x(0),P.y(b),P.x(q)-60,P.y(p)-P.y(b),alpha(purple,.16),1);
   P.fn(x=>50+(50-x)/d,blue);P.fn(x=>50+(x-50)/s,orange);P.fn(x=>50+t+(x-50)/s,orange,0,100,1.6,[6,6]);tickLine(P(q,0),P(q,b));tickLine(P(0,50),P(50,50));circle(P(50,50),5,muted);circle(P(q,b),6,blue);circle(P(q,p),6,orange);
   key(107,22,[['需求 D',blue],['供给 S',orange],['税收 tQ',purple]]);[['买价 Pᵦ',b,blue],['税前价格',50,muted],['卖价 Pₛ',p,orange]].forEach(([v,x,c],j)=>{txt(v,658,93+j*91,muted);txt(fmt(x),658,124+j*91,c,22)});
   report('买方负担',t?pct(s/(s+d)):'无税','卖方负担',t?pct(d/(s+d)):'无税','税收 tQ',fmt(q*t));say(t?'虚线是向上平移一个单位税额后的供给线。'+(s===d?'双方各承担一半。':s>d?'需求弹性较小，买方承担更多。':'供给弹性较小，卖方承担更多。'):'无税时买卖双方价格一致，矩形面积为零。')
  });
  const vowels=[['i',300,2300,1,1,0],['e',450,2000,1,.6,0],['a',780,1250,.5,.05,0],['o',470,850,.1,.55,1],['u',330,750,.05,1,1]];
  function mouth(x,y,front,high,rounding,place=-1,mode=0,voice=true){
   let p=(u,v)=>[x+u,y+v],tip=place===1?49:65,back=place===2?158:175,h=place===2?47+9*mode:124-53*high,xh=place===2?149:147-63*front;
   line([[13,80],[23,73],[28,55],[46,53],[59,44],[80,40],[121,38],[154,46],[188,72],[198,106],[197,222]].map(a=>p(...a)),muted,4);
   line([[23,106],[41,138],[71,162],[130,186],[153,210],[154,222]].map(a=>p(...a)),muted,4);
   poly([p(35,54),p(41,78),p(50,55)],muted,.12);poly([p(38,132),p(44,103),p(54,134)],muted,.12);
   let a=p(tip,place===1?52+9*mode:120),b=p(xh,h),c=p(back,place===2?65+8*mode:144);
   let path=[...curve(t=>add(mul(a,1-sin(t*PI/2)),mul(b,sin(t*PI/2))).map((v,i)=>i?v-8*sin(t*PI):v)),...curve(t=>[mix(b[0],c[0],t),mix(b[1],c[1],t*t)]),p(157,193),p(117,173),p(76,154),p(55,132)];
   poly(path,orange,.24,2.5);let lip=place===0?mode?6:0:7+(1-high)*11;
   for(let s of [-1,1])line([p(26,92+s*18),p(17,92+s*(lip+4)),p(7-rounding*12,92+s*(lip+4))],red,9);
   if(place>=0){circle([p(10,92),p(49,52),p(149,47)][place],12,null,purple,3);arrow(p(185,184),p(185,108),teal);if(mode)arrow(p(34,92),p(-20,92),teal)}
   if(voice)line(curve(t=>p(157+38*t,211+6*sin(t*TAU*4))),teal,2.5);else line([p(157,211),p(195,211)],muted,2.5);
   txt('舌',x+114,y+144,orange);txt('唇',x-13,y+52,red,14);txt('声带',x+177,y+242,muted,14)
  }
  function harmonics(k,f){
   let [,u,v]=vowels[k],gauss=(x,a,b)=>exp(-.5*((x-a)/b)**2),H=seq(floor(3400/f),i=>{let z=(i+1)*f;return .045/(1+i)+gauss(z,u,83)+.62*gauss(z,v,117)+.2*gauss(z,2870,151)});return mul(H,.88/sum(H))
  }
  const gate=t=>clamp(min(t,1-t)*9)*(.86+.14*sin(TAU*t*2)),wave=(t,f,H)=>gate(t)*sum(H.map((v,j)=>v*sin(TAU*t*f*(j+1))));
  let voiceEngine;
  function sound(v){
   let [k,_,f]=v,H=harmonics(k,f),ac=voiceEngine??=new AudioContext();ac.resume();let r=ac.sampleRate,b=ac.createBuffer(1,r,r),a=b.getChannelData(0);
   for(let i=0;i<r;i++)a[i]=wave(i/r,f,H);let s=ac.createBufferSource();s.buffer=b;s.connect(ac.destination);s.start();return v
  }
  lesson(9,'s(t) = a(t) Σₖ bₖ sin(2π kF₀ t)','教学合成元音，不是真人录音。F₀ 是基频，F₁、F₂ 为示例共振峰中心。色深表示合成谐波在当前包络下的振幅，波形显示游标附近的 30 ms。',[choice('元音','[i]','[e]','[a]','[o]','[u]'),range('时间游标',0,1000,5,'ms'),range('基频 F₀',95,190,5,'Hz')],[[0,110,120],[2,410,120],[4,705,120],[0,925,120]],(k,m,f)=>{
   let [sym,u,v,x,h,r]=vowels[k],H=harmonics(k,f);mouth(57,77,x,h,r);captionAt('[ '+sym+' ]    '+(r?'圆唇':'不圆唇'),160,49);txt('口腔侧面示意',160,360,muted);
   let t=m/1000,L=clamp(t-.015,0,.97),X=z=>337+352*z,Y=z=>336-z*.052;
   captionAt('局部波形  ·  30 ms',511,27);line([[337,95],[689,95]],grid);line(curve(q=>[X(q),95-wave(L+.03*q,f,H)*65],0,1,680),blue,1.7);tickLine([X((t-L)/.03),44],[X((t-L)/.03),143],orange);
   rect(337,159,352,177,soft);H.forEach((v,i)=>{for(let j=0;j<64;j++)rect(X(j/64),Y((i+1)*f)-2,5.7,4,alpha(teal,gate((j+.5)/64)*v/max(...H)),0)});
   for(let [s,z] of [['F₁',u],['F₂',v]]){tickLine([337,Y(z)],[690,Y(z)],orange);txt(s,713,Y(z),orange)}
   for(let z of [0,1000,2000,3000])txt(z,327,Y(z),muted,12,'right');txt('Hz',311,158,muted,12);
   line([[X(t),159],[X(t),344]],blue);handle([X(t),344],p=>[k,(p[0]-337)/.352,f],blue);captionAt('合成语谱图  ·  0 – 1000 ms',505,387,muted);area(p=>[k,(p[0]-337)/.352,f]);
   report('元音','[ '+sym+' ]','第一共振峰 F₁',u+' Hz','第二共振峰 F₂',v+' Hz');say('拖动时间游标查看波形。固定基频，比较高舌位与低舌位元音的第一共振峰。')
  },{actions:[['试听合成音 · 1 秒',sound]]});
  lesson(54,'Qᴅ = 100 − P     Qѕ = P     实际价格 = min(P̄, 50)','限价 P̄ 是交易价格的上界。当限价低于均衡价格时，在此模型中成交量取供给量，短缺为 Qᴅ−Qѕ。',[range('最高限价 P̄',5,95)],[[82],[50],[24],[44],[65]],h=>{
   let p=min(50,h),P=plot(0,100,0,100,[65,53,610,296],'Q','P');P.fn(x=>100-x,blue);P.fn(x=>x,teal);P.path([[0,h],[100,h]],orange);circle(P(50,50),6,ink);
   if(h<50){P.path([[p,p],[100-p,p]],red,5);tickLine(P(p,0),P(p,p));tickLine(P(100-p,0),P(100-p,p));label('短缺 '+(100-2*p),P(50,p),red,0,-21)}
   handle(P(8,h),v=>[P.inv(v)[1]],orange);area(v=>[P.inv(v)[1]]);key(153,22,[['需求',blue],['供给',teal],['最高限价',orange]]);
   report('实际需求量',100-p,'实际供给量',p,'短缺',100-2*p);say(h<50?'限价低于均衡价格。沿限价线从供给曲线读到需求曲线，红段就是短缺。':'限价没有压低均衡成交价格，市场仍可出清。')
  });
  lesson(55,'U = √(xy)     pₓ x + y = I\n补偿收入 Iᶜ = 2U₀√pₓ','希克斯分解。初始收入 60，两种商品原价均为 1。先让新预算线与原无差异曲线相切，再恢复实际收入。',[range('商品 x 的新价格',.5,3,.05),choice('展示到','原预算','补偿预算','新预算')],[[1,0],[2,1],[2,2],[.6,2]],(p,k)=>{
   let X=[30,30/sqrt(p),30/p],Y=[30,30*sqrt(p),30],P=plot(0,75,0,90,[64,50,615,282],'x','y');key(136,22,[['A 原消费束',blue],['B 补偿后',orange],['C 最终',teal]],185);
   [blue,orange,teal].forEach((c,i)=>{if(i>k)return;let x=X[i],y=Y[i];P.fn(u=>2*y-u*y/x,c);if(i!==1)P.fn(u=>y*x/u,c,1,75,1.5,[4,5]);circle(P(x,y),6,c);label('ABC'[i],P(x,y),c,[-14,0,15][i],[-19,23,-19][i]);tickLine(P(x,y),P(x,0),c);if(i)arrow([P.x(X[i-1]),348+19*i],[P.x(x),348+19*i],c)});
   report('替代效应 Δx',k?fmt(X[1]-30):'—','收入效应 Δx',k===2?fmt(X[2]-X[1]):'—','总变化 Δx',k===2?fmt(X[2]-30):'—');say(['A 是原预算约束下的最优点。','B 使用新价格但保持原效用，A 到 B 是替代效应。','C 恢复实际收入。两段横向变化相加就是商品 x 的总变化。'][k])
  });
  lesson(56,'AD: P = 100 − Y + d     SRAS: P = Y + s','短期线性示例。d 为总需求曲线上移量，s 为短期总供给曲线上移量。基准均衡为 (50,50)。',[range('需求冲击 d',-30,30),range('供给曲线上移 s',-30,30)],[[0,0],[-24,0],[0,0],[0,24],[15,-10]],(d,s)=>{
   let P=plot(0,100,0,100,[70,59,601,298],'Y','P'),y=50+(d-s)/2,p=50+(d+s)/2;
   P.fn(x=>100-x,muted,0,100,1.6,[4,5]);P.fn(x=>x,muted,0,100,1.6,[4,5]);P.fn(x=>100-x+d,blue);P.fn(x=>x+s,orange);key(122,23,[['总需求 AD',blue],['短期总供给 SRAS',orange],['基准情形',muted]],188);
   circle(P(50,50),5,muted);tickLine(P(0,p),P(y,p));tickLine(P(y,0),P(y,p));arrow(P(50,50),P(y,p));circle(P(y,p),6,teal);label('新均衡',P(y,p),teal,50,0);
   report('产出 Y',fmt(y,1),'价格水平 P',fmt(p,1),'产出变化',fmt(y-50,1));say('对照两种冲击。需求收缩使产出与价格一同下降，供给曲线上移则可使产出下降、价格上升。')
  },{actions:[['需求收缩',()=>[-24,0]],['不利供给冲击',()=>[0,24]]]});

  const ipa=[['pb','td','kɡ'],['ɸβ','sz','xɣ']],places=['双唇','齿龈','软腭'];
  lesson(57,'辅音特征 = 发音部位 × 发音方式 × 清浊','使用国际音标的部分口腔辅音。塞音图取闭塞阶段，擦音图保留狭窄通道，振动线表示浊音。',[choice('发音部位',...places),choice('发音方式','塞音','擦音'),choice('声带','不振动','振动')],[[0,0,0],[0,0,1],[1,0,1],[1,1,1],[2,1,0]],(p,m,v)=>{
   mouth(68,72,.5,.5,0,p,m,v);captionAt('['+ipa[m][p][v]+']',161,43,teal);captionAt('气流与阻塞位置',159,362,muted);
   places.forEach((t,i)=>{txt(t,451+i*109,74);draggable([[78,164],[117,124],[217,119]][i],()=>[i,m,v],18);
   for(let j=0;j<2;j++)for(let z=0;z<2;z++){let x=427+109*i+49*z,y=145+j*106;boxText(x-22,y-34,44,68,ipa[j][i][z],teal,i===p&&j===m&&z===v);draggable([x,y],()=>[i,j,z],24);if(!i&&!z)txt(j?'擦音':'塞音',356,y)}});txt('左列为清音，右列为浊音',558,339,muted);
   report('音标','['+ipa[m][p][v]+']','部位',places[p],'发音特征',(v?'浊':'清')+(m?'擦音':'塞音'));say('点选音标或口腔图中的发音部位。切换清浊时，观察声带与口腔阻塞位置各自如何变化。')
  });
  const words=['那位','同学','认真地','读完了','这本','小说'];
  lesson(58,'成分假设 → 整体替换 → 问答检验','按本句的一种短语结构分析进行示范。替换和问答是可结合的证据，单项失败不能证明任何语境下都不成立。',[range('第一个词',1,6),range('最后一个词',1,6)],[[1,2],[2,4],[5,6],[3,6],[4,6]],(a,b)=>{
   let hits={12:['他','谁认真地读完了这本小说？'],33:['仔细地','那位同学怎样读完了这本小说？'],36:['休息了','那位同学做了什么？'],46:['写完了作业','那位同学认真地做了什么？'],56:['它','那位同学认真地读完了什么？'],16:['他回来了','发生了什么？']},z=hits[a*10+b],phrase=words.slice(a-1,b).join(''),test=words.slice(0,a-1).join('')+'〔'+(z?z[0]:'它')+'〕'+words.slice(b).join('');
   words.forEach((w,i)=>{boxText(42+113*i,66,105,58,w,teal,i>=a-1&&i<b);txt(i+1,94+113*i,44,muted,13)});
   line([[94+(a-1)*113,143],[94+(b-1)*113,143]],teal,3);
   handle([94+(a-1)*113-9,143],p=>[min(b,round((p[0]-85)/113)+1),b]);handle([94+(b-1)*113+9,143],p=>[a,max(a,round((p[0]-103)/113)+1)],orange);
   for(let [i,t] of [test,z?z[1]:'暂未匹配到自然的提问',phrase].entries()){let y=215+i*66;txt(['替换后','问句','候选回答'][i],90,y,muted);boxText(158,y-26,553,52,t,z?teal:orange)}
   report('所选范围',a+' – '+b,'替换检验',z?'可替换':'待验证','问答检验',z?'可回答':'待验证');say(z?'两条证据支持把选中部分作为一个单位分析。':'当前示例没有收录能通过两项检验的替换方式。试着向两侧扩展。')
  },{normalize:([a,b])=>[a,max(a,b)]});
  lesson(59,'共同继承 → 分支内共享     接触扩散 → 可跨越分支','虚构语言 A 至 F。实线表示假设谱系，地理位置与特征分布为教学模型。共享特征本身不足以证明传播方向。',[choice('视图','谱系树','地理分布'),choice('特征','继承特征','接触特征','两者'),range('扩散半径',15,310,5)],[[0,0,40],[1,0,40],[1,1,195],[0,1,195],[1,2,270]],(k,t,r)=>{
   let geo=[[132,98],[201,273],[324,171],[423,240],[557,117],[628,301]],ori=geo[2],F=geo.map(p=>norm(sub(p,ori))<=r),pts=k?geo:seq(6,i=>[98+112*i,290]);
   if(k){for(let i=0;i<4;i++)line(curve(x=>[x,79+i*75+sin(x*.02+i)*20],41,721),grid,1.4);if(t!==0)clip(37,48,693,300,()=>{circle(ori,r,alpha(orange,.1),orange);circle(ori,r*.67,null,alpha(orange,.35))})}
   else{node([378,67],'祖',muted);for(let j=0;j<2;j++){let p=[210+336*j,165];line([[378,86],p],muted);for(let q of pts.slice(3*j,3*j+3))line([p,q],muted);node(p,j?'Ⅱ':'Ⅰ',j?muted:teal)}}
   pts.forEach((p,i)=>{node(p,'ABCDEF'[i],i<3&&t!==1?teal:muted,21,i<3&&t!==1);if(F[i]&&t!==0)circle(p,29,null,orange,3)});
   key(176,381,[['第一支系的继承特征',teal],['从 C 扩散的特征',orange]],231);
   report('语言数',6,'共享继承特征',t===1?'隐藏':3,'扩散覆盖',t===0?'隐藏':sum(F));say('切换视图时保留同一组语言。扩大以 C 为中心的传播范围，观察橙圈是否跨过谱系分支。')
  });
  lesson(60,'ドアが開く     人がドアを開ける','開く（あく）表示门开启，開ける（あける）表示施事使门开启。本例用「が」标主语，用「を」标宾语。',[choice('句型','自动词','他动词'),range('开门角度',0,88,1,'°')],[[0,0],[0,80],[1,0],[1,80],[0,50]],(k,a)=>{
   let w=128*cos(a*deg),y=25*sin(a*deg);
   rect(323,39,145,211,soft,1,muted,4);line([[80,252],[690,252]],grid,3);
   poly([[327,43],[327+w,43+y],[327+w,246+y],[327,246]],teal,.25,3);circle([326+.85*w,154+y*.85],6,orange);
   if(k){circle([206,78],24,alpha(blue,.2),blue,3);line([[205,104],[205,177]],blue,7);line([[178,244],[205,177],[238,244]],blue,7);line([[194,163],[205,120],[253,148],[326+.85*w,154+y*.85]],blue,5);arrow([265,87],[308,87],blue)}
   let tokens=k?['人','が','ドア','を','開ける']:['ドア','が','開く'],X=i=>380+(i-(tokens.length-1)/2)*121;
   tokens.forEach((t,i)=>{let c=i===tokens.length-1?purple:k&&i<2?blue:teal;boxText(X(i)-54,308,108,48,t,c);if(!(i%2))captionAt((k?['施事','对象','他动词']:['发生变化的事物','自动词'])[i/2],X(i)+(i===tokens.length-1?0:56),383,c)});
   arrow([390,259],[X(k?2:0),302],teal);if(k)arrow([205,255],[X(0),302],blue);
   report('门的角色',k?'宾语':'主语','门后的助词',k?'を':'が','动词',k?'開ける':'開く');say(k?'人がドアを開ける。人是施事，门是动作作用的对象。':'ドアが開く。句子描述门本身的变化，门充当主语。')
  });

  const questions={
    "-1": "为什么进动变快，最大跃迁概率却可能下降？",
    "0": "把乘子调到最优，差值一定会降到零吗？",
    "1": "看自旋先散开再聚拢。等间隔何时能抵消相位，何时仍有残差？",
    "2": "同时看投影方差与垂直重建误差，找到二者取极值的同一方向。",
    "3": "在课内归一化下跨过 β＝1，区分零解、两条磁化分支和稳定性。",
    "4": "同一组数据下，为什么 L1 更容易把某个系数恰好压到零？",
    "5": "哪一步改变长度？为什么秩降到 1 时椭圆压成线段？",
    "6": "把每步系数 1−hr 从正调到负，再跨过 −1，区分单调衰减、振荡衰减和发散。",
    "7": "两端速度大小不同，为什么沿同一杆方向的分量必须相等？",
    "8": "同一笔税由谁承担更多？把无税均衡留在图上作对照。",
    "9": "保持 F₀ 不变，从 [i] 切到 [u]，哪个共振峰变化更大？观察舌位和唇形。",
    "10": "同步看世界线、聚变树和态振幅，区分换基与实际交换，检查两种次序是否等效。",
    "11": "同是概率曲线，横轴是什么？条纹间距为什么会变？",
    "12": "比较切换函数与末态偏差，分清时序作用和转轴作用。",
    "13": "同样两次转动，为什么顺序会改变末态？",
    "14": "哪一个参数控制峰间距，哪一个参数重新分配各峰强度？",
    "15": "穷举八种构型，能否同时满足所有边？",
    "16": "在真实轨道附近比较正负微扰，辨认一阶变化为零的含义。",
    "17": "从圆轨道到椭圆、逃逸，比较转向点和临界速度。",
    "18": "单一模态时如何同相或反相？两频率接近时，叠加如何形成包络？",
    "19": "弱阻尼下振幅峰在哪里？增大阻尼后峰如何变化？",
    "20": "把自转、绕竖直方向的进动和倾角摆动分开观察。",
    "21": "从切点坐标切换到斜率坐标，检查截距与变换值的符号关系。",
    "22": "形状变了，正则相平面的面积是否改变？",
    "23": "哪些事件可以改变时间顺序？时空间隔为什么保持不变？",
    "24": "即使回到原点，箭头方向为什么可能不同？",
    "25": "只看中心球难以分辨的情形，为什么量球间距离就能识别？",
    "26": "比较约束有余量、恰好接触和挤压最优点三种状态。接触时乘子也可能为零。",
    "27": "哪个方向先发生振荡？步长变大何时反而更慢？",
    "28": "找出所有保持在同一直线上的方向，区分反向和离开原直线。",
    "29": "让两向量越来越接近平行，观察正交余量为何会消失。",
    "30": "在哪个坐标方向交叉项消失？特征值异号时等值线怎样变？",
    "31": "分别增大样本量和重复次数，区分分布变窄与直方图变平滑。",
    "32": "交集相同，为什么 P(A∣B) 与 P(B∣A) 的分母不同？",
    "33": "比较按列求和与固定一行后重算比例，分清边缘化和条件化。",
    "34": "为什么份数增加，涂色面积占比不变？",
    "35": "同一距离通常对应哪两个点？距离为零时会怎样？",
    "36": "看清微分因子如何补偿横向伸缩，再比较递减换元的方向。",
    "37": "为什么最后一个整除步骤给出最大公因数？",
    "38": "换一种对称程度的着色，轨道大小与稳定子大小怎样一起变？",
    "39": "哪些元素对留在纤维积里？沿方块两条路径是不是落到同一点？",
    "40": "比较只在一点相等与在整个交集相等，试着拼成一个全局函数。",
    "41": "同一批点换个初始位置，是否出现不同分组？比较簇内平方和。",
    "42": "比较两次操作对间隔宽度和分界线的影响。",
    "43": "预测结果何时突变？K 增大时局部噪声怎样影响边界？",
    "44": "切换正例比例，比较相同真阳性率、假阳性率下精确率的变化。",
    "45": "重叠区的样本如何同时影响两个分量？",
    "46": "为什么切成两边一样大未必最好？",
    "47": "多条路径的导数在哪里相乘、在哪里相加？用微小扰动检查结果。",
    "48": "屏蔽未来位置之后，为什么前面位置的权重也改变？",
    "49": "同一个神经元面对不同输入，接近平衡的速度为何不同？",
    "50": "最少边数和最小总权重何时分开？遍历顺序能否直接当作最短路？",
    "51": "调成同权边后，能否得到形状不同、总权重相同的树？",
    "52": "追踪父边、分支指针与新提交，比较相同文件内容能否对应不同历史。",
    "53": "遇到基例时，为什么还要逐层返回？哪些子问题被重复计算？",
    "54": "何时限价开始约束交易？缺口从哪里读？",
    "55": "对照三个消费束，区分相对价格变化和购买力变化。",
    "56": "同样出现产出下降，价格水平为何可能向相反方向变化？",
    "57": "每次只改一个参数，辨认哪些音只差一个发音特征。",
    "58": "表面相邻的词是否一定构成句法单位？用不止一种检验判断。",
    "59": "哪些特征与共同继承一致？哪些分布还需要考虑接触传播？",
    "60": "物体没有变，它在句中承担的角色如何随动词变化？"
  };

  const el=id=>document.getElementById(id),cv=el('view'),model=lessons[id];
  let values=[],progress=0,playing=false,manual=false,last=0,refs=[],drag=null;
  function child(parent,tag,text='',klass=''){let n=document.createElement(tag);n.textContent=text;n.className=klass;parent.appendChild(n);return n}
  function btn(parent,text,fn){let b=child(parent,'button',text);b.onclick=fn;return b}
  const readouts=seq(3,()=>{let d=child(el('stats'),'div');return [child(d,'span'),child(d,'strong')]});
  ctx=cv.getContext('2d');ctx.setTransform(2,0,0,2,0,0);
  function clean(v){let t=v.map((a,i)=>quant(model.controls[i],a));return model.extra.normalize?model.extra.normalize(t):t}
  function makeInputs(){
   let box=el('controls');box.replaceChildren();box.classList.toggle('paired',model.id===41);
   refs=model.controls.map((c,i)=>{
   let d=child(box,'div'),head=child(d,'div','','sliderTop'),label=child(head,'label',c.name);mathText(label,c.name);label.htmlFor='control-'+i;
   const set=x=>{let a=values.slice();a[i]=x;change(a)};
   if(c.labels){let group=child(d,'div','','options');group.role='group';group.setAttribute('aria-label',c.name);let buttons=c.labels.map((n,j)=>btn(group,n,()=>set(j)));return v=>buttons.forEach((b,j)=>{b.classList.toggle('active',v===j);b.setAttribute('aria-pressed',v===j)})}
   let unit=child(head,'span','','num'),input=child(unit,'input'),slider=child(d,'input');input.type='number';slider.type='range';slider.id=label.htmlFor;unit.append(' '+c.suffix);
   for(let n of [input,slider]){n.min=c.min;n.max=c.max;n.step=c.step;n.setAttribute('aria-label',c.name+(n===input?' 数值':''));n.onpointerdown=()=>pause();n.onkeydown=()=>pause()}
   input.onfocus=()=>pause();input.oninput=()=>{if(input.value!==''&&input.validity.valid)set(+input.value)};input.onchange=()=>{if(input.value!=='')set(+input.value);input.value=values[i]};
   input.onblur=()=>{input.value=values[i]};slider.oninput=()=>set(+slider.value);
   return v=>{let limit=c.max;if(id===34&&i===1)limit=values[0];if(id===37&&i===2)limit=tiles(values[0],values[1]).length;if(id===53&&i===1)limit=fibTrace(values[0]).frames.length;slider.max=input.max=limit;slider.value=v;if(document.activeElement!==input)input.value=v}
   });
   let extra=el('extras');extra.replaceChildren();for(let [title,fn] of model.extra.actions||[])btn(extra,title,()=>change(fn(values.slice())));
  }
  function mathText(dest,t){
   dest.replaceChildren();let start=0;
   for(let hit of String(t).matchAll(/_(?:\{([^}]+)\}|([a-zA-Z₀₁₂₃₄₅₆₇₈₉φ]+))|\^\(([^)]+)\)/gu)){
   dest.append(t.slice(start,hit.index));child(dest,hit[3]?'sup':'sub',hit[1]||hit[2]||hit[3]);start=hit.index+hit[0].length}
   dest.append(t.slice(start))
  }
  function render(){
   drawScene(model,values,progress);cv.classList.toggle('drag',!!(model.extra.space||draggers.length));
   cv.setAttribute('aria-label',caption+' '+metrics.join(' '));
   refs.forEach((cb,i)=>cb(values[i]));
   readouts.forEach(([name,value],i)=>{let s=String(metrics[i*2+1]);mathText(name,String(metrics[i*2]));value.textContent=s;value.classList.toggle('sm',s.length>12)});
   el('explain').textContent=caption;phaseLabel()
  }
  function position(e){let box=cv.getBoundingClientRect(),s=min(box.width/760,box.height/420);return [380+(e.clientX-box.x-box.width/2)/s,210+(e.clientY-box.y-box.height/2)/s]}
  function pointer(e){
   if(!drag||e.pointerId!==drag.id)return;
   let p=position(e);
   if(drag.hit)change(drag.hit.fn(p));else{viewAngle=[drag.start[0]+(p[0]-drag.p[0])*.011,clamp(drag.start[1]-(p[1]-drag.p[1])*.011,-1.5,1.5),drag.start[2]];render()}
  }
  cv.onpointerdown=e=>{
   let p=position(e),hit=draggers.filter(u=>norm(sub(u.p,p))<=u.r).sort((a,b)=>(a.r>900)-(b.r>900)||norm(sub(a.p,p))-norm(sub(b.p,p)))[0];
   if(!hit&&!model.extra.space)return;
   pause();cv.setPointerCapture(e.pointerId);drag={hit,p,start:viewAngle.slice(),id:e.pointerId};if(hit)pointer(e)
  };
  cv.onpointermove=pointer;cv.onpointerup=cv.onpointercancel=cv.onlostpointercapture=()=>drag=null;
  cv.addEventListener('wheel',e=>{if(model.extra.space){pause();e.preventDefault();viewAngle[2]=clamp(viewAngle[2]*exp(-e.deltaY*.001),.6,1.18);render()}},{passive:false});

  function phaseLabel(){
   el('phase').textContent=playing?'演示中':manual?'自由探索':'观察';
  }
  let animation = 0;
  function transport(){
   el('play').textContent=playing?'暂停':progress>=1?'重播':'播放演示';
   el('range').value=progress*1000;
   phaseLabel();
  }
  function pause(){playing=false;cancelAnimationFrame(animation);transport()}
  function change(v){pause();manual=true;values=clean(v);render();transport()}
  function seek(t){progress=clamp(t);values=clean(frame(model,progress));manual=false;render();transport()}
  function tick(now){
   if(!playing)return;
   const t=progress+min(125,now-last)/15000;
   last=now;
   if(t>=1)pause();
   seek(t);
   if(playing)animation=requestAnimationFrame(tick)
  }
  el('play').onclick=()=>{
   if(playing)return pause();
   if(progress>=1||manual)seek(0);
   playing=true;last=performance.now();transport();animation=requestAnimationFrame(tick)
  };
  el('range').oninput=e=>{pause();seek(Number(e.target.value)/1000)};
  el('reset').onclick=()=>{pause();viewAngle=[-.55,.38,1];seek(0)};
  el('step').onclick=()=>{
   pause();
   const n=model.frames.length-1;
   seek(progress>=1?0:(floor(progress*n+.00001)+1)/n)
  };
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
  window.addEventListener('pagehide', pause);
  const reportHeight=()=>parent.postMessage({type:'graspmemoedu:lab-size',height:document.querySelector('main').offsetHeight+8}, '*');
  new ResizeObserver(reportHeight).observe(document.querySelector('main'));
  colors(getComputedStyle(document.documentElement));
  makeInputs();
  mathText(el('equation'),model.formula);
  el('detail').textContent=model.detail;
  el('question').textContent=questions[id];
  seek(0);reportHeight();
}
