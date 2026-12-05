/* Agri-Land Management consolidated add-on.
   Keep upgrade.js. Add <script src="farm-upgrade.js"></script> immediately after it. */
(function () {
"use strict";
if (window.__FARM_UPGRADE_V1__) return;
window.__FARM_UPGRADE_V1__ = true;
var OWNER="27d9a387-161b-4dd1-97cc-27bd19c00673";
var S=window.S, old={
 addv:window.addv, morev:window.morev, dash:window.dash, draw:window.draw,
 saveE0:window.saveE0, edit:window.edit, del:window.del, mkMap:window.mkMap, initMaps:window.initMaps
};
function data(){return window.S||{}}
function stock(){var s=data();if(!Array.isArray(s.stock))s.stock=[];if(!Array.isArray(s.stockMoves))s.stockMoves=[];return s}
function esc(x){return String(x==null?"":x).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function n(x){return Math.round((Number(x)||0)*100)/100}
function say(x){if(window.toast)window.toast(x);else alert(x)}
function today(){return window.today?window.today():new Date().toISOString().slice(0,10)}
function owner(){return !!(window.SBUSER&&window.SBUSER.id===OWNER)}

/* Seed quantity is explicitly maund; existing numeric values are preserved. */
if(window.FM&&window.FM.Seed)window.FM.Seed.q=["Quantity (maund)","maund"];
(data().entries||[]).forEach(function(e){if(e.cat==="Seed")e.unit="maund"});

/* Stop upgrade.js from silently refreshing the public showcase after each private sync.
   The explicit publish action below uses the original Supabase .from method. */
var client=window.SB, rawFrom=client&&client.from?client.from.bind(client):null;
if(client&&rawFrom)try{
 client.from=function(table){
  var q=rawFrom(table);if(table!=="farm_demo")return q;
  return new Proxy(q,{get:function(t,p){
   if(p==="update")return function(){return{eq:function(){return Promise.resolve({data:null,error:null})}}};
   if(p==="upsert")return function(payload){
    var copy=Array.isArray(payload)?payload.map(function(x){return Object.assign({},x)}):Object.assign({},payload||{});
    (Array.isArray(copy)?copy:[copy]).forEach(function(row){if(row&&row.data&&typeof row.data==="object"){row.data=Object.assign({},row.data);delete row.data.stock;delete row.data.stockMoves;}});
    return t.upsert(copy);
   };
   var v=t[p];return typeof v==="function"?v.bind(t):v;
  }});
 };
}catch(e){console.warn("Public snapshot protection could not be installed",e)}
window.publishLatestFarmDemo=async function(){
 if(!owner()||!rawFrom){alert("Sign in with the farm-owner account and reconnect to the cloud.");return}
 if(!confirm("Publish the latest saved cloud farm data as the public demo snapshot? Visitors will see this copy until you publish again."))return;
 try{
  var c=await rawFrom("farm_data").select("data").eq("user_id",OWNER).maybeSingle();
  if(c.error)throw c.error;if(!c.data||!c.data.data)throw Error("No saved cloud farm data. Wait for sync to finish.");
  var publicCopy=Object.assign({},c.data.data);delete publicCopy.stock;delete publicCopy.stockMoves;
  var r=await rawFrom("farm_demo").update({data:publicCopy,updated_at:new Date().toISOString()}).eq("owner_id",OWNER);
  if(r.error)throw r.error;say("Public demo snapshot updated. Later private changes will stay private.");
 }catch(e){alert("Publish failed: "+(e.message||e))}
};

/* Stock screen */
function stockView(){
 if(!window.SBUSER)return '<div class="card n"><h2>Farm stock</h2><p class="note">Stock inventory is private. Sign in to manage your own farm inventory.</p><button class="btn o" onclick="go(\'settings\')">Sign in</button></div>';
 var s=stock(), rows=s.stock.map(function(x){return'<tr><td><b>'+esc(x.name)+'</b><small style="display:block">'+esc(x.category)+'</small></td><td class="r">'+n(x.qty)+' '+esc(x.unit)+'</td><td class="r">'+n(x.min)+'</td><td><button class="btn s o" onclick="editStock('+x.id+')">Edit</button> <button class="btn s d" onclick="deleteStock('+x.id+')">Delete</button></td></tr>'}).join("");
 var moves=s.stockMoves.slice().reverse().slice(0,40).map(function(x){return'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.itemName)+'</td><td>'+esc(x.action)+'</td><td class="r">'+n(x.qty)+' '+esc(x.unit)+'</td><td>'+esc(x.note||"")+'</td></tr>'}).join("");
 return '<div class="section-head"><div><h1>Farm stock</h1><p>Track purchased materials and deduct them when used on crops.</p></div><button class="btn o" onclick="go(\'more\')">Back</button></div>'+
 '<div class="card n"><h2 id="stockTitle">Add stock item</h2><input id="stockId" type="hidden"><label>Item name</label><input id="stockName" placeholder="DAP, Urea, pesticide, seed..."><div class="g"><div><label>Category</label><select id="stockCat"><option>Fertilizer</option><option>Pesticide</option><option>Seed</option><option>Diesel</option><option>Other</option></select></div><div><label>Unit</label><select id="stockUnit"><option>bag (50 kg)</option><option>kg</option><option>litre</option><option>ml</option><option>gram</option><option>packet</option><option>maund</option><option>bags</option><option>units</option></select></div></div><div class="g"><div><label>Available quantity</label><input id="stockQty" type="number" min="0" step="any"></div><div><label>Low-stock alert at</label><input id="stockMin" type="number" min="0" step="any"></div></div><label>Note</label><input id="stockNote" placeholder="Purchase date, shop, batch..."><div class="bs"><button class="btn" onclick="saveStockItem()">Save item</button><button class="btn o" onclick="clearStockForm()">Clear</button></div></div>'+
 '<div class="card n"><h2>Current inventory</h2><div class="sc"><table class="tb"><tr><th>Item</th><th class="r">Available</th><th class="r">Alert</th><th>Actions</th></tr>'+(rows||'<tr><td colspan="4">No stock added yet.</td></tr>')+'</table></div></div>'+
 '<div class="card n"><h2>Stock movement history</h2><div class="sc"><table class="tb"><tr><th>Date</th><th>Item</th><th>Action</th><th class="r">Quantity</th><th>Details</th></tr>'+(moves||'<tr><td colspan="5">No movements yet.</td></tr>')+'</table></div></div>';
}
window.saveStockItem=function(){
 var s=stock(),id=Number(document.getElementById("stockId").value||0),name=document.getElementById("stockName").value.trim(),qty=Number(document.getElementById("stockQty").value),unit=document.getElementById("stockUnit").value;
 if(!name||!isFinite(qty)||qty<0){alert("Enter item name and valid quantity.");return}
 var it={id:id||Date.now(),name:name,category:document.getElementById("stockCat").value,qty:n(qty),unit:unit,min:n(document.getElementById("stockMin").value),note:document.getElementById("stockNote").value};
 if(id){var old=s.stock.find(function(x){return x.id===id});if(old){if(old.unit!==unit&&s.stockMoves.some(function(m){return m.itemId===id&&m.action==="Used"})){alert("Keep the unit unchanged for an item with usage history.");return}Object.assign(old,it)}}
 else s.stock.push(it);
 window.save();window.draw();say("Stock saved.");
};
window.clearStockForm=function(){["stockId","stockName","stockQty","stockMin","stockNote"].forEach(function(id){var e=document.getElementById(id);if(e)e.value=""});var t=document.getElementById("stockTitle");if(t)t.textContent="Add stock item"};
window.editStock=function(id){var x=stock().stock.find(function(i){return i.id===id});if(!x)return;document.getElementById("stockId").value=x.id;document.getElementById("stockName").value=x.name;document.getElementById("stockCat").value=x.category;document.getElementById("stockUnit").value=x.unit;document.getElementById("stockQty").value=x.qty;document.getElementById("stockMin").value=x.min||"";document.getElementById("stockNote").value=x.note||"";document.getElementById("stockTitle").textContent="Edit stock item";window.scrollTo(0,0)};
window.deleteStock=function(id){var s=stock(),x=s.stock.find(function(i){return i.id===id});if(!x||!confirm("Delete "+x.name+" from inventory? History will remain."))return;s.stock=s.stock.filter(function(i){return i.id!==id});window.save();window.draw()};
window.morev=function(){var h=old.morev?old.morev():"";if(!window.SBUSER)return h;var tile='<button class="more-tile" onclick="go(\'stock\')"><span class="tile-icon">'+window.ico("boxes")+'</span><b>Farm stock</b><small>Fertilizer, pesticide, seed and other inventory</small></button>',i=h.lastIndexOf("</div>");return i<0?h+tile:h.slice(0,i)+tile+h.slice(i)};

/* Stock-use selector is added to the existing crop activity form. */
window.addv=function(){
 var h=old.addv?old.addv():"",cat=window.AT||"",items=stock().stock.filter(function(x){return x.category===cat&&Number(x.qty)>0});
 if(!items.length||["Fertilizer","Pesticide","Seed","Diesel","Other"].indexOf(cat)<0)return h;
 var block='<div class="card n" style="margin-top:10px"><h3>Deduct from existing stock</h3><label>Choose stock item</label><select id="stockUseId" onchange="stockUseChanged()"><option value="">Do not deduct from stock</option>'+items.map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+' · '+n(x.qty)+' '+esc(x.unit)+' available</option>'}).join("")+'</select><p class="note">The activity quantity will be deducted from this stock item when saved. Units must match.</p></div>',i=h.lastIndexOf("</div>");
 return i<0?h+block:h.slice(0,i)+block+h.slice(i);
};
window.stockUseChanged=function(){var id=Number((document.getElementById("stockUseId")||{}).value||0),it=stock().stock.find(function(x){return x.id===id}),u=document.getElementById("fu");if(it&&u&&Array.prototype.some.call(u.options,function(o){return o.value===it.unit}))u.value=it.unit};

/* Stock-linked activities are deleted safely (stock returned); re-enter to edit. */
function movementFor(id){return stock().stockMoves.find(function(m){return m.action==="Used"&&(m.entryIds||[]).indexOf(id)>=0})}
window.edit=function(id){if(movementFor(id)){alert("This entry deducted stock. Delete it and enter it again to change quantity; deleting returns the stock.");return}if(old.edit)return old.edit(id)};
window.del=function(id){
 var s=stock(),e=(s.entries||[]).find(function(x){return x.id===id}),ids=e?(e.grp?(s.entries||[]).filter(function(x){return x.grp===e.grp}).map(function(x){return x.id}):[id]):[id];
 s.stockMoves.slice().forEach(function(m){if(m.action!=="Used"||!(m.entryIds||[]).some(function(x){return ids.indexOf(x)>=0}))return;var it=s.stock.find(function(x){return x.id===m.itemId});if(it)it.qty=n(it.qty+m.qty);s.stockMoves=s.stockMoves.filter(function(x){return x!==m})});
 if(old.del)old.del(id);
};
window.saveE0=function(){
 var id=Number((document.getElementById("stockUseId")||{}).value||0);
 if(!id||window.ED){if(old.saveE0)return old.saveE0();return}
 var it=stock().stock.find(function(x){return x.id===id}),q=Number((document.getElementById("fq")||{}).value||0),u=document.getElementById("fu");
 var unit=u?u.value:((window.FM[window.AT]||{}).q||[])[1];if(Array.isArray(unit))unit=unit[0];
 if(!it){alert("Selected stock item not found.");return}
 if(!q||q<0){alert("Enter a quantity to deduct.");return}
 if(String(unit)!==String(it.unit)){alert("Unit mismatch: activity uses "+unit+" while stock uses "+it.unit+".");return}
 if(q>Number(it.qty)+1e-7){alert("Insufficient stock. Available: "+it.qty+" "+it.unit+".");return}
 var before=(data().entries||[]).length;if(old.saveE0)old.saveE0();
 var added=(data().entries||[]).slice(before);if(!added.length)return;
 var total=added.reduce(function(a,e){return a+(Number(e.qty)||0)},0);if(total<=0)return;
 it.qty=n(it.qty-total);stock().stockMoves.push({id:Date.now(),itemId:it.id,itemName:it.name,action:"Used",qty:n(total),unit:it.unit,date:today(),entryIds:added.map(function(e){return e.id}),note:"Used on crop activity"});
 window.save();say(n(total)+" "+it.unit+" deducted from "+it.name+". Remaining: "+it.qty+" "+it.unit+".");
};

/* Excel workbook: full activity details, finance, stock and per-land sheets. */
function allActivity(entries){
 var r=[["Date","Season","Land","Crop","Activity","Product / variety","Method / source","Quantity","Unit","Workers","Days","Rate (Rs)","Amount (Rs)","Paid grain (maund)","Paid to","Paid (Rs)","Due (Rs)","Notes"]];
 entries.slice().sort(function(a,b){return(a.date||"").localeCompare(b.date||"")}).forEach(function(e){var p=window.pl(e.plot);r.push([e.date||"",e.season||"",p?window.dn(p):"",p?p.crop:"",e.cat||"",e.name||"",e.sub||e.src||"",n(e.qty),e.unit||"",e.n1||"",e.n2||"",n(e.r),n(e.amt),n(e.gq),e.ven||"",window.paidOf?n(window.paidOf(e)):n(e.pd),window.due?n(window.due(e)):0,e.note||""])});
 return r;
}
window.lrows=function(p){
 var c=window.calc(p),es=(data().entries||[]).filter(function(e){return e.plot===p.id}),r=[["Land",window.dn(p)],["Place",window.plc(p)||""],["Crop",p.crop],["Area (acres)",n(p.acres)],["Area (kanal)",n(p.acres*8)],["Sowing date",p.sow||""],["Season",p.season||""],[],["Total cost (Rs)",n(c.cost)],["Cost per acre (Rs)",p.acres?n(c.cost/p.acres):0],["Harvest (maund)",n(c.yq)],["Fodder cut (maund)",n(c.cut)],["Sales (Rs)",n(c.sale)],["Net (Rs)",n(c.sale-c.cost)],[],["Date","Season","Activity","Name/detail","Method/source","Quantity","Unit","Workers","Days","Rate (Rs)","Amount (Rs)","Paid grain (maund)","Paid to","Paid (Rs)","Due (Rs)","Note"]];
 es.sort(function(a,b){return(a.date||"").localeCompare(b.date||"")}).forEach(function(e){r.push([e.date||"",e.season||"",e.cat||"",e.name||"",e.sub||e.src||"",n(e.qty),e.unit||"",e.n1||"",e.n2||"",n(e.r),n(e.amt),n(e.gq),e.ven||"",window.paidOf?n(window.paidOf(e)):n(e.pd),window.due?n(window.due(e)):0,e.note||""])});
 return r;
};
window.dlSheets=function(lands,fn){
 var s=data(),used={summary:1},sh=[["Summary",window.srows(lands)]];
 sh.push(["All Activities",allActivity(s.entries||[])]);
 (lands||[]).forEach(function(p){sh.push([window.sn(window.dn(p),used),window.lrows(p)])});
 if((s.general||[]).length){sh.push(["Farm finances",window.farmFinanceRows()]);sh.push(["Person ledger",window.personLedgerRows()])}
 sh.push(["Stock inventory",[["Item","Category","Quantity","Unit","Low-stock alert","Notes"]].concat((s.stock||[]).map(function(x){return[x.name,x.category,n(x.qty),x.unit,n(x.min),x.note||""]}))]);
 sh.push(["Stock movements",[["Date","Item","Action","Quantity","Unit","Details"]].concat((s.stockMoves||[]).map(function(x){return[x.date,x.itemName,x.action,n(x.qty),x.unit,x.note||""]}))]);
 var blob=window.xlsx(sh),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=(fn||"Farm_records")+"_"+today()+".xlsx";document.body.appendChild(a);a.click();setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(a.href)},700);say("Downloading complete Excel workbook.");
};
window.dlAll=function(){window.dlSheets(window.LV(),"Farm_all_lands")};
window.dash=function(){var h=old.dash?old.dash():"";return h.replace('ico("file",20)','<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>')};

/* Maps: proper full-screen button and better GPS error guidance. */
function gpsError(e){var m="Could not get location.";if(e&&e.code===1)m="Location permission denied. Allow location for this website in Android/Chrome settings.";else if(e&&e.code===2)m="Device cannot determine location. Turn on Location/GPS and try outdoors.";else if(e&&e.code===3)m="GPS timed out. Turn on Location and retry.";alert(m+" You can paste coordinates from Google Maps instead.")}
window.gps=function(id,mode){
 if(!navigator.geolocation){alert("GPS is unavailable in this browser.");return}
 navigator.geolocation.getCurrentPosition(function(r){var p=window.tgt(id);if(!p)return;var c=[r.coords.latitude,r.coords.longitude];if(mode)p.pts.push(c);else p.loc=c;if(id){window.save();window.draw()}else window.ua();say("GPS captured: "+c[0].toFixed(6)+", "+c[1].toFixed(6))},gpsError,{enableHighAccuracy:true,maximumAge:0,timeout:30000});
};
var css=document.createElement("style");css.textContent='.map{position:relative}.map-fullscreen-btn{position:absolute;z-index:15;right:10px;bottom:10px;background:#17432f;color:white;border:1px solid #fff8;border-radius:10px;padding:9px 12px;font-weight:700;box-shadow:0 2px 10px #0004}.map:fullscreen{width:100vw!important;height:100vh!important;background:#111}.map:fullscreen .mv{height:100vh!important}.map.map-expanded{position:fixed!important;inset:0!important;z-index:99999!important;height:100dvh!important;background:#111!important}.map.map-expanded .mv{height:100dvh!important}.map.map-expanded .map-fullscreen-btn{position:fixed;top:12px;right:12px;bottom:auto}';document.head.appendChild(css);
if(old.mkMap)window.mkMap=function(el){old.mkMap(el);if(el&&!el.querySelector(".map-fullscreen-btn")){var b=document.createElement("button");b.className="map-fullscreen-btn";b.type="button";b.textContent="⛶ Full screen";b.onclick=function(e){e.preventDefault();e.stopPropagation();if(el.requestFullscreen){var p=el.requestFullscreen();if(p&&p.catch)p.catch(function(){el.classList.toggle("map-expanded")})}else el.classList.toggle("map-expanded")};el.appendChild(b)}};
if(old.initMaps)window.initMaps=function(){old.initMaps();document.querySelectorAll(".map .mc").forEach(function(c){if(c.dataset.gpsfix)return;c.dataset.gpsfix="1";c.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest('[data-a="loc"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();var el=c.closest(".map"),key=el&&el.getAttribute("data-m");if(!navigator.geolocation){alert("GPS unavailable.");return}navigator.geolocation.getCurrentPosition(function(p){if(window.MV&&key&&window.MV[key]){window.MV[key].c=[p.coords.latitude,p.coords.longitude];window.MV[key].z=Math.max(window.MV[key].z||14,17);window.mkMap(el)}},gpsError,{enableHighAccuracy:true,maximumAge:0,timeout:30000})},true)})};

/* Settings: owner gets a deliberate manual publish button. */
var baseDraw=window.draw;
window.draw=function(){
 if(window.T==="stock"){window.nav();document.body.className="";document.getElementById("app").innerHTML=window.appHeader()+stockView();return}
 if(baseDraw)baseDraw();
 if(window.T==="settings"&&owner()&&!document.getElementById("publishSnapshotCard")){
  var app=document.getElementById("app"),card=document.createElement("div");card.id="publishSnapshotCard";card.className="card n";
  card.innerHTML='<h2>Public demo snapshot</h2><p class="note">The public demo is a fixed snapshot. Private changes made after publishing will not appear to visitors until you publish again.</p><button class="btn o" onclick="publishLatestFarmDemo()">Publish latest cloud data to public demo</button>';app.appendChild(card);
 }
};
stock();
console.info("Farm upgrade loaded: Excel export, public snapshot, maps/GPS and stock.");
})();