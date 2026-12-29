/* Agri-Land Inventory Cost Bridge v1
 * Load AFTER upgrade.js, finance-v2.js and agri-khata-cost-v1.js.
 * Bridges the legacy crop-activity stock selector to the existing accounting
 * stock ledger. It never deducts stock a second time.
 */
(function(){
'use strict';
if(window.__AGRI_INVENTORY_BRIDGE_V1__) return;
window.__AGRI_INVENTORY_BRIDGE_V1__=true;

function farm(){return window.S||(window.S={plots:[],entries:[],stock:[],stockMoves:[]});}
function accounting(){
 var s=farm();
 if(!s.accounting)s.accounting={version:2,createdAt:new Date().toISOString(),suppliers:[],customers:[],purchases:[],purchaseLines:[],payments:[],expenses:[],allocations:[],stockLots:[],stockMovements:[],sales:[],saleLines:[],assets:[],loans:[],journal:[],audit:[],cashAccounts:[{id:1,name:'Cash in hand',type:'cash',opening:0}],settings:{currency:'PKR',costMethod:'weighted_average'}};
 var a=s.accounting;
 ['suppliers','customers','purchases','purchaseLines','payments','expenses','allocations','stockLots','stockMovements','sales','saleLines','assets','loans','journal','audit','cashAccounts'].forEach(function(k){if(!Array.isArray(a[k]))a[k]=[];});
 return a;
}
function num(v){var n=Number(v);return isFinite(n)?n:0;}
function rnd(v){return Math.round((num(v)+Number.EPSILON)*100)/100;}
function qtyRound(v){return Math.round((num(v)+Number.EPSILON)*1000000)/1000000;}
function next(arr){return (arr||[]).reduce(function(m,x){return Math.max(m,num(x.id));},0)+1;}
function today(){return window.today?window.today():new Date().toLocaleDateString('en-CA');}
function save(){if(window.save)window.save();}
function toast(s){if(window.toast)window.toast(s);}
function entryById(id){return (farm().entries||[]).find(function(e){return Number(e.id)===Number(id);});}
function itemById(id){return (farm().stock||[]).find(function(x){return Number(x.id)===Number(id);});}
function journal(date,source,ref,debit,credit,amount,land){
 var a=accounting();a.journal.push({id:next(a.journal),date:date||today(),source:source,ref:ref,debit:debit,credit:credit,amount:rnd(amount),land:land||null,bridge:'agri-inventory-bridge-v1'});
}
function audit(action,ref,detail){var a=accounting();a.audit.push({id:next(a.audit),at:new Date().toISOString(),date:today(),action:action,kind:'legacy_stock_activity',ref:ref,detail:detail||''});}
function bridgeMovesForEntry(entryId){return accounting().stockMovements.filter(function(m){return m.bridge==='agri-inventory-bridge-v1'&&Number(m.legacyEntryId)===Number(entryId)&&m.status!=='void';});}
function reverseEntryIssues(entryId,reason){
 var a=accounting(),moves=bridgeMovesForEntry(entryId),reversed=0;
 moves.forEach(function(m){
  m.status='void';m.voidedAt=new Date().toISOString();m.voidReason=reason||'Activity changed or deleted';
  var al=a.allocations.find(function(x){return Number(x.id)===Number(m.legacyAllocationId);});
  if(al){al.amount=0;al.qty=0;al.status='void';}
  if(m.cost!=null&&num(m.cost)>0&&m.costPosted){
   journal(today(),'legacy_stock_issue_reversal',m.id,'Inventory','Land input cost',m.cost,m.landId);
   reversed+=num(m.cost);
  }
 });
 if(moves.length)audit('reverse',entryId,(reason||'Activity changed')+'; reversed cost Rs '+rnd(reversed));
 return moves.length;
}
function splitQty(move,entryIds,entry){
 if(entryIds.length===1)return num(move.qty);
 var total=entryIds.reduce(function(t,id){var e=entryById(id);return t+(e?Math.max(0,num(e.qty)):0);},0);
 if(total<=0)return null;
 return qtyRound(num(move.qty)*Math.max(0,num(entry.qty))/total);
}
function postLegacyMove(move,entryId){
 var a=accounting(),exists=a.stockMovements.some(function(x){return x.bridge==='agri-inventory-bridge-v1'&&Number(x.legacyStockMoveId)===Number(move.id)&&Number(x.legacyEntryId)===Number(entryId);});
 if(exists)return;
 var e=entryById(entryId);if(!e)return;
 var ids=(move.entryIds||[]).map(Number),q=splitQty(move,ids,e);
 if(q==null||q<=0){move.costStatus='needs_review';move.costNote='Could not safely split grouped activity quantity; no cost posted.';return;}
 var item=itemById(move.itemId),unitCost=item&&item.avgCost!=null?num(item.avgCost):null;
 var cost=unitCost==null?null:rnd(q*unitCost),activityAmount=num(e.amt),land=e.plot==null?null:e.plot;
 var rec={id:next(a.stockMovements),date:move.date||e.date||today(),stockId:move.itemId,item:(item&&item.name)||move.itemName||'Stock item',kind:'issue_to_land',qty:q,unit:move.unit||(item&&item.unit)||e.unit||'',unitCost:unitCost,cost:cost,landId:land,note:'From crop activity #'+e.id+(move.note?' · '+move.note:''),status:unitCost==null?'unvalued':'posted',bridge:'agri-inventory-bridge-v1',legacyStockMoveId:move.id,legacyEntryId:e.id,costPosted:false};
 if(unitCost!=null){
  /* The legacy activity amount is already counted as a land cost. If it is
     positive, do not post the stock cost again. Preserve the cost snapshot
     and flag the entry for review if the two amounts differ. */
  if(activityAmount>0){
   rec.costPosted=false;
   rec.costStatus=Math.abs(activityAmount-cost)<=0.02?'already_in_activity_cost':'review_activity_amount';
   rec.note+=' · Stock value '+cost+'; legacy activity amount '+activityAmount+' remains the land-cost record to prevent double counting.';
   move.costStatus=rec.costStatus;
  }else{
   rec.costPosted=true;
   var al={id:next(a.allocations),date:rec.date,source:'stock_issue',refId:rec.id,landId:land,amount:cost,qty:q,unit:rec.unit,description:rec.item+' used in crop activity #'+e.id,bridge:'agri-inventory-bridge-v1'};
   a.allocations.push(al);rec.legacyAllocationId=al.id;
   journal(rec.date,'stock_issue',rec.id,'Land input cost','Inventory',cost,land);
   audit('post',rec.id,rec.item+' · '+q+' '+rec.unit+' · Rs '+cost+' · land '+(land==null?'farm-wide':land));
  }
 }else{
  rec.costStatus='unvalued_legacy_stock';
  rec.note+=' · No cost posted: set a verified opening unit cost first.';
  move.costStatus='unvalued';
 }
 a.stockMovements.push(rec);
 move.accountingMovementIds=move.accountingMovementIds||[];move.accountingMovementIds.push(rec.id);
 if(unitCost!=null){move.unitCost=unitCost;move.cost=rnd(num(move.qty)*unitCost);}
}
function bridgeNewMoves(entryIds,beforeMoveRefs){
 var s=farm(),newMoves=(s.stockMoves||[]).filter(function(m){return m.action==='Used'&&!beforeMoveRefs.has(m)&&(m.entryIds||[]).some(function(id){return entryIds.indexOf(Number(id))>=0;});});
 newMoves.forEach(function(m){(m.entryIds||[]).map(Number).filter(function(id){return entryIds.indexOf(id)>=0;}).forEach(function(id){postLegacyMove(m,id);});});
 return newMoves.length;
}

/* The legacy handler already changed S.stock.qty. We only create the matching
   accounting issue + land allocation; never touch stock quantity here. */
var oldSaveE0=window.saveE0;
if(typeof oldSaveE0==='function')window.saveE0=function(){
 var editId=Number(window.ED||0),beforeEntries=new Set((farm().entries||[]).map(function(e){return Number(e.id);})),beforeMoveRefs=new Set(farm().stockMoves||[]);
 oldSaveE0();
 var s=farm(),added=(s.entries||[]).filter(function(e){return !beforeEntries.has(Number(e.id));}).map(function(e){return Number(e.id);});
 if(editId&&Number(window.ED||0)===editId)return; // legacy save rejected; do not touch accounting
 if(editId){reverseEntryIssues(editId,'Activity edited');if(added.indexOf(editId)<0&&entryById(editId))added.push(editId);}
 if(added.length)bridgeNewMoves(added,beforeMoveRefs);
 if(editId||added.length)save();
};

/* Show the actual weighted-average cost beside each stock choice in the activity form. */
var oldAddv=window.addv;
if(typeof oldAddv==='function')window.addv=function(){
 var h=oldAddv();
 return h.replace(/(<select id=\"stockUseId\"[\s\S]*?<\/select>)/,function(selectHtml){return selectHtml.replace(/<option value=\"(\d+)\"([^>]*)>([\s\S]*?)<\/option>/g,function(all,id,attrs,label){
  var it=itemById(id);if(!it)return all;
  var cost=it.avgCost==null?'cost unknown':'Rs '+num(it.avgCost).toLocaleString('en-PK')+' / '+(it.unit||'unit');
  return '<option value=\"'+id+'\"'+attrs+'>'+label+' · '+cost+'</option>';
 });});
};

