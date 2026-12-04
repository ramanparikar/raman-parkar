(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const today = new Date();
  const localDate = d => {
    const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return x.toISOString().slice(0, 10);
  };
  const todayText = localDate(today);
  ["mala-date","katha-date","learn-date","diary-date","activity-date","realization-date"].forEach(id => { if ($(id)) $(id).value = todayText; });
  if ($("report-month")) $("report-month").value = todayText.slice(0,7);

  // This preview keeps entries in memory only. It intentionally does not use
  // localStorage or pretend to provide secure multi-user account storage.
  const ARCHIVE_KEY = "ramanParikarSadhanaArchives";
  let savedArchives = [];
  try { savedArchives = JSON.parse(localStorage.getItem(ARCHIVE_KEY) || "[]"); if (!Array.isArray(savedArchives)) savedArchives = []; } catch (_) { savedArchives = []; }
  const state = { mala: [], katha: [], learning: [], diary: [], activities: [], realizations: [], archives: savedArchives };
  let preview = false;
  // Local preview profile only. Real private accounts need authentication + database.
  const PROFILE_KEY = "ramanParikarSadhanaProfile";
  const profilePhoto = $("profile-photo"), profileName = $("profile-name"), greeting = $("profile-greeting");
  const renderGreeting = name => {
    const clean = (name || "").trim();
    greeting.textContent = clean ? "श्री राधारमण जी की जय! हरे कृष्णा, " + clean + " जी 🙏" : "श्री राधारमण जी की जय! हरे कृष्णा 🙏";
  };
  try {
    const profile = JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}");
    if(profile.name) profileName.value = profile.name;
    if(profile.photo) profilePhoto.src = profile.photo;
  } catch(_) {}
  renderGreeting(profileName.value);
  profileName.addEventListener("input", () => {
    renderGreeting(profileName.value);
    try { const p=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}"); p.name=profileName.value; localStorage.setItem(PROFILE_KEY,JSON.stringify(p)); } catch(_) {}
  });
  $("profile-photo-upload").addEventListener("change", event => {
    const file=event.target.files && event.target.files[0];
    if(!file) return;
    if(!file.type.startsWith("image/")) { alert("Please choose an image file."); return; }
    if(file.size>4*1024*1024) { alert("Please choose a photo under 4 MB for this preview."); return; }
    const reader=new FileReader();
    reader.onload=()=>{
      profilePhoto.src=reader.result;
      try { const p=JSON.parse(localStorage.getItem(PROFILE_KEY)||"{}"); p.photo=reader.result; localStorage.setItem(PROFILE_KEY,JSON.stringify(p)); } catch(_) { alert("Photo previewed, but browser storage is full. It may not stay after refresh."); }
    };
    reader.readAsDataURL(file);
  });

  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
  const sum = list => list.reduce((n, item) => n + Number(item.count || 0), 0);
  const currentMonth = () => $("report-month").value || todayText.slice(0,7);
  const monthLabel = month => { const [y,m]=month.split("-").map(Number); return new Date(y,m-1,1).toLocaleDateString("en-US",{month:"long",year:"numeric"}); };
  const monthItems = list => list.filter(x => (x.date || "").slice(0,7) === currentMonth());
  const feedback = (id, text) => { if ($(id)) $(id).textContent = text; };
  const addCard = (id, title, date, body, extra = "", onRemove = () => {}) => {
    const root = $(id);
    if (!root) return;
    const item = document.createElement("article");
    item.className = "saved-item";
    item.innerHTML = `<button type="button" class="item-remove" aria-label="Remove entry">×</button><strong>${esc(title)}</strong><small>${esc(date)} ${extra ? " · " + esc(extra) : ""}</small>${body ? `<p>${esc(body)}</p>` : ""}`;
    item.querySelector(".item-remove").addEventListener("click", () => {
      onRemove();
      item.remove();
      if (!root.querySelector(".saved-item")) root.innerHTML = '<p class="empty-list">No entries recorded yet.</p>';
    });
    const empty = root.querySelector(".empty-list");
    if (empty) empty.remove();
    root.prepend(item);
  };
  const drawPie = () => {
    const canvas = $("mala-pie"), ctx = canvas && canvas.getContext("2d");
    if (!ctx) return;
    const total = sum(monthItems(state.mala)), goal = Math.max(1, Number($("mala-goal").value) || 300);
    $("chart-mala").textContent = total;
    $("goal-percent").textContent = Math.min(100, Math.round(total / goal * 100)) + "%";
    const ratio = Math.min(1, total / goal), cx = 150, cy = 110, r = 78;
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.lineWidth = 19; ctx.lineCap = "round";
    ctx.beginPath(); ctx.strokeStyle = "#eadcc3"; ctx.arc(cx,cy,r,0,Math.PI*2); ctx.stroke();
    ctx.beginPath(); ctx.strokeStyle = "#c69a4e"; ctx.arc(cx,cy,r,-Math.PI/2,-Math.PI/2+Math.PI*2*ratio); ctx.stroke();
    ctx.beginPath(); ctx.strokeStyle = "rgba(92,45,45,.12)"; ctx.lineWidth = 2; ctx.arc(cx,cy,r+16,0,Math.PI*2); ctx.stroke();
  };
  const drawBars = () => {
    const root = $("mala-bars");
    if (!root) return;
    const month = currentMonth(), entries = monthItems(state.mala), days = new Date(Number(month.slice(0,4)), Number(month.slice(5,7)), 0).getDate();
    const byDay = {};
    entries.forEach(x => byDay[x.date] = (byDay[x.date] || 0) + Number(x.count || 0));
    const max = Math.max(1, ...Object.values(byDay));
    if (!entries.length) { root.innerHTML = '<div class="empty-chart">Add your daily mala to see your progress here.</div>'; return; }
    root.innerHTML = Array.from({length:days},(_,i) => {
      const date = month + "-" + String(i+1).padStart(2,"0"), count = byDay[date] || 0;
      return `<div class="bar-col" title="${date}: ${count} mala"><b>${count || ""}</b><i style="height:${Math.max(count ? 5 : 2, count/max*105)}px;opacity:${count ? 1 : .13}"></i><small>${i+1}</small></div>`;
    }).join("");
  };
  const renderStats = () => {
    const mala = monthItems(state.mala), katha = monthItems(state.katha), learning = monthItems(state.learning);
    $("stat-mala").textContent = sum(mala);
    $("stat-days").textContent = new Set(mala.filter(x=>x.count>0).map(x=>x.date)).size;
    $("stat-learned").textContent = learning.filter(x=>x.status==="Learned").length;
    $("stat-katha").textContent = katha.length;
    drawPie(); drawBars();
  };
  $("preview-toggle").addEventListener("click", () => {
    preview = !preview;
    $("sadhana-dashboard").classList.toggle("is-open", preview);
    $("preview-label").textContent = preview ? "Preview mode · Sample visuals only · Entries clear when this page is refreshed" : "Preview mode · Sample visuals only · Not a real devotee account";
    $("preview-toggle").textContent = preview ? "Hide Preview" : "Explore Preview";
    if (preview) renderStats();
  });
  $("print-report").addEventListener("click", () => {
    if (!preview) { preview = true; $("sadhana-dashboard").classList.add("is-open"); renderStats(); }
    window.print();
  });
  $("mala-goal").addEventListener("input", drawPie);
  $("report-month").addEventListener("change", () => { renderStats(); $("archive-realization").value=""; feedback("archive-feedback","Selected "+monthLabel(currentMonth())+". Add the monthly realization, then archive this month."); });
  document.querySelectorAll("[data-step]").forEach(btn => btn.addEventListener("click", () => {
    $("mala-count").value = Math.max(0, Number($("mala-count").value || 0) + Number(btn.dataset.step));
  }));
  document.querySelectorAll("[data-count]").forEach(btn => btn.addEventListener("click", () => { $("mala-count").value = btn.dataset.count; }));
  $("mala-form").addEventListener("submit", event => {
    event.preventDefault();
    const entry = { date:$("mala-date").value, count:Math.max(0,Number($("mala-count").value||0)) };
    state.mala.push(entry);
    addCard("mala-list","Mala Entry",entry.date,entry.count+" mala","",()=>{
      const index=state.mala.indexOf(entry);
      if(index!==-1) state.mala.splice(index,1);
      renderStats();
      feedback("mala-feedback","Mala entry deleted and chart updated.");
    });
    feedback("mala-feedback", "Added " + entry.count + " mala to this preview session.");
    renderStats();
  });
  $("katha-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("katha-date").value,title:$("katha-topic").value,speaker:$("katha-speaker").value,notes:$("katha-notes").value};
    state.katha.push(x); addCard("katha-list",x.title,x.date,x.notes,x.speaker,()=>{const i=state.katha.indexOf(x);if(i!==-1)state.katha.splice(i,1);renderStats();}); event.target.reset(); $("katha-date").value=todayText; renderStats();
  });
  $("learning-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("learn-date").value,title:$("learn-title").value,type:$("learn-type").value,status:$("learn-status").value};
    state.learning.push(x); addCard("learning-list",x.title,x.date,"",x.type+" · "+x.status,()=>{const i=state.learning.indexOf(x);if(i!==-1)state.learning.splice(i,1);renderStats();}); event.target.reset(); $("learn-date").value=todayText; renderStats();
  });
  $("diary-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("diary-date").value,title:$("diary-title").value,notes:$("diary-points").value};
    state.diary.push(x); addCard("diary-list",x.title,x.date,x.notes,"",()=>{const i=state.diary.indexOf(x);if(i!==-1)state.diary.splice(i,1);}); event.target.reset(); $("diary-date").value=todayText;
  });
  $("activity-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("activity-date").value,title:$("activity-name").value,notes:$("activity-note").value};
    state.activities.push(x); addCard("activity-list",x.title,x.date,x.notes,"",()=>{const i=state.activities.indexOf(x);if(i!==-1)state.activities.splice(i,1);}); event.target.reset(); $("activity-date").value=todayText;
  });
  $("realization-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("realization-date").value,notes:$("daily-realization").value};
    state.realizations.push(x); addCard("realization-list","Realization of the Day",x.date,x.notes,"",()=>{const i=state.realizations.indexOf(x);if(i!==-1)state.realizations.splice(i,1);});
    event.target.reset(); $("realization-date").value=todayText;
    feedback("realization-feedback","Daily realization saved in this browser preview.");
  });
  const renderArchives = () => {
    const root=$("archive-folders"); if(!root) return;
    if(!state.archives.length){root.innerHTML='<p class="empty-list">Completed months will be saved here as month-wise Sadhana folders.</p>';return;}
    root.innerHTML=state.archives.slice().sort((a,b)=>b.month.localeCompare(a.month)).map(a=>{
      const d=a.data||{}, totals=sum(d.mala||[]), name=monthLabel(a.month)+" Sadhana";
      const section=(title,items,format)=>'<section class="archive-section"><h4>'+title+'</h4>'+(items&&items.length?'<ul>'+items.map(format).join("")+'</ul>':'<p class="archive-empty">No entries recorded.</p>')+'</section>';
      const mala=(d.mala||[]).map(x=>'<li>'+esc(x.date)+' — '+esc(x.count)+' mala</li>').join("");
      const katha=section("Katha Shravan",d.katha,x=>'<li><strong>'+esc(x.title)+'</strong> · '+esc(x.date)+(x.speaker?' · '+esc(x.speaker):'')+(x.notes?'<p>'+esc(x.notes)+'</p>':'')+'</li>');
      const learning=section("Shlokas & Stutis",d.learning,x=>'<li><strong>'+esc(x.title)+'</strong> · '+esc(x.type)+' · '+esc(x.status)+' · '+esc(x.date)+'</li>');
      const diary=section("Personal Diary",d.diary,x=>'<li><strong>'+esc(x.title)+'</strong> · '+esc(x.date)+(x.notes?'<p>'+esc(x.notes)+'</p>':'')+'</li>');
      const activities=section("Other Spiritual Activities",d.activities,x=>'<li><strong>'+esc(x.title)+'</strong> · '+esc(x.date)+(x.notes?'<p>'+esc(x.notes)+'</p>':'')+'</li>');
      const realizations=section("Realizations of the Day",d.realizations,x=>'<li><strong>'+esc(x.date)+'</strong><p>'+esc(x.notes)+'</p></li>');
      return '<details class="archive-folder"><summary><span>📁 '+esc(name)+'</span><small>'+totals+' mala · '+(d.katha||[]).length+' katha · '+(d.realizations||[]).length+' daily realizations</small></summary><div class="archive-folder-body"><section class="archive-section"><h4>Realization of the Month</h4><p>'+esc(a.monthlyRealization||"No monthly realization added.")+'</p></section>'+section("Daily Mala",d.mala,x=>'<li>'+esc(x.date)+' — '+esc(x.count)+' mala</li>')+katha+learning+diary+activities+realizations+'<div class="archive-meta">Archived on '+esc(a.archivedAt||"")+'</div><div class="archive-actions"><button type="button" class="s-btn s-btn-outline archive-print">Print this Sadhana folder</button><button type="button" class="s-btn s-btn-danger archive-delete" data-month="'+esc(a.month)+'">Delete folder</button></div></div></details>';
    }).join("");
    root.querySelectorAll(".archive-print").forEach(btn=>btn.addEventListener("click",()=>window.print()));
    root.querySelectorAll(".archive-delete").forEach(btn=>btn.addEventListener("click",()=>{
      const month=btn.dataset.month;
      if(!window.confirm("Delete the "+monthLabel(month)+" Sadhana folder? This cannot be undone.")) return;
      state.archives=state.archives.filter(a=>a.month!==month);
      try{localStorage.setItem(ARCHIVE_KEY,JSON.stringify(state.archives));}catch(_){}
      renderArchives();
    }));
  };
  $("archive-month").addEventListener("click",()=>{
    const month=currentMonth(), exists=state.archives.some(a=>a.month===month);
    if(exists && !window.confirm(monthLabel(month)+" Sadhana is already archived. Replace that folder with the current entries?")) return;
    const snapshot={mala:monthItems(state.mala),katha:monthItems(state.katha),learning:monthItems(state.learning),diary:monthItems(state.diary),activities:monthItems(state.activities),realizations:monthItems(state.realizations)};
    const folder={month,monthlyRealization:$("archive-realization").value.trim(),archivedAt:todayText,data:snapshot};
    state.archives=state.archives.filter(a=>a.month!==month); state.archives.push(folder);
    try { localStorage.setItem(ARCHIVE_KEY,JSON.stringify(state.archives)); feedback("archive-feedback",monthLabel(month)+" Sadhana folder archived on this device."); }
    catch(_) { feedback("archive-feedback","Could not save archive in this browser. Check browser storage settings."); }
    renderArchives();
  });
  renderArchives();
  $("month-summary").addEventListener("click", () => {
    const total=sum(monthItems(state.mala)), days=new Set(monthItems(state.mala).filter(x=>x.count>0).map(x=>x.date)).size;
    alert("Monthly Sadhana Preview\n\nMala: "+total+"\nSadhana days: "+days+"\nKatha topics: "+monthItems(state.katha).length+"\nShlokas / Stutis: "+monthItems(state.learning).length+"\n\nHare Krishna! Keep growing in Bhakti.\nThis is a preview summary, not a saved account report.");
  });
  renderStats();
})();