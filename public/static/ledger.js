(function(root){
"use strict";
const builtin=[["breakfast","Breakfast","sandwich"],["lunch","Lunch","utensils"],["dinner","Dinner","bowl"],["snacks","Snacks","coffee"],["transport","Transport","bus"],["other","Other","dots"]].map(([id,name,icon])=>({id,name,icon,builtin:true}));
const initial=()=>({version:1,accounts:[{id:"cash",type:"Cash",name:"Cash",opening:0}],categories:builtin.map(x=>({...x})),transactions:[],bills:[],budgets:[],lastAccount:"cash"});
const id=()=>globalThis.crypto?.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2);
const monthOf=d=>d.slice(0,7);
function snapshot(s,end="9999-12-31"){
  const balances=Object.fromEntries(s.accounts.map(a=>[a.id,a.opening]));
  for(const t of s.transactions){if(t.date>end)continue;
    if(t.kind==="salary"||t.kind==="extra")balances[t.accountId]+=t.amount;
    else if(t.kind==="expense"||t.kind==="bill")balances[t.accountId]-=t.amount;
    else if(t.kind==="transfer"){balances[t.accountId]-=t.amount;balances[t.toAccountId]+=t.amount;}
  }return balances;
}
function stats(s,month){
 const tx=s.transactions.filter(x=>monthOf(x.date)===month);
 const bills=s.bills.filter(x=>x.month===month);
 const sum=a=>a.reduce((n,x)=>n+x.amount,0);
 const salary=sum(tx.filter(t=>t.kind==="salary")),extra=sum(tx.filter(t=>t.kind==="extra"));
 const daily=sum(tx.filter(t=>t.kind==="expense"));
 const billPaid=sum(bills.filter(b=>s.transactions.some(t=>t.kind==="bill"&&t.billId===b.id&&monthOf(t.date)===month)));
 const fixed=sum(bills),reserved=fixed-billPaid;
 const balances=snapshot(s,month+"-31"),actual=Object.values(balances).reduce((a,b)=>a+b,0);
 return {salary,extra,income:salary+extra,daily,billPaid,fixed,reserved,balances,actual,available:actual-reserved,tx,bills};
}
function budgetStats(s,month){
 // A budget is a spending target; it never changes balances or fixed-bill reserves.
 const spent=new Map();
 for(const t of s.transactions){if(t.kind==="expense"&&t.budgetId&&monthOf(t.date)===month)spent.set(t.budgetId,(spent.get(t.budgetId)||0)+t.amount);}
 return (s.budgets||[]).filter(b=>b.month===month).map(b=>{const used=spent.get(b.id)||0;return {...b,spent:used,remaining:b.amount-used};});
}
function validate(s){
 const accounts=new Set(s.accounts.map(a=>a.id));
 if(s.accounts.some(a=>!Number.isSafeInteger(a.opening)||a.opening<0))return "Opening balances must be valid nonnegative amounts.";
 const billIds=new Set(s.bills.map(b=>b.id)), catIds=new Set(s.categories.map(c=>c.id));
 const salaryMonths=new Set(),paidBills=new Set();
 const budgets=new Map(),budgetNames=new Set();
 if(s.budgets!==undefined&&!Array.isArray(s.budgets))return "Invalid budgets.";
 for(const b of s.budgets||[]){
   if(!b||typeof b.id!=="string"||!b.id||budgets.has(b.id)||typeof b.name!=="string"||!b.name.trim()||b.name.length>80||!Number.isSafeInteger(b.amount)||b.amount<1||b.amount>100000000000||typeof b.month!=="string"||!validDate(b.month+"-01"))return "Enter a valid budget name and positive amount.";
   const key=b.month+"|"+b.name.trim().toLowerCase();
   if(budgetNames.has(key))return "A budget with this name already exists in this month.";
   budgets.set(b.id,b);budgetNames.add(key);
 }
 for(const t of s.transactions){
   if(!Number.isSafeInteger(t.amount)||t.amount<=0||!accounts.has(t.accountId)||!/^\d{4}-\d{2}-\d{2}$/.test(t.date))return "Invalid transaction.";
   if(t.kind==="salary"){let m=monthOf(t.date);if(salaryMonths.has(m))return "Only one salary entry is allowed per month.";salaryMonths.add(m);}
   if(t.kind==="expense"&&!catIds.has(t.categoryId))return "Choose an existing category.";
   if(Object.hasOwn(t,"budgetId")&&(t.kind!=="expense"||!budgets.has(t.budgetId)||budgets.get(t.budgetId).month!==monthOf(t.date)))return "Choose a budget for this expense month.";
   if(t.kind==="bill"){const b=s.bills.find(b=>b.id===t.billId);if(!billIds.has(t.billId)||paidBills.has(t.billId)||b.amount!==t.amount||b.month!==monthOf(t.date))return "Invalid fixed expense payment.";paidBills.add(t.billId);}
   if(t.kind==="transfer"&&(!accounts.has(t.toAccountId)||t.toAccountId===t.accountId))return "Choose two different accounts.";
 }
 // Net all activity for each date so same-day salary, transfers, and spending can be recorded in any order.
 const byDay=new Map();for(const t of s.transactions){if(!byDay.has(t.date))byDay.set(t.date,[]);byDay.get(t.date).push(t)}
 const days=[...byDay.keys()].sort();
 const balances=Object.fromEntries(s.accounts.map(a=>[a.id,a.opening]));
 for(const d of days){
   for(const t of byDay.get(d)){
      if(t.kind==="salary"||t.kind==="extra")balances[t.accountId]+=t.amount;
      else {balances[t.accountId]-=t.amount;if(t.kind==="transfer")balances[t.toAccountId]+=t.amount;}
   }
   const invalid=s.accounts.find(a=>balances[a.id]<0);
   if(invalid)return "Insufficient balance in "+invalid.name+" on "+d+". Check the amount, date or payment source.";
 }
 return "";
}
function validDate(d){
 if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
 const x=new Date(d+"T00:00:00Z");return Number.isFinite(x.getTime())&&x.toISOString().slice(0,10)===d;
}
function shiftDate(d,n){const x=new Date(d+"T00:00:00Z");x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)}
function periodRange(period,anchor){
 if(!validDate(anchor))throw Error("Invalid date");
 if(period==="day")return {start:anchor,end:anchor};
 if(period==="week"){const day=new Date(anchor+"T00:00:00Z").getUTCDay(),start=shiftDate(anchor,-((day+6)%7));return {start,end:shiftDate(start,6)};}
 const start=anchor.slice(0,7)+"-01",d=new Date(start+"T00:00:00Z");d.setUTCMonth(d.getUTCMonth()+1);d.setUTCDate(0);return {start,end:d.toISOString().slice(0,10)};
}
function csvExport(s,from,to,scope="all"){
 if(!validDate(from)||!validDate(to)||from>to)throw Error("Invalid date range");
 const types={all:["salary","extra","expense","bill","transfer"],expenses:["expense","bill"],daily:["expense"],fixed:["bill"],income:["salary","extra"],transfers:["transfer"]};
 if(!types[scope])throw Error("Invalid export scope");
 const tx=s.transactions.filter(t=>t.date>=from&&t.date<=to&&types[scope].includes(t.kind)).sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 const account=id=>s.accounts.find(a=>a.id===id)?.name||"";
 const kindLabel={salary:"Salary",extra:"Additional income",expense:"Daily expense",bill:"Paid fixed expense",transfer:"Transfer"};
 // Escape delimiters and neutralize user-provided formula strings for spreadsheet applications.
 const quote=v=>{let x=String(v??"");if(/^[\s]*[=+\-@]/.test(x))x="'"+x;return '"'+x.replace(/"/g,'""')+'"'};
 const rows=[["Date","Type","Description","Category","Amount (BDT)","From account","To account","Note","Budget"].map(quote).join(",")];
 for(const t of tx){
  const c=s.categories.find(c=>c.id===t.categoryId),b=s.bills.find(b=>b.id===t.billId),incoming=t.kind==="salary"||t.kind==="extra";
  const desc=t.kind==="expense"?(c?.id==="other"?t.name:c?.name||"Expense"):t.kind==="bill"?b?.name||t.name:t.name||kindLabel[t.kind];
  const category=t.kind==="expense"?c?.name||"Other":t.kind==="bill"?"Fixed expense":"";
  const budget=(s.budgets||[]).find(b=>b.id===t.budgetId);
  rows.push([quote(t.date),quote(kindLabel[t.kind]),quote(desc),quote(category),(t.amount/100).toFixed(2),quote(incoming?"":account(t.accountId)),quote(incoming?account(t.accountId):t.kind==="transfer"?account(t.toAccountId):""),quote(t.kind==="expense"&&c?.id!=="other"?t.name:""),quote(budget?.name||"")].join(","));
 }
 return {count:tx.length,csv:rows.join("\r\n")+"\r\n"};
}
const api={initial,id,snapshot,stats,budgetStats,validate,monthOf,validDate,shiftDate,periodRange,csvExport};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.ExpenseLedger=api;
})(globalThis);
