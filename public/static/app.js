"use strict";
const L=ExpenseLedger;
const icons={
 target:'<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
 user:'<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',logout:'<path d="M10 17l5-5-5-5m5 5H3m9-9h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4"/>',
 wallet:'<path d="M4 6.5h14a2 2 0 0 1 2 2v11H4a2 2 0 0 1-2-2v-12a2 2 0 0 1 2-2h12v3"/><path d="M20 13h-5a2 2 0 0 0 0 4h5"/><path d="M15 15h.01"/>',
 home:'<path d="m3 10 9-8 9 8v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',
 income:'<path d="M12 3v17m-6-6 6 6 6-6"/>', outgoing:'<path d="M6 18 18 6M6 6h12v12"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
 receipt:'<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/>',
 bank:'<path d="m3 9 9-6 9 6H3zm1 11h16M3 17h18M6 10v7m6-7v7m6-7v7"/>',
 activity:'<path d="M3 4h18v16H3zM3 9h18M3 14h18M9 4v16m6-16v16"/>',
 sliders:'<path d="M4 7h16M4 17h16"/><circle cx="9" cy="7" r="3" fill="currentColor"/><circle cx="15" cy="17" r="3" fill="currentColor"/>',
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
 left:'<path d="m15 18-6-6 6-6"/>',right:'<path d="m9 18 6-6-6-6"/>',plus:'<path d="M12 5v14M5 12h14"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',dots:'<circle cx="5" cy="12" r="1" fill="currentColor"/><circle cx="12" cy="12" r="1" fill="currentColor"/><circle cx="19" cy="12" r="1" fill="currentColor"/>',
 cash:'<rect x="2" y="5" width="20" height="14" rx="3"/><circle cx="12" cy="12" r="3"/><path d="M5 12h.01M19 12h.01"/>',
 phone:'<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M11 18h2"/>',briefcase:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2"/>',
 check:'<path d="m5 12 4 4 10-10"/>',sandwich:'<path d="m4 12 8-8 8 8H4zm0 3h16l-1 4H5z"/>',utensils:'<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M18 3c-3 2-4 5-4 10h4m0-10v18"/>',bowl:'<path d="M3 12h18a9 9 0 0 1-18 0zm5 9h8M8 8c-2-2 2-3 0-5m4 5c-2-2 2-3 0-5m4 5c-2-2 2-3 0-5"/>',coffee:'<path d="M4 8h13v7a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5zm13 1h2a3 3 0 0 1 0 6h-2M3 22h16M8 2v3m5-3v3"/>',
 bus:'<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 12h16M7 19v2m10-2v2M7 15h.01M17 15h.01M8 6h8"/>',
 tag:'<path d="M3 3h8l10 10-8 8L3 11z"/><circle cx="7.5" cy="7.5" r="1.2"/>',
 edit:'<path d="m4 16-1 5 5-1L21 7l-4-4L4 16zm10-9 4 4"/>',
 trash:'<path d="M3 6h18M8 6V3h8v3m3 0-1 15H6L5 6m5 4v7m4-7v7"/>',
 transfer:'<path d="M3 7h17m-5-5 5 5-5 5M21 17H4m5-5-5 5 5 5"/>',undo:'<path d="M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2"/>',copy:'<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h3"/>'
};
function icon(name){return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[name]||icons.tag)+'</svg>'}
const esc=x=>String(x??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const money=n=> (n<0?"−":"")+"৳ "+(Math.abs(n)/100).toLocaleString("en-BD",{minimumFractionDigits:0,maximumFractionDigits:2});
const plain=n=> (n/100).toFixed(2).replace(/\.00$/,"");
function today(){return new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Dhaka",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date()).replace(/\//g,"-");}
function monthLabel(m){return new Date(m+"-15T12:00:00").toLocaleDateString("en-GB",{month:"long",year:"numeric"})}
function dateLabel(d){return d?new Date(d+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"}):""}
function shiftMonth(m,n){let [y,mo]=m.split("-").map(Number);const d=new Date(Date.UTC(y,mo-1+n,1));return d.toISOString().slice(0,7)}
function dateInputDefault(){return month===L.monthOf(today())?today():month+"-01"}
const $=id=>document.getElementById(id);
let state=L.initial(),month=L.monthOf(today()),historyPeriod="month",historyAnchor=today(),selectedDay="",historyKind="all",activeView="dashboard",storageFailed=false;
let revision=0,csrf="",ready=false,saving=false,refreshing=false;
const authenticatedUsername=document.querySelector(".user-profile strong")?.textContent;
function connectionError(message){storageFailed=!!message;$("storage-warning").textContent=message||"";$("storage-warning").hidden=!storageFailed;}
function expired(){window.location.replace("/login")}
async function refreshState(force=false){
 if(refreshing||(!force&&(saving||$("dialog").open)))return false;
 refreshing=true;
 try{
  const response=await fetch("/api/state",{credentials:"same-origin",cache:"no-store"});
  if(response.status===401){expired();return false;}
  if(!response.ok)throw Error("Server unavailable");
  const data=await response.json();
  if(data.username!==authenticatedUsername){window.location.reload();return false;}
  if(saving&&!force)return false;
  if(!ready||data.revision>revision){state=data.state;revision=data.revision;ready=true;$("loading").hidden=true;render();}
  csrf=data.csrf;connectionError("");return true;
 }catch(e){connectionError("Unable to connect to the server. Your records have not been changed. Reconnect or refresh to retry.");return false}
 finally{refreshing=false;}
}
async function persist(next,message,endpoint="/api/state",method="PUT"){
 if(!ready||saving)return false;
 saving=true;
 const submit=$("dialog-content").querySelector('button[type="submit"]');
 if(submit)submit.disabled=true;
 try{
  const response=await fetch(endpoint,{method,credentials:"same-origin",headers:{"Content-Type":"application/json","X-Expense-Request":"1","X-CSRF-Token":csrf},body:JSON.stringify({state:next,revision,budgetSchema:1})});
  if(response.status===401){expired();return false}
  const data=await response.json();
  if(response.status===409){
   closeDialog();
   await refreshState(true);
   toast(data.error||"Records changed on another device. Review the latest data and retry.");
   return false;
  }
  if(!response.ok){showError(data.error||"The record could not be saved.");return false}
  state=data.state;revision=data.revision;connectionError("");render();closeDialog();if(message)toast(message);return true;
 }catch(e){connectionError("Unable to confirm the save. Reconnect and refresh before retrying.");showError("Unable to save right now. Your changes were not confirmed.");return false}
 finally{saving=false;if(submit?.isConnected)submit.disabled=false;}
}
async function change(fn,message){if(!ready||saving)return false;const next=JSON.parse(JSON.stringify(state));fn(next);const err=L.validate(next);if(err){showError(err);return false;}return await persist(next,message);}
let toastTimer;function toast(message){$("toast").textContent=message;$("toast").classList.add("show");clearTimeout(toastTimer);toastTimer=setTimeout(()=>$("toast").classList.remove("show"),3200)}
const act=(name,options={})=>'data-action="'+esc(name)+'"'+Object.entries(options).map(([k,v])=>' data-'+esc(k)+'="'+esc(v)+'"').join("");
const button=(label,action,options={},style="secondary small",ic="plus")=>'<button type="button" class="button '+style+'" '+act(action,options)+'>'+ (ic?icon(ic):"")+esc(label)+'</button>';
const menu=(kind,id)=>'<button type="button" class="icon-button" aria-label="More options" '+act("menu",{kind,id})+'>'+icon("dots")+'</button>';
const header=(title,ic,actions="",color="")=>'<div class="panel-header"><div class="panel-title"><span class="panel-icon '+color+'">'+icon(ic)+'</span><h2>'+esc(title)+'</h2></div><div class="panel-actions">'+actions+'</div></div>';
const getAccount=id=>state.accounts.find(a=>a.id===id);
const getCat=id=>state.categories.find(c=>c.id===id);
const getTx=id=>state.transactions.find(t=>t.id===id);
const getBill=id=>state.bills.find(b=>b.id===id);
const getBudget=id=>(state.budgets||[]).find(b=>b.id===id);
const paymentFor=id=>state.transactions.find(t=>t.kind==="bill"&&t.billId===id);
const views={
 dashboard:["Dashboard","Your finances at a glance","Monthly overview"],
 daily:["Expenses","Review, filter and manage your spending",""],
 budgets:["Budgets","Plan spending and track how much is left","Budgets for"],
 income:["Income","Manage your salary and additional income","Income for"],
 fixed:["Fixed expenses","Track reserved money and paid bills","Fixed expenses for"],
 accounts:["Accounts","View and manage where your money is kept","Balances for"],
 activity:["Spending heatmap","See your spending activity day by day","Spending activity for"]
};
function showView(view,scroll=true){
 if(!views[view])view="dashboard";
 activeView=view;
 document.querySelectorAll(".page-view[data-view]").forEach(el=>el.hidden=el.dataset.view!==view);
 document.querySelectorAll(".nav-link[data-nav]").forEach(el=>{el.classList.toggle("active",el.dataset.nav===view);if(el.dataset.nav===view)el.setAttribute("aria-current","page");else el.removeAttribute("aria-current")});
 $("page-title").textContent=views[view][0];$("page-subtitle").textContent=views[view][1];$("context-label").textContent=views[view][2];$("page-context").hidden=view==="daily";document.querySelector(".header-actions [data-action=export-csv]").hidden=view==="daily";
 if(scroll)window.scrollTo({top:0,behavior:"instant"});
}
function historyRange(){return L.periodRange(historyPeriod,historyPeriod==="month"?month+"-01":historyAnchor)}
function rangeText(r){return historyPeriod==="month"?monthLabel(month):historyPeriod==="day"?new Date(r.start+"T12:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"long",year:"numeric"}):dateLabel(r.start)+" – "+new Date(r.end+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}
function setHistoryDate(value){if(!L.validDate(value)||value>today())return;historyAnchor=value;month=L.monthOf(value);selectedDay=historyPeriod==="day"?value:"";render()}
function render(){
 const st=L.stats(state,month);$("month-input").value=month;
 document.querySelector('[data-action="next-month"]').disabled=month>=L.monthOf(today());
 $("summary").innerHTML='<div class="metric primary-metric '+(st.available<0?"negative":"")+'"><div class="watermark">'+icon("wallet")+'</div><div class="label">Available to spend</div><div class="value">'+money(st.available)+'</div><div class="meta">After reserving unpaid fixed expenses</div></div>'+
 metric("Total income",st.income,"income","Salary + extra income")+metric("Fixed expenses",st.fixed,"outgoing",money(st.reserved)+" reserved","expense")+metric("Actual balance",st.actual,"wallet",month===L.monthOf(today())?"Cash + Bank + MFS":"As of month end");
 renderOverview(st);renderIncome(st);renderFixed(st);renderBudgets();renderAccounts(st);renderDaily(st);renderHeatmap(st);renderHistory(st);showView(activeView,false);
 $("storage-warning").hidden=!storageFailed;
}
function metric(label,amount,ic,meta,cls=""){return '<div class="metric"><div class="metric-icon '+cls+'">'+icon(ic)+'</div><div class="label">'+esc(label)+'</div><div class="value">'+money(amount)+'</div><div class="meta">'+esc(meta)+'</div></div>'}
function overviewRow(label,sub,amount,ic,cls=""){return '<div class="overview-row"><div class="left"><span class="overview-icon '+cls+'">'+icon(ic)+'</span><div class="label-wrap"><strong>'+esc(label)+'</strong><small>'+esc(sub)+'</small></div></div><span class="overview-amount">'+money(amount)+'</span></div>'}
function renderOverview(st){
 const cash=state.accounts.filter(a=>a.type==="Cash").reduce((n,a)=>n+(st.balances[a.id]||0),0);
 const bank=state.accounts.filter(a=>a.type==="Bank"),mfs=state.accounts.filter(a=>a.type==="MFS");
 const sum=a=>a.reduce((n,x)=>n+(st.balances[x.id]||0),0);
 $("cashflow-overview").innerHTML=header("Monthly cash flow","income",button("Manage income","navigate",{view:"income"},"tertiary",null))+
 '<div class="overview-list">'+overviewRow("Salary","Main income",st.salary,"briefcase")+overviewRow("Additional income","Other sources",st.extra,"income")+overviewRow("Fixed expenses","Paid "+money(st.billPaid)+" · Reserved "+money(st.reserved),st.fixed,"calendar","red")+overviewRow("Daily expenses","Recorded spending",st.daily,"receipt","red")+'</div><div class="overview-total"><span>Income this month</span><strong class="positive">'+money(st.income)+'</strong></div><div class="panel-actions" style="margin-top:16px">'+button("Add income","add-income",{},"secondary small")+button("Manage bills","navigate",{view:"fixed"},"secondary small",null)+'</div>';
 $("wallet-overview").innerHTML=header("Account balances","wallet",button("Manage accounts","navigate",{view:"accounts"},"tertiary",null))+
 '<div class="overview-list">'+overviewRow("Cash","Cash in hand",cash,"cash")+overviewRow("Bank accounts",bank.length+" "+(bank.length===1?"account":"accounts"),sum(bank),"bank","blue")+overviewRow("Mobile financial services",mfs.length+" "+(mfs.length===1?"account":"accounts"),sum(mfs),"phone","blue")+'</div><div class="overview-total"><span>Total balance</span><strong>'+money(st.actual)+'</strong></div><div class="panel-actions" style="margin-top:16px">'+button("Add account","add-account",{},"secondary small")+button("Record transfer","transfer",{},"secondary small","transfer")+'</div>';
 const spent=st.daily+st.billPaid,expenseCount=st.tx.filter(t=>t.kind==="expense"||t.kind==="bill").length;
 $("spending-overview").innerHTML=header("Spending activity","activity",button("View heatmap","navigate",{view:"activity"},"secondary small",null)+button("Expense history","navigate",{view:"daily"},"secondary small",null))+
 '<div class="spending-overview-grid"><div class="spending-highlight"><div class="label">Total spent this month</div><div class="big">'+money(spent)+'</div><small>'+expenseCount+' recorded '+(expenseCount===1?"expense":"expenses")+'</small></div><div class="quick-spend">'+
 [["Daily expenses",st.daily],["Paid fixed expenses",st.billPaid]].map(([label,n])=>'<div class="quick-spend-row"><span>'+label+'</span><div class="bar"><span style="width:'+(spent?n/spent*100:0)+'%"></span></div><strong>'+money(n)+'</strong></div>').join("")+'</div></div>';
}
function renderIncome(st){
 const salary=st.tx.find(t=>t.kind==="salary"), extra=st.tx.filter(t=>t.kind==="extra").sort((a,b)=>b.date.localeCompare(a.date));
 let html=header("Income sources","income",button("Add income","add-income"));
 html+='<div class="entry salary-row"><div class="entry-icon">'+icon("briefcase")+'</div><div class="entry-main"><strong>Salary</strong><small>'+ (salary?esc(getAccount(salary.accountId)?.name)+" · "+dateLabel(salary.date):"Main income")+'</small></div><span class="amount">'+money(salary?.amount||0)+'</span>'+ (salary?menu("transaction",salary.id):button("Set salary","set-salary",{},"secondary small",null))+'</div>';
 for(const t of extra)html+='<div class="entry"><div class="entry-icon">'+icon("income")+'</div><div class="entry-main"><strong>'+esc(t.name)+'</strong><small>'+esc(getAccount(t.accountId)?.name)+" · "+dateLabel(t.date)+'</small></div><span class="amount positive">+'+money(t.amount)+'</span>'+menu("transaction",t.id)+'</div>';
 if(!extra.length)html+='<p class="section-caption" style="margin-top:11px;margin-bottom:0">No additional income recorded this month.</p>';
 html+='<div class="total-row"><span>Total income</span><strong>'+money(st.income)+'</strong></div>';
 $("income").innerHTML=html;
}
function renderFixed(st){
 let html=header("Fixed expenses","calendar",button("Add fixed expense","add-bill",{},"secondary small"),"red");
 const previous=state.bills.filter(b=>b.month===shiftMonth(month,-1));
 if(!st.bills.length){html+='<div class="empty"><strong>No fixed expenses yet</strong>Set aside money for rent, WiFi and other monthly bills.'+(previous.length?'<br>'+button("Copy last month","copy-bills",{},"secondary small","copy"):"")+'</div>'}
 else for(const b of st.bills){
 const p=paymentFor(b.id);
 html+='<div class="entry"><button type="button" class="bill-check '+(p?"is-paid":"")+'" aria-label="'+(p?"Undo payment":"Mark paid")+': '+esc(b.name)+'" '+act(p?"undo-bill":"pay-bill",{id:b.id})+'>'+ (p?icon("check"):"")+'</button><div class="entry-main"><strong>'+esc(b.name)+'</strong><small class="'+(p?"paid-label":"")+'">'+(p?"Paid · "+esc(getAccount(p.accountId)?.name):"Unpaid · Reserved")+'</small></div><span class="bill-due">'+esc(b.due?dateLabel(b.due):"")+'</span><span class="amount '+(p?"paid-amount":"")+'">'+money(b.amount)+'</span>'+menu("bill",b.id)+'</div>';
 }
 html+='<div class="muted-strip"><span>Total: <strong>'+money(st.fixed)+'</strong></span><span>Paid: <strong class="paid">'+money(st.billPaid)+'</strong></span><span>Reserved: <strong class="unpaid">'+money(st.reserved)+'</strong></span></div><div class="progress"><div style="width:'+(st.fixed?st.billPaid/st.fixed*100:0)+'%"></div></div>';
 $("fixed").innerHTML=html;
}
function renderBudgets(){
 const budgets=L.budgetStats(state,month);
 let html=header("Monthly spending limits","target",button("Add budget","add-budget",{},"primary small"));
 html+='<p class="section-caption">Budgets track planned spending without reserving money. Only recorded expenses reduce your balances.</p>';
 if(!budgets.length){
  html+='<div class="empty"><strong>No budgets this month</strong>Set a limit for office supper, shopping or anything else.<br>'+button("Create budget","add-budget",{},"secondary small")+'</div>';
 }else{
  html+='<div class="budget-grid">';
  for(const b of budgets){
   const ratio=b.spent/b.amount*100,over=b.remaining<0,full=b.remaining===0;
   const cls=over?" is-over":full?" is-full":"";
   html+='<article class="budget-card'+cls+'"><div class="budget-heading"><h3>'+esc(b.name)+'</h3>'+menu("budget",b.id)+'</div>'+
     '<div class="budget-label">'+(over?"Over budget by":"Remaining budget")+'</div><div class="budget-remaining">'+money(Math.abs(b.remaining))+'</div>'+
     '<div class="budget-detail"><span>Spent <strong>'+money(b.spent)+'</strong></span><span>Limit <strong>'+money(b.amount)+'</strong></span></div>'+
     '<div class="budget-progress" role="progressbar" aria-label="'+esc(b.name+" budget used")+'" aria-valuemin="0" aria-valuemax="100" aria-valuenow="'+Math.min(100,Math.round(ratio))+'" aria-valuetext="'+esc(Math.round(ratio)+"% used")+'"><span style="width:'+Math.min(100,ratio)+'%"></span></div>'+
     '<div class="budget-foot"><span class="budget-status">'+(over?"Over budget · ":full?"Limit reached · ":"")+Math.round(ratio)+'% used</span>'+button("Record expense","budget-expense",{id:b.id},"secondary small")+'</div></article>';
  }
  html+='</div>';
 }
 $("budgets").innerHTML=html;
}
function renderAccounts(st){
 let html=header("My accounts","wallet",button("Add account","add-account")+button("Record transfer","transfer",{},"secondary small","transfer"));
 for(const [type,label,ic] of [["Cash","Cash","cash"],["Bank","Bank accounts","bank"],["MFS","Mobile financial services (MFS)","phone"]]){
  const acc=state.accounts.filter(a=>a.type===type);const sum=acc.reduce((s,a)=>s+(st.balances[a.id]||0),0);
  html+='<div class="account-group"><div class="account-heading '+(type==="Cash"?"cash":"")+'"><span class="account-group-icon">'+icon(ic)+'</span><strong>'+label+'</strong><span class="group-sum">'+money(sum)+'</span>'+ (type==="Cash"?menu("account","cash"):"")+'</div>';
  if(type!=="Cash"){
   for(const a of acc)html+='<div class="account-row"><strong>'+esc(a.name)+'</strong><span class="amount">'+money(st.balances[a.id]||0)+'</span>'+menu("account",a.id)+'</div>';
   html+='<div class="account-add"><button class="link-button" '+act("add-account",{type})+'>'+icon("plus")+' Add '+(type==="Bank"?"bank":"MFS")+' account</button></div>';
  }
  html+='</div>';
 }
 const transfers=st.tx.filter(t=>t.kind==="transfer").sort((a,b)=>b.date.localeCompare(a.date));
 if(transfers.length){html+='<details class="transfer-history"><summary>Recorded transfers · '+transfers.length+'</summary>';for(const t of transfers)html+='<div class="entry"><div class="entry-icon">'+icon("transfer")+'</div><div class="entry-main"><strong>'+esc(getAccount(t.accountId)?.name)+' → '+esc(getAccount(t.toAccountId)?.name)+'</strong><small>'+dateLabel(t.date)+'</small></div><span class="amount">'+money(t.amount)+'</span>'+menu("transaction",t.id)+'</div>';html+='</details>'}
 html+='<div class="balance-equation"><div class="eq-piece"><small>Actual balance</small><b>'+money(st.actual)+'</b></div><span class="eq-sign">−</span><div class="eq-piece reserved"><small>Unpaid bills</small><b>'+money(st.reserved)+'</b></div><span class="eq-sign">=</span><div class="eq-piece eq-result '+(st.available<0?"is-negative":"")+'"><small>Available to spend</small><b>'+money(st.available)+'</b></div></div>';
 $("accounts").innerHTML=html;
}
function renderDaily(st){
 let html=header("Category breakdown","receipt",button("Manage categories","categories",{},"secondary small","sliders"),"red");
 const range=historyRange(),expenses=state.transactions.filter(t=>t.kind==="expense"&&t.date>=range.start&&t.date<=range.end),total=expenses.reduce((n,t)=>n+t.amount,0);
 html+='<div class="daily-overview"><strong>'+money(total)+'</strong><span>'+expenses.length+' daily '+(expenses.length===1?"expense":"expenses")+' · '+esc(rangeText(range))+'</span></div><div class="category-summary">';
 for(const c of state.categories){const n=expenses.filter(t=>t.categoryId===c.id).reduce((s,t)=>s+t.amount,0);html+='<div class="category-row"><div class="category-icon">'+icon(c.icon)+'</div><span class="name">'+esc(c.name)+'</span><div class="bar"><span style="width:'+(total?n/total*100:0)+'%"></span></div><strong>'+money(n)+'</strong></div>'}
 html+='</div>';$("daily").innerHTML=html;
}
function renderHeatmap(st){
 let html=header("Spending heatmap","activity")+'<div class="heatmap-heading"><strong>'+monthLabel(month)+'</strong><small>Daily + paid fixed expenses</small></div><div class="heatmap-grid">';
 for(const d of ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"])html+='<span class="weekday">'+d+'</span>';
 const [y,m]=month.split("-").map(Number);const start=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;const count=new Date(Date.UTC(y,m,0)).getUTCDate();
 const amounts={};for(const t of st.tx.filter(x=>x.kind==="expense"||x.kind==="bill"))amounts[t.date]=(amounts[t.date]||0)+t.amount;
 const max=Math.max(0,...Object.values(amounts));
 for(let i=0;i<start;i++)html+='<span class="day blank"></span>';
 for(let d=1;d<=count;d++){const date=month+"-"+String(d).padStart(2,"0"),n=amounts[date]||0,lv=n?Math.max(1,Math.ceil(n/max*5)):0;html+='<button type="button" class="day lv'+lv+(date===today()?" current":"")+(date===selectedDay?" selected":"")+'" '+act("heat-day",{date})+(date>today()?' disabled':"")+' title="'+esc(dateLabel(date)+": "+money(n))+'" aria-label="'+esc(dateLabel(date)+", "+money(n)+" spent")+'"><span>'+d+'</span>'+(n?'<small>'+esc(n>=100000?("৳"+(n/100000).toFixed(1).replace(/\.0$/,"")+"k"):money(n).replace(" ",""))+'</small>':"")+'</button>'}
 html+='</div><div class="heatmap-footer"><small>Click a day to view its expenses.</small><div class="legend"><span>Less</span>'+["#edf3ef","#c9e6d5","#92ceb0","#51a780","#217952","#104d36"].map(c=>'<i style="background:'+c+'"></i>').join("")+'<span>More</span></div></div>';
 $("activity").innerHTML=html;
}
function renderHistory(st){
 const range=historyRange();
 let list=state.transactions.filter(t=>(t.kind==="expense"||t.kind==="bill")&&t.date>=range.start&&t.date<=range.end);
 if(historyKind!=="all")list=list.filter(t=>t.kind===historyKind);
 list.sort((a,b)=>b.date.localeCompare(a.date)||b.id.localeCompare(a.id));
 const total=list.reduce((s,t)=>s+t.amount,0);
 let html=header("Expense history","receipt",button("Export CSV","export-csv",{scope:historyKind==="expense"?"daily":historyKind==="bill"?"fixed":"expenses"},"secondary small","download"))+
 '<div class="history-toolbar"><div class="history-toolbar-top"><div class="period-tabs" role="group" aria-label="History period">'+
 [["day","Daily"],["week","Weekly"],["month","Monthly"]].map(([val,label])=>'<button type="button" class="period-tab '+(historyPeriod===val?"active":"")+'" aria-pressed="'+(historyPeriod===val)+'" '+act("history-period",{period:val})+'>'+label+'</button>').join("")+
 '</div><div class="history-controls"><select id="history-kind" aria-label="Expense type"><option value="all"'+(historyKind==="all"?" selected":"")+'>All expenses</option><option value="expense"'+(historyKind==="expense"?" selected":"")+'>Daily expenses</option><option value="bill"'+(historyKind==="bill"?" selected":"")+'>Paid fixed expenses</option></select>'+button("Reset filters","reset-filters",{},"tertiary","undo")+'</div></div><div class="history-toolbar-bottom"><div class="history-range"><div class="date-control"><button type="button" aria-label="Previous '+historyPeriod+'" class="icon-button" '+act("history-prev")+'>'+icon("left")+'</button>'+
 (historyPeriod==="month"?'<input type="month" id="history-month" aria-label="History month" max="'+L.monthOf(today())+'" value="'+esc(month)+'">':'<input type="date" id="history-date" aria-label="'+(historyPeriod==="week"?"Select a day in the week":"History date")+'" max="'+today()+'" value="'+esc(historyAnchor)+'">')+
 '<button type="button" aria-label="Next '+historyPeriod+'" class="icon-button" '+act("history-next")+(range.end>=today()?' disabled':'')+'>'+icon("right")+'</button></div></div><span class="range-label">'+esc(rangeText(range))+'</span></div></div>'+
 '<div class="history-totals"><div class="summary-number"><span>Total spent</span><strong>'+money(total)+'</strong></div><div class="summary-number"><span>Transactions</span><strong>'+list.length+'</strong></div></div>';
 if(!list.length){html+='<div class="empty"><strong>No expenses in this period</strong>Choose a different date range or add an expense.</div>'}
 else {html+='<div class="table-wrap"><table><thead><tr><th>Date</th><th>Expense</th><th>Category</th><th>Payment source</th><th class="right">Amount</th><th aria-label="Actions"></th></tr></thead><tbody>';
  for(const t of list){const c=t.kind==="bill"?{name:"Fixed expense",icon:"calendar"}:getCat(t.categoryId);const b=t.kind==="bill"?getBill(t.billId):null;const budget=t.kind==="expense"?getBudget(t.budgetId):null;const title=t.kind==="bill"?b?.name:c?.id==="other"?t.name:c?.name;html+='<tr><td class="date-label">'+esc(dateLabel(t.date))+'</td><td><div class="table-expense"><div class="category-icon">'+icon(c?.icon)+'</div><div><strong>'+esc(title||"Expense")+'</strong>'+(t.kind==="expense"&&t.name&&c?.id!=="other"?'<span class="minor">'+esc(t.name)+'</span>':"")+(budget?'<span class="minor budget-history">Budget: '+esc(budget.name)+'</span>':"")+'</div></div></td><td><span class="tag">'+esc(c?.name||"Expense")+'</span></td><td>'+esc(getAccount(t.accountId)?.name)+'</td><td class="right amount negative-text">−'+money(t.amount)+'</td><td>'+menu(t.kind==="bill"?"bill":"transaction",t.kind==="bill"?t.billId:t.id)+'</td></tr>'}
 html+='</tbody></table></div><div class="muted-strip"><span>'+list.length+' '+(list.length===1?"expense":"expenses")+'</span><span>Total: <strong>'+money(total)+'</strong></span></div>'}
 $("history").innerHTML=html;
}
function closeDialog(){if($("dialog").open)$("dialog").close()}
function showError(message){const el=$("form-error");if(el)el.textContent=message;else toast(message)}
function dialog(title,subtitle,content,handler){$("dialog-content").innerHTML='<div class="dialog-header"><div><h2 id="dialog-title">'+esc(title)+'</h2>'+(subtitle?'<p>'+esc(subtitle)+'</p>':"")+'</div><button type="button" class="icon-button" '+act("close-dialog")+' aria-label="Close">'+icon("close")+'</button></div>'+content;if(!$("dialog").open)$("dialog").showModal();const form=$("dialog-content").querySelector("form");if(form&&handler)form.addEventListener("submit",e=>{e.preventDefault();showError("");handler(new FormData(form),form)});return form}
function field(label,name,inner,hint=""){return '<div class="field"><label for="f-'+name+'">'+esc(label)+'</label>'+inner+(hint?'<small>'+esc(hint)+'</small>':"")+'</div>'}
function input(name,type,value="",opts=""){return '<input id="f-'+name+'" name="'+name+'" type="'+type+'" value="'+esc(value)+'" '+opts+'>'}
function amountField(value="",label="Amount",allowZero=false){return field(label,"amount",'<div class="input-amount">'+input("amount","number",value,'required min="'+(allowZero?"0":"0.01")+'" max="1000000000" step="0.01" placeholder="0.00" inputmode="decimal"')+'</div>')}
function dateField(value,limited=true,label="Date",recordMonth=month){const max=limited?minDate(today(),L.periodRange("month",recordMonth+"-01").end):today();return field(label,"date",input("date","date",value,'required '+(limited?'min="'+recordMonth+'-01" ':"")+'max="'+max+'"'))}
function minDate(a,b){return a<b?a:b}
function selectField(name,label,options,val){return field(label,name,'<select id="f-'+name+'" name="'+name+'" required>'+options.map(o=>'<option value="'+esc(o.id)+'"'+(o.id===val?" selected":"")+'>'+esc(o.name)+'</option>').join("")+'</select>')}
function accountField(name,label,val){return selectField(name,label,state.accounts,val)}
function actions(label,destructive=false){return '<div id="form-error" class="form-error" role="alert"></div><div class="dialog-actions">'+button("Cancel","close-dialog",{},"secondary",null)+'<button class="button '+(destructive?"danger":"primary")+'" type="submit">'+esc(label)+'</button></div>'}
function formWrap(html,label){return '<form>'+html+actions(label)+'</form>'}
function cents(v){const n=Math.round(Number(v)*100);return Number.isSafeInteger(n)&&n>=0?n:0;}
function expenseDateDefault(t){return t?.date||dateInputDefault()}
function ensureDate(d,recordMonth=month){return L.validDate(d)&&d<=today()&&d.slice(0,7)===recordMonth;}
function showIncome(kind="extra",id){
 const t=id?getTx(id):kind==="salary"?state.transactions.find(t=>t.kind==="salary"&&L.monthOf(t.date)===month):null;
 if(t)kind=t.kind;
 const salary=kind==="salary";
 const content=(salary?"":field("Income source","name",input("name","text",t?.name||"",'required maxlength="80" placeholder="e.g. Freelancing, gift"')))+amountField(t?plain(t.amount):"",salary?"Monthly salary":"Amount")+accountField("accountId","Received in",t?.accountId||state.lastAccount)+dateField(expenseDateDefault(t));
 dialog(t?"Edit "+(salary?"salary":"income"):salary?"Set monthly salary":"Add additional income",salary?"Record the salary you received this month.":"It will immediately update your income, selected account and available balance.",formWrap(content,t?"Save changes":salary?"Save salary":"Add income"),fd=>{
  const amount=cents(fd.get("amount")),date=String(fd.get("date")),accountId=String(fd.get("accountId")),name=salary?"Salary":String(fd.get("name")).trim();
  if(!amount||!name||!ensureDate(date))return showError("Enter a valid amount, source and date for this month.");
  change(s=>{const item={id:t?.id||L.id(),kind,name,amount,date,accountId};s.transactions=s.transactions.filter(x=>x.id!==item.id);s.transactions.push(item);s.lastAccount=accountId},t?"Income updated":"Income added");
 });
}
function showIncomeChoice(){const salary=state.transactions.find(t=>t.kind==="salary"&&L.monthOf(t.date)===month);dialog("Add income","Choose your income type.",'<div class="action-list">'+button(salary?"Edit monthly salary":"Set monthly salary","set-salary",{},"secondary","briefcase")+button("Add additional income","add-extra",{},"secondary","income")+'</div>')}
function showBill(id){
 const b=id?getBill(id):null;
 if(b&&paymentFor(b.id))return toast("Undo the payment before editing this fixed expense.");
 const content=field("Expense name","name",input("name","text",b?.name||"",'required maxlength="80" placeholder="e.g. Home rent"'))+amountField(b?plain(b.amount):"")+field("Due date (optional)","due",input("due","date",b?.due||"",'min="'+month+'-01" max="'+month+'-'+new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate()+'"'));
 dialog(b?"Edit fixed expense":"Add fixed expense","This amount is reserved now, but deducted from an account only when paid.",formWrap(content,b?"Save changes":"Add fixed expense"),fd=>{const name=String(fd.get("name")).trim(),amount=cents(fd.get("amount")),due=String(fd.get("due")||"");if(!name||!amount)return showError("Enter an expense name and a positive amount.");change(s=>{s.bills=s.bills.filter(x=>x.id!==b?.id);s.bills.push({id:b?.id||L.id(),month,name,amount,due})},b?"Fixed expense updated":"Fixed expense reserved")})
}
function showPay(id){
 const b=getBill(id);if(!b||paymentFor(id))return;
 dialog("Pay "+b.name,"Choose the account you actually paid from.",formWrap('<div class="total-row" style="margin:0 0 17px"><span>Payment amount</span><strong>'+money(b.amount)+'</strong></div>'+accountField("accountId","Payment source",state.lastAccount)+dateField(dateInputDefault(),true,"Payment date"),"Confirm payment"),fd=>{const accountId=String(fd.get("accountId")),date=String(fd.get("date"));if(!ensureDate(date))return showError("Choose a valid date in this month.");change(s=>{s.transactions.push({id:L.id(),kind:"bill",name:b.name,billId:b.id,amount:b.amount,accountId,date});s.lastAccount=accountId},"Payment recorded")})
}
function showBudget(id){
 const b=id?getBudget(id):null;if(id&&!b)return;
 const recordMonth=b?.month||month;
 const content=field("Budget name","name",input("name","text",b?.name||"",'required maxlength="80" placeholder="e.g. Office supper"'))+amountField(b?plain(b.amount):"","Monthly spending limit");
 dialog(b?"Edit budget":"Add budget",monthLabel(recordMonth)+" · No money will be deducted when you set a limit.",formWrap(content,b?"Save changes":"Create budget"),fd=>{
  const name=String(fd.get("name")).trim(),amount=cents(fd.get("amount"));
  if(!name||!amount)return showError("Enter a budget name and positive amount.");
  if((state.budgets||[]).some(x=>x.id!==b?.id&&x.month===recordMonth&&x.name.trim().toLowerCase()===name.toLowerCase()))return showError("This budget already exists in this month.");
  change(s=>{s.budgets=s.budgets||[];const item={id:b?.id||L.id(),month:recordMonth,name,amount};s.budgets=s.budgets.filter(x=>x.id!==item.id);s.budgets.push(item)},b?"Budget updated":"Budget created");
 });
}
function showExpense(id,budgetId){
 const t=id?getTx(id):null;
 const chosen=budgetId?getBudget(budgetId):null;
 if(budgetId&&!chosen)return toast("That budget is no longer available.");
 const defaultDate=t?.date||(chosen?(chosen.month===L.monthOf(today())?today():chosen.month+"-01"):(activeView==="daily"&&historyPeriod!=="month"?historyAnchor:dateInputDefault())),recordMonth=L.monthOf(defaultDate);
 let category=t?.categoryId||(chosen?"other":"lunch");
 if(!getCat(category))category="other";
 const budgetOptions=L.budgetStats(state,recordMonth);
 const selectedBudget=t?.budgetId||chosen?.id||"";
 const options=()=>state.categories.map(c=>'<button type="button" class="cat-option '+(c.id===category?"active":"")+'" data-category="'+esc(c.id)+'" aria-pressed="'+(c.id===category)+'">'+icon(c.icon)+esc(c.name)+'</button>').join("");
 const budgetField=budgetOptions.length?field("Budget (optional)","budgetId",'<select id="f-budgetId" name="budgetId"><option value="">No budget</option>'+budgetOptions.map(b=>'<option value="'+esc(b.id)+'"'+(b.id===selectedBudget?" selected":"")+'>'+esc(b.name+" · "+(b.remaining<0?money(-b.remaining)+" over":money(b.remaining)+" left"))+'</option>').join("")+'</select>'):"";
 const content='<div class="field"><label>Category</label><div id="category-picker" class="category-picker">'+options()+'</div></div>'+field(category==="other"?"What did you spend on?":"Note (optional)","name",input("name","text",t?.name||chosen?.name||"",'maxlength="100" placeholder="e.g. Medicine, office lunch"'+(category==="other"?" required":"")))+amountField(t?plain(t.amount):"")+accountField("accountId","Payment source",t?.accountId||state.lastAccount)+dateField(defaultDate,true,"Date",recordMonth)+budgetField;
 const form=dialog(t?"Edit expense":chosen?"Record "+chosen.name+" expense":"Add daily expense","Choose the category, amount and payment source. A linked budget tracks the same expense.",formWrap(content,t?"Save changes":"Add expense"),fd=>{
  const amount=cents(fd.get("amount")),date=String(fd.get("date")),accountId=String(fd.get("accountId")),name=String(fd.get("name")).trim(),linked=String(fd.get("budgetId")||"");
  if(!amount||!ensureDate(date,recordMonth)||(category==="other"&&!name))return showError("Enter a positive amount, a valid date, and a description for Other.");
  if(linked&&!budgetOptions.some(b=>b.id===linked))return showError("Choose a budget for this expense month.");
  change(s=>{const item={id:t?.id||L.id(),kind:"expense",categoryId:category,name,amount,accountId,date};if(linked)item.budgetId=linked;s.transactions=s.transactions.filter(x=>x.id!==item.id);s.transactions.push(item);s.lastAccount=accountId},t?"Expense updated":"Expense added");
 });
 form.querySelector("#category-picker").addEventListener("click",e=>{const el=e.target.closest("[data-category]");if(!el)return;category=el.dataset.category;form.querySelector("#category-picker").innerHTML=options();form.querySelector('label[for="f-name"]').textContent=category==="other"?"What did you spend on?":"Note (optional)";form.querySelector("#f-name").required=category==="other";});
}
function showAccount(id,type="Bank"){
 const a=id?getAccount(id):null;
 const content=(a?.id==="cash"?"":selectField("type","Account type",[{id:"Bank",name:"Bank account"},{id:"MFS",name:"Mobile financial service"}],a?.type||type)+field("Account name","name",input("name","text",a?.name||"",'required maxlength="60" placeholder="e.g. Prime Bank, bKash"')))+amountField(a?plain(a.opening):"0","Starting balance",true)+'<p class="section-caption">Enter money already in this account before recorded income or expenses. Do not include salary you will record separately.</p>';
 dialog(a?"Edit "+a.name:"Add an account",a?"Balances are calculated from your starting balance and recorded activity.":"Add a bank or mobile financial service to your payment dropdowns.",formWrap(content,a?"Save changes":"Add account"),fd=>{
  const chosenType=a?.id==="cash"?"Cash":String(fd.get("type")),name=a?.id==="cash"?"Cash":String(fd.get("name")).trim(),opening=cents(fd.get("amount"));
  if(!name)return showError("Enter an account name.");
  if(state.accounts.some(x=>x.id!==a?.id&&x.name.toLowerCase()===name.toLowerCase()))return showError("An account with this name already exists.");
  change(s=>{const item={id:a?.id||L.id(),type:chosenType,name,opening};if(a)s.accounts=s.accounts.map(x=>x.id===a.id?item:x);else s.accounts.push(item)},a?"Account updated":"Account added");
 });
}
function showTransfer(id){
 const t=id?getTx(id):null;
 if(state.accounts.length<2)return dialog("Transfer money","Add at least one bank or MFS account to move money between accounts.",'<div class="dialog-actions">'+button("Add account","add-account",{},"primary","plus")+'</div>');
 dialog(t?"Edit recorded transfer":"Record a transfer","Record money you have already moved. This does not initiate a real transfer or count as income or spending.",formWrap(accountField("from","From",t?.accountId||state.lastAccount)+accountField("to","To",t?.toAccountId||state.accounts.find(a=>a.id!==state.lastAccount)?.id)+amountField(t?plain(t.amount):"")+dateField(t?.date||dateInputDefault()),t?"Save changes":"Record transfer"),fd=>{
 const accountId=String(fd.get("from")),toAccountId=String(fd.get("to")),amount=cents(fd.get("amount")),date=String(fd.get("date"));if(accountId===toAccountId||!amount||!ensureDate(date))return showError("Choose different accounts and a valid amount and date.");change(s=>{s.transactions=s.transactions.filter(x=>x.id!==t?.id);s.transactions.push({id:t?.id||L.id(),kind:"transfer",name:"Transfer",accountId,toAccountId,amount,date})},t?"Transfer updated":"Transfer recorded");
 });
}
function showCategories(){
 let rows=state.categories.map(c=>'<div class="category-manage-row"><div class="category-icon">'+icon(c.icon)+'</div><span class="name">'+esc(c.name)+'</span>'+(c.builtin?'<small>Default</small>':menu("category",c.id))+'</div>').join("");
 dialog("Expense categories","Your standard and custom categories are available in every expense entry.",rows+'<form><div class="inline-form"><input name="name" aria-label="New category name" placeholder="New category name" maxlength="50" required><button class="button primary" type="submit">'+icon("plus")+' Add</button></div><div id="form-error" class="form-error" role="alert"></div></form>',async fd=>{
 const name=String(fd.get("name")).trim();if(!name)return showError("Enter a category name.");if(state.categories.some(c=>c.name.toLowerCase()===name.toLowerCase()))return showError("This category already exists.");if(await change(s=>{s.categories.push({id:L.id(),name,icon:"tag",builtin:false})},"Category added"))showCategories()
 });
}
function editCategory(id){const c=getCat(id);if(!c||c.builtin)return;dialog("Edit category","The updated name will also appear on existing expenses.",formWrap(field("Category name","name",input("name","text",c.name,'required maxlength="50"')),"Save changes"),fd=>{const name=String(fd.get("name")).trim();if(!name||state.categories.some(x=>x.id!==id&&x.name.toLowerCase()===name.toLowerCase()))return showError("Enter a unique category name.");change(s=>{s.categories.find(x=>x.id===id).name=name},"Category updated")})}
function confirm(title,description,action,label="Delete"){dialog(title,description,'<form>'+actions(label,true)+'</form>',action)}
function showMenu(kind,id){
 let label="",buttons="";
 if(kind==="transaction"){const t=getTx(id);if(!t)return;label=t.kind==="salary"?"Salary":t.kind==="expense"?(t.categoryId==="other"?t.name:getCat(t.categoryId)?.name):t.name;buttons=button("Edit","edit-transaction",{id},"secondary","edit")+button("Delete","delete-transaction",{id},"danger","trash")}
 else if(kind==="bill"){const b=getBill(id);if(!b)return;label=b.name;buttons=paymentFor(id)?button("Undo payment","undo-bill",{id},"secondary","undo"):button("Mark paid","pay-bill",{id},"secondary","check")+button("Edit","edit-bill",{id},"secondary","edit")+button("Delete","delete-bill",{id},"danger","trash")}
 else if(kind==="budget"){const b=getBudget(id);if(!b)return;label=b.name;buttons=button("Record expense","budget-expense",{id},"secondary","plus")+button("Edit limit","edit-budget",{id},"secondary","edit")+button("Delete budget","delete-budget",{id},"danger","trash")}
 else if(kind==="account"){const a=getAccount(id);if(!a)return;label=a.name;buttons=button(a.id==="cash"?"Set starting balance":"Edit account","edit-account",{id},"secondary","edit")+(a.id!=="cash"?button("Remove account","delete-account",{id},"danger","trash"):"")}
 else if(kind==="category"){const c=getCat(id);if(!c)return;label=c.name;buttons=button("Edit category","edit-category",{id},"secondary","edit")+button("Remove category","delete-category",{id},"danger","trash")}
 dialog(label,"",'<div class="action-list">'+buttons+'</div>')
}
function copyBills(){const previous=state.bills.filter(b=>b.month===shiftMonth(month,-1));if(!previous.length)return;change(s=>{for(const b of previous){let due="";if(b.due){let max=new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate();due=month+"-"+String(Math.min(Number(b.due.slice(-2)),max)).padStart(2,"0")}s.bills.push({id:L.id(),month,name:b.name,amount:b.amount,due})}},"Last month's bills copied as unpaid")}
function showExport(scope){
 const range=activeView==="daily"?historyRange():L.periodRange("month",month+"-01");
 const from=range.start,to=minDate(today(),range.end);
 dialog("Export CSV","Choose an inclusive date range and the records you want to export.",formWrap('<div class="form-grid">'+field("From date","from",input("from","date",from,'required max="'+today()+'"'))+field("To date","to",input("to","date",to,'required max="'+today()+'"'))+'</div>'+selectField("scope","Records",[{id:"all",name:"All transactions"},{id:"expenses",name:"All expenses"},{id:"daily",name:"Daily expenses only"},{id:"fixed",name:"Paid fixed expenses only"},{id:"income",name:"Income only"},{id:"transfers",name:"Transfers only"}],scope||(activeView==="daily"?"expenses":"all"))+'<div class="export-tip">Includes recorded transactions and paid fixed expenses within the date range. Unpaid bills and starting balances are not transactions.</div>',"Download CSV"),fd=>{
 const from=String(fd.get("from")),to=String(fd.get("to")),scope=String(fd.get("scope"));
 if(!L.validDate(from)||!L.validDate(to)||from>to||to>today())return showError("Choose a valid date range with the start on or before the end.");
 const result=L.csvExport(state,from,to,scope);
 if(!result.count)return showError("No matching transactions in this date range.");
 const blob=new Blob(["\uFEFF",result.csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");
 a.href=url;a.download="my-expense_"+scope+"_"+from+"_to_"+to+".csv";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);closeDialog();toast(result.count+" transactions exported");
 });
}
function showReset(){
 dialog("Reset all tracker data","Start over with an empty tracker.",'<div class="reset-warning"><strong>This cannot be undone.</strong><br>All income, expenses, fixed bills, budgets, transfers, account balances and custom categories will be removed. Your standard categories will be restored.</div><p class="section-caption">Export your transactions first if you want to keep a record.</p><form>'+field("Type RESET to confirm","confirmation",input("confirmation","text","",'required autocomplete="off" placeholder="RESET"'))+actions("Reset everything",true)+'</form>',async fd=>{
 if(String(fd.get("confirmation")).trim()!=="RESET")return showError("Type RESET exactly to confirm.");
 // Reset is performed only after explicit confirmation; otherwise saved data is untouched.
 if(await persist(L.initial(),"Tracker reset")){month=L.monthOf(today());historyAnchor=today();historyPeriod="month";historyKind="all";selectedDay="";activeView="dashboard";render();}
 });
}
function showMigration(){
 dialog("Import / export data","Move your financial records from the offline tracker or download a complete portable copy. No login credentials are included.",
 '<div class="action-list">'+button("Import existing JSON data","import-ledger",{},"secondary","transfer")+button("Export complete data (JSON)","export-ledger",{},"secondary","download")+'</div><p class="section-caption" style="margin-top:16px">Import is available on a new, empty account. CSV remains available separately for transaction reports.</p>');
}
function exportLedger(){
 const blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
 const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="my-expense-data_"+today()+".json";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);closeDialog();toast("Data file exported");
}
function importLedger(){
 dialog("Import existing records","Choose the JSON file exported from the offline tracker. Import works only for an empty account.",
 '<form>'+field("Data file","file",'<input id="f-file" type="file" name="file" accept=".json,application/json" required>')+'<p class="section-caption">Accounts, categories, income, bills, budgets, expenses and transfers will be imported together.</p>'+actions("Import data")+'</form>',async fd=>{
  const file=fd.get("file");if(!file||!file.size||file.size>2*1024*1024)return showError("Choose a valid JSON file smaller than 2 MB.");
  let data;try{data=JSON.parse(await file.text())}catch(e){return showError("This is not a valid JSON data file.")}
  if(!data||data.version!==1)return showError("The data file is not a supported tracker export.");
  await persist(data,"Existing records imported","/api/import","POST");
 });
}
async function logout(){
 if(saving){toast("Please wait until the current change is saved.");return;}
 try{
  const response=await fetch("/api/logout",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Expense-Request":"1","X-CSRF-Token":csrf},body:"{}"});
  if(response.ok||response.status===401){expired();return}
  toast("Unable to log out. Please refresh and try again.");
 }catch(e){toast("Unable to connect. Please try again.")}
}
function setMonth(m){if(!/^\d{4}-\d{2}$/.test(m)||m>L.monthOf(today())||Number(m.slice(5))<1||Number(m.slice(5))>12)return;month=m;historyAnchor=month===L.monthOf(today())?today():month+"-01";selectedDay=historyPeriod==="day"?historyAnchor:"";render()}
function shiftHistory(n){
 if(historyPeriod==="month"){setMonth(shiftMonth(month,n));return;}
 const next=L.shiftDate(historyAnchor,n*(historyPeriod==="week"?7:1));
 if(next>today()){if(L.periodRange(historyPeriod,next).start<=today())setHistoryDate(today());return;}
 setHistoryDate(next);
}
document.addEventListener("click",e=>{
 if(!ready){if(e.target.closest("[data-action],[data-nav]")){e.preventDefault();toast("Loading your records. Please wait.");}return;}
 const nav=e.target.closest("[data-nav]");if(nav){e.preventDefault();showView(nav.dataset.nav);return;}
 const el=e.target.closest("[data-action]");if(!el)return;
 const {action,id,type,kind,date}=el.dataset;
 switch(action){
 case "close-dialog":closeDialog();break;
 case "navigate":showView(el.dataset.view);break;
 case "export-csv":showExport(el.dataset.scope);break;
 case "reset-data":showReset();break;
 case "data-migration":showMigration();break;
 case "import-ledger":importLedger();break;
 case "export-ledger":exportLedger();break;
 case "logout":logout();break;
 case "history-period":historyPeriod=el.dataset.period;selectedDay=historyPeriod==="day"?historyAnchor:"";render();break;
 case "history-prev":shiftHistory(-1);break;
 case "history-next":shiftHistory(1);break;
 case "reset-filters":historyPeriod="month";historyAnchor=today();month=L.monthOf(today());historyKind="all";selectedDay="";render();break;
 case "prev-month":setMonth(shiftMonth(month,-1));break;
 case "next-month":setMonth(shiftMonth(month,1));break;
 case "add-income":showIncomeChoice();break;
 case "set-salary":showIncome("salary");break;
 case "add-extra":showIncome("extra");break;
 case "add-expense":showExpense();break;
 case "add-budget":showBudget();break;
 case "edit-budget":showBudget(id);break;
 case "budget-expense":showExpense(null,id);break;
 case "delete-budget":{const b=getBudget(id);if(!b)break;confirm("Delete "+b.name+"?","Only the budget limit and links will be removed. The recorded expenses, dates and account balances will be kept.",()=>change(s=>{s.budgets=s.budgets.filter(x=>x.id!==id);for(const t of s.transactions)if(t.budgetId===id)delete t.budgetId},"Budget removed"),"Delete budget");break;}
 case "add-bill":showBill();break;
 case "edit-bill":showBill(id);break;
 case "pay-bill":showPay(id);break;
 case "undo-bill":{const b=getBill(id),p=paymentFor(id);if(p)confirm("Undo payment?","The "+money(b.amount)+" payment will be returned to "+getAccount(p.accountId)?.name+" and the bill will be reserved again.",()=>change(s=>{s.transactions=s.transactions.filter(t=>t.id!==p.id)},"Payment undone"),"Undo payment");break;}
 case "delete-bill":{const b=getBill(id);if(b&&!paymentFor(id))confirm("Delete "+b.name+"?","This will release the reserved amount.",()=>change(s=>{s.bills=s.bills.filter(x=>x.id!==id)},"Fixed expense removed"));break;}
 case "copy-bills":copyBills();break;
 case "add-account":showAccount(null,type||"Bank");break;
 case "edit-account":showAccount(id);break;
 case "delete-account":{const a=getAccount(id);if(!a||id==="cash")break;if(a.opening!==0||state.transactions.some(t=>t.accountId===id||t.toAccountId===id)){dialog("Account cannot be removed","This account has a starting balance or recorded activity. Keep it to preserve your financial history.",'<div class="dialog-actions">'+button("Close","close-dialog",{},"secondary",null)+'</div>');break;}confirm("Remove "+a.name+"?","This empty account will be removed from payment dropdowns.",()=>change(s=>{s.accounts=s.accounts.filter(x=>x.id!==id);if(s.lastAccount===id)s.lastAccount="cash"},"Account removed"));break;}
 case "transfer":showTransfer();break;
 case "categories":showCategories();break;
 case "edit-category":editCategory(id);break;
 case "delete-category":{const c=getCat(id);if(!c||c.builtin)break;if(state.transactions.some(t=>t.categoryId===id)){dialog("Category in use","This category has recorded expenses and cannot be removed. You can rename it instead.",'<div class="dialog-actions">'+button("Edit category","edit-category",{id},"secondary","edit")+'</div>');break;}confirm("Remove "+c.name+"?","This category will no longer appear in expense entry.",()=>change(s=>{s.categories=s.categories.filter(x=>x.id!==id)},"Category removed"));break;}
 case "menu":showMenu(kind,id);break;
 case "edit-transaction":{const t=getTx(id);if(t?.kind==="expense")showExpense(id);else if(t?.kind==="transfer")showTransfer(id);else if(t)showIncome(t.kind,id);break;}
 case "delete-transaction":{const t=getTx(id);if(t)confirm("Delete this "+(t.kind==="expense"?"expense":t.kind==="transfer"?"transfer":"income")+"?","All affected balances and totals will be adjusted automatically.",()=>change(s=>{s.transactions=s.transactions.filter(x=>x.id!==id)},"Record removed"));break;}
 case "heat-day":if(date>today())break;historyPeriod="day";historyKind="all";setHistoryDate(date);showView("daily");break;
 }
});
document.addEventListener("change",e=>{if(!ready)return;if(e.target.id==="month-input"||e.target.id==="history-month")setMonth(e.target.value);if(e.target.id==="history-date")setHistoryDate(e.target.value);if(e.target.id==="history-kind"){historyKind=e.target.value;renderHistory(L.stats(state,month))}});
$("dialog").addEventListener("click",e=>{if(e.target===$("dialog"))closeDialog()});
document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon));
refreshState(true);
let lastInteraction=Date.now();
const IDLE_AFTER=120000;
function resumeSync(){
 const wasIdle=Date.now()-lastInteraction>IDLE_AFTER;
 lastInteraction=Date.now();
 if(wasIdle&&!document.hidden)refreshState();
}
window.addEventListener("focus",()=>{lastInteraction=Date.now();refreshState()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden){lastInteraction=Date.now();refreshState()}});
for(const event of ["pointerdown","keydown","touchstart"])document.addEventListener(event,resumeSync,{passive:true});
setInterval(()=>{if(!document.hidden&&Date.now()-lastInteraction<IDLE_AFTER)refreshState()},15000);
