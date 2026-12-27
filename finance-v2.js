/* Agri-Land Management - Integrated Farm Accounting & Offline Backup v2
   Add after upgrade.js. Additive JSONB data model; never rewrites legacy records. */
(function(){
"use strict";
if(window.__AGRI_ACCOUNTING_V2__)return;
window.__AGRI_ACCOUNTING_V2__=true;

var KEEP_BACKUPS=35, DB="agri_land_backups_v2", STORE="daily";
var priorDraw=window.draw, priorLog=window.logv, priorFinance=window.finance;
var searchText="", regLand="all", regKind="all", regFrom="", regTo="", sortKey="date", sortDir=-1;
var activeTab="overview", lastBackupStatus="Backup system starting…", backupBusy=false, backupTimer=null;

function S(){return window.S||(window.S={plots:[],entries:[],general:[],stock:[],stockMoves:[]});}
function acc(){
 var s=S();if(!Array.isArray(s.stock))s.stock=[];if(!Array.isArray(s.stockMoves))s.stockMoves=[];
 if(!s.accounting)s.accounting={version:2,createdAt:new Date().toISOString(),suppliers:[],customers:[],purchases:[],purchaseLines:[],payments:[],expenses:[],allocations:[],stockLots:[],stockMovements:[],sales:[],saleLines:[],assets:[],loans:[],journal:[],audit:[],cashAccounts:[{id:1,name:"Cash in hand",type:"cash",opening:0}],settings:{currency:"PKR",costMethod:"weighted_average"}};
 var a=s.accounting;
 ["suppliers","customers","purchases","purchaseLines","payments","expenses","allocations","stockLots","stockMovements","sales","saleLines","assets","loans","journal","audit","cashAccounts"].forEach(function(k){if(!Array.isArray(a[k]))a[k]=[];});
 if(!a.settings)a.settings={currency:"PKR",costMethod:"weighted_average"};
 if(!a.cashAccounts.length)a.cashAccounts.push({id:1,name:"Cash in hand",type:"cash",opening:0});
 return a;
}
function num(x){var v=Number(x);return isFinite(v)?v:0;}
function rnd(x){return Math.round((num(x)+Number.EPSILON)*100)/100;}
function money(x){return "Rs "+Math.round(num(x)).toLocaleString("en-PK");}
function esc(x){return String(x==null?"":x).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c];});}
function today(){return window.today?window.today():new Date().toLocaleDateString('en-CA');}
function uid(){var s=S();s.nid=(num(s.nid)||10)+1;return s.nid;}
function save(){if(window.save)window.save();queueBackup();}
function readonly(){return document.body.classList.contains("demo-readonly");}
function landOptions(selected){var ls=window.LV?window.LV():S().plots||[];return '<option value="">Farm-wide / unallocated</option>'+ls.map(function(p){return '<option value="'+p.id+'" '+(String(selected||"")===String(p.id)?"selected":"")+'>'+esc(window.dn?window.dn(p):p.name)+'</option>';}).join("");}
function landName(id){if(!id)return "Farm-wide";var p=window.pl?window.pl(Number(id)):null;return p?(window.dn?window.dn(p):p.name):"Land #"+id;}
function personById(type,id){var a=acc()[type]||[];return a.find(function(x){return String(x.id)===String(id);});}
function audit(action,kind,ref,detail){var a=acc();a.audit.push({id:uid(),at:new Date().toISOString(),date:today(),action:action,kind:kind,ref:ref,detail:detail||""});}
function journal(date,source,ref,debit,credit,amount,land){var a=acc();a.journal.push({id:uid(),date:date||today(),source:source,ref:ref,debit:debit,credit:credit,amount:rnd(amount),land:land||null});}
function tableCSS(){return '<style id="agriAccountingCSS">.ac-wrap{display:grid;gap:12px}.ac-tabs{display:flex;gap:7px;overflow:auto;padding:2px 0 8px}.ac-tabs button{white-space:nowrap;border:1px solid var(--line);background:var(--surface);color:var(--ink);border-radius:999px;padding:9px 13px;font-size:12px;font-weight:750}.ac-tabs button.on{background:var(--deep);color:#fff}.ac-card{background:var(--surface);border:1px solid var(--line);border-radius:17px;padding:14px;margin-bottom:12px;min-width:0}.ac-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ac-kpi{background:var(--surface-2);border:1px solid var(--line);border-radius:13px;padding:12px;min-width:0}.ac-kpi small{display:block;color:var(--muted);font-size:10px}.ac-kpi b{display:block;font-size:18px;overflow-wrap:anywhere}.ac-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.ac-fields label{margin:5px 0 4px}.ac-fields .full{grid-column:1/-1}.ac-actions{display:flex;gap:7px;flex-wrap:wrap}.ac-actions .btn{width:auto;flex:1}.ac-table{overflow:auto;max-width:100%;border:1px solid var(--line);border-radius:12px}.ac-table table{border-collapse:collapse;min-width:1120px;width:100%;font-size:11px}.ac-table th{position:sticky;top:0;background:var(--surface-2);text-align:left;color:var(--muted);white-space:nowrap;padding:9px 8px;border-bottom:1px solid var(--line)}.ac-table td{padding:8px;border-bottom:1px solid var(--line);vertical-align:top}.ac-table tr:last-child td{border-bottom:0}.ac-table .r{text-align:right;white-space:nowrap}.ac-table tr[data-open]{cursor:pointer}.ac-pill{display:inline-block;padding:3px 7px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line);font-size:10px}.ac-note{color:var(--muted);font-size:11px;line-height:1.45}.ac-subnav{display:flex;gap:7px;flex-wrap:wrap}.ac-subnav button{border:1px solid var(--line);background:var(--surface-2);border-radius:10px;padding:8px 10px;font-size:11px;font-weight:700;color:var(--ink)}.ac-mobile-row{display:grid;grid-template-columns:1fr auto;gap:8px;padding:10px 0;border-bottom:1px solid var(--line)}.ac-mobile-row small{display:block;color:var(--muted);font-size:10px}.ac-positive{color:var(--green)}.ac-negative{color:var(--red)}@media(min-width:760px){.ac-grid{grid-template-columns:repeat(4,minmax(0,1fr))}.ac-fields{grid-template-columns:repeat(4,minmax(0,1fr))}}@media(max-width:480px){.ac-fields{grid-template-columns:1fr}.ac-fields .full{grid-column:auto}.ac-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}</style>';}
function card(title,body){return '<section class="ac-card"><h3 style="margin:0 0 11px;font-size:14px">'+title+'</h3>'+body+'</section>';}
function field(label,id,type,value,placeholder,extra){return '<div><label for="'+id+'">'+label+'</label><input id="'+id+'" type="'+(type||"text")+'" value="'+esc(value==null?"":value)+'" placeholder="'+esc(placeholder||"")+'" '+(extra||"")+'></div>';}
function selectField(label,id,options){return '<div><label for="'+id+'">'+label+'</label><select id="'+id+'">'+options+'</select></div>';}
function btn(label,fn,cls){return '<button class="btn '+(cls||"o")+'" onclick="'+fn+'">'+label+'</button>';}
function allStock(){return S().stock||[];}
function stockItem(id){return allStock().find(function(x){return String(x.id)===String(id);});}
function stockValue(){return allStock().reduce(function(t,x){var q=num(x.qty),c=num(x.avgCost);return t+(x.avgCost==null?0:q*c);},0);}
function stockUnvalued(){return allStock().filter(function(x){return num(x.qty)>0&&(x.avgCost==null||!isFinite(Number(x.avgCost)));}).length;}
function purchaseDue(p){return Math.max(0,rnd(num(p.total)-num(p.paid)));}
function saleDue(p){return Math.max(0,rnd(num(p.total)-num(p.received)));}
function currentStockAvg(item){return item&&item.avgCost!=null?num(item.avgCost):null;}
function nextId(arr){return arr.reduce(function(m,x){return Math.max(m,num(x.id));},0)+1;}
function getForm(id){var e=document.getElementById(id);return e?e.value.trim():"";}
function formNum(id){return num(getForm(id));}
function formAlert(msg){alert(msg);}
function addSupplier(){
 var a=acc(),name=getForm("as_name");if(!name)return formAlert("Enter supplier name.");
 var x={id:nextId(a.suppliers),name:name,phone:getForm("as_phone"),address:getForm("as_address"),openingBalance:formNum("as_open"),note:getForm("as_note")};
 a.suppliers.push(x);audit("create","supplier",x.id,name);save();render();
}
function addCustomer(){
 var a=acc(),name=getForm("ac_name");if(!name)return formAlert("Enter customer name.");
 var x={id:nextId(a.customers),name:name,phone:getForm("ac_phone"),address:getForm("ac_address"),openingBalance:formNum("ac_open"),note:getForm("ac_note")};
 a.customers.push(x);audit("create","customer",x.id,name);save();render();
}
function addPurchase(){
 var a=acc(),supplier=getForm("p_supplier"),date=getForm("p_date")||today(),paid=formNum("p_paid"),kind=getForm("p_kind")||"inventory",supplierId=supplier?Number(supplier):null,sp=personById("suppliers",supplierId);
 var linesText=getForm("p_lines"),parsed=[];
 linesText.split(/\r?\n/).forEach(function(line){
  if(!line.trim())return;
  var p=line.split("|").map(function(x){return x.trim();});
  if(p.length<4)return;
  var q=num(p[1]),rate=num(p[3]);
  if(!p[0]||q<=0||!p[2]||rate<0)return;
  parsed.push({item:p[0],qty:q,unit:p[2],rate:rate,total:rnd(q*rate)});
 });
 if(!parsed.length)return formAlert("Add at least one valid invoice line using: Item | Quantity | Unit | Rate");
 var total=rnd(parsed.reduce(function(t,x){return t+x.total;},0));if(paid<0||paid>total)return formAlert("Paid amount cannot exceed the invoice total.");
 if(kind==="inventory"){
  for(var z=0;z<parsed.length;z++){
   var candidate=allStock().find(function(x){return x.name.toLowerCase()===parsed[z].item.toLowerCase()&&String(x.unit).toLowerCase()===parsed[z].unit.toLowerCase();});
   if(candidate&&num(candidate.qty)>0&&candidate.avgCost==null)return formAlert("Existing stock for "+parsed[z].item+" has no known opening cost. Set its actual opening unit cost first, or use a separate item name for the new batch. No invoice was saved.");
  }
 }
 var purchase={id:nextId(a.purchases),date:date,invoice:getForm("p_invoice"),supplierId:supplierId,supplierName:sp?sp.name:getForm("p_supplier_name"),kind:kind,total:total,paid:paid,status:paid>=total?"paid":"posted",note:getForm("p_note")};
 a.purchases.push(purchase);
 var land=Number(getForm("p_land"))||null,expenseDescriptions=[];
 parsed.forEach(function(line){
  var row={id:nextId(a.purchaseLines),purchaseId:purchase.id,item:line.item,qty:line.qty,unit:line.unit,rate:line.rate,total:line.total,kind:kind};
  a.purchaseLines.push(row);
  if(kind==="inventory"){
   var st=allStock().find(function(x){return x.name.toLowerCase()===line.item.toLowerCase()&&String(x.unit).toLowerCase()===line.unit.toLowerCase();});
   if(!st){st={id:uid(),name:line.item,category:getForm("p_category")||"Other",unit:line.unit,qty:0,min:0,avgCost:null,note:"Created from purchase"};S().stock.push(st);}
   var oldQ=num(st.qty),oldAvg=currentStockAvg(st),oldValue=oldAvg==null?0:oldQ*oldAvg;
   st.qty=rnd(oldQ+line.qty);st.avgCost=oldAvg==null?(oldQ>0?null:line.rate):rnd((oldValue+line.total)/(oldQ+line.qty));
   a.stockLots.push({id:nextId(a.stockLots),purchaseId:purchase.id,lineId:row.id,stockId:st.id,item:line.item,qtyIn:line.qty,qtyRemaining:line.qty,unit:line.unit,unitCost:line.rate,date:date,supplierId:supplierId});
   a.stockMovements.push({id:nextId(a.stockMovements),date:date,stockId:st.id,kind:"purchase_receipt",qty:line.qty,unit:line.unit,unitCost:line.rate,ref:purchase.id,note:"Invoice "+purchase.invoice});
  }else if(kind==="expense"){expenseDescriptions.push(line.item+" ("+line.qty+" "+line.unit+")");}
  else if(kind==="asset"){a.assets.push({id:nextId(a.assets),name:line.item,date:date,cost:line.total,residual:formNum("p_residual"),lifeYears:Math.max(1,formNum("p_life")||5),category:getForm("p_category")||"Machinery",status:"active",purchaseId:purchase.id,note:purchase.note});}
 });
 if(kind==="inventory")journal(date,"purchase",purchase.id,"Inventory","Supplier payable",total,null);
 else if(kind==="expense"){
  var exp={id:nextId(a.expenses),date:date,description:expenseDescriptions.join(", "),category:getForm("p_category")||"Farm expense",total:total,paid:paid,supplierId:supplierId,source:"purchase",purchaseId:purchase.id,landId:land,status:"posted",note:purchase.note};
  if(land){exp.allocations=[{landId:land,percent:100,amount:total}];a.allocations.push({id:nextId(a.allocations),date:date,source:"expense",refId:exp.id,landId:land,amount:total,percent:100,description:exp.description});}
  a.expenses.push(exp);journal(date,"purchase_expense",purchase.id,"Farm expense","Supplier payable",total,land);
 }else{
  journal(date,"asset_purchase",purchase.id,"Fixed asset","Supplier payable",total,null);
 }
 if(paid>0){a.payments.push({id:nextId(a.payments),date:date,type:"supplier_payment",partyId:supplierId,partyName:purchase.supplierName,amount:paid,account:"Cash in hand",method:"cash",refType:"purchase",refId:purchase.id,note:"Initial invoice payment"});journal(date,"supplier_payment",purchase.id,"Supplier payable","Cash in hand",paid,null);}
 audit("create","purchase",purchase.id,"Invoice "+purchase.invoice+" · "+parsed.length+" line(s) · "+total);save();render();
}
function recordPayment(){
 var a=acc(),type=getForm("pay_type"),ref=Number(getForm("pay_ref")),amount=formNum("pay_amount"),date=getForm("pay_date")||today(),method=getForm("pay_method"),account=getForm("pay_account")||"Cash in hand";
 if(!type||amount<=0)return formAlert("Choose payment type and enter a positive amount.");
 var refRow,partyName="",partyId=null,remaining=0;
 if(type==="supplier_opening"){
  refRow=a.suppliers.find(function(x){return x.id===ref;});if(!refRow)return formAlert("Select a supplier opening balance.");
  remaining=num(refRow.openingBalance);if(amount>remaining)return formAlert("Payment exceeds supplier opening balance.");
  refRow.openingBalance=rnd(remaining-amount);partyId=refRow.id;partyName=refRow.name;
  journal(date,"supplier_opening_payment",refRow.id,"Accounts payable",account,amount,null);
 } else if(type==="customer_opening"){
  refRow=a.customers.find(function(x){return x.id===ref;});if(!refRow)return formAlert("Select a customer opening balance.");
  remaining=num(refRow.openingBalance);if(amount>remaining)return formAlert("Receipt exceeds customer opening balance.");
  refRow.openingBalance=rnd(remaining-amount);partyId=refRow.id;partyName=refRow.name;
  journal(date,"customer_opening_receipt",refRow.id,account,"Accounts receivable",amount,null);
 } else if(type==="supplier"){
  refRow=a.purchases.find(function(x){return x.id===ref;});if(!refRow)return formAlert("Select a supplier invoice.");
  remaining=purchaseDue(refRow);partyId=refRow.supplierId;partyName=refRow.supplierName;
  if(amount>remaining)return formAlert("Payment exceeds invoice outstanding.");
  refRow.paid=rnd(num(refRow.paid)+amount);refRow.status=purchaseDue(refRow)===0?"paid":"partial";
  var linkedExpense=a.expenses.find(function(x){return x.purchaseId===refRow.id;});if(linkedExpense)linkedExpense.paid=rnd(num(linkedExpense.paid)+amount);
  journal(date,"supplier_payment",refRow.id,"Supplier payable",account,amount,null);
 } else if(type==="customer"){
  refRow=a.sales.find(function(x){return x.id===ref;});if(!refRow)return formAlert("Select a customer invoice.");
  remaining=saleDue(refRow);partyId=refRow.customerId;partyName=refRow.customerName;
  if(amount>remaining)return formAlert("Receipt exceeds customer outstanding.");
  refRow.received=rnd(num(refRow.received)+amount);refRow.status=saleDue(refRow)===0?"paid":"partial";
  journal(date,"customer_receipt",refRow.id,account,"Accounts receivable",amount,null);
 } else if(type==="expense"){
  refRow=a.expenses.find(function(x){return x.id===ref;});if(!refRow)return formAlert("Select an expense.");
  remaining=Math.max(0,num(refRow.total)-num(refRow.paid));if(amount>remaining)return formAlert("Payment exceeds expense due.");
  refRow.paid=rnd(num(refRow.paid)+amount);refRow.status=refRow.paid>=refRow.total?"paid":"partial";partyName=refRow.description;
  journal(date,"expense_payment",refRow.id,"Accounts payable",account,amount,refRow.landId);
 } else if(type==="loan"){
  refRow=a.loans.find(function(x){return x.id===ref;});if(!refRow)return formAlert("Select a loan.");
  var principal=formNum("pay_principal"),interest=formNum("pay_interest");
  if(rnd(principal+interest)!==rnd(amount)||principal>num(refRow.balance))return formAlert("Payment total must equal principal plus interest, and principal cannot exceed loan balance.");
  refRow.balance=rnd(num(refRow.balance)-principal);journal(date,"loan_repayment",refRow.id,"Loan payable",account,principal,null);
  if(interest)journal(date,"loan_interest",refRow.id,"Interest expense",account,interest,null);
  partyName=refRow.lender;
 } else return formAlert("Unsupported payment type.");
 var pay={id:nextId(a.payments),date:date,type:(type==="customer"||type==="customer_opening")?"customer_receipt":(type==="supplier"||type==="supplier_opening")?"supplier_payment":type==="loan"?"loan_repayment":"expense_payment",partyId:partyId,partyName:partyName,amount:amount,account:account,method:method,refType:type,refId:ref,note:getForm("pay_note")};
 a.payments.push(pay);audit("create","payment",pay.id,pay.type+" · "+amount);save();render();
}
function addExpense(){
 var a=acc(),desc=getForm("e_desc"),amount=formNum("e_amount"),paid=formNum("e_paid"),land=Number(getForm("e_land"))||null,date=getForm("e_date")||today();
 if(!desc||amount<=0||paid<0||paid>amount)return formAlert("Enter description, positive amount, and valid paid amount.");
 var exp={id:nextId(a.expenses),date:date,description:desc,category:getForm("e_category")||"Other",total:amount,paid:paid,landId:land,status:paid>=amount?"paid":"unpaid",note:getForm("e_note"),allocations:[]};
 if(land)exp.allocations=[{landId:land,percent:100,amount:amount}];
 else {
  var mode=getForm("e_alloc"),landIds=(window.LV?window.LV():[]).map(function(p){return p.id;});
  if(mode==="acre"&&landIds.length){var totalAc=(window.LV?window.LV():[]).reduce(function(t,p){return t+num(p.acres);},0);exp.allocations=landIds.map(function(id){var p=window.pl(id);var pct=totalAc?num(p.acres)/totalAc*100:0;return{landId:id,percent:pct,amount:rnd(amount*pct/100)};});}
 }
 a.expenses.push(exp);exp.allocations.forEach(function(x){a.allocations.push({id:nextId(a.allocations),date:date,source:"expense",refId:exp.id,landId:x.landId,amount:x.amount,percent:x.percent,description:desc});});
 journal(date,"expense",exp.id,land?"Land operating expense":"Farm overhead","Accounts payable",amount,land);
 if(paid){a.payments.push({id:nextId(a.payments),date:date,type:"expense_payment",partyName:desc,amount:paid,account:"Cash in hand",method:"cash",refType:"expense",refId:exp.id});journal(date,"expense_payment",exp.id,"Accounts payable","Cash in hand",paid,land);}
 audit("create","expense",exp.id,desc+" · "+amount);save();render();
}
function addSale(){
 var a=acc(),desc=getForm("s_desc"),qty=formNum("s_qty"),rate=formNum("s_rate"),received=formNum("s_received"),total=rnd(qty*rate),date=getForm("s_date")||today(),land=Number(getForm("s_land"))||null;
 if(!desc||total<=0||received<0||received>total)return formAlert("Enter description, quantity, rate and valid received amount.");
 var sale={id:nextId(a.sales),date:date,invoice:getForm("s_invoice"),description:desc,customerId:Number(getForm("s_customer"))||null,customerName:(personById("customers",getForm("s_customer"))||{}).name||getForm("s_customer_name"),qty:qty,unit:getForm("s_unit")||"unit",rate:rate,total:total,received:received,landId:land,season:getForm("s_season"),status:received>=total?"paid":"unpaid",note:getForm("s_note")};
 a.sales.push(sale);a.saleLines.push({id:nextId(a.saleLines),saleId:sale.id,description:desc,qty:qty,unit:sale.unit,rate:rate,total:total,landId:land});
 journal(date,"sale",sale.id,"Accounts receivable","Crop sales revenue",total,land);
 if(received){a.payments.push({id:nextId(a.payments),date:date,type:"customer_receipt",partyId:sale.customerId,partyName:sale.customerName,amount:received,account:"Cash in hand",method:"cash",refType:"sale",refId:sale.id});journal(date,"customer_receipt",sale.id,"Cash in hand","Accounts receivable",received,land);}
 audit("create","sale",sale.id,desc+" · "+total);save();render();
}
function addLoan(){
 var a=acc(),lender=getForm("l_lender"),amount=formNum("l_amount");if(!lender||amount<=0)return formAlert("Enter lender and positive loan amount.");
 var x={id:nextId(a.loans),date:getForm("l_date")||today(),lender:lender,amount:amount,balance:amount,rate:formNum("l_rate"),note:getForm("l_note"),status:"active"};
 a.loans.push(x);a.payments.push({id:nextId(a.payments),date:x.date,type:"loan_received",partyName:lender,amount:amount,account:"Cash in hand",method:"cash",refType:"loan",refId:x.id});journal(x.date,"loan_received",x.id,"Cash in hand","Loan payable",amount,null);audit("create","loan",x.id,lender+" · "+amount);save();render();
}
function addAsset(){
 var a=acc(),name=getForm("fa_name"),cost=formNum("fa_cost"),life=formNum("fa_life");if(!name||cost<=0||life<=0)return formAlert("Enter asset name, cost and useful life.");
 var x={id:nextId(a.assets),name:name,date:getForm("fa_date")||today(),category:getForm("fa_category"),cost:cost,residual:formNum("fa_residual"),lifeYears:life,status:"active",note:getForm("fa_note")};
 a.assets.push(x);a.payments.push({id:nextId(a.payments),date:x.date,type:"asset_purchase",partyName:name,amount:cost,account:"Cash in hand",method:"cash",refType:"asset",refId:x.id});journal(x.date,"asset_purchase",x.id,"Fixed asset","Cash in hand",cost,null);audit("create","asset",x.id,name);save();render();
}
function openingValue(){
 var item=stockItem(getForm("ov_item")),cost=formNum("ov_cost");if(!item||cost<0)return formAlert("Select a stock item and enter a valid opening unit cost.");
 item.avgCost=cost;item.openingValued=true;item.openingValueDate=today();audit("opening_value","stock",item.id,item.name+" · "+cost);save();render();
}
function issueStock(){
 var a=acc(),item=stockItem(getForm("is_item")),qty=formNum("is_qty"),land=Number(getForm("is_land"))||null,date=getForm("is_date")||today();
 if(!item||qty<=0||qty>num(item.qty))return formAlert("Select stock and a quantity within available stock.");
 if(item.avgCost==null)return formAlert("This legacy stock has no known cost. Set its opening unit cost first, or issue it as unvalued with a documented cost later.");
 var cost=rnd(qty*num(item.avgCost));item.qty=rnd(num(item.qty)-qty);
 var issue={id:nextId(a.stockMovements),date:date,stockId:item.id,item:item.name,kind:"issue_to_land",qty:qty,unit:item.unit,unitCost:item.avgCost,cost:cost,landId:land,note:getForm("is_note"),status:"posted"};
 a.stockMovements.push(issue);a.allocations.push({id:nextId(a.allocations),date:date,source:"stock_issue",refId:issue.id,landId:land,amount:cost,qty:qty,unit:item.unit,description:item.name});
 journal(date,"stock_issue",issue.id,"Land input cost","Inventory",cost,land);audit("issue","stock",issue.id,item.name+" · "+qty+" · "+landName(land));save();render();
}
function returnStock(){
 var a=acc(),issue=a.stockMovements.find(function(x){return String(x.id)===String(getForm("rt_issue"))&&x.kind==="issue_to_land";}),qty=formNum("rt_qty");
 if(!issue||qty<=0||qty>num(issue.qty)-num(issue.returnedQty))return formAlert("Choose an issue and enter a valid return quantity.");
 var item=stockItem(issue.stockId);if(!item)return formAlert("Original stock item no longer exists.");
 var cost=rnd(qty*num(issue.unitCost));issue.returnedQty=rnd(num(issue.returnedQty)+qty);item.qty=rnd(num(item.qty)+qty);
 var ret={id:nextId(a.stockMovements),date:getForm("rt_date")||today(),stockId:item.id,item:item.name,kind:"return_from_land",qty:qty,unit:item.unit,unitCost:issue.unitCost,cost:cost,landId:issue.landId,refId:issue.id,status:"posted"};
 a.stockMovements.push(ret);a.allocations.push({id:nextId(a.allocations),date:ret.date,source:"stock_return",refId:ret.id,landId:issue.landId,amount:-cost,qty:-qty,unit:item.unit,description:item.name+" returned"});
 journal(ret.date,"stock_return",ret.id,"Inventory","Land input cost",cost,issue.landId);audit("return","stock",ret.id,item.name+" · "+qty);save();render();
}
function adjustStock(){
 var a=acc(),item=stockItem(getForm("ad_item")),qty=formNum("ad_qty"),reason=getForm("ad_reason"),date=getForm("ad_date")||today();
 if(!item||qty===0||!reason)return formAlert("Select item, non-zero adjustment and reason.");
 if(num(item.qty)+qty<0)return formAlert("Adjustment cannot make stock negative.");
 var cost=item.avgCost==null?null:rnd(Math.abs(qty)*num(item.avgCost));item.qty=rnd(num(item.qty)+qty);
 var x={id:nextId(a.stockMovements),date:date,stockId:item.id,item:item.name,kind:qty>0?"stock_gain":"stock_loss",qty:Math.abs(qty),direction:qty>0?"in":"out",unit:item.unit,unitCost:item.avgCost,cost:cost,note:reason,status:"posted"};
 a.stockMovements.push(x);
 if(cost!=null)journal(date,"stock_adjustment",x.id,qty>0?"Inventory":"Inventory loss",qty>0?"Other income":"Inventory",cost,null);
 audit("adjust","stock",x.id,item.name+" · "+qty+" · "+reason);save();render();
}
function voidRecord(kind,id){
 var a=acc(),row=(a[kind]||[]).find(function(x){return String(x.id)===String(id);});
 if(!row||row.status==="void")return;
 if(!confirm("Void this record? A reversal will be recorded; the original history will remain."))return;
 row.status="void";row.voidedAt=new Date().toISOString();
 audit("void",kind,id,"Voided; original record retained.");
 // A void is a visible audit state; do not silently rewrite stock or linked payments.
 save();render();
}
function cashPosition(){
 var a=acc(),opening=a.cashAccounts.reduce(function(t,x){return t+num(x.opening);},0);
 var movement=a.payments.reduce(function(t,p){return t+(p.type==="customer_receipt"||p.type==="loan_received"?num(p.amount):-num(p.amount));},0);
 return rnd(opening+movement);
}
function receivables(){var a=acc();return a.customers.reduce(function(t,x){return t+num(x.openingBalance);},0)+a.sales.filter(function(x){return x.status!=="void";}).reduce(function(t,x){return t+saleDue(x);},0);}
function payables(){var a=acc();return a.suppliers.reduce(function(t,x){return t+num(x.openingBalance);},0)+a.purchases.filter(function(x){return x.status!=="void";}).reduce(function(t,x){return t+purchaseDue(x);},0)+a.expenses.filter(function(x){return x.status!=="void"&&x.source!=="purchase";}).reduce(function(t,x){return t+Math.max(0,num(x.total)-num(x.paid));},0);}
function landCosts(){
 var a=acc(),out={};
 function add(id,amount,source,desc){var k=String(id||"farm"),x=out[k]=out[k]||{landId:id||null,total:0,by:{},items:[]};x.total+=num(amount);x.by[source]=(x.by[source]||0)+num(amount);x.items.push({source:source,description:desc,amount:num(amount)});}
 a.allocations.forEach(function(x){var ref=x.refId,source=x.source,valid=true;if(source==="stock_issue"||source==="stock_return"){var m=a.stockMovements.find(function(z){return z.id===ref;});valid=!m||m.status!=="void";}if(source==="expense"){var e=a.expenses.find(function(z){return z.id===ref;});valid=!e||e.status!=="void";}if(valid)add(x.landId,x.amount,source,x.description);});
 a.expenses.forEach(function(e){if(e.status==="void"||e.allocations&&e.allocations.length)return;if(e.landId)add(e.landId,e.total,"direct expense",e.description);});
 (S().entries||[]).forEach(function(e){var linked=e.accountingRef!=null;if(!linked&&num(e.amt)>0&&(!window.CAT||window.CAT[e.cat]==="x"))add(e.plot,e.amt,"legacy activity",e.cat+" · "+(e.name||""));});
 return out;
}
function reports(){
 var a=acc(),costs=landCosts();
 var legacyCost=(S().entries||[]).filter(function(x){return window.CAT&&window.CAT[x.cat]==="x";}).reduce(function(t,x){return t+num(x.amt);},0);
 var legacySales=(S().entries||[]).filter(function(x){return window.CAT&&window.CAT[x.cat]==="s";}).reduce(function(t,x){return t+num(x.amt);},0);
 var sales=a.sales.filter(function(x){return x.status!=="void";}).reduce(function(t,x){return t+num(x.total);},0)+legacySales;
 var consumed=a.allocations.filter(function(x){return x.source==="stock_issue"||x.source==="stock_return";}).reduce(function(t,x){return t+num(x.amount);},0);
 var direct=a.expenses.filter(function(x){return x.status!=="void";}).reduce(function(t,x){return t+num(x.total);},0);
 var capex=a.assets.filter(function(x){return x.status!=="void";}).reduce(function(t,x){return t+num(x.cost);},0);
 var depreciation=a.assets.filter(function(x){return x.status!=="void";}).reduce(function(t,x){var months=Math.max(0,(new Date().getFullYear()-new Date(x.date).getFullYear())*12+(new Date().getMonth()-new Date(x.date).getMonth()));return t+Math.min(num(x.cost)-num(x.residual),(num(x.cost)-num(x.residual))/Math.max(1,num(x.lifeYears)*12)*months);},0);
 var inventory=stockValue(),loans=a.loans.reduce(function(t,x){return t+num(x.balance);},0);
 var landIds=Array.from(new Set(Object.keys(costs).concat(a.sales.map(function(x){return String(x.landId||"farm");})).concat((window.LV?window.LV():[]).map(function(p){return String(p.id);}))));
 var landRows=landIds.map(function(k){
  var x=costs[k]||{landId:k==="farm"?null:Number(k),total:0},p=x.landId&&window.pl?window.pl(x.landId):null;
  var saleNew=a.sales.filter(function(z){return z.status!=="void"&&String(z.landId||"farm")===String(x.landId||"farm");}).reduce(function(t,z){return t+num(z.total);},0);
  var saleOld=(S().entries||[]).filter(function(z){return window.CAT&&window.CAT[z.cat]==="s"&&String(z.plot||"farm")===String(x.landId||"farm");}).reduce(function(t,z){return t+num(z.amt);},0);
  return{land:landName(x.landId),area:p?num(p.acres):0,cost:num(x.total),sales:saleNew+saleOld,net:saleNew+saleOld-num(x.total)};
 });
 return {sales:sales,consumed:consumed,direct:direct,legacyCost:legacyCost,capex:capex,depreciation:depreciation,inventory:inventory,cash:cashPosition(),receivables:receivables(),payables:payables(),loans:loans,profit:sales-consumed-direct-legacyCost-depreciation,landRows:landRows};
}
function rowsRegister(){
 var a=acc(),rows=[];
 (S().entries||[]).forEach(function(e){rows.push({id:"OLD-"+e.id,date:e.date||"",land:landName(e.plot),season:e.season||"",category:e.cat||"Activity",description:e.name||e.sub||"",person:e.ven||"",qty:e.qty||"",unit:e.unit||"",rate:e.r||"",total:num(e.amt),paid:e.pd==null?num(e.amt):num(e.pd),due:Math.max(0,num(e.amt)-(e.pd==null?num(e.amt):num(e.pd))),source:"Legacy activity",kind:"legacy",details:[e.sub,e.src,e.n1,e.n2,e.gq,e.note].filter(Boolean).join(" · "),legacyId:e.id});});
 (a.purchases||[]).forEach(function(p){var lines=a.purchaseLines.filter(function(x){return x.purchaseId===p.id;});lines.forEach(function(l){rows.push({id:"PUR-"+p.id,date:p.date,land:"Inventory / farm",season:"",category:"Purchase",description:l.item,person:p.supplierName,qty:l.qty,unit:l.unit,rate:l.rate,total:l.total,paid:p.paid,due:purchaseDue(p),details:p.note||"",source:"Purchase invoice "+(p.invoice||p.id),kind:"purchase",ref:p.id});});});
 (a.expenses||[]).forEach(function(e){rows.push({id:"EXP-"+e.id,date:e.date,land:landName(e.landId),season:"",category:e.category,description:e.description,person:e.supplierName||"",qty:"",unit:"",rate:"",total:e.total,paid:e.paid,due:Math.max(0,num(e.total)-num(e.paid)),details:e.note||"",source:"Expense",kind:"expense",ref:e.id});});
 (a.payments||[]).forEach(function(p){rows.push({id:"PAY-"+p.id,date:p.date,land:"Farm-wide",season:"",category:p.type,description:p.note||p.partyName,person:p.partyName,qty:"",unit:"",rate:"",total:p.amount,paid:p.amount,due:0,details:p.note||"",source:"Payment · "+p.method,kind:"payment",ref:p.id});});
 (a.sales||[]).forEach(function(x){rows.push({id:"SAL-"+x.id,date:x.date,land:landName(x.landId),season:x.season||"",category:"Sale",description:x.description,person:x.customerName,qty:x.qty,unit:x.unit,rate:x.rate,total:x.total,paid:x.received,due:saleDue(x),details:x.note||"",source:"Sales invoice "+(x.invoice||x.id),kind:"sale",ref:x.id});});
 (a.stockMovements||[]).forEach(function(m){rows.push({id:"STK-"+m.id,date:m.date,land:landName(m.landId),season:"",category:m.kind,description:m.item,person:"",qty:m.qty,unit:m.unit,rate:m.unitCost,total:m.cost||0,paid:0,due:0,details:m.note||"",source:"Stock movement",kind:"stock",ref:m.id});});
 (a.assets||[]).forEach(function(x){rows.push({id:"AST-"+x.id,date:x.date,land:"Farm-wide",season:"",category:"Capital asset",description:x.name,person:"",qty:"",unit:"",rate:"",total:x.cost,paid:x.cost,due:0,details:x.note||"",source:"Asset register",kind:"asset",ref:x.id});});
 return rows.sort(function(x,y){return String(y.date).localeCompare(String(x.date));});
}
function filteredRows(){
 var rows=rowsRegister().filter(function(x){
  var q=[x.id,x.date,x.land,x.season,x.category,x.description,x.person,x.details,x.source].join(" ").toLowerCase();
  return (!searchText||q.indexOf(searchText.toLowerCase())>=0)&&(regLand==="all"||x.land===regLand)&&(regKind==="all"||x.kind===regKind)&&(!regFrom||x.date>=regFrom)&&(!regTo||x.date<=regTo);
 });
 rows.sort(function(x,y){var a=x[sortKey],b=y[sortKey],cmp=typeof a==="number"&&typeof b==="number"?a-b:String(a||"").localeCompare(String(b||""));return cmp*sortDir;});
 return rows;
}
window.acDeleteLegacy=function(id){
 var before=(S().entries||[]).some(function(e){return Number(e.id)===Number(id);});
 if(!before)return;
 if(window.del)window.del(Number(id));
 var after=(S().entries||[]).some(function(e){return Number(e.id)===Number(id);});
 if(before&&!after){activeTab="register";if(window.openFarmAccounting)window.openFarmAccounting();}
};
function registerView(){
 var rows=filteredRows(),lands=["all"].concat(Array.from(new Set(rowsRegister().map(function(x){return x.land;})))),kinds=[["all","All types"],["legacy","Legacy activity"],["purchase","Purchases"],["expense","Expenses"],["payment","Payments"],["sale","Sales"],["stock","Stock"],["asset","Assets"]];
 var total=rows.reduce(function(t,x){return t+num(x.total);},0);
 var h='<div class="section-head"><div><h1>Farm Register</h1><p>Spreadsheet view of activities, purchases, payments, stock and sales.</p></div><div class="ac-actions">'+btn("Export Excel workbook","exportWorkbook()")+'</div></div>';
 h+=card("Register totals (displayed row values are not an accounting total)",'<div class="ac-grid"><div class="ac-kpi"><small>Records shown</small><b>'+rows.length+'</b></div><div class="ac-kpi"><small>Displayed row values</small><b>'+money(total)+'</b></div><div class="ac-kpi"><small>Outstanding due</small><b>'+money(rows.reduce(function(t,x){return t+x.due;},0))+'</b></div><div class="ac-kpi"><small>Legacy records</small><b>'+rows.filter(function(x){return x.kind==="legacy";}).length+'</b></div></div>');
 h+=card("Search & filters",'<div class="ac-fields">'+field("Search all details","reg_q","search",searchText,"Land, date, item, supplier…")+selectField("Land","reg_land",lands.map(function(x){return'<option value="'+esc(x)+'" '+(regLand===x?"selected":"")+'>'+esc(x==="all"?"All lands":x)+'</option>';}).join(""))+selectField("Record type","reg_kind",kinds.map(function(x){return'<option value="'+x[0]+'" '+(regKind===x[0]?"selected":"")+'>'+x[1]+'</option>';}).join(""))+field("From","reg_from","date",regFrom)+field("To","reg_to","date",regTo)+'</div><div class="ac-actions" style="margin-top:9px"><button class="btn o" onclick="acApplyFilters()">Apply filters</button><button class="btn o" onclick="acClearFilters()">Clear</button></div>');
 h+=card("Detailed register",'<div class="ac-table"><table><thead><tr><th>ID</th><th>Date</th><th>Land</th><th>Season</th><th>Category</th><th>Description</th><th>Supplier / person</th><th>Qty</th><th>Unit</th><th>Rate</th><th>Total</th><th>Paid</th><th>Due</th><th>Additional details</th><th>Source</th><th>Action</th></tr></thead><tbody>'+rows.map(function(x){return'<tr><td>'+esc(x.id)+'</td><td>'+esc(x.date)+'</td><td>'+esc(x.land)+'</td><td>'+esc(x.season)+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.description)+'</td><td>'+esc(x.person)+'</td><td class="r">'+esc(x.qty)+'</td><td>'+esc(x.unit)+'</td><td class="r">'+(x.rate!==""?money(x.rate):"—")+'</td><td class="r">'+money(x.total)+'</td><td class="r">'+money(x.paid)+'</td><td class="r">'+money(x.due)+'</td><td>'+esc(x.details||"")+'</td><td>'+esc(x.source)+'</td><td>'+(x.kind==="legacy"?'<button class="btn s o" onclick="edit('+x.legacyId+')">Edit</button> <button class="btn s" onclick="acDeleteLegacy('+x.legacyId+')">Delete</button>':(x.ref?'<button class="btn s o" onclick="acOpenRecord(\''+x.kind+'\','+x.ref+')">Details</button>':"—"))+'</td></tr>';}).join("")+'</tbody></table></div><p class="ac-note">Older records are labelled Legacy activity and remain unchanged. They are not re-entered as purchases. New inventory purchases are assets until issued; only stock consumed by a land is allocated as crop cost.</p>');
 return h;
}
window.acApplyFilters=function(){searchText=getForm("reg_q");regLand=getForm("reg_land")||"all";regKind=getForm("reg_kind")||"all";regFrom=getForm("reg_from");regTo=getForm("reg_to");render();};
window.acClearFilters=function(){searchText="";regLand="all";regKind="all";regFrom="";regTo="";render();};
window.acSort=function(k){if(sortKey===k)sortDir*=-1;else{sortKey=k;sortDir=1;}render();};
window.acOpenRecord=function(kind,id){var a=acc(),row=null,arr={purchase:a.purchases,expense:a.expenses,payment:a.payments,sale:a.sales,stock:a.stockMovements,asset:a.assets}[kind]||[];row=arr.find(function(x){return x.id===id;});if(row)alert(JSON.stringify(row,null,2));};
function suppliersView(){
 var a=acc(),h=card("Add supplier",'<div class="ac-fields">'+field("Supplier name","as_name","text","","Name")+field("Phone","as_phone","tel","","Phone")+field("Address","as_address","text","","Village / market")+field("Opening balance owed","as_open","number",0,"0")+field("Notes","as_note","text","","Optional")+'</div>'+btn("Save supplier","acAddSupplier()",""));
 h+=card("Supplier ledger",'<div class="ac-table"><table><tr><th>Supplier</th><th>Phone</th><th class="r">Invoices</th><th class="r">Purchased</th><th class="r">Paid</th><th class="r">Outstanding</th></tr>'+a.suppliers.map(function(p){var inv=a.purchases.filter(function(x){return x.supplierId===p.id&&x.status!=="void";}),total=inv.reduce(function(t,x){return t+x.total;},0),paid=inv.reduce(function(t,x){return t+x.paid;},0);return'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.phone)+'</td><td class="r">'+inv.length+'</td><td class="r">'+money(total)+'</td><td class="r">'+money(paid)+'</td><td class="r">'+money(total-paid+num(p.openingBalance))+'</td></tr>';}).join("")+'</table></div>');
 return h;
}
window.acPaymentTypeChanged=function(){var t=getForm("pay_type"),s=document.getElementById("pay_ref");if(!s)return;Array.prototype.forEach.call(s.options,function(o){if(!o.value){o.hidden=false;return;}o.hidden=o.getAttribute("data-type")!==t;});s.value="";};

window.acAddCashAccount=function(){var name=getForm("new_cash_account");if(!name)return formAlert("Enter a cash or bank account name.");var a=acc();if(a.cashAccounts.some(function(x){return x.name.toLowerCase()===name.toLowerCase();}))return formAlert("That account already exists.");a.cashAccounts.push({id:nextId(a.cashAccounts),name:name,type:"bank",opening:formNum("new_cash_opening")});audit("create","cash_account",name,"Added cash/bank account");save();render();};
window.acAddSupplier=addSupplier;window.acAddCustomer=addCustomer;window.acAddPurchase=addPurchase;window.acRecordPayment=recordPayment;window.acAddExpense=addExpense;window.acAddSale=addSale;window.acAddLoan=addLoan;window.acAddAsset=addAsset;window.acOpeningValue=openingValue;window.acIssueStock=issueStock;window.acReturnStock=returnStock;window.acAdjustStock=adjustStock;window.acVoid=voidRecord;
function customersView(){
 var a=acc(),h=card("Add customer",'<div class="ac-fields">'+field("Customer name","ac_name","text","","Name")+field("Phone","ac_phone","tel","","Phone")+field("Address","ac_address","text","","Village / market")+field("Opening balance receivable","ac_open","number",0,"0")+field("Notes","ac_note","text","","Optional")+'</div>'+btn("Save customer","acAddCustomer()",""));
 h+=card("Customer ledger",'<div class="ac-table"><table><tr><th>Customer</th><th>Phone</th><th class="r">Sales</th><th class="r">Received</th><th class="r">Outstanding</th></tr>'+a.customers.map(function(p){var inv=a.sales.filter(function(x){return x.customerId===p.id&&x.status!=="void";}),total=inv.reduce(function(t,x){return t+x.total;},0),paid=inv.reduce(function(t,x){return t+x.received;},0);return'<tr><td>'+esc(p.name)+'</td><td>'+esc(p.phone)+'</td><td class="r">'+money(total)+'</td><td class="r">'+money(paid)+'</td><td class="r">'+money(total-paid+num(p.openingBalance))+'</td></tr>';}).join("")+'</table></div>');
 return h;
}
window.acPreviewPurchaseLines=function(){
 var box=document.getElementById("p_line_preview"),area=document.getElementById("p_lines");if(!box||!area)return;
 var total=0,rows=[];
 area.value.split(/\r?\n/).forEach(function(line){
  if(!line.trim())return;
  var p=line.split("|").map(function(x){return x.trim();}),q=num(p[1]),rate=num(p[3]);
  if(p.length<4||!p[0]||q<=0||!p[2]||rate<0){rows.push('<div>Invalid line: '+esc(line)+'</div>');return;}
  var amount=rnd(q*rate);total+=amount;
  rows.push('<div style="display:flex;justify-content:space-between;gap:8px"><span>'+esc(p[0])+' · '+esc(q)+' '+esc(p[2])+' × '+money(rate)+'</span><b>'+money(amount)+'</b></div>');
 });
 box.innerHTML=rows.length?rows.join("")+'<div style="display:flex;justify-content:space-between;border-top:1px solid var(--line);padding-top:7px;margin-top:7px"><b>Combined invoice total</b><b>'+money(rnd(total))+'</b></div>':"Enter line items to calculate each line total and the invoice total.";
};
function purchaseView(){
 var a=acc(),supOpts='<option value="">Unlisted supplier</option>'+a.suppliers.map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+'</option>';}).join("");
 var h=card("Purchase invoice",'<div class="ac-fields">'+field("Invoice date","p_date","date",today())+selectField("Supplier","p_supplier",supOpts)+field("Supplier name if unlisted","p_supplier_name","text","","Supplier")+field("Invoice number","p_invoice","text","","Optional")+'<div class="full"><label>Invoice line items</label><textarea id="p_lines" rows="4" oninput="acPreviewPurchaseLines()" placeholder="Urea | 40 | bags | 6000&#10;DAP | 10 | bags | 12000"></textarea><small class="ac-note">One item per line: Item | Quantity | Unit | Rate</small><div id="p_line_preview" class="ac-note full">Enter line items to calculate each line total and the invoice total.</div></div>'+field("Paid now (Rs)","p_paid","number",0,"0",'step="any"')+selectField("Purchase type","p_kind",'<option value="inventory">Inventory item</option><option value="expense">Direct expense (not stock)</option><option value="asset">Capital asset</option>')+selectField("Category","p_category",'<option>Fertilizer</option><option>Pesticide</option><option>Seed</option><option>Diesel</option><option>Machinery</option><option>Repairs</option><option>Other</option>')+field("Residual value (asset only)","p_residual","number",0,"0")+field("Useful life years (asset only)","p_life","number",5,"5")+selectField("Land for direct expense","p_land",landOptions())+field("Notes","p_note","text","","Receipt / invoice details")+'</div><p class="ac-note">Inventory purchases increase stock and supplier payable. They do not become land expenses until stock is issued. Direct expense and asset purchases are classified separately.</p>'+btn("Save invoice","acAddPurchase()",""));
 h+=card("Purchase register",'<div class="ac-table"><table><tr><th>Date</th><th>Invoice</th><th>Supplier</th><th>Items</th><th class="r">Total</th><th class="r">Paid</th><th class="r">Due</th><th>Status</th></tr>'+a.purchases.slice().reverse().map(function(p){var lines=a.purchaseLines.filter(function(x){return x.purchaseId===p.id;});return'<tr><td>'+esc(p.date)+'</td><td>'+esc(p.invoice||p.id)+'</td><td>'+esc(p.supplierName)+'</td><td>'+lines.map(function(x){return esc(x.item)+" "+x.qty+" "+esc(x.unit);}).join("<br>")+'</td><td class="r">'+money(p.total)+'</td><td class="r">'+money(p.paid)+'</td><td class="r">'+money(purchaseDue(p))+'</td><td>'+esc(p.status)+'</td></tr>';}).join("")+'</table></div>');
 return h;
}
function paymentsView(){
 var a=acc(),openPurch=a.purchases.filter(function(x){return x.status!=="void"&&purchaseDue(x)>0;}),openSales=a.sales.filter(function(x){return x.status!=="void"&&saleDue(x)>0;}),openExp=a.expenses.filter(function(x){return x.status!=="void"&&x.source!=="purchase"&&num(x.total)>num(x.paid);}),loans=a.loans.filter(function(x){return x.balance>0;});
 var refs='<option value="">Select record</option>'+a.suppliers.filter(function(x){return num(x.openingBalance)>0;}).map(function(x){return'<option value="'+x.id+'" data-type="supplier_opening">Supplier opening balance · '+esc(x.name)+' · '+money(x.openingBalance)+'</option>';}).join("")+a.customers.filter(function(x){return num(x.openingBalance)>0;}).map(function(x){return'<option value="'+x.id+'" data-type="customer_opening">Customer opening balance · '+esc(x.name)+' · '+money(x.openingBalance)+'</option>';}).join("")+openPurch.map(function(x){return'<option value="'+x.id+'" data-type="supplier">Supplier invoice '+esc(x.invoice||x.id)+' · '+esc(x.supplierName)+' · due '+money(purchaseDue(x))+'</option>';}).join("")+openSales.map(function(x){return'<option value="'+x.id+'" data-type="customer">Customer sale '+esc(x.invoice||x.id)+' · '+esc(x.customerName)+' · due '+money(saleDue(x))+'</option>';}).join("")+openExp.map(function(x){return'<option value="'+x.id+'" data-type="expense">Expense '+esc(x.description)+' · due '+money(x.total-x.paid)+'</option>';}).join("")+loans.map(function(x){return'<option value="'+x.id+'" data-type="loan">Loan '+esc(x.lender)+' · balance '+money(x.balance)+'</option>';}).join("");
 var h=card("Record payment / receipt",'<div class="ac-fields">'+selectField("Payment type","pay_type",'<option value="supplier">Pay supplier invoice</option><option value="supplier_opening">Pay supplier opening balance</option><option value="customer">Receive customer invoice</option><option value="customer_opening">Receive customer opening balance</option><option value="expense">Pay expense</option><option value="loan">Repay loan</option>').replace('<select id="pay_type">','<select id="pay_type" onchange="acPaymentTypeChanged()">')+selectField("Linked invoice / account","pay_ref",refs)+field("Date","pay_date","date",today())+field("Amount (Rs)","pay_amount","number","","0",'step="any"')+selectField("Method","pay_method",'<option>cash</option><option>bank transfer</option><option>cheque</option><option>mobile wallet</option>')+selectField("Cash / bank account","pay_account",acc().cashAccounts.map(function(x){return'<option>'+esc(x.name)+'</option>';}).join(""))+field("Loan principal portion","pay_principal","number",0,"0")+field("Loan interest portion","pay_interest","number",0,"0")+field("Notes","pay_note","text","","Reference")+'</div>'+btn("Save payment","acRecordPayment()",""));
 h+=card("Cash / bank accounts",'<div class="ac-fields">'+field("New account name","new_cash_account","text","","Bank account / mobile wallet")+field("Opening balance (Rs)","new_cash_opening","number",0,"0")+"</div>"+btn("Add cash / bank account","acAddCashAccount()","")+'<div class="ac-table"><table><tr><th>Account</th><th>Type</th><th class="r">Opening balance</th></tr>'+a.cashAccounts.map(function(x){return'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.type)+'</td><td class="r">'+money(x.opening)+'</td></tr>';}).join("")+"</table></div>");
 h+=card("Payment register",'<div class="ac-table"><table><tr><th>Date</th><th>Type</th><th>Party</th><th>Method</th><th>Account</th><th class="r">Amount</th><th>Reference</th></tr>'+a.payments.slice().reverse().map(function(x){return'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.type)+'</td><td>'+esc(x.partyName)+'</td><td>'+esc(x.method)+'</td><td>'+esc(x.account)+'</td><td class="r">'+money(x.amount)+'</td><td>'+esc(x.refType)+' #'+esc(x.refId)+'</td></tr>';}).join("")+'</table></div>');
 return h;
}
function stockView(){
 var a=acc(),items=allStock(),issues=a.stockMovements.filter(function(x){return x.kind==="issue_to_land"&&x.status!=="void";});
 var h=card("Issue inventory to land / crop",'<div class="ac-fields">'+selectField("Stock item","is_item",items.map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+' · '+x.qty+' '+esc(x.unit)+'</option>';}).join(""))+selectField("Land / crop","is_land",landOptions())+field("Quantity","is_qty","number","","0",'step="any"')+field("Issue date","is_date","date",today())+field("Notes","is_note","text","","Field / crop stage")+'</div>'+btn("Issue stock and allocate its cost","acIssueStock()",""));
 h+=card("Return unused stock from a land",'<div class="ac-fields">'+selectField("Original issue","rt_issue",issues.map(function(x){return'<option value="'+x.id+'">'+esc(x.item)+' · '+x.qty+' '+esc(x.unit)+' to '+landName(x.landId)+'</option>';}).join(""))+field("Return quantity","rt_qty","number","","0",'step="any"')+field("Return date","rt_date","date",today())+'</div>'+btn("Return stock / reverse land cost","acReturnStock()",""));
 h+=card("Stock adjustment / loss",'<div class="ac-fields">'+selectField("Stock item","ad_item",items.map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+' · '+x.qty+' '+esc(x.unit)+'</option>';}).join(""))+field("Quantity change (+/-)","ad_qty","number","","-1",'step="any"')+field("Date","ad_date","date",today())+field("Reason","ad_reason","text","","Damage, loss, count correction")+'</div>'+btn("Post adjustment","acAdjustStock()",""));
 h+=card("Current inventory",'<div class="ac-table"><table><tr><th>Item</th><th>Category</th><th class="r">On hand</th><th>Unit</th><th class="r">Average cost</th><th class="r">Value</th><th>Valuation</th></tr>'+items.map(function(x){var valued=x.avgCost!=null;return'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.category)+'</td><td class="r">'+x.qty+'</td><td>'+esc(x.unit)+'</td><td class="r">'+(valued?money(x.avgCost):"—")+'</td><td class="r">'+(valued?money(num(x.qty)*num(x.avgCost)):"Unvalued")+'</td><td>'+(valued?"Valued":'<span class="ac-pill">Opening cost required</span>')+'</td></tr>';}).join("")+'</table></div><p class="ac-note">Existing stock quantities are preserved. No cost is invented for old stock. Set the actual opening unit cost below if known.</p>');
 h+=card("Set opening stock value",'<div class="ac-fields">'+selectField("Stock item","ov_item",items.filter(function(x){return x.avgCost==null;}).map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+' · '+x.qty+' '+esc(x.unit)+'</option>';}).join(""))+field("Actual cost per unit (Rs)","ov_cost","number","","0",'step="any"')+'</div>'+btn("Save opening valuation","acOpeningValue()",""));
 h+=card("Stock movement history",'<div class="ac-table"><table><tr><th>Date</th><th>Item</th><th>Movement</th><th>Land</th><th class="r">Qty</th><th class="r">Unit cost</th><th class="r">Value</th></tr>'+a.stockMovements.slice().reverse().map(function(x){return'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.item)+'</td><td>'+esc(x.kind)+'</td><td>'+esc(landName(x.landId))+'</td><td class="r">'+x.qty+' '+esc(x.unit)+'</td><td class="r">'+(x.unitCost==null?"—":money(x.unitCost))+'</td><td class="r">'+(x.cost==null?"—":money(x.cost))+'</td></tr>';}).join("")+'</table></div>');
 return h;
}
function expenseView(){
 var a=acc();
 return card("Record direct farm / land expense",'<div class="ac-fields">'+field("Date","e_date","date",today())+field("Description","e_desc","text","","Diesel, labour, repair…")+selectField("Category","e_category",'<option>Land preparation</option><option>Labour</option><option>Diesel</option><option>Irrigation</option><option>Repair</option><option>Rent</option><option>Transport</option><option>Other</option>')+selectField("Land","e_land",landOptions())+field("Total amount (Rs)","e_amount","number","","0",'step="any"')+field("Paid now (Rs)","e_paid","number",0,"0",'step="any"')+selectField("If farm-wide, allocate by","e_alloc",'<option value="none">Keep as farm overhead</option><option value="acre">Allocate by registered acres</option>')+field("Notes","e_note","text","","Optional")+'</div><p class="ac-note">A land-specific cost is allocated to that land. A shared expense can remain farm overhead or be distributed by acreage. Cash payment and expense recognition are tracked separately.</p>'+btn("Save expense","acAddExpense()",""));
}
function salesView(){
 var a=acc(),customers='<option value="">Unlisted customer</option>'+a.customers.map(function(x){return'<option value="'+x.id+'">'+esc(x.name)+'</option>';}).join("");
 var h=card("Record crop / farm sale",'<div class="ac-fields">'+field("Sale date","s_date","date",today())+field("Invoice / receipt no.","s_invoice","text","","Optional")+field("Produce / description","s_desc","text","","Wheat, straw, milk…")+selectField("Land","s_land",landOptions())+field("Season","s_season","text","","Rabi 2026-27")+selectField("Customer","s_customer",customers)+field("Customer if unlisted","s_customer_name","text","","Name")+field("Quantity","s_qty","number","","0",'step="any"')+field("Unit","s_unit","text","maund","maund, kg, bags")+field("Rate (Rs)","s_rate","number","","0",'step="any"')+field("Received now (Rs)","s_received","number",0,"0",'step="any"')+field("Notes","s_note","text","","Optional")+'</div>'+btn("Save sale / receivable","acAddSale()",""));
 h+=card("Sales register",'<div class="ac-table"><table><tr><th>Date</th><th>Invoice</th><th>Produce</th><th>Land</th><th>Customer</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Total</th><th class="r">Received</th><th class="r">Due</th></tr>'+a.sales.slice().reverse().map(function(x){return'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.invoice||x.id)+'</td><td>'+esc(x.description)+'</td><td>'+esc(landName(x.landId))+'</td><td>'+esc(x.customerName)+'</td><td class="r">'+x.qty+' '+esc(x.unit)+'</td><td class="r">'+money(x.rate)+'</td><td class="r">'+money(x.total)+'</td><td class="r">'+money(x.received)+'</td><td class="r">'+money(saleDue(x))+'</td></tr>';}).join("")+'</table></div>');
 return h;
}
function landCostView(){
 var costs=landCosts(),keys=Object.keys(costs),a=acc();
 return card("Land / crop cost register",'<div class="ac-table"><table><tr><th>Land</th><th class="r">Area (ac)</th><th>Cost source</th><th class="r">Cost (Rs)</th><th class="r">Cost / acre</th><th>Details</th></tr>'+keys.map(function(k){var x=costs[k],p=x.landId&&window.pl?window.pl(x.landId):null;return Object.keys(x.by).map(function(src){return'<tr><td>'+esc(landName(x.landId))+'</td><td class="r">'+(p?num(p.acres).toFixed(2):"—")+'</td><td>'+esc(src)+'</td><td class="r">'+money(x.by[src])+'</td><td class="r">'+(p&&p.acres?money(x.by[src]/p.acres):"—")+'</td><td>'+x.items.filter(function(z){return z.source===src;}).map(function(z){return esc(z.description);}).join(", ")+'</td></tr>';}).join("");}).join("")+'</table></div><p class="ac-note">Legacy activity is shown separately and not duplicated. New stock issues are costed at weighted-average rate and allocated to the selected land. Returns reverse the allocation.</p>');
}
function assetLoanView(){
 var a=acc(),h=card("Add capital asset",'<div class="ac-fields">'+field("Asset name","fa_name","text","","Tractor, pump…")+field("Purchase date","fa_date","date",today())+selectField("Category","fa_category",'<option>Machinery</option><option>Vehicle</option><option>Irrigation equipment</option><option>Building</option><option>Other</option>')+field("Cost (Rs)","fa_cost","number","","0")+field("Residual value (Rs)","fa_residual","number",0,"0")+field("Useful life (years)","fa_life","number",5,"5")+field("Notes","fa_note","text","","Optional")+'</div>'+btn("Save asset","acAddAsset()",""));
 h+=card("Fixed asset register",'<div class="ac-table"><table><tr><th>Asset</th><th>Category</th><th>Date</th><th class="r">Cost</th><th class="r">Annual depreciation</th><th class="r">Net book value (estimated)</th></tr>'+a.assets.map(function(x){var dep=(num(x.cost)-num(x.residual))/Math.max(1,num(x.lifeYears)),months=Math.max(0,(new Date().getFullYear()-new Date(x.date).getFullYear())*12+(new Date().getMonth()-new Date(x.date).getMonth())),accDep=Math.min(num(x.cost)-num(x.residual),dep*months/12);return'<tr><td>'+esc(x.name)+'</td><td>'+esc(x.category)+'</td><td>'+esc(x.date)+'</td><td class="r">'+money(x.cost)+'</td><td class="r">'+money(dep)+'</td><td class="r">'+money(num(x.cost)-accDep)+'</td></tr>';}).join("")+'</table></div><p class="ac-note">Straight-line depreciation is estimated for reporting; it is not automatically posted to the journal.</p>');
 h+=card("Record a loan received",'<div class="ac-fields">'+field("Lender","l_lender","text","","Bank / person")+field("Date","l_date","date",today())+field("Principal received (Rs)","l_amount","number","","0")+field("Annual rate (%)","l_rate","number",0,"0")+field("Notes","l_note","text","","Terms")+'</div>'+btn("Save loan received","acAddLoan()",""));
 h+=card("Loan balances",'<div class="ac-table"><table><tr><th>Lender</th><th>Date</th><th class="r">Original</th><th class="r">Outstanding principal</th><th>Notes</th></tr>'+a.loans.map(function(x){return'<tr><td>'+esc(x.lender)+'</td><td>'+esc(x.date)+'</td><td class="r">'+money(x.amount)+'</td><td class="r">'+money(x.balance)+'</td><td>'+esc(x.note)+'</td></tr>';}).join("")+'</table></div>');
 return h;
}
function reportView(){
 var r=reports(),a=acc(),byLand=r.landRows;
 var cashIn=a.payments.filter(function(x){return x.type==="customer_receipt"||x.type==="loan_received";}).reduce(function(t,x){return t+x.amount;},0),cashOut=a.payments.filter(function(x){return x.type!=="customer_receipt"&&x.type!=="loan_received";}).reduce(function(t,x){return t+x.amount;},0);
 var h=card("Farm-wide performance (accrual basis)",'<div class="ac-grid">'+[['Sales revenue',r.sales],['Land / input allocations',r.consumed],['Direct expenses',r.direct],['Estimated depreciation',r.depreciation],['Operating result',r.profit],['Inventory asset value',r.inventory],['Cash position (known payments)',r.cash],['Receivables',r.receivables],['Payables',r.payables],['Loan principal outstanding',r.loans],['Capital assets at cost',r.capex],['Unvalued stock items',stockUnvaluedCount()]].map(function(x){return'<div class="ac-kpi"><small>'+x[0]+'</small><b>'+ (typeof x[1]==="number"?money(x[1]):x[1])+'</b></div>';}).join("")+'</div><p class="ac-note">This is a management report based on entered records. Opening cash, opening balances, stock valuation and depreciation assumptions must be complete before treating it as formal financial statements.</p>');
 h+=card("Profitability by land / crop",'<div class="ac-table"><table><tr><th>Land</th><th class="r">Area</th><th class="r">Cost</th><th class="r">Sales</th><th class="r">Net</th><th class="r">Cost / acre</th><th class="r">Net / acre</th></tr>'+byLand.map(function(x){return'<tr><td>'+esc(x.land)+'</td><td class="r">'+(x.area?x.area.toFixed(2):"—")+'</td><td class="r">'+money(x.cost)+'</td><td class="r">'+money(x.sales)+'</td><td class="r">'+money(x.net)+'</td><td class="r">'+(x.area?money(x.cost/x.area):"—")+'</td><td class="r">'+(x.area?money(x.net/x.area):"—")+'</td></tr>';}).join("")+'</table></div>');
 h+=card("Cash flow summary",'<div class="ac-grid"><div class="ac-kpi"><small>Customer receipts</small><b>'+money(cashIn)+'</b></div><div class="ac-kpi"><small>Cash paid / outflows</small><b>'+money(cashOut)+'</b></div><div class="ac-kpi"><small>Net recorded cash movement</small><b>'+money(cashIn-cashOut)+'</b></div><div class="ac-kpi"><small>Current recorded cash</small><b>'+money(r.cash)+'</b></div></div>');
 h+=card("Balance sheet snapshot",'<div class="ac-table"><table><tr><th>Assets</th><th class="r">Value</th><th>Liabilities / equity</th><th class="r">Value</th></tr><tr><td>Cash and bank (recorded)</td><td class="r">'+money(r.cash)+'</td><td>Supplier / expense payables</td><td class="r">'+money(r.payables)+'</td></tr><tr><td>Accounts receivable</td><td class="r">'+money(r.receivables)+'</td><td>Loans outstanding</td><td class="r">'+money(r.loans)+'</td></tr><tr><td>Inventory (valued only)</td><td class="r">'+money(r.inventory)+'</td><td>Owner equity / retained earnings (balancing)</td><td class="r">'+money(r.cash+r.receivables+r.inventory+r.capex-r.payables-r.loans)+'</td></tr><tr><td>Fixed assets (cost basis)</td><td class="r">'+money(r.capex)+'</td><td></td><td></td></tr></table></div><p class="ac-note">Simplified balance-sheet snapshot. It excludes unrecorded opening equity, unpaid legacy liabilities and full accumulated depreciation. Not a certified balance sheet.</p>');
 h+=card("Export",'<div class="ac-actions">'+btn("Excel workbook (multiple sheets)","exportWorkbook()","")+btn("Complete JSON backup","downloadFullJson()","")+'</div>');
 return h;
}
function stockUnvaluedCount(){return stockUnvalued();}
function overviewView(){
 var r=reports(),a=acc(),pDue=payables(),sDue=receivables();
 return '<div class="ac-grid">'+[['Farm operating result',money(r.profit)],['Sales recorded',money(r.sales)],['Allocated input costs',money(r.consumed)],['Direct farm expenses',money(r.direct)],['Inventory value',money(r.inventory)],['Supplier / expense due',money(pDue)],['Customer receivables',money(sDue)],['Cash position',money(r.cash)]].map(function(x){return'<div class="ac-kpi"><small>'+x[0]+'</small><b>'+x[1]+'</b></div>';}).join("")+'</div>'+
 card("Accounting workflow",'<div class="ac-subnav"><button onclick="acTab(\'purchases\')">1. Purchases & invoices</button><button onclick="acTab(\'payments\')">2. Payments</button><button onclick="acTab(\'stock\')">3. Stock & issue</button><button onclick="acTab(\'expenses\')">4. Expenses</button><button onclick="acTab(\'sales\')">5. Sales & receipts</button><button onclick="acTab(\'landcosts\')">6. Land costs</button><button onclick="acTab(\'reports\')">7. Reports</button></div><p class="ac-note">Record each supplier invoice once. Pay it through Payments. Inventory becomes a land cost only when issued to a crop area. Returns reverse the allocated cost. Sales and customer receipts are separate records.</p>')+
 card("Financial position",'<div class="ac-grid"><div class="ac-kpi"><small>Supplier balances</small><b>'+money(pDue)+'</b></div><div class="ac-kpi"><small>Customer balances</small><b>'+money(sDue)+'</b></div><div class="ac-kpi"><small>Unvalued legacy stock items</small><b>'+stockUnvalued()+'</b></div><div class="ac-kpi"><small>Audit trail events</small><b>'+a.audit.length+'</b></div></div>');
}
function auditView(){
 var a=acc();
 return card("Audit trail",'<div class="ac-table"><table><tr><th>Time</th><th>Action</th><th>Record type</th><th>Reference</th><th>Details</th></tr>'+a.audit.slice().reverse().map(function(x){return'<tr><td>'+esc(x.at)+'</td><td>'+esc(x.action)+'</td><td>'+esc(x.kind)+'</td><td>'+esc(x.ref)+'</td><td>'+esc(x.detail)+'</td></tr>';}).join("")+'</table></div><p class="ac-note">Audit entries are append-only through this interface. Voided records remain visible in their source register.</p>');
}
function backupView(){
 return card("Automatic device backups",'<p class="ac-note">Daily snapshots are saved inside this device browser storage and retained for '+KEEP_BACKUPS+' days. A website cannot silently create a normal Android folder or force a download at midnight while Chrome is closed. When the app is open, it schedules a daily snapshot; if closed, it catches up the next time it opens. This protects the app data in IndexedDB but is not a replacement for exporting a JSON file to Downloads or Drive.</p><div class="ac-kpi"><small>Backup status</small><b>'+esc(lastBackupStatus)+'</b></div><div class="ac-actions" style="margin-top:10px">'+btn("Create backup now","createBackupNow()","")+btn("Download complete JSON","downloadFullJson()","")+btn("Export backup history","downloadBackupArchive()","")+btn("Save to selected folder","exportBackupsToFolder()","")+'</div><label>Restore JSON file (replaces local farm data)</label><input type="file" accept=".json,application/json" onchange="restoreFullJson(this.files[0])"><p class="ac-note">Restore first saves a safety snapshot of the current device data. Cloud sync will reconcile through the existing versioned account sync after you are online.</p>');
}
function render(){
 ensureStyles();var a=acc(),tabs=[["overview","Overview"],["register","Farm Register"],["purchases","Purchases"],["payments","Payments"],["stock","Stock"],["expenses","Expenses"],["sales","Sales"],["landcosts","Land costs"],["people","Contacts"],["assets","Assets & loans"],["reports","Reports"],["audit","Audit"],["backup","Backups"]];
 var view={overview:overviewView,register:registerView,purchases:purchaseView,payments:paymentsView,stock:stockView,expenses:expenseView,sales:salesView,landcosts:landCostView,people:function(){return suppliersView()+customersView();},assets:assetLoanView,reports:reportView,audit:auditView,backup:backupView};
 var h=tableCSS()+'<div class="section-head"><div><h1>Farm accounting</h1><p>Connected farm finances, stock, suppliers, payments and land costs</p></div><span class="ac-pill">'+(readonly()?"Read-only demo":"Offline-ready · sync on connection")+'</span></div>';
 h+='<div class="ac-tabs">'+tabs.map(function(x){return'<button class="'+(activeTab===x[0]?"on":"")+'" onclick="acTab(\''+x[0]+'\')">'+x[1]+'</button>';}).join("")+'</div><div class="ac-wrap">'+(readonly()?'<div class="ac-card"><b>Demo is read-only.</b><p class="ac-note">Sign in to create or edit private farm accounting records.</p></div>':"")+(view[activeTab]?view[activeTab]():"")+'</div>';
 var app=document.getElementById("app");if(app)app.innerHTML=(window.appHeader?window.appHeader():"")+h;
 if(activeTab==="payments"&&window.acPaymentTypeChanged)window.acPaymentTypeChanged();
 if(readonly())document.querySelectorAll("#app input,#app select,#app textarea,#app button").forEach(function(x){if(!x.closest("#nav"))x.disabled=true;});
}
function ensureStyles(){if(!document.getElementById("agriAccountingCSS")){var d=document.createElement("div");d.innerHTML=tableCSS();document.head.appendChild(d.firstChild);}}
window.acTab=function(t){activeTab=t;render();window.scrollTo(0,0);};
function openFinance(){window.T="finance";render();window.scrollTo(0,0);}
window.openFarmAccounting=openFinance;
window.draw=function(){
 if(window.T==="finance"){if(window.nav)window.nav();document.body.className="wide";render();return;}
 if(window.T==="log"){if(window.nav)window.nav();document.body.className="wide";activeTab="register";render();return;}
 if(priorDraw)priorDraw();
 if((S().plots||[]).length||(S().entries||[]).length||(S().general||[]).length)queueBackup();
};
window.logv=function(){activeTab="register";return registerView();};
window.finance=function(){return overviewView();};
var oldNav=window.nav;
window.nav=function(){if(oldNav)oldNav();};
var oldMore=window.morev;
window.morev=function(){
 var h=oldMore?oldMore():"",tile='<button class="more-tile" onclick="openFarmAccounting()"><span class="tile-icon">₨</span><b>Farm accounting</b><small>Purchases, payments, stock, sales and reports</small></button>';
 var i=h.lastIndexOf("</div>");return i<0?h+tile:h.slice(0,i)+tile+h.slice(i);
};
window.addEventListener("beforeunload",function(){try{saveSnapshot("close");}catch(e){}});
window.addEventListener("online",function(){queueBackup();});
document.addEventListener("visibilitychange",function(){if(!document.hidden){dailyBackupCheck();}});
function openDB(){return new Promise(function(resolve,reject){if(!indexedDB)return reject(new Error("IndexedDB unavailable"));var q=indexedDB.open(DB,1);q.onupgradeneeded=function(){if(!q.result.objectStoreNames.contains(STORE))q.result.createObjectStore(STORE,{keyPath:"day"});};q.onsuccess=function(){resolve(q.result);};q.onerror=function(){reject(q.error);};});}
async function listSnapshots(){var db=await openDB();return new Promise(function(resolve,reject){var q=db.transaction(STORE,"readonly").objectStore(STORE).getAll();q.onsuccess=function(){db.close();resolve(q.result||[]);};q.onerror=function(){db.close();reject(q.error);};});}
async function saveSnapshot(reason){
 if(backupBusy)return;backupBusy=true;
 try{
  var snap=JSON.parse(JSON.stringify(S())),day=today(),record={day:day,createdAt:new Date().toISOString(),reason:reason||"daily",data:snap},db=await openDB();
  await new Promise(function(resolve,reject){var tx=db.transaction(STORE,"readwrite");tx.objectStore(STORE).put(record);tx.oncomplete=resolve;tx.onerror=function(){reject(tx.error);};});db.close();
  var all=await listSnapshots();all.sort(function(x,y){return x.day.localeCompare(y.day);});
  while(all.length>KEEP_BACKUPS){var old=all.shift(),db2=await openDB();await new Promise(function(resolve,reject){var tx=db2.transaction(STORE,"readwrite");tx.objectStore(STORE).delete(old.day);tx.oncomplete=resolve;tx.onerror=function(){reject(tx.error);};});db2.close();}
  localStorage.setItem("agri_backup_last_day",day);lastBackupStatus="Saved "+day+" · "+reason;
 }catch(e){lastBackupStatus="Backup error: "+(e.message||e);console.warn("Farm backup failed",e);}
 finally{backupBusy=false;}
}
function queueBackup(){if(backupTimer)clearTimeout(backupTimer);backupTimer=setTimeout(function(){saveSnapshot("after-save");},2200);}
async function dailyBackupCheck(){
 try{
  var all=await listSnapshots(),have={};all.forEach(function(x){have[x.day]=true;});
  var now=today(),last=localStorage.getItem("agri_backup_last_day")||"";
  if(!have[now])await saveSnapshot(last&&last<now?"catch-up-on-open":"daily");
  localStorage.setItem("agri_backup_last_day",now);
  var p=new Date();p.setHours(24,0,5,0);setTimeout(function(){dailyBackupCheck();},Math.max(10000,p.getTime()-Date.now()));
 }catch(e){lastBackupStatus="Backup storage unavailable";}
}
window.createBackupNow=function(){saveSnapshot("manual").then(function(){alert(lastBackupStatus);render();});};
function download(name,obj){var b=new Blob([JSON.stringify(obj,null,2)],{type:"application/json"}),u=URL.createObjectURL(b),a=document.createElement("a");a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(u);},20000);}
window.downloadFullJson=function(){download("Agri-Land-Full-Backup-"+today()+".json",{app:"Agri-Land Management",format:"agri-land-v2",exportedAt:new Date().toISOString(),data:S()});};
window.downloadBackupArchive=async function(){var all=await listSnapshots();download("Agri-Land-Daily-Backup-Archive-"+today()+".json",{app:"Agri-Land Management",format:"agri-backup-archive-v1",snapshots:all});};
window.exportBackupsToFolder=async function(){
 if(!window.showDirectoryPicker){alert("This browser does not support direct folder access. Use Download complete JSON or Export backup history and save it to Downloads.");return;}
 try{
  var dir=await window.showDirectoryPicker({mode:"readwrite"}),all=await listSnapshots();
  for(var i=0;i<all.length;i++){
   var handle=await dir.getFileHandle("Agri-Land-Backup-"+all[i].day+".json",{create:true}),w=await handle.createWritable();
   await w.write(JSON.stringify({app:"Agri-Land Management",format:"agri-land-v2",exportedAt:all[i].createdAt,data:all[i].data},null,2));await w.close();
  }
  alert("Exported "+all.length+" daily JSON backup(s) to the selected folder.");
 }catch(e){if(e.name!=="AbortError")alert("Folder export failed: "+(e.message||e));}
};
window.restoreFullJson=function(file){
 if(!file)return;var r=new FileReader();r.onload=function(){try{var o=JSON.parse(r.result),data=o.data||o;if(!data||!Array.isArray(data.plots)||!Array.isArray(data.entries))throw new Error("Invalid farm JSON");
 if(!confirm("Restore this JSON over the current device farm data? A safety snapshot will be created first."))return;
 saveSnapshot("pre-restore").then(function(){window.S=data;if(window.save)window.save();alert("Device data restored. When online, existing cloud sync will reconcile the data.");window.draw();});
 }catch(e){alert("Restore failed: "+e.message);}};r.readAsText(file);
};
function csvCell(v){return '"'+String(v==null?"":v).replace(/"/g,'""')+'"';}
function xmlCell(v){var n=typeof v==="number"&&isFinite(v);return'<Cell><Data ss:Type="'+(n?"Number":"String")+'">'+String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;")+'</Data></Cell>';}
function workbookSheet(name,headers,rows){var safeName=String(name).replace(/&/g,"&amp;").replace(/"/g,"&quot;");return'<Worksheet ss:Name="'+safeName+'"><Table><Row>'+headers.map(xmlCell).join("")+'</Row>'+rows.map(function(r){return'<Row>'+r.map(xmlCell).join("")+'</Row>';}).join("")+'</Table></Worksheet>'; }
window.agriAccountingSheets=function(){
 var a=acc(),reg=rowsRegister(),r=reports(),out=[];
 function add(name,headers,rows){out.push([name,[headers].concat(rows||[])]);}
 add("Farm Register",["ID","Date","Land","Season","Category","Description","Supplier/person","Quantity","Unit","Rate","Total","Paid","Due","Additional details","Source"],reg.map(function(x){return[x.id,x.date,x.land,x.season,x.category,x.description,x.person,x.qty,x.unit,num(x.rate),x.total,x.paid,x.due,x.details||"",x.source];}));
 add("Purchases",["ID","Date","Invoice","Supplier","Item","Qty","Unit","Rate","Line total","Invoice total","Paid","Due","Status"],a.purchases.flatMap(function(p){return a.purchaseLines.filter(function(x){return x.purchaseId===p.id;}).map(function(l){return[p.id,p.date,p.invoice,p.supplierName,l.item,l.qty,l.unit,l.rate,l.total,p.total,p.paid,purchaseDue(p),p.status];});}));
 add("Payments",["ID","Date","Type","Party","Amount","Method","Account","Reference","Notes"],a.payments.map(function(x){return[x.id,x.date,x.type,x.partyName,x.amount,x.method,x.account,x.refType+" #"+x.refId,x.note];}));
 add("Stock Valuation",["Item","Category","Quantity","Unit","Average unit cost","Value"],allStock().map(function(x){return[x.name,x.category,num(x.qty),x.unit,x.avgCost==null?"":num(x.avgCost),x.avgCost==null?"":num(x.qty)*num(x.avgCost)];}));
 add("Accounting Stock Moves",["ID","Date","Item","Movement","Land","Qty","Unit","Unit cost","Value","Reference","Notes"],a.stockMovements.map(function(x){return[x.id,x.date,x.item,x.kind,landName(x.landId),x.qty,x.unit,x.unitCost,x.cost,x.refId,x.note];}));
 add("Land Costs",["Land","Area acres","Cost","Sales","Net","Cost per acre"],r.landRows.map(function(x){return[x.land,x.area,x.cost,x.sales,x.net,x.area?x.cost/x.area:""];}));
 add("Sales",["ID","Date","Invoice","Produce","Land","Customer","Qty","Unit","Rate","Total","Received","Due"],a.sales.map(function(x){return[x.id,x.date,x.invoice,x.description,landName(x.landId),x.customerName,x.qty,x.unit,x.rate,x.total,x.received,saleDue(x)];}));
 add("Expenses",["ID","Date","Category","Description","Land","Total","Paid","Due","Notes"],a.expenses.map(function(x){return[x.id,x.date,x.category,x.description,landName(x.landId),x.total,x.paid,num(x.total)-num(x.paid),x.note];}));
 add("Assets & Loans",["Type","Name / lender","Date","Original amount","Balance / residual","Life years"],a.assets.map(function(x){return["Asset",x.name,x.date,x.cost,x.residual,x.lifeYears];}).concat(a.loans.map(function(x){return["Loan",x.lender,x.date,x.amount,x.balance,""];})));
 add("Suppliers",["ID","Supplier","Phone","Address","Opening balance","Invoices","Purchased","Paid","Outstanding"],a.suppliers.map(function(p){var inv=a.purchases.filter(function(x){return x.supplierId===p.id&&x.status!=="void";}),total=inv.reduce(function(t,x){return t+x.total;},0),paid=inv.reduce(function(t,x){return t+x.paid;},0);return[p.id,p.name,p.phone,p.address,p.openingBalance,inv.length,total,paid,total-paid+num(p.openingBalance)];}));
 add("Customers",["ID","Customer","Phone","Address","Opening balance","Sales","Received","Outstanding"],a.customers.map(function(p){var inv=a.sales.filter(function(x){return x.customerId===p.id&&x.status!=="void";}),total=inv.reduce(function(t,x){return t+x.total;},0),paid=inv.reduce(function(t,x){return t+x.received;},0);return[p.id,p.name,p.phone,p.address,p.openingBalance,total,paid,total-paid+num(p.openingBalance)];}));
 add("Cash Bank Book",["ID","Date","Type","Party","Amount","Method","Account","Reference","Notes"],a.payments.map(function(x){return[x.id,x.date,x.type,x.partyName,x.amount,x.method,x.account,x.refType+" #"+x.refId,x.note];}));
 add("Journal",["ID","Date","Source","Reference","Debit","Credit","Amount","Land"],a.journal.map(function(x){return[x.id,x.date,x.source,x.ref,x.debit,x.credit,x.amount,landName(x.land)];}));
 add("Land Allocations",["ID","Date","Source","Reference","Land","Quantity","Unit","Amount","Percent","Description"],a.allocations.map(function(x){return[x.id,x.date,x.source,x.refId,landName(x.landId),x.qty,x.unit,x.amount,x.percent,x.description];}));
 add("Labour Machinery",["Date","Land","Category","Description","Quantity","Unit","Rate","Amount","Additional details"],reg.filter(function(x){return /labour|tractor|machinery|diesel|repair|irrigation/i.test(x.category+" "+x.description);}).map(function(x){return[x.date,x.land,x.category,x.description,x.qty,x.unit,x.rate,x.total,x.details||""];}));
 add("Harvest Sales",["Date","Land","Season","Category","Description","Quantity","Unit","Amount","Party"],reg.filter(function(x){return /harvest|sale|output|yield/i.test(x.category+" "+x.description);}).map(function(x){return[x.date,x.land,x.season,x.category,x.description,x.qty,x.unit,x.total,x.person];}));
 add("Audit Trail",["ID","Time","Action","Record type","Reference","Details"],a.audit.map(function(x){return[x.id,x.at,x.action,x.kind,x.ref,x.detail];}));
 return out;
};
window.exportWorkbook=function(){
 if(window.dlSheets&&window.LV){window.dlSheets(window.LV(),"Farm_all_lands");return;}
 alert("The unified XLSX exporter is unavailable. Reload the app after updating all upgrade files.");
};

var oldCalc=window.calc;
if(oldCalc)window.calc=function(p){
 var c=oldCalc(p),a=acc(),pid=Number(p&&p.id),newAlloc=a.allocations.filter(function(x){return Number(x.landId)===pid;}).reduce(function(t,x){return t+num(x.amount);},0);
 var directUnallocated=a.expenses.filter(function(x){return x.status!=="void"&&Number(x.landId)===pid&&(!x.allocations||!x.allocations.length);}).reduce(function(t,x){return t+num(x.total);},0);
 var newSales=a.sales.filter(function(x){return x.status!=="void"&&Number(x.landId)===pid;}).reduce(function(t,x){return t+num(x.total);},0);
 c.cost+=newAlloc+directUnallocated;c.by["Integrated accounting"]=(c.by["Integrated accounting"]||0)+newAlloc+directUnallocated;
 c.sale+=newSales;
 return c;
};

function rememberAccount(){
 try{
  if(window.SB&&window.SB.auth){
   window.SB.auth.getSession().then(function(r){var u=r&&r.data&&r.data.session&&r.data.session.user;if(u&&u.id){localStorage.setItem("farm_last_user_id",u.id);localStorage.setItem("farm_last_user_email",u.email||"");}});
   window.SB.auth.onAuthStateChange(function(event,session){
    if(session&&session.user){localStorage.setItem("farm_last_user_id",session.user.id);localStorage.setItem("farm_last_user_email",session.user.email||"");}
    else if(event==="SIGNED_OUT"){localStorage.removeItem("farm_last_user_id");localStorage.removeItem("farm_last_user_email");}
   });
  }else if(window.__AGRI_OFFLINE_USER__&&window.__AGRI_OFFLINE_USER__.id){
   localStorage.setItem("farm_last_user_id",window.__AGRI_OFFLINE_USER__.id);
   localStorage.setItem("farm_last_user_email",window.__AGRI_OFFLINE_USER__.email||"");
  }
 }catch(e){}
}

/* Public demo privacy boundary: visitors get farm/crop/map context, never private
   finance, contacts, stock, supplier balances or audit history. */
function publicDemoCopy(source){
 var d=JSON.parse(JSON.stringify(source||{}));
 ["general","pays","stock","stockMoves","accounting","tasks","tdone"].forEach(function(k){delete d[k];});
 if(Array.isArray(d.entries))d.entries=d.entries.map(function(e){
  var x=Object.assign({},e);["amt","pd","r","ven","note","accountingRef"].forEach(function(k){delete x[k];});return x;
 });
 return d;
}
if(window.SB&&window.SB.from){
 try{
  var priorFarmFrom=window.SB.from.bind(window.SB);
  window.SB.from=function(table){
   var q=priorFarmFrom(table);if(table!=="farm_demo")return q;
   return new Proxy(q,{get:function(t,p){
    if(p==="upsert")return function(payload,options){
     var copy=Array.isArray(payload)?payload.map(function(x){return Object.assign({},x);}):Object.assign({},payload||{});
     (Array.isArray(copy)?copy:[copy]).forEach(function(row){if(row&&row.data)row.data=publicDemoCopy(row.data);});
     return t.upsert(copy,options);
    };
    var value=t[p];return typeof value==="function"?value.bind(t):value;
   }});
  };
 }catch(e){console.warn("Could not install public-demo privacy filter",e);}
}
window.publishLatestFarmDemo=async function(){
 var ownerId=window.SBUSER&&window.SBUSER.id;
 if(!ownerId||!window.SB){alert("Sign in with the farm-owner account and reconnect to the cloud.");return;}
 if(!confirm("Publish a read-only farm showcase? Financial values, suppliers, stock and private ledgers will be excluded."))return;
 try{
  var c=await window.SB.from("farm_data").select("data").eq("user_id",ownerId).maybeSingle();
  if(c.error)throw c.error;if(!c.data||!c.data.data)throw new Error("No saved cloud farm data. Wait for sync to finish.");
  var safe=publicDemoCopy(c.data.data);
  var r=await window.SB.from("farm_demo").upsert({id:true,owner_id:ownerId,data:safe,is_public:true,updated_at:new Date().toISOString()},{onConflict:"id"});
  if(r.error)throw r.error;
  alert("Public demo snapshot updated. Private financial and stock records were excluded.");
 }catch(e){alert("Publish failed: "+(e.message||e));}
};

function initialize(){
 try{
  acc();rememberAccount();
  if(window.navigator&&navigator.storage&&navigator.storage.persist)navigator.storage.persist().then(function(ok){if(!ok)lastBackupStatus="Browser storage persistence not granted";});
  dailyBackupCheck();
  setTimeout(function(){if((S().plots||[]).length||(S().entries||[]).length||(S().general||[]).length)saveSnapshot("startup");},6500);
 }catch(e){console.warn(e);}
}
initialize();
console.info("Agri-Land Accounting v2 loaded.");
})();