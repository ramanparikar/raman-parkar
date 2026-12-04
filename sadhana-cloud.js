(() => {
"use strict";
const db=window.ramanSupabase;
if(!db) return;
const chartPage=location.pathname.endsWith("sadhana-chart.html");
if(!chartPage) return;
const $=id=>document.getElementById(id);
const typeByForm={"mala-form":"mala","katha-form":"katha","learning-form":"learning","diary-form":"diary","activity-form":"activity","realization-form":"realization"};
const listByType={mala:"mala-list",katha:"katha-list",learning:"learning-list",diary:"diary-list",activity:"activity-list",realization:"realization-list"};
const dateField={mala:"mala-date",katha:"katha-date",learning:"learn-date",diary:"diary-date",activity:"activity-date",realization:"realization-date"};
const getPayload=formId=>{
 const v=id=>$(id)?.value||"";
 switch(formId){
 case "mala-form":return {count:Number(v("mala-count")||0)};
 case "katha-form":return {title:v("katha-topic"),speaker:v("katha-speaker"),notes:v("katha-notes")};
 case "learning-form":return {title:v("learn-title"),type:v("learn-type"),status:v("learn-status")};
 case "diary-form":return {title:v("diary-title"),notes:v("diary-points")};
 case "activity-form":return {title:v("activity-name"),notes:v("activity-note")};
 case "realization-form":return {notes:v("daily-realization")};
 default:return {};
 }
};
const setPayload=(type,p)=>{
 const put=(id,value)=>{if($(id)&&value!==undefined&&value!==null)$(id).value=value;};
 if(type==="mala")put("mala-count",p.count??1);
 if(type==="katha"){put("katha-topic",p.title);put("katha-speaker",p.speaker);put("katha-notes",p.notes);}
 if(type==="learning"){put("learn-title",p.title);put("learn-type",p.type);put("learn-status",p.status);}
 if(type==="diary"){put("diary-title",p.title);put("diary-points",p.notes);}
 if(type==="activity"){put("activity-name",p.title);put("activity-note",p.notes);}
 if(type==="realization")put("daily-realization",p.notes);
};
(async()=>{
 // Wait briefly for Supabase to restore the persisted session on page load.
 let session=null;
 const {data:authListener}=db.auth.onAuthStateChange((event,currentSession)=>{if(currentSession)session=currentSession;});
 const sessionResult=await db.auth.getSession();
 if(sessionResult.data?.session)session=sessionResult.data.session;
 if(!session){await new Promise(resolve=>setTimeout(resolve,1800));const retry=await db.auth.getSession();if(retry.data?.session)session=retry.data.session;}
 authListener?.subscription?.unsubscribe();
 if(!session){const notice=document.querySelector(".setup-notice");if(notice)notice.querySelector("p").textContent="Login session was not restored in this browser. Please open Login / Sign up and sign in again; this page will stay open instead of redirecting repeatedly.";return;}
 const user=session.user;
 const openSadhanaButton=$("preview-toggle");if(openSadhanaButton)openSadhanaButton.hidden=false;
 const displayName=(user.user_metadata?.full_name||user.user_metadata?.name||"").trim();
 const toolbar=document.querySelector(".toolbar-actions");
 if(toolbar){
  const account=document.createElement("span");account.className="sadhana-account-pill";account.textContent=displayName||user.email||"My account";toolbar.prepend(account);
  const logout=document.createElement("button");logout.className="s-btn s-btn-outline";logout.type="button";logout.textContent="Logout";toolbar.append(logout);
  logout.addEventListener("click",async()=>{await db.auth.signOut();location.replace("sadhana-login.html?v=8");});
 }
 const notice=document.querySelector(".setup-notice");
 if(notice){notice.querySelector("strong").textContent="Welcome to your private Sadhana account";notice.querySelector("p").textContent="Your Sadhana entries are saved to your account in the cloud. Log in with this email on another device to continue your journal.";}
 $("preview-label").textContent="Signed in · Your personal Sadhana Journal";
 $("preview-toggle").textContent="Open My Sadhana";
 // Persist new entries created through the existing journal forms.
 Object.entries(typeByForm).forEach(([formId,type])=>{
  const form=$(formId);if(!form)return;
  let cloudStatus=form.querySelector("[data-cloud-status]");
  if(!cloudStatus){cloudStatus=document.createElement("p");cloudStatus.className="form-feedback";cloudStatus.dataset.cloudStatus="true";cloudStatus.setAttribute("aria-live","polite");form.append(cloudStatus);}
  form.addEventListener("submit",async()=>{
   if(window.__sadhanaRestoring)return;
   const date=$(dateField[type])?.value||null;
   const payload=getPayload(formId);
   cloudStatus.textContent="Saving to your account…";
   const {data:inserted,error:insertError}=await db.from("sadhana_entries").insert({user_id:user.id,entry_type:type,entry_date:date,payload}).select("id").single();
   if(insertError){cloudStatus.textContent="Cloud save failed: "+insertError.message;return;}
   const root=$(listByType[type]);const card=root?.querySelector(".saved-item");
   if(card){card.dataset.cloudId=inserted.id;card.dataset.cloudType=type;}
   cloudStatus.textContent="Saved securely to your account ✓";
  },true);
 });
 // Delete cloud record when the user removes its entry card.
 document.addEventListener("click",async event=>{
  const btn=event.target.closest(".item-remove");if(!btn)return;
  const card=btn.closest(".saved-item");const id=card?.dataset.cloudId;
  if(!id)return;
  const {error:deleteError}=await db.from("sadhana_entries").delete().eq("id",id).eq("user_id",user.id);
  if(deleteError)console.error("Sadhana cloud delete failed",deleteError.message);
 },true);
 // Restore saved records into the existing journal UI.
 const {data:rows,error:loadError}=await db.from("sadhana_entries").select("id,entry_type,entry_date,payload").eq("user_id",user.id).in("entry_type",Object.values(typeByForm)).order("entry_date",{ascending:true});
 if(loadError){if(notice)notice.querySelector("p").textContent="Signed in, but your saved journal could not be loaded: "+loadError.message;return;}
 const formForType=Object.fromEntries(Object.entries(typeByForm).map(([f,t])=>[t,f]));
 window.__sadhanaRestoring=true;
 try{
  for(const row of rows||[]){
   const formId=formForType[row.entry_type],form=$(formId);if(!form)continue;
   const dateId=dateField[row.entry_type];if($(dateId))$(dateId).value=row.entry_date||"";
   setPayload(row.entry_type,row.payload||{});
   form.dispatchEvent(new Event("submit",{bubbles:true,cancelable:true}));
   const card=$(listByType[row.entry_type])?.querySelector(".saved-item");
   if(card){card.dataset.cloudId=row.id;card.dataset.cloudType=row.entry_type;}
  }
 }finally{window.__sadhanaRestoring=false;}

 // Cloud-backed monthly archive folders.
 document.addEventListener("click",async event=>{
  const archiveBtn=event.target.closest("#archive-month");
  if(archiveBtn){
   setTimeout(async()=>{
    let folders=[];try{folders=JSON.parse(localStorage.getItem("ramanParikarSadhanaArchives")||"[]");}catch(_){}
    const month=$("report-month")?.value;
    const folder=folders.find(x=>x.month===month);if(!folder)return;
    const {data:oldRows}=await db.from("sadhana_entries").select("id,payload").eq("user_id",user.id).eq("entry_type","archive");
    const old=(oldRows||[]).filter(x=>x.payload?.month===month).map(x=>x.id);
    if(old.length)await db.from("sadhana_entries").delete().eq("user_id",user.id).in("id",old);
    const {error:archiveError}=await db.from("sadhana_entries").insert({user_id:user.id,entry_type:"archive",entry_date:month+"-01",payload:folder});
    if(archiveError&&notice)notice.querySelector("p").textContent="Archive cloud save failed: "+archiveError.message;
   },180);
  }
  const deleteFolder=event.target.closest(".archive-delete");
  if(deleteFolder){
   const month=deleteFolder.dataset.month;
   if(!window.confirm("Delete the "+month+" Sadhana folder from your account? This cannot be undone.")){event.preventDefault();event.stopImmediatePropagation();return;}
   event.preventDefault();event.stopImmediatePropagation();
   const {data:rows}=await db.from("sadhana_entries").select("id,payload").eq("user_id",user.id).eq("entry_type","archive");
   const ids=(rows||[]).filter(x=>x.payload?.month===month).map(x=>x.id);
   if(ids.length)await db.from("sadhana_entries").delete().eq("user_id",user.id).in("id",ids);
   let folders=[];try{folders=JSON.parse(localStorage.getItem("ramanParikarSadhanaArchives")||"[]");}catch(_){}
   localStorage.setItem("ramanParikarSadhanaArchives",JSON.stringify(folders.filter(x=>x.month!==month)));
   location.reload();
  }
 },true);
 const {data:archiveRows,error:archiveLoadError}=await db.from("sadhana_entries").select("id,payload").eq("user_id",user.id).eq("entry_type","archive");
 if(!archiveLoadError){
  const cloudFolders=(archiveRows||[]).map(x=>x.payload).filter(x=>x&&x.month);
  let existing=[];try{existing=JSON.parse(localStorage.getItem("ramanParikarSadhanaArchives")||"[]");}catch(_){}
  const sorted=x=>x.slice().sort((a,b)=>a.month.localeCompare(b.month));
  if(!cloudFolders.length&&(existing||[]).length){
   for(const folder of existing){await db.from("sadhana_entries").insert({user_id:user.id,entry_type:"archive",entry_date:folder.month+"-01",payload:folder});}
  }else if(JSON.stringify(sorted(cloudFolders))!==JSON.stringify(sorted(existing||[]))){
   localStorage.setItem("ramanParikarSadhanaArchives",JSON.stringify(cloudFolders));location.reload();
  }
 }


 // Keep each account's profile separate; never reuse another browser user's name/photo.
 const PROFILE_KEY="ramanParikarSadhanaProfile_"+user.id;
 const profileInput=$("profile-name"),photoInput=$("profile-photo-upload"),profilePhoto=$("profile-photo");
 const greeting=$("profile-greeting");
 let profile={};
 try{profile=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}");}catch(_){}
 // Migrate the older browser-only profile name into this signed-in account once.
 if(!profile.name&&!displayName){try{const legacy=JSON.parse(localStorage.getItem("ramanParikarSadhanaProfile")||"{}");if(legacy.name)profile.name=legacy.name;}catch(_){}}
 const {data:profileRows}=await db.from("sadhana_entries").select("id,payload").eq("user_id",user.id).eq("entry_type","profile").limit(1);
 const profileRow=profileRows&&profileRows[0];
 if(profileRow&&profileRow.payload)profile=profileRow.payload;
 // Auth metadata is the account's authoritative display name; stale profile data must not override it.
 if(displayName)profile.name=displayName;
 if(!profile.name)profile.name=displayName;
 const accountPill=toolbar?.querySelector(".sadhana-account-pill");if(accountPill)accountPill.textContent=profile.name||displayName||user.email;
 try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));}catch(_){}
 if(profileInput)profileInput.value=profile.name||displayName||"";
 if(profilePhoto&&profile.photo)profilePhoto.src=profile.photo;
 const renderProfileGreeting=name=>{if(greeting)greeting.textContent=name?"Welcome, "+name+"! श्री राधारमण जी की जय 🙏":"श्री राधारमण जी की जय! हरे कृष्णा 🙏";};
 renderProfileGreeting(profileInput?.value||displayName);
 if(profileInput)profileInput.addEventListener("input",async()=>{
  const n=profileInput.value.trim();
  profile.name=n;
  try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));}catch(_){}
  renderProfileGreeting(n);
  const pill=toolbar?.querySelector(".sadhana-account-pill");if(pill)pill.textContent=n||user.email;
  const {error:updateError}=await db.auth.updateUser({data:{full_name:n}});
  if(updateError)console.error("Name update failed",updateError.message);
  await saveProfile();
 });
 const saveProfile=async()=>{
  const {data:profiles,error:profileError}=await db.from("sadhana_entries").select("id").eq("user_id",user.id).eq("entry_type","profile").limit(1);
  if(profileError){console.error("Profile load failed",profileError.message);return;}
  if(profiles&&profiles.length)await db.from("sadhana_entries").update({payload:profile,updated_at:new Date().toISOString()}).eq("id",profiles[0].id).eq("user_id",user.id);
  else await db.from("sadhana_entries").insert({user_id:user.id,entry_type:"profile",payload:profile});
 };
 // Ensure a name recovered from the old local profile becomes account-wide.
 if(profile.name&&!displayName){const {error:metaError}=await db.auth.updateUser({data:{full_name:profile.name}});if(metaError)console.error("Profile name sync failed",metaError.message);await saveProfile();}
 if(photoInput)photoInput.addEventListener("change",()=>{
  const file=photoInput.files&&photoInput.files[0];if(!file)return;
  if(!file.type.startsWith("image/")||file.size>4*1024*1024){alert("Please choose an image under 4 MB.");return;}
  const reader=new FileReader();
  reader.onload=()=>{profile.photo=reader.result;if(profilePhoto)profilePhoto.src=reader.result;try{localStorage.setItem(PROFILE_KEY,JSON.stringify(profile));}catch(_){}saveProfile();};
  reader.readAsDataURL(file);
 });
 if(!profileRow&&(profile.name||profile.photo))await saveProfile();

})();
})();
