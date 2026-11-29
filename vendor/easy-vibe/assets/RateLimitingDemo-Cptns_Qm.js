import{_ as R}from"./_plugin-vue_export-helper-DlAUqK2U.js";import{h as I,j,C as B,c as i,a as t,F as c,r as v,t as a,e as m,n as g,z as $,g as h,d as S,f as w,o as d}from"./index-8WbD_6Gy.js";const L={class:"rate-limiting-demo"},N={class:"algorithm-selector"},A={class:"algorithm-tabs"},G=["onClick"],V={class:"algo-icon"},F={class:"algo-name"},U={class:"visualization-area"},W={class:"vis-header"},O={class:"vis-title"},Q={class:"vis-controls"},H=["disabled"],J={key:0,class:"token-bucket-vis"},K={class:"bucket-container"},X={class:"bucket"},Y={class:"tokens-area"},Z={class:"bucket-capacity"},tt={class:"token-producer"},st={class:"producer-label"},et={class:"producer-stream"},at={class:"requests-queue"},it={class:"requests"},dt={class:"req-method"},nt={class:"req-path"},ot={class:"req-status"},lt={key:1,class:"leaky-bucket-vis"},rt={class:"leaky-container"},ct={class:"leaky-bucket"},vt={class:"bucket-content"},ut={class:"bucket-stats"},mt={class:"leak-hole"},_t={class:"leak-rate"},pt={key:2,class:"sliding-window-vis"},ft={class:"window-container"},ht={class:"window-timeline"},kt={class:"time-marks"},yt={class:"window-bars"},bt={key:0,class:"slot-count"},gt={class:"window-stats"},wt={class:"stat"},qt={class:"stat-value"},It={class:"stat"},xt={class:"stat-value"},zt={class:"stat"},Pt={class:"nginx-config"},$t={class:"config-tabs"},St=["onClick"],Mt={class:"config-code"},Ct={class:"config-explanation"},Tt={__name:"RateLimitingDemo",setup(Dt){const u=w("token"),f=w(!1),x=[{id:"token",icon:"🪙",name:"令牌桶",visualTitle:"🪙 令牌桶算法可视化"},{id:"leaky",icon:"🚿",name:"漏桶",visualTitle:"🚿 漏桶算法可视化"},{id:"sliding",icon:"📊",name:"滑动窗口",visualTitle:"📊 滑动窗口算法可视化"}],M=S(()=>x.find(r=>r.id===u.value)),n=I({tokens:5,capacity:10,rate:2,totalRequests:0}),k=w([]),l=I({current:3,capacity:8,rate:1}),_=I({slots:Array(12).fill(0).map(()=>({count:Math.floor(Math.random()*10)})),currentSlot:11,totalRequests:45,limit:100,remaining:55}),q=w("basic"),z=[{id:"basic",name:"基础限流",code:`# 定义限流区域
# $binary_remote_addr: 按 IP 限流
# zone=mylimit:10m: 区域名称和大小
# rate=10r/s: 每秒最多10个请求
limit_req_zone $binary_remote_addr zone=mylimit:10m rate=10r/s;

server {
    listen 80;
    server_name api.example.com;

    location / {
        # 应用限流
        # burst=20: 桶容量，允许突发20个请求
        # nodelay: 不延迟处理突发请求
        limit_req zone=mylimit burst=20 nodelay;

        proxy_pass http://backend;
    }
}`,explanation:["limit_req_zone: 在 http 块中定义限流区域","$binary_remote_addr: 使用二进制 IP 地址作为限流键（省内存）","zone=mylimit:10m: 区域名称 mylimit，分配 10MB 内存","rate=10r/s: 每秒允许 10 个请求（漏桶算法）","burst=20: 桶的容量为 20，允许一定程度的突发流量","nodelay: 不延迟处理突发请求（立即处理或拒绝）"]},{id:"connection",name:"连接数限制",code:`# 限制并发连接数
# zone=addr:10m: 区域名称为 addr，大小 10MB
limit_conn_zone $binary_remote_addr zone=addr:10m;

server {
    listen 80;
    server_name download.example.com;

    location / {
        # 每个 IP 最多 5 个并发连接
        limit_conn addr 5;

        # 同时应用限流：每秒 1 个请求
        limit_req zone=mylimit rate=1r/s;

        proxy_pass http://fileserver;
    }
}`,explanation:["limit_conn_zone: 定义连接数限制区域","limit_conn addr 5: 每个 IP 最多同时保持 5 个连接","适用于文件下载、视频流媒体等长连接场景","可以和 limit_req 同时使用（双重保护）","超过连接数限制时返回 503 Service Unavailable"]},{id:"whiteblack",name:"黑白名单",code:`# 白名单 + 限流组合
# 公司内网 IP 不限流
geo $limit {
    default 1;
    10.0.0.0/8 0;     # 内网网段
    172.16.0.0/12 0;  # 内网网段
    192.168.0.0/16 0; # 内网网段
}

map $limit $limit_key {
    0 "";
    1 $binary_remote_addr;
}

# 只有外网 IP 会触发限流
limit_req_zone $limit_key zone=sensitive:10m rate=1r/s;

server {
    listen 80;
    server_name api.example.com;

    location /admin {
        # 管理后台严格限流
        limit_req zone=sensitive burst=5 nodelay;

        # 拒绝特定 IP
        deny 1.2.3.4;
        deny 5.6.7.8;

        proxy_pass http://backend;
    }
}`,explanation:["geo 模块：根据 IP 地址设置变量值","内网 IP 设置为 0，外网 IP 默认为 1","map 模块：将 0 映射为空字符串（不限流），1 映射为 IP 地址","只有外网 IP 会被限流，内网访问畅通无阻","deny 指令：直接拒绝特定 IP 访问","适用于管理后台、敏感接口的安全防护"]}],P=S(()=>z.find(r=>r.id===q.value)),C=async()=>{f.value=!0;for(let r=0;r<5;r++){await new Promise(p=>setTimeout(p,800));const e=["GET","POST","GET","GET","DELETE"],s=["/api/users","/api/orders","/api/products","/health","/api/pay"],o={id:Date.now()+r,method:e[Math.floor(Math.random()*e.length)],path:s[Math.floor(Math.random()*s.length)],status:"processing"};k.value.unshift(o),setTimeout(()=>{const p=k.value.find(E=>E.id===o.id);p&&(u.value==="token"?n.tokens>0?(n.tokens--,p.status="allowed",n.totalRequests++):p.status="rejected":p.status=Math.random()>.3?"allowed":"rejected")},500)}f.value=!1},T=()=>{k.value=[],n.tokens=5,n.totalRequests=0,l.current=3,f.value=!1},D=r=>{switch(r){case"processing":return"⏳";case"allowed":return"✅";case"rejected":return"❌";default:return"⏳"}};let y=null,b=null;return j(()=>{y=setInterval(()=>{n.tokens<n.capacity&&(n.tokens=Math.min(n.tokens+n.rate,n.capacity))},1e3),b=setInterval(()=>{l.current>0&&(l.current=Math.max(0,l.current-l.rate))},1e3)}),B(()=>{y&&(clearInterval(y),y=null),b&&(clearInterval(b),b=null)}),(r,e)=>(d(),i("div",L,[e[12]||(e[12]=t("div",{class:"header"},[t("div",{class:"title"},' ⚡ 限流算法：系统不会被"流量洪水"冲垮的秘诀 '),t("div",{class:"subtitle"}," 想象成水坝的闸门——控制水流速度，防止下游被淹没 ")],-1)),t("div",N,[e[0]||(e[0]=t("div",{class:"selector-title"}," 选择限流算法 ",-1)),t("div",A,[(d(),i(c,null,v(x,s=>t("button",{key:s.id,class:h(["algo-tab",{active:u.value===s.id}]),onClick:o=>u.value=s.id},[t("span",V,a(s.icon),1),t("span",F,a(s.name),1)],10,G)),64))])]),t("div",U,[t("div",W,[t("div",O,a(M.value.visualTitle),1),t("div",Q,[t("button",{class:"control-btn",disabled:f.value,onClick:C},a(f.value?"模拟中...":"▶ 开始模拟"),9,H),t("button",{class:"control-btn reset",onClick:T}," ↺ 重置 ")])]),m(" 令牌桶可视化 "),u.value==="token"?(d(),i("div",J,[t("div",K,[t("div",X,[e[1]||(e[1]=t("div",{class:"bucket-label"}," 令牌桶 ",-1)),t("div",Y,[(d(!0),i(c,null,v(n.tokens,s=>(d(),i("div",{key:s,class:"token",style:g({animationDelay:`${s*.1}s`})}," 🪙 ",4))),128))]),t("div",Z,a(n.tokens)+" / "+a(n.capacity)+" 令牌 ",1)]),t("div",tt,[t("div",st," ⏰ 令牌产生器 ("+a(n.rate)+"/秒) ",1),t("div",et,[(d(),i(c,null,v(3,s=>t("div",{key:s,class:"producing-token",style:g({animationDelay:`${s*.3}s`})}," 🪙 ",4)),64))])])]),t("div",at,[e[2]||(e[2]=t("div",{class:"queue-title"}," 📥 请求队列 ",-1)),t("div",it,[(d(!0),i(c,null,v(k.value,(s,o)=>(d(),i("div",{key:o,class:h(["request-item",{processing:s.status==="processing",allowed:s.status==="allowed",rejected:s.status==="rejected"}])},[t("span",dt,a(s.method),1),t("span",nt,a(s.path),1),t("span",ot,a(D(s.status)),1)],2))),128))])])])):m("v-if",!0),m(" 漏桶可视化 "),u.value==="leaky"?(d(),i("div",lt,[t("div",rt,[t("div",ct,[e[3]||(e[3]=t("div",{class:"bucket-label"}," 漏桶 ",-1)),t("div",vt,[t("div",{class:"water-level",style:g({height:`${l.current/l.capacity*100}%`})},null,4)]),t("div",ut,a(l.current)+" / "+a(l.capacity)+" 请求 ",1)]),t("div",mt,[e[4]||(e[4]=t("div",{class:"hole"}," 🔘 ",-1)),t("div",_t," ⏱️ 流出速率: "+a(l.rate)+"/秒 ",1)])]),e[5]||(e[5]=$('<div class="leaky-legend" data-v-2746d3f0><div class="legend-item" data-v-2746d3f0><span class="legend-color water" data-v-2746d3f0></span><span data-v-2746d3f0>桶内请求（排队中）</span></div><div class="legend-item" data-v-2746d3f0><span class="legend-color hole" data-v-2746d3f0></span><span data-v-2746d3f0>匀速流出（处理中）</span></div><div class="legend-item" data-v-2746d3f0><span class="legend-color overflow" data-v-2746d3f0></span><span data-v-2746d3f0>桶满溢出（被拒绝）</span></div></div>',1))])):m("v-if",!0),m(" 滑动窗口可视化 "),u.value==="sliding"?(d(),i("div",pt,[t("div",ft,[e[9]||(e[9]=t("div",{class:"window-label"}," ⏰ 时间窗口（过去1分钟） ",-1)),t("div",ht,[t("div",kt,[(d(),i(c,null,v(6,s=>t("span",{key:s},a(60-(s-1)*10)+"s",1)),64))]),t("div",yt,[(d(!0),i(c,null,v(_.slots,(s,o)=>(d(),i("div",{key:o,class:h(["time-slot",{active:s.count>0,current:o===_.currentSlot}]),style:g({height:`${Math.min(s.count/20*100,100)}%`})},[s.count>0?(d(),i("span",bt,a(s.count),1)):m("v-if",!0)],6))),128))])]),t("div",gt,[t("div",wt,[e[6]||(e[6]=t("span",{class:"stat-label"},"当前窗口请求数:",-1)),t("span",qt,a(_.totalRequests),1)]),t("div",It,[e[7]||(e[7]=t("span",{class:"stat-label"},"限流阈值:",-1)),t("span",xt,a(_.limit)+"/分钟",1)]),t("div",zt,[e[8]||(e[8]=t("span",{class:"stat-label"},"剩余额度:",-1)),t("span",{class:h(["stat-value",{warning:_.remaining<20}])},a(_.remaining),3)])])])])):m("v-if",!0)]),e[13]||(e[13]=$('<div class="comparison-section" data-v-2746d3f0><div class="section-title" data-v-2746d3f0> 📊 三种算法对比 </div><table class="comparison-table" data-v-2746d3f0><thead data-v-2746d3f0><tr data-v-2746d3f0><th data-v-2746d3f0>维度</th><th data-v-2746d3f0>令牌桶 (Token Bucket)</th><th data-v-2746d3f0>漏桶 (Leaky Bucket)</th><th data-v-2746d3f0>滑动窗口 (Sliding Window)</th></tr></thead><tbody data-v-2746d3f0><tr data-v-2746d3f0><td class="dim" data-v-2746d3f0> 核心思想 </td><td data-v-2746d3f0>桶里装令牌，有令牌才能通过</td><td data-v-2746d3f0>请求进桶，匀速流出处理</td><td data-v-2746d3f0>统计时间窗口内的请求数</td></tr><tr data-v-2746d3f0><td class="dim" data-v-2746d3f0> 突发流量 </td><td data-v-2746d3f0>✅ 允许一定程度的突发（桶里有令牌）</td><td data-v-2746d3f0>❌ 强制平滑，突发会被缓存或拒绝</td><td data-v-2746d3f0>❌ 严格按窗口计数，超出一律拒绝</td></tr><tr data-v-2746d3f0><td class="dim" data-v-2746d3f0> 适用场景 </td><td data-v-2746d3f0>API 限流、带宽控制（允许突发）</td><td data-v-2746d3f0>需要严格匀速处理的场景（如消息队列）</td><td data-v-2746d3f0>精确统计（如&quot;1分钟内最多100次&quot;）</td></tr><tr data-v-2746d3f0><td class="dim" data-v-2746d3f0> 实现复杂度 </td><td data-v-2746d3f0>中等</td><td data-v-2746d3f0>中等</td><td data-v-2746d3f0>较高（需要记录每个时间窗口的请求）</td></tr><tr data-v-2746d3f0><td class="dim" data-v-2746d3f0> Nginx 配置 </td><td data-v-2746d3f0>limit_req_zone (漏桶)</td><td data-v-2746d3f0>limit_req_zone (漏桶)</td><td data-v-2746d3f0>需第三方模块或 Lua</td></tr></tbody></table></div>',1)),t("div",Pt,[e[11]||(e[11]=t("div",{class:"config-title"}," 📝 Nginx 限流配置示例 ",-1)),t("div",$t,[(d(),i(c,null,v(z,s=>t("button",{key:s.id,class:h(["config-tab",{active:q.value===s.id}]),onClick:o=>q.value=s.id},a(s.name),11,St)),64))]),t("pre",Mt,[t("code",null,a(P.value.code),1)]),t("div",Ct,[e[10]||(e[10]=t("div",{class:"exp-title"}," 💡 配置说明 ",-1)),t("ul",null,[(d(!0),i(c,null,v(P.value.explanation,(s,o)=>(d(),i("li",{key:o},a(s),1))),128))])])])]))}},jt=R(Tt,[["__scopeId","data-v-2746d3f0"]]);export{jt as default};
