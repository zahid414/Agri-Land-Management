/* v15: khata overview and icons, field assistant, icon/minimise settings */
(function(){
'use strict';
var css=`
.wk{display:grid;grid-template-columns:repeat(2,1fr);gap:10px;margin-bottom:12px}.wk .btn{margin:0;width:100%;flex-direction:column;min-height:72px}
.card.closed>*:not(h2){display:none!important}.card>h2{cursor:pointer}`;
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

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

var TOOLS=[['profit','chart','Profit per acre','Cost, sales and result for each land'],['dairy','droplet','Buffalo dairy','Milk, sales, fodder and expenses'],['workkhata','book','Worker Khata',''],['assist','sprout','Field assistant','Irrigation reminders from sowing date']];
function tiles(){
  return TOOLS.filter(function(t){return t[0]!=='workkhata';}).map(function(t){return '<button class="more-tile" onclick="go(\''+t[0]+'\')"><span class="tile-icon">'+window.ico(t[1])+'</span><b>'+t[2]+'</b><small>'+t[3]+'</small></button>';}).join('');
}
var oldGo=window.go;
window.go=function(tab){
  if(tab!=='workkhata')return oldGo(tab);
  window.T=tab;window.nav();oldGo(tab);khata(document.getElementById('app'));window.scrollTo(0,0);
};
var old=window.draw;
window.draw=function(){
  document.body.dataset.tab=window.T||'';
  if(window.T==='workkhata'){window.go('workkhata');return;}
  var app=document.getElementById('app');
  if(window.T==='assist'){window.nav();app.innerHTML='<button class="btn o s" onclick="go(\'dash\')">Back</button>'+assistant();return;}
  old.apply(this,arguments);
  if(window.T==='more'){var t=app.querySelector('.more-tile');if(t&&t.parentElement)t.parentElement.insertAdjacentHTML('beforeend',tiles());}
};
document.getElementById('app').addEventListener('click',function(e){
  if(e.target.tagName==='H2'&&e.target.parentElement.classList.contains('card'))e.target.parentElement.classList.toggle('closed');
});

/* Side dock: Crop AI and Water Meter icons can be tucked away at the screen edge. */
(function(){
  var st=document.createElement('style');
  st.textContent='#agriDock{position:fixed;right:0;bottom:calc(92px + env(safe-area-inset-bottom));z-index:38;display:flex;align-items:center}'+
  '#agriDock .dk-btns{display:flex;flex-direction:column;gap:8px;padding-right:8px}'+
  '#agriDock .dk-btns button{position:static!important;right:auto!important;bottom:auto!important}'+
  '#agriDock.shut .dk-btns{display:none}'+
  '#agriDockHandle{width:20px;height:46px;padding:0;border:1px solid var(--line,#ddd);border-right:0;border-radius:12px 0 0 12px;background:var(--surface,#fff);color:var(--green,#1f6845);font-size:18px;line-height:1;box-shadow:-2px 2px 8px rgba(16,44,32,.15)}';
  document.head.appendChild(st);
  var dock=document.createElement('div');dock.id='agriDock';
  var h=document.createElement('button');h.id='agriDockHandle';h.type='button';
  var box=document.createElement('div');box.className='dk-btns';
  dock.append(h,box);document.body.appendChild(dock);
  function paint(){var shut=dock.classList.contains('shut');h.textContent=shut?'‹':'›';h.setAttribute('aria-label',shut?'Show tools':'Hide tools');}
  try{if(localStorage.getItem('agri_dock')!=='open')dock.classList.add('shut');}catch(e){}
  paint();
  h.onclick=function(){dock.classList.toggle('shut');try{localStorage.setItem('agri_dock',dock.classList.contains('shut')?'shut':'open');}catch(e){}paint();};
  var tries=0,t=setInterval(function(){
    ['agriAiLaunch','agriMeterLaunch'].forEach(function(id){var el=document.getElementById(id);if(el&&el.parentNode!==box)box.appendChild(el);});
    if(box.children.length>=2||++tries>60)clearInterval(t);
  },300);
})();
})();