/* On delete, reverse only the cost allocations created by this bridge. The
   existing legacy delete handler remains responsible for returning quantity. */
var oldDel=window.del;
if(typeof oldDel==='function')window.del=function(id){
 var before=entryById(id);oldDel(id);
 if(before&&!entryById(id)){reverseEntryIssues(id,'Activity deleted');save();}
};

/* Route the Farm Stock shortcut to the single accounting stock register. The
   register already supports purchase invoices, weighted average cost, opening
   valuation, issue-to-land, returns, adjustments and movement history. */
var oldGo=window.go;
if(typeof oldGo==='function')window.go=function(tab){
 if(tab==='stock'){
  if(window.openFarmAccounting){window.openFarmAccounting();if(window.acTab)window.acTab('stock');return;}
 }
 return oldGo.apply(this,arguments);
};
var oldMore=window.morev;
if(typeof oldMore==='function')window.morev=function(){
 var h=oldMore();
 return h.replace(/onclick="go\('stock'\)"/g,'onclick="openFarmAccounting();acTab(\'stock\')"');
};

/* Add a small reconciliation panel to the existing accounting stock screen. */
function addBridgePanel(){
 var wrap=document.querySelector('#app .ac-wrap');if(!wrap||document.getElementById('agriInventoryBridgePanel'))return;
 var s=farm(),a=accounting(),valued=(s.stock||[]).filter(function(x){return num(x.qty)>0&&x.avgCost!=null;}),unvalued=(s.stock||[]).filter(function(x){return num(x.qty)>0&&x.avgCost==null;}),value=valued.reduce(function(t,x){return t+num(x.qty)*num(x.avgCost);},0),issues=a.stockMovements.filter(function(x){return x.bridge==='agri-inventory-bridge-v1'&&x.status!=='void';}),posted=issues.filter(function(x){return x.costPosted;}),review=issues.filter(function(x){return x.costStatus==='review_activity_amount';}),unval=issues.filter(function(x){return x.costStatus==='unvalued_legacy_stock';});
 var el=document.createElement('section');el.id='agriInventoryBridgePanel';el.className='ac-card';
 el.innerHTML='<h3 style="margin:0 0 10px;font-size:14px">Inventory cost connection</h3><div class="ac-grid"><div class="ac-kpi"><small>Valued stock items</small><b>'+valued.length+'</b></div><div class="ac-kpi"><small>On-hand stock value</small><b>Rs '+Math.round(value).toLocaleString('en-PK')+'</b></div><div class="ac-kpi"><small>Activity issues posted to land costs</small><b>'+posted.length+'</b></div><div class="ac-kpi"><small>Unvalued / review entries</small><b>'+(unvalued.length+unval.length+review.length)+'</b></div></div><p class="ac-note">Buy stock in Purchases using: Item | Quantity | Unit | Rate. Existing stock needs a verified opening unit cost before it can be valued. When crop activity deducts stock, the same quantity is not deducted again here; its weighted-average cost is posted once to the land ledger when the activity has no amount already recorded. Existing activity amounts are retained to prevent duplicate costs.</p><div class="ac-actions"><button class="btn o" onclick="acTab(\'purchases\')">Add purchase / stock</button><button class="btn o" onclick="acTab(\'landcosts\')">Review land costs</button></div><h3 style="margin:14px 0 6px;font-size:13px">Add opening stock item</h3><div class="ac-fields"><div><label>Item name</label><input id="ibName" placeholder="Urea, DAP, pesticide..."></div><div><label>Category</label><select id="ibCategory"><option>Fertilizer</option><option>Pesticide</option><option>Seed</option><option>Diesel</option><option>Other</option></select></div><div><label>Opening quantity</label><input id="ibQty" type="number" min="0" step="any"></div><div><label>Unit (keep exact)</label><input id="ibUnit" placeholder="bags, bag (50 kg), litre, maund..."></div><div><label>Actual unit cost (Rs)</label><input id="ibCost" type="number" min="0" step="any" placeholder="Leave blank if unknown"></div><div><label>Low-stock alert</label><input id="ibMin" type="number" min="0" step="any"></div></div><button class="btn" onclick="agriAddOpeningStockItem()">Save opening stock</button><p class="ac-note">Unknown opening costs stay unvalued. No automatic kg/bag/maund conversion is applied.</p>';
 if(review.length||unval.length)el.innerHTML+='<p class="ac-note">Review needed: '+review.length+' activity issue(s) already have a different legacy amount, and '+unval.length+' issue(s) have no known item cost. These were not charged a second time.</p>';
 wrap.insertBefore(el,wrap.firstChild);
}
window.agriAddOpeningStockItem=function(){
 var s=farm(),a=accounting(),name=(document.getElementById('ibName')||{}).value||'',category=(document.getElementById('ibCategory')||{}).value||'Other',qty=num((document.getElementById('ibQty')||{}).value),unit=((document.getElementById('ibUnit')||{}).value||'').trim(),rawCost=(document.getElementById('ibCost')||{}).value,minimum=num((document.getElementById('ibMin')||{}).value),cost=rawCost===''?null:Number(rawCost);
 name=name.trim();if(!name||qty<=0||!unit){alert('Enter item name, positive opening quantity and exact unit.');return;}
 if(cost!==null&&(!isFinite(cost)||cost<0)){alert('Enter a valid non-negative unit cost, or leave it blank if unknown.');return;}
 var existing=(s.stock||[]).find(function(x){return String(x.name).toLowerCase()===name.toLowerCase()&&String(x.unit).toLowerCase()===unit.toLowerCase();});
 if(existing){var oldQty=num(existing.qty),oldCost=existing.avgCost==null?null:num(existing.avgCost);
  if(oldQty>0&&oldCost==null&&cost!==null){alert('This item already has unvalued stock. Set its verified opening cost first, or use a separate item name.');return;}
  if(oldQty>0&&oldCost!==null&&cost===null){alert('This item already has a known cost. Enter the cost of this additional quantity so the weighted average remains correct.');return;}
  if(oldQty>0&&oldCost!==null&&cost!==null)existing.avgCost=rnd((oldQty*oldCost+qty*cost)/(oldQty+qty));
  else if(oldQty===0)existing.avgCost=cost;
  existing.qty=rnd(oldQty+qty);existing.category=category;existing.min=minimum;
 }else{
  var item={id:Math.max(Date.now(),(s.stock||[]).reduce(function(mx,x){return Math.max(mx,num(x.id));},0)+1),name:name,category:category,unit:unit,qty:rnd(qty),min:minimum,avgCost:cost,note:'Opening stock entry',openingValued:cost!==null,openingValueDate:today()};
  s.stock.push(item);existing=item;
 }
 a.stockLots.push({id:next(a.stockLots),purchaseId:null,lineId:null,stockId:existing.id,item:name,qtyIn:qty,qtyRemaining:qty,unit:unit,unitCost:cost,date:today(),supplierId:null,source:'opening'});
 a.stockMovements.push({id:next(a.stockMovements),date:today(),stockId:existing.id,item:name,kind:'opening_balance',qty:qty,unit:unit,unitCost:cost,cost:cost===null?null:rnd(qty*cost),status:cost===null?'unvalued':'posted',note:'Opening stock quantity added'});
 a.audit.push({id:next(a.audit),at:new Date().toISOString(),date:today(),action:'opening_stock',kind:'stock',ref:existing.id,detail:name+' · '+qty+' '+unit+' · '+(cost===null?'unvalued':'Rs '+rnd(qty*cost))});
 save();if(window.acTab)window.acTab('stock');
};

var oldAcTab=window.acTab;
if(typeof oldAcTab==='function')window.acTab=function(tab){oldAcTab(tab);if(tab==='stock')addBridgePanel();};

console.info('Agri inventory cost bridge v1 loaded.');
})();
