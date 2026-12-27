/* v14: login screen, profit per acre, dairy, 3D theme, map label layout */
(function(){
'use strict';
var css=`
.card,.kt{border-radius:16px;border-bottom:4px solid var(--line);box-shadow:0 1px 0 rgba(255,255,255,.35) inset,0 8px 18px -8px rgba(10,35,20,.35)}
.btn{border-radius:12px;box-shadow:0 1px 0 rgba(255,255,255,.3) inset,0 4px 0 rgba(10,45,25,.28)}
.btn:active{transform:translateY(3px);box-shadow:0 1px 0 rgba(10,45,25,.28)}
#nav{box-shadow:0 -8px 22px -10px rgba(10,35,20,.4);border-top:2px solid #b8943f}
#nav button{border-radius:12px}#nav button:active{transform:translateY(2px)}
h1,h2{font-family:Georgia,'Times New Roman',serif}
.quick{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.quick .btn{margin:0;width:100%;min-height:58px}
#gate{position:fixed;inset:0;z-index:9999;overflow:auto;display:grid;place-items:center;padding:20px;background:linear-gradient(160deg,#0f3d25,#1f6b41 60%,#b8943f)}
#gate .card{width:100%;max-width:380px}#gate input,.fm input,.fm select{width:100%;box-sizing:border-box;margin:5px 0;padding:11px;border-radius:10px;border:1px solid var(--line);background:var(--surface);color:var(--ink)}`;
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

var guest=false,start=Date.now();
function gate(){
  var g=document.getElementById('gate');
  if(window.SBUSER||guest){if(g)g.remove();return;}
  if(g||Date.now()-start<1200)return;
  g=document.createElement('div');g.id='gate';
  g.innerHTML='<div class="card"><h1>Agri-Land</h1><p>Sign in, or register a new account for your own farm.</p><input id="accountEmail" type="email" placeholder="Email" autocomplete="email"><input id="accountPassword" type="password" placeholder="Password (8+ characters)" autocomplete="current-password"><button class="btn" id="gIn">Sign in</button><button class="btn o" id="gUp">Register</button><button class="btn o" id="gDemo">View demo</button></div>';
  document.body.insertBefore(g,document.body.firstChild);
  g.querySelector('#gIn').onclick=function(){window.signIn();};
  g.querySelector('#gUp').onclick=function(){window.signUp();};
  g.querySelector('#gDemo').onclick=function(){guest=true;g.remove();};
}
setInterval(gate,400);

function num(v){return Number(v)||0;}
function rs(v){return 'Rs '+Math.round(v).toLocaleString('en-PK');}
function cropSeason(p,date){
  if(p.sow&&date){var d=(new Date(date)-new Date(p.sow))/864e5;if(d>=-60&&d<=200)return{s:window.seas(p.sow),c:p.crop};}
  return{s:window.seas(date||p.sow),c:'Other crop'};
}
function profit(){
  var rows={},loose=0;
  (window.S.entries||[]).forEach(function(e){
    var p=(window.S.plots||[]).find(function(x){return x.id==e.plot;}),sale=e.cat==='Sale';
    if(!p){if(!sale)loose+=num(e.amt);return;}
    var k=cropSeason(p,e.date),key=p.id+'|'+k.s;
    var r=rows[key]||(rows[key]={name:window.dn(p),crop:k.c,season:k.s,acres:num(p.acres),cost:0,sale:0});
    r[sale?'sale':'cost']+=num(e.amt);
  });
  var list=Object.values(rows).sort(function(a,b){return b.season.localeCompare(a.season);});
  return '<h1>Profit per acre</h1>'+(list.length?list.map(function(r){
    var net=r.sale-r.cost,per=r.acres?net/r.acres:0;
    return '<div class="card"><h2>'+window.esc(r.name)+'</h2><p>'+window.esc(r.crop+' · '+r.season)+' · '+window.n1(r.acres)+' acre</p><p>Cost '+rs(r.cost)+' · Sales '+rs(r.sale)+'</p><h2 style="color:var(--'+(net<0?'red':'green')+')">'+rs(per)+' / acre</h2>'+(r.sale?'':'<p>No sale recorded yet, so this shows cost only.</p>')+'</div>';
  }).join(''):'<div class="card">Add land costs and sales to see results.</div>')+(loose?'<div class="card">Costs not linked to a land: '+rs(loose)+' (not included above)</div>':'');
}
var TYPES={milk:'Milk produced (litres)',sale:'Milk or animal sale',fodder:'Fodder cost',expense:'Feed, medicine or labour'};
function dairy(){
  var d=window.S.dairy||[],m=new Date().toLocaleDateString('en-CA').slice(0,7),t={milk:0,sale:0,fodder:0,expense:0};
  d.forEach(function(x){if(x.date.slice(0,7)===m)t[x.type]+=x.type==='milk'?num(x.qty):num(x.amt);});
  return '<h1>Buffalo dairy</h1><div class="card"><p>This month</p><h2>'+window.n1(t.milk)+' litres</h2><p>Sales '+rs(t.sale)+' · Fodder '+rs(t.fodder)+' · Other '+rs(t.expense)+'</p><h2>Net '+rs(t.sale-t.fodder-t.expense)+'</h2></div><div class="card fm"><select id="dType">'+Object.keys(TYPES).map(function(k){return'<option value="'+k+'">'+TYPES[k]+'</option>';}).join('')+'</select><input id="dDate" type="date" value="'+new Date().toLocaleDateString('en-CA')+'"><input id="dQty" type="number" min="0" placeholder="Litres (milk only)"><input id="dAmt" type="number" min="0" placeholder="Amount Rs"><input id="dNote" placeholder="Note or buffalo name"><button class="btn" onclick="dairyAdd()">Save</button></div>'+d.slice().sort(function(a,b){return b.date.localeCompare(a.date);}).slice(0,30).map(function(x){return'<div class="card"><b>'+window.esc(x.date+' · '+TYPES[x.type])+'</b><p>'+(x.type==='milk'?window.n1(x.qty)+' L':rs(x.amt))+' '+window.esc(x.note)+'</p><button class="btn d s" onclick="dairyDel('+Number(x.id)+')">Delete</button></div>';}).join('');
}
function val(i){return document.getElementById(i).value;}
window.dairyAdd=function(){
  var type=val('dType'),q=num(val('dQty')),a=num(val('dAmt'));
  if(!val('dDate')||(type==='milk'?q<=0:a<=0)){alert(type==='milk'?'Enter the date and litres.':'Enter the date and amount.');return;}
  (window.S.dairy=window.S.dairy||[]).push({id:Date.now(),type:type,date:val('dDate'),qty:q,amt:a,note:val('dNote')});
  window.save();window.draw();
};
window.dairyDel=function(id){if(!confirm('Delete this dairy record?'))return;window.S.dairy=window.S.dairy.filter(function(x){return x.id!==id;});window.save();window.draw();};

var old=window.draw;
window.draw=function(){
  var app=document.getElementById('app');
  if(window.T==='profit'||window.T==='dairy'){window.nav();app.innerHTML='<button class="btn o s" onclick="go(\'dash\')">Back</button>'+(window.T==='profit'?profit():dairy());return;}
  old.apply(this,arguments);
  if(window.T==='dash'||window.T==='more')app.insertAdjacentHTML('afterbegin','<div class="quick"><button class="btn" onclick="go(\'profit\')">📈 Profit per acre</button><button class="btn" onclick="go(\'dairy\')">🐃 Dairy</button></div>');
};

/* Map labels: keep each land's lines together and move groups that collide. */
function layout(svg){
  var groups={},used=[];
  svg.querySelectorAll('text.ml').forEach(function(t){(groups[t.getAttribute('x')]=groups[t.getAttribute('x')]||[]).push(t);});
  Object.values(groups).forEach(function(g){
    function box(n,dy){var b=g.slice(0,n).map(function(t){return t.getBBox();});var x=Math.min.apply(0,b.map(function(r){return r.x;}));return{x:x,y:b[0].y+dy,r:x+Math.max.apply(0,b.map(function(r){return r.width;})),b:b[n-1].y+b[n-1].height+dy};}
    function free(a){return!used.some(function(u){return a.x<u.r&&a.r>u.x&&a.y<u.b&&a.b>u.y;});}
    var tries=[[g.length,0],[1,0],[1,-16],[1,16],[1,-32],[1,32],[1,-48],[1,48]],hit=tries.find(function(c){return free(box(c[0],c[1]));});
    if(!hit){g.forEach(function(t){t.style.display='none';});return;}
    used.push(box(hit[0],hit[1]));
    g.forEach(function(t,i){if(i>=hit[0])t.style.display='none';else if(hit[1])t.setAttribute('y',+t.getAttribute('y')+hit[1]);});
  });
}
new MutationObserver(function(ms){
  var seen=new Set();
  ms.forEach(function(m){if(m.target.matches&&m.target.matches('svg.ol'))seen.add(m.target);});
  seen.forEach(layout);
}).observe(document.body,{childList:true,subtree:true});
})();
