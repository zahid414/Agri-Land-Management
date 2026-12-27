/* v15: khata overview and icons, field assistant, icon/minimise settings */
(function(){
'use strict';
var css=`
#vBtn{position:fixed;right:12px;bottom:calc(86px + env(safe-area-inset-bottom));z-index:50;width:44px;height:44px;border-radius:50%;border:2px solid #b8943f;background:var(--surface);font-size:20px}
#vPanel{position:fixed;right:12px;bottom:calc(138px + env(safe-area-inset-bottom));z-index:50;width:230px}
#vPanel label{display:block;margin:8px 0}
.icon-s #nav svg{width:16px;height:16px}.icon-l #nav svg{width:28px;height:28px}
.no-labels #nav button{font-size:0!important}.no-labels #nav button *:not(svg):not(use):not(path):not(rect):not(circle){font-size:0}
.min-nav #nav{display:none}.min-nav #vBtn{bottom:12px}.min-nav #vPanel{bottom:64px}
.wk{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:12px}.wk .btn{margin:0;width:100%;flex-direction:column;min-height:72px}
.card.closed>*:not(h2){display:none!important}.card>h2{cursor:pointer}`;
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

var pref={size:'m',labels:true,nav:true};
try{Object.assign(pref,JSON.parse(localStorage.getItem('agri_view')));}catch(e){}
var root=document.documentElement;
function apply(){
  root.classList.toggle('icon-s',pref.size==='s');root.classList.toggle('icon-l',pref.size==='l');
  root.classList.toggle('no-labels',!pref.labels);root.classList.toggle('min-nav',!pref.nav);
  try{localStorage.setItem('agri_view',JSON.stringify(pref));}catch(e){}
}
var b=document.createElement('button');b.id='vBtn';b.textContent='⚙️';b.setAttribute('aria-label','Display settings');
var p=document.createElement('div');p.id='vPanel';p.className='card';p.hidden=true;
p.innerHTML='<label>Icon size <select id="vSize"><option value="s">Small</option><option value="m">Medium</option><option value="l">Large</option></select></label><label><input type="checkbox" id="vLab"> Show icon names</label><label><input type="checkbox" id="vNav"> Show bottom bar</label><button class="btn o" id="vHome">Home</button>';
document.body.append(p,b);
var q=function(i){return p.querySelector(i);};
q('#vSize').value=pref.size;q('#vLab').checked=pref.labels;q('#vNav').checked=pref.nav;
p.onchange=function(){pref={size:q('#vSize').value,labels:q('#vLab').checked,nav:q('#vNav').checked};apply();};
b.onclick=function(){p.hidden=!p.hidden;};q('#vHome').onclick=function(){p.hidden=true;window.go('dash');};
apply();

var ICONS=[[/add worker/i,'👷'],[/edit/i,'✏️'],[/delete/i,'🗑️'],[/resign/i,'🚪'],[/reactivate/i,'↩️'],[/save/i,'💾'],[/payment|transaction|entry/i,'💵'],[/work/i,'🌾'],[/view/i,'📒'],[/cancel/i,'✖️']];
function khata(app){
  app.querySelectorAll('button.btn').forEach(function(x){
    var t=x.textContent.trim(),m=ICONS.find(function(i){return i[0].test(t);});
    if(m&&!/^\p{Extended_Pictographic}/u.test(t))x.insertAdjacentText('afterbegin',m[1]+' ');
  });
  var s=window.S,month=new Date().toLocaleDateString('en-CA').slice(0,7);
  var list=(s.workers||[]).filter(function(w){return w.status!=='resigned';});
  if(!list.length)return;
  var html=list.map(function(w){
    var paid=(s.workKhataTx||[]).reduce(function(t,x){return String(x.workerId)===String(w.id)&&(x.kind==='cash'||x.kind==='advance')&&String(x.date).slice(0,7)===month?t+(Number(x.amount)||0):t;},0);
    return '<button class="btn o" data-w="'+window.esc(w.id)+'">👤 <b>'+window.esc(w.name)+'</b><small>Cash this month: Rs '+paid.toLocaleString('en-PK')+'</small></button>';
  }).join('');
  var head=app.querySelector('.section-head'),el=document.createElement('div');el.className='wk';el.innerHTML=html;
  el.onclick=function(e){var t=e.target.closest('[data-w]');if(t){window.__khataWorker=t.dataset.w;window.draw();}};
  if(head)head.after(el);else app.prepend(el);
}

/* Offline guidance from sowing date. General timings, not a diagnosis. */
var WHEAT=[[20,25,'First irrigation (crown root)'],[40,45,'Tillering irrigation'],[80,90,'Booting irrigation'],[100,110,'Flowering irrigation'],[120,125,'Grain filling irrigation']];
function advice(){
  return (window.S.plots||[]).filter(function(l){return l.sow&&/wheat/i.test(l.crop);}).map(function(l){
    var day=Math.floor((Date.now()-new Date(l.sow+'T00:00:00'))/864e5);
    var n=WHEAT.find(function(w){return day<=w[1];});
    return {name:window.dn(l),day:day,text:day<0?'Not sown yet':!n?'Check maturity for harvest':n[2]+(day>=n[0]?': due now':' in '+(n[0]-day)+' days')};
  });
}
function assistant(){
  var a=advice();
  return '<h1>Field assistant</h1>'+(a.length?a.map(function(x){return '<div class="card">💧 <b>'+window.esc(x.name)+'</b><p>Day '+x.day+' · '+window.esc(x.text)+'</p></div>';}).join(''):'<div class="card">Add a sowing date to a wheat land to see reminders.</div>')+
  '<p class="note">General wheat timings. Check soil moisture, rain and local extension advice before irrigating.</p><button class="btn" onclick="agriCopyAsk()">📋 Copy farm summary to ask any AI</button><textarea id="askBox" rows="8" style="width:100%" hidden></textarea>';
}
window.agriCopyAsk=function(){
  var box=document.getElementById('askBox');
  box.value='I farm in Punjab, Pakistan. Advise me on the next 2 weeks.\n'+advice().map(function(x){return x.name+': wheat, day '+x.day+' after sowing';}).join('\n')+'\nMy question: ';
  box.hidden=false;box.select();
  if(navigator.clipboard)navigator.clipboard.writeText(box.value).then(function(){window.toast('Copied');},function(){});
};

var oldGo=window.go;
window.go=function(tab){
  if(tab!=='workkhata')return oldGo(tab);
  window.T=tab;window.nav();oldGo(tab);khata(document.getElementById('app'));window.scrollTo(0,0);
};
var old=window.draw;
window.draw=function(){
  if(window.T==='workkhata'){window.go('workkhata');return;}
  var app=document.getElementById('app');
  if(window.T==='assist'){window.nav();app.innerHTML='<button class="btn o s" onclick="go(\'dash\')">Back</button>'+assistant();return;}
  old.apply(this,arguments);
  var quick=app.querySelector('.quick');
  if(quick)quick.insertAdjacentHTML('beforeend','<button class="btn" onclick="go(\'workkhata\')">👷 Worker Khata</button><button class="btn" onclick="go(\'assist\')">🤖 Field assistant</button>');
};
document.getElementById('app').addEventListener('click',function(e){
  if(e.target.tagName==='H2'&&e.target.parentElement.classList.contains('card'))e.target.parentElement.classList.toggle('closed');
});
})();
