/* v18: dialogs, touch sizes, readable text, Activity timeline, accessibility, Urdu, welcome guide */
(function(){
'use strict';
var $=function(s,r){return (r||document).querySelector(s);};
var num=function(v){return Number(v)||0;};
var rs=function(v){return 'Rs '+Math.round(num(v)).toLocaleString('en-PK');};
var E=function(s){return window.esc(String(s==null?'':s)).replace(/'/g,'&#39;');};
var LANG='en';try{LANG=localStorage.getItem('agri_lang')||'en';}catch(e){}

/* ---------- styles ---------- */
var css=`
@font-face{font-family:"AgriNaskh";font-weight:400;src:local("Noto Naskh Arabic"),url(fonts/noto-naskh-arabic-arabic-400-normal.woff2) format("woff2")}
@font-face{font-family:"AgriNaskh";font-weight:700;src:local("Noto Naskh Arabic Bold"),url(fonts/noto-naskh-arabic-arabic-700-normal.woff2) format("woff2")}
#app button,#app .btn,#app select,#app input:not([type=checkbox]):not([type=radio]){min-height:44px}
#app button.ibtn{min-width:44px}
#app .chips button,#app .finance-tabs button{flex:none;min-width:44px}
#nav button span:not(.nav-ico){font-size:11px!important;white-space:nowrap;letter-spacing:0}
#app label.ck{min-height:44px;display:flex;align-items:center;gap:8px}
#app input[type=checkbox],#app input[type=radio]{width:22px;height:22px}
#nav button{min-height:58px}
#nav{overflow:visible}
#nav button:nth-child(3) .nav-ico{width:50px;height:50px;border-radius:50%;margin-top:-26px;display:grid;place-items:center;background:var(--green);color:#fff;border:3px solid #f2f4ed;box-shadow:0 4px 0 rgba(10,45,25,.3),0 8px 16px rgba(10,35,20,.28)}
#nav button:nth-child(3).on{background:transparent}
#nav button:nth-child(3){padding-top:0}
body:not([data-tab="dash"]):not([data-tab="more"]) #agriDock{display:none}
#agriDockHandle{width:28px!important;height:56px!important}
#agriDlg{position:fixed;inset:0;z-index:10000;display:flex;align-items:flex-end;justify-content:center;background:rgba(10,30,20,.55);padding:12px}
#agriDlg .sheet{width:100%;max-width:420px;background:var(--surface,#fff);border-radius:20px;padding:20px;box-shadow:0 20px 50px rgba(0,0,0,.35);border-bottom:4px solid var(--line,#ddd)}
#agriDlg h3{margin:0 0 8px;font-size:18px}#agriDlg p{margin:0 0 16px;font-size:15px;line-height:1.5;white-space:pre-line}
#agriDlg .row{display:flex;gap:10px}#agriDlg .row .btn{flex:1;margin:0}
#agriDlg .danger{background:#b3261e;border-color:#b3261e;color:#fff}
#agriMsg{position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));z-index:10001;display:flex;flex-direction:column;gap:8px;pointer-events:none}
#agriMsg .m{pointer-events:auto;display:flex;gap:10px;align-items:center;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-left:6px solid var(--green,#1f6845);border-radius:14px;padding:12px 14px;box-shadow:0 10px 26px rgba(10,35,20,.25);font-size:15px;line-height:1.4}
#agriMsg .m.err{border-left-color:#b3261e}#agriMsg .m span{flex:1;white-space:pre-line}#agriMsg .m button{min-height:40px;border:0;background:transparent;color:var(--green,#1f6845);font-weight:700}
.catchips{margin-bottom:6px}.catchips.wrap{display:flex!important;flex-wrap:wrap!important;overflow:visible!important}
.catall{margin:0 0 10px}
.tl-day{margin:16px 2px 6px;font-size:13px;font-weight:700;color:var(--muted,#667)}
.tl-row{display:grid;grid-template-columns:44px 1fr auto;gap:10px;align-items:center;background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:16px;padding:10px 12px;margin-bottom:8px;box-shadow:0 4px 10px -6px rgba(10,35,20,.3)}
.tl-ico{width:44px;height:44px;border-radius:14px;display:grid;place-items:center;font-size:21px;background:#e8f1e8}
.tl-row.sale .tl-ico{background:#e1f3e4}.tl-row.out .tl-ico{background:#f6efd5}
.tl-main b{display:block;font-size:15px}.tl-main span,.tl-main small{display:block;font-size:13px;color:var(--muted,#667)}
.tl-amt{font-weight:800;font-size:15px;white-space:nowrap}.tl-amt.neg{color:#b3261e}.tl-amt.pos{color:#1b7a43}
.tl-act{grid-column:1/-1;display:none;gap:8px}.tl-row.open .tl-act{display:flex}.tl-act .btn{flex:1;margin:0}
.tl-sum{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}.tl-sum div{background:var(--surface,#fff);border:1px solid var(--line,#ddd);border-radius:14px;padding:10px 12px}.tl-sum small{display:block;font-size:12.5px;color:var(--muted,#667)}.tl-sum b{font-size:17px}
.welcome .wstep{display:flex;align-items:center;gap:12px;width:100%;text-align:left;margin:8px 0;padding:10px 12px;border:1px solid var(--line,#ddd);border-radius:14px;background:var(--surface,#fff);font-size:15px}
.welcome .wstep i{font-style:normal;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;border:2px solid var(--line,#ccc);flex:none}
.welcome .wstep.done i{background:var(--green,#1f6845);border-color:var(--green,#1f6845);color:#fff}
.welcome .wstep.done b{text-decoration:line-through;opacity:.6}
html.ur body{font-family:"AgriNaskh","Noto Naskh Arabic","Noto Nastaliq Urdu","Segoe UI",Tahoma,sans-serif;line-height:1.7}
html.ur #app,html.ur #nav,html.ur #gate,html.ur #agriDlg,html.ur #agriMsg{direction:rtl}
html.ur svg,html.ur input[type=number],html.ur input[type=date],html.ur input[type=email],html.ur input[type=password]{direction:ltr}
html.ur .tl-main,html.ur .more-tile,html.ur .welcome .wstep{text-align:right}
#gLang{margin-top:8px}`;
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);

/* raise any stylesheet font size under 12px (not the bottom bar) */
function bump(){
  var out=[];
  for(var i=0;i<document.styleSheets.length;i++){
    var rules;try{rules=document.styleSheets[i].cssRules;}catch(e){continue;}
    (function walk(rs){for(var j=0;j<rs.length;j++){var r=rs[j];
      if(r.cssRules&&!r.selectorText){if(!/print/.test(r.conditionText||r.media&&r.media.mediaText||''))walk(r.cssRules);}
      else if(r.style&&r.style.fontSize&&r.selectorText){var m=/^([\d.]+)px$/.exec(r.style.fontSize);
        if(m&&+m[1]<12&&!/#nav|nav-|agriDock|status-dot/.test(r.selectorText))out.push(r.selectorText+'{font-size:12.5px!important}');}}})(rules);
  }
  var s=document.createElement('style');s.textContent=out.join('\n');document.head.appendChild(s);
}
bump();

/* ---------- messages and dialogs (replace alert and confirm) ---------- */
function box(){var b=$('#agriMsg');if(!b){b=document.createElement('div');b.id='agriMsg';b.setAttribute('aria-live','assertive');document.body.appendChild(b);}return b;}
window.alert=function(msg){
  var t=String(msg==null?'':msg),m=document.createElement('div');
  m.className='m'+(/could not|failed|error|invalid|enter |select |choose |required|cannot|can't|must |not valid|too /i.test(t)?' err':'');
  m.setAttribute('role','alert');m.innerHTML='<span></span><button type="button">OK</button>';
  m.firstChild.textContent=t;box().appendChild(m);translate(m);
  var kill=function(){if(m.parentNode)m.parentNode.removeChild(m);};
  m.querySelector('button').onclick=kill;setTimeout(kill,t.length>90?12000:7000);
};
var pass=false,nativeConfirm=window.confirm.bind(window);
function ask(msg,go){
  var d=document.createElement('div');d.id='agriDlg';
  var danger=/delete|remove|replace|resign|erase|clear/i.test(msg);
  d.innerHTML='<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="dT"><h3 id="dT">'+(danger?'Please confirm':'Are you sure?')+'</h3><p></p><div class="row"><button type="button" class="btn o" id="dNo">Cancel</button><button type="button" class="btn'+(danger?' danger':'')+'" id="dYes">'+(danger?'Yes, continue':'Continue')+'</button></div></div>';
  d.querySelector('p').textContent=String(msg);document.body.appendChild(d);translate(d);
  var close=function(){d.remove();document.removeEventListener('keydown',key);};
  function key(e){if(e.key==='Escape')close();}document.addEventListener('keydown',key);
  d.querySelector('#dNo').onclick=close;d.onclick=function(e){if(e.target===d)close();};
  d.querySelector('#dYes').onclick=function(){close();go();};
  d.querySelector(danger?'#dNo':'#dYes').focus();
}
window.confirm=function(msg){
  if(pass){pass=false;return true;}
  var ev=window.event;
  if(!ev||!ev.target||(ev.type!=='click'&&ev.type!=='change'))return nativeConfirm(msg);
  var t=ev.target,type=ev.type;
  ask(msg,function(){pass=true;
    t.dispatchEvent(type==='click'?new MouseEvent('click',{bubbles:true,cancelable:true}):new Event('change',{bubbles:true}));
    pass=false;});
  if(type==='change'&&t.type==='file')setTimeout(function(){t.value='';},0);
  return false;
};

/* ---------- Activity timeline ---------- */
var ICON={'Land preparation':'🚜','Seed':'🌱','Sowing':'🌾','Watering':'💧','Fertilizer':'🧪','Pesticide':'🐛','Labour':'👷','Diesel':'⛽','Harvesting':'🧺','Transport':'🚚','Land rent':'🏷️','Other':'➕','Harvest output':'🌽','Sale':'💰','Fodder cut':'🌿'};
var LOGF='all',LOGN=40;
window.agriLogF=function(f){LOGF=f;LOGN=40;window.draw();};
window.agriLogMore=function(){LOGN+=40;window.draw();};
function kind(e){var k=(window.CAT||{})[e.cat];return k==='s'?'sale':(k==='y'||k==='f')?'out':'cost';}
function logScreen(){
  var s=window.S,all=(s.entries||[]).slice().sort(function(a,b){return String(b.date).localeCompare(String(a.date))||num(b.id)-num(a.id);});
  var rows=all.filter(function(e){return LOGF==='all'||kind(e)===LOGF;});
  var cost=0,sale=0;rows.forEach(function(e){var k=kind(e);if(k==='cost')cost+=num(e.amt);else if(k==='sale')sale+=num(e.amt);});
  var tabs=[['all','All'],['cost','Costs'],['sale','Sales'],['out','Harvest']].map(function(t){return '<button class="'+(LOGF===t[0]?'on':'')+'" onclick="agriLogF(\''+t[0]+'\')">'+t[1]+'</button>';}).join('');
  var h='<h1>Activity</h1><p class="note">Everything you recorded, newest first. Tap a record to edit or delete it.</p><div class="chips">'+tabs+'</div>'+
    '<div class="tl-sum"><div><small>Costs</small><b>'+rs(cost)+'</b></div><div><small>Sales</small><b>'+rs(sale)+'</b></div></div>'+
    '<button class="btn o s" onclick="go(\'finance\')">Open full Farm Register</button>';
  if(!rows.length)return h+'<div class="card"><p>No records here yet.</p><button class="btn" onclick="go(\'add\')">Add your first record</button></div>';
  var last='';
  rows.slice(0,LOGN).forEach(function(e){
    if(e.date!==last){last=e.date;var d=new Date(e.date+'T00:00:00');h+='<div class="tl-day">'+E(isNaN(d)?e.date:d.toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric'}))+'</div>';}
    var p=(s.plots||[]).find(function(x){return x.id==e.plot;}),k=kind(e),sub=[e.sub,e.name].filter(Boolean).join(' · ');
    var amt=k==='out'?E(num(e.qty).toLocaleString('en-PK')+' '+(e.unit||'')):(k==='sale'?'+ ':'- ')+rs(e.amt);
    h+='<div class="tl-row '+k+'" onclick="this.classList.toggle(\'open\')"><div class="tl-ico" aria-hidden="true">'+(ICON[e.cat]||'📝')+'</div><div class="tl-main"><b>'+E(e.cat)+'</b><span>'+E(p?window.dn(p):'Farm wide')+'</span>'+(sub?'<small>'+E(sub)+'</small>':'')+'</div><div class="tl-amt '+(k==='sale'?'pos':k==='cost'?'neg':'')+'">'+amt+'</div>'+
      '<div class="tl-act"><button class="btn o s" onclick="event.stopPropagation();edit('+num(e.id)+')">Edit</button><button class="btn o s" onclick="event.stopPropagation();del('+num(e.id)+')">Delete</button></div></div>';
  });
  if(rows.length>LOGN)h+='<button class="btn o" onclick="agriLogMore()">Show more</button>';
  return h;
}

/* ---------- welcome guide for new accounts ---------- */
window.agriHideWelcome=function(){try{localStorage.setItem('agri_welcome_off','1');}catch(e){}var w=$('.welcome');if(w)w.remove();};
function welcome(){
  var s=window.S,off=false;try{off=localStorage.getItem('agri_welcome_off')==='1';}catch(e){}
  var a=(s.plots||[]).length>0,b=(s.entries||[]).length>0,c=(s.workers||[]).length>0;
  if(off||(a&&b))return '';
  var step=function(done,txt,fn){return '<button class="wstep'+(done?' done':'')+'" onclick="'+fn+'"><i>'+(done?'✓':'')+'</i><b>'+txt+'</b></button>';};
  return '<div class="dash-panel welcome"><h3>Welcome to Agri-Land</h3><p class="panel-sub">Three steps to get started</p>'+
    step(a,'Add your first land',"go('set')")+step(b,'Record your first cost or sale',"go('add')")+step(c,'Add a worker (optional)',"go('workkhata')")+
    '<button class="btn o s" onclick="agriHideWelcome()">Hide this guide</button></div>';
}

/* ---------- language (Urdu) ---------- */
window.agriLang=function(){try{localStorage.setItem('agri_lang',LANG==='ur'?'en':'ur');}catch(e){}location.reload();};
var UR=function(){return window.AGRI_UR||{};};
var PAT=[
 [/^Cash this month: Rs ([\d,]+)$/,function(m){return 'اس ماہ نقد: Rs '+m[1];}],
 [/^(\d+) acre$/,function(m){return m[1]+' ایکڑ';}],
 [/^Rs ([\d,\-]+) \/ acre$/,function(m){return 'Rs '+m[1]+' فی ایکڑ';}],
 [/^([\d.,]+) litres$/,function(m){return m[1]+' لیٹر';}],
 [/^(\d+) tasks? needs? attention$/,function(m){return m[1]+' کاموں پر توجہ درکار';}],
 [/^(\d+) maund \/ month$/,function(m){return m[1]+' من / ماہ';}],
 [/^Cost Rs ([\d,]+) · Sales Rs ([\d,]+)$/,function(m){return 'خرچ Rs '+m[1]+' · فروخت Rs '+m[2];}],
 [/^Net Rs (-?[\d,]+)$/,function(m){return 'خالص Rs '+m[1];}],
 [/^Sales Rs ([\d,]+) · Fodder Rs ([\d,]+) · Other Rs ([\d,]+)$/,function(m){return 'فروخت Rs '+m[1]+' · چارہ Rs '+m[2]+' · دیگر Rs '+m[3];}],
 [/^Field desk · (\d+) registered land record\(s\)$/,function(m){return 'فیلڈ ڈیسک · '+m[1]+' رجسٹرڈ زمینیں';}],
 [/^Day (-?\d+) · (.*?)(?: in (\d+) days|: due now)?$/,function(m){var d=UR(),s=d[m[2]]||m[2],full=/in \d+ days$/.test(m[0])?' · '+m[3]+' دن میں':/due now$/.test(m[0])?' · ابھی ضروری':'';return 'دن '+m[1]+' · '+s+full;}]
];
var origT=new WeakMap();
function trStr(raw){
  var m=/^([\s\u200d\ufe0f·•+›‹\-]*(?:\p{Extended_Pictographic}[\s\ufe0f]*)*)([\s\S]*?)(\s*)$/u.exec(raw);if(!m)return raw;
  var core=m[2];if(!core)return raw;var d=UR(),r=d[core];
  if(r==null)for(var i=0;i<PAT.length;i++){var pm=PAT[i][0].exec(core);if(pm){r=PAT[i][1](pm);break;}}
  return r==null?raw:m[1]+r+m[3];
}
function translate(root){
  if(LANG!=='ur'||!root)return;
  var w=document.createTreeWalker(root.nodeType===1||root.nodeType===11?root:document.body,NodeFilter.SHOW_TEXT,{acceptNode:function(n){var p=n.parentNode&&n.parentNode.nodeName;return /^(SCRIPT|STYLE|TEXTAREA)$/.test(p)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;}}),n,list=[];
  while((n=w.nextNode()))list.push(n);
  list.forEach(function(n){var src=origT.has(n)?origT.get(n):n.nodeValue,t=trStr(src);if(t!==n.nodeValue){if(!origT.has(n))origT.set(n,src);n.nodeValue=t;}});
  var els=root.querySelectorAll?root.querySelectorAll('[placeholder],[title],[aria-label]'):[];
  Array.prototype.forEach.call(els,function(e){['placeholder','title','aria-label'].forEach(function(a){var v=e.getAttribute(a);if(v){var t=trStr(v);if(t!==v)e.setAttribute(a,t);}});});
  if(root.nodeType===1&&root.getAttribute){['placeholder','title','aria-label'].forEach(function(a){var v=root.getAttribute(a);if(v){var t=trStr(v);if(t!==v)root.setAttribute(a,t);}});}
}
if(LANG==='ur'){document.documentElement.classList.add('ur');document.documentElement.lang='ur';}

/* ---------- accessibility names ---------- */
function words(f){return f.replace(/^agri/,'').replace(/([A-Z])/g,' $1').replace(/^./,function(c){return c.toUpperCase();}).trim();}
function labelFor(e){
  var n=e;
  for(var up=0;up<3&&n&&n.id!=='app';up++){
    var s=n.previousElementSibling,k=0;
    while(s&&k<3){if(s.tagName==='LABEL'||/lbl|label/.test(s.className||''))return s.textContent.trim();s=s.previousElementSibling;k++;}
    n=n.parentElement;
  }
  return '';
}
function a11y(){
  document.querySelectorAll('#app input,#app select,#app textarea,#app button,#gate input,#agriDock button').forEach(function(e){
    if(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby'))return;
    if(e.tagName==='BUTTON'&&(e.textContent||'').trim())return;
    if(e.labels&&e.labels.length)return;
    var t=e.getAttribute('placeholder')||e.title||'';
    if(!t&&e.tagName!=='BUTTON')t=labelFor(e);
    if(!t&&e.tagName==='BUTTON'){var m=/^\s*(?:window\.)?([A-Za-z_]+)\(/.exec(e.getAttribute('onclick')||'');if(m)t=words(m[1]);}
    if(!t)t=e.name||e.id||'';
    if(t)e.setAttribute('aria-label',t.replace(/\s+/g,' ').slice(0,60));
  });
}

/* ---------- screen decoration ---------- */
function decorate(app){
  app.querySelectorAll('.chips').forEach(function(c){
    var bs=c.querySelectorAll('button');
    if(!bs.length||c.dataset.dec||!/AT=/.test(bs[0].getAttribute('onclick')||''))return;
    c.dataset.dec='1';c.classList.add('catchips');
    bs.forEach(function(b){var t=b.textContent.trim();if(ICON[t])b.insertAdjacentText('afterbegin',ICON[t]+' ');});
    c.insertAdjacentHTML('afterend','<button class="btn o s catall" onclick="agriCatAll(this)">Show all categories</button>');
  });
  app.querySelectorAll('button').forEach(function(b){if(!(b.textContent||'').trim())b.classList.add('ibtn');});
  app.querySelectorAll('[style*="font-size"]').forEach(function(e){var m=/font-size:\s*([\d.]+)px/.exec(e.getAttribute('style'));if(m&&+m[1]<12)e.style.fontSize='12.5px';});
}
window.agriCatAll=function(b){var c=b.previousElementSibling;c.classList.toggle('wrap');b.textContent=c.classList.contains('wrap')?'Show fewer':'Show all categories';translate(b);};
window.agriOpen=function(id){var b=document.getElementById(id);if(b)b.click();};
function moreTiles(app){
  var t=app.querySelector('.more-tile');if(!t||!t.parentElement||app.querySelector('.agri-x'))return;
  var tile=function(fn,ic,name,d){return '<button class="more-tile agri-x" onclick="'+fn+'"><span class="tile-icon">'+ic+'</span><b>'+name+'</b><small>'+d+'</small></button>';};
  t.parentElement.insertAdjacentHTML('beforeend',
    tile("agriOpen('agriAiLaunch')",window.ico('sprout'),'Crop AI','Photo check for crop problems')+
    tile("agriOpen('agriMeterLaunch')",'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 18a8 8 0 1 1 16 0"/><path d="M12 18l4-6"/></svg>','Water meter','Tube-well readings and irrigation cost')+
    tile('agriLang()','<b style="font-size:16px">'+(LANG==='ur'?'EN':'اردو')+'</b>','Language','English or Urdu'));
}

var prev=window.draw;
window.draw=function(){
  var app=$('#app');document.body.dataset.tab=window.T||'';
  if(window.T==='log'){window.nav();app.innerHTML=window.appHeader()+logScreen();}
  else prev.apply(this,arguments);
  if(['profit','dairy','assist'].indexOf(window.T)>-1&&!app.querySelector('.appbar'))app.insertAdjacentHTML('afterbegin',window.appHeader());
  if(window.T==='dash'){var hero=app.querySelector('.dash-hero'),w=welcome();if(hero&&w)hero.insertAdjacentHTML('beforebegin',w);}
  if(window.T==='more')moreTiles(app);
  decorate(app);a11y();translate(app);translate($('#nav'));
};

/* language button on the login screen, and translation of everything that appears later */
setInterval(function(){
  var g=$('#gate');
  if(g&&!$('#gLang')){var b=document.createElement('button');b.id='gLang';b.className='btn o';b.type='button';b.textContent=LANG==='ur'?'English':'اردو';b.onclick=window.agriLang;(g.querySelector('.card')||g).appendChild(b);}
  if(g){a11y();translate(g);}
},500);
if(LANG==='ur'){
  var q=null,pending=[];
  new MutationObserver(function(ms){ms.forEach(function(m){m.addedNodes.forEach(function(n){pending.push(n);});});
    if(q)return;q=requestAnimationFrame(function(){q=null;var l=pending;pending=[];l.forEach(function(n){if(n.isConnected)translate(n.nodeType===3?n.parentNode:n);});});
  }).observe(document.body,{childList:true,subtree:true});
  document.addEventListener('DOMContentLoaded',function(){translate(document.body);});
  translate(document.body);
}

/* phone Back button moves between screens instead of closing the app */
(function(){
  var og=window.go,busy=false;
  try{history.replaceState({t:window.T||'dash'},'');}catch(e){}
  window.go=function(tab){
    og.apply(this,arguments);
    document.body.dataset.tab=tab;
    if(busy)return;
    try{if(!(history.state&&history.state.t===tab))history.pushState({t:tab},'');}catch(e){}
    window.scrollTo(0,0);
  };
  window.addEventListener('popstate',function(e){if(e.state&&e.state.t){busy=true;try{og(e.state.t);}finally{busy=false;}}});
})();

try{window.nav();}catch(e){}
a11y();
})();
