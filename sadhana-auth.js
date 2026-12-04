(() => {
"use strict";
const SUPABASE_URL="https://luiirsbpmnmjfwgkomnx.supabase.co";
const SUPABASE_KEY="sb_publishable_vpnAELmuVL_116b8A6gYHQ_7FPTy0dC";
const supabase=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:"raman-parikar-sadhana-auth"}});
window.ramanSupabase=supabase;
const form=document.getElementById("auth-form");
if(!form)return;
let mode="login";
const recovery=location.hash.includes("type=recovery");
const msg=document.getElementById("auth-message");
const nameInput=document.getElementById("auth-name");
const nameWrap=document.getElementById("auth-name-wrap");
const passwordInput=document.getElementById("auth-password");
const visibilityButton=document.getElementById("password-visibility");
visibilityButton?.addEventListener("click",()=>{const show=passwordInput.type==="password";passwordInput.type=show?"text":"password";visibilityButton.textContent=show?"🙈":"👁️";visibilityButton.setAttribute("aria-label",show?"Hide password":"Show password");visibilityButton.title=show?"Hide password":"Show password";visibilityButton.setAttribute("aria-pressed",String(show));});
const setMode=m=>{mode=m;document.getElementById("tab-login").classList.toggle("active",m==="login");document.getElementById("tab-signup").classList.toggle("active",m==="signup");document.getElementById("auth-submit").textContent=m==="login"?"Login":m==="signup"?"Create Account":"Set New Password";document.getElementById("forgot-password").hidden=m!=="login";document.getElementById("auth-password").autocomplete=m==="login"?"current-password":"new-password";document.getElementById("auth-email").required=m!=="reset";document.getElementById("auth-email").parentElement.hidden=m==="reset";if(nameWrap){nameWrap.hidden=m==="reset";nameInput.required=m==="signup";}msg.textContent="";};
if(recovery){setMode("reset");msg.textContent="Choose a new password for your account.";document.getElementById("tab-login").hidden=true;document.getElementById("tab-signup").hidden=true;}
document.getElementById("tab-login").addEventListener("click",()=>setMode("login"));
document.getElementById("tab-signup").addEventListener("click",()=>setMode("signup"));
form.addEventListener("submit",async e=>{e.preventDefault();const email=document.getElementById("auth-email").value.trim();const password=document.getElementById("auth-password").value;const name=(nameInput?.value||"").trim();const btn=document.getElementById("auth-submit");btn.disabled=true;msg.textContent=mode==="login"?"Signing in…":mode==="signup"?"Creating account…":"Updating password…";
try{
 if(mode==="reset"){const {error}=await supabase.auth.updateUser({password});if(error)throw error;setMode("login");msg.textContent="Password updated. You can now log in.";return;}
 if(mode==="signup"){const {data,error}=await supabase.auth.signUp({email,password,options:{data:{full_name:name},emailRedirectTo:"https://ramanparikar.com/sadhana-chart.html"}});if(error)throw error;if(data.session){location.href="sadhana-chart.html";return;}msg.textContent="Account created. Please check your email to confirm, then return here to log in.";return;}
 const {data,error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;
 if(name){const {error:updateError}=await supabase.auth.updateUser({data:{full_name:name}});if(updateError)throw updateError;}
 location.href="sadhana-chart.html";
}catch(err){msg.textContent=err.message||"Unable to complete. Please try again.";}finally{btn.disabled=false;}});
document.getElementById("forgot-password").addEventListener("click",async()=>{const email=document.getElementById("auth-email").value.trim();if(!email){msg.textContent="Enter your email first.";return;}msg.textContent="Sending password reset email…";const {error}=await supabase.auth.resetPasswordForEmail(email,{redirectTo:"https://ramanparikar.com/sadhana-login.html"});msg.textContent=error?error.message:"If an account exists for this email, a password reset link has been sent.";});
// Keep login visible instead of auto-redirecting when an old session is present.
})();