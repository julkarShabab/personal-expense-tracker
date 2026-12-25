"use strict";
let mode="login";
const $=id=>document.getElementById(id);
const error=$("auth-error");
function setMode(value){
  mode=value;
  const signup=mode==="signup";
  document.querySelectorAll("[data-mode]").forEach(b=>{b.classList.toggle("active",b.dataset.mode===mode);b.setAttribute("aria-pressed",String(b.dataset.mode===mode))});
  $("auth-title").textContent=signup?"Create your account":"Welcome back";
  $("auth-subtitle").textContent=signup?"Choose a username and password.":"Log in to your personal tracker.";
  $("auth-submit").textContent=signup?"Sign up":"Log in";
  $("password").autocomplete=signup?"new-password":"current-password";
  $("password").minLength=signup?5:1;
  $("password-hint").hidden=!signup;
  error.textContent="";
}
document.querySelectorAll("[data-mode]").forEach(b=>b.addEventListener("click",()=>setMode(b.dataset.mode)));
$("toggle-password").addEventListener("click",()=>{const p=$("password");const show=p.type==="password";p.type=show?"text":"password";$("toggle-password").textContent=show?"Hide":"Show";$("toggle-password").setAttribute("aria-label",show?"Hide password":"Show password")});
$("auth-form").addEventListener("submit",async e=>{
  e.preventDefault();const button=$("auth-submit");if(button.disabled)return;
  button.disabled=true;error.textContent="";const label=button.textContent;button.textContent=mode==="signup"?"Creating account…":"Logging in…";
  try{
    const response=await fetch("/api/"+mode,{method:"POST",headers:{"Content-Type":"application/json","X-Expense-Request":"1"},credentials:"same-origin",body:JSON.stringify({username:$("username").value.trim(),password:$("password").value})});
    const data=await response.json();
    if(!response.ok){error.textContent=data.error||"Unable to continue.";return;}
    window.location.replace("/");
  }catch(e){error.textContent="Unable to connect. Please try again."}finally{button.disabled=false;button.textContent=label}
});
