(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const today = new Date();
  const localDate = d => {
    const x = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return x.toISOString().slice(0, 10);
  };
  const todayText = localDate(today);
  ["mala-date","katha-date","learn-date","diary-date","activity-date"].forEach(id => { if ($(id)) $(id).value = todayText; });
  if ($("report-month")) $("report-month").value = todayText.slice(0,7);

  // This preview keeps entries in memory only. It intentionally does not use
  // localStorage or pretend to provide secure multi-user account storage.
  const state = { mala: [], katha: [], learning: [], diary: [], activities: [], weekly: "", monthly: "" };
  let preview = false;
  const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[ch]));
  const sum = list => list.reduce((n, item) => n + Number(item.count || 0), 0);
  const currentMonth = () => $("report-month").value || todayText.slice(0,7);
  const monthItems = list => list.filter(x => (x.date || "").slice(0,7) === currentMonth());
  const feedback = (id, text) => { if ($(id)) $(id).textContent = text; };
  const addCard = (id, title, date, body, extra = "") => {
    const root = $(id);
    if (!root) return;
    const item = document.createElement("article");
    item.className = "saved-item";
    item.innerHTML = `<button type="button" class="item-remove" aria-label="Remove entry">×</button><strong>${esc(title)}</strong><small>${esc(date)} ${extra ? " · " + esc(extra) : ""}</small>${body ? `<p>${esc(body)}</p>` : ""}`;
    item.querySelector(".item-remove").addEventListener("click", () => { item.remove(); });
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
  $("report-month").addEventListener("change", renderStats);
  document.querySelectorAll("[data-step]").forEach(btn => btn.addEventListener("click", () => {
    $("mala-count").value = Math.max(0, Number($("mala-count").value || 0) + Number(btn.dataset.step));
  }));
  document.querySelectorAll("[data-count]").forEach(btn => btn.addEventListener("click", () => { $("mala-count").value = btn.dataset.count; }));
  $("mala-form").addEventListener("submit", event => {
    event.preventDefault();
    const entry = { date:$("mala-date").value, count:Math.max(0,Number($("mala-count").value||0)) };
    state.mala.push(entry); feedback("mala-feedback", "Added " + entry.count + " mala to this preview session.");
    renderStats();
  });
  $("katha-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("katha-date").value,title:$("katha-topic").value,speaker:$("katha-speaker").value,notes:$("katha-notes").value};
    state.katha.push(x); addCard("katha-list",x.title,x.date,x.notes,x.speaker); event.target.reset(); $("katha-date").value=todayText; renderStats();
  });
  $("learning-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("learn-date").value,title:$("learn-title").value,type:$("learn-type").value,status:$("learn-status").value};
    state.learning.push(x); addCard("learning-list",x.title,x.date,"",x.type+" · "+x.status); event.target.reset(); $("learn-date").value=todayText; renderStats();
  });
  $("diary-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("diary-date").value,title:$("diary-title").value,notes:$("diary-points").value};
    state.diary.push(x); addCard("diary-list",x.title,x.date,x.notes); event.target.reset(); $("diary-date").value=todayText;
  });
  $("activity-form").addEventListener("submit", event => {
    event.preventDefault();
    const x={date:$("activity-date").value,title:$("activity-name").value,notes:$("activity-note").value};
    state.activities.push(x); addCard("activity-list",x.title,x.date,x.notes); event.target.reset(); $("activity-date").value=todayText;
  });
  $("save-weekly").addEventListener("click", () => { state.weekly=$("weekly-realization").value; feedback("weekly-feedback","Saved in this preview session only."); });
  $("save-monthly").addEventListener("click", () => { state.monthly=$("monthly-realization").value; feedback("monthly-feedback","Saved in this preview session only."); });
  $("month-summary").addEventListener("click", () => {
    const total=sum(monthItems(state.mala)), days=new Set(monthItems(state.mala).filter(x=>x.count>0).map(x=>x.date)).size;
    alert("Monthly Sadhana Preview\n\nMala: "+total+"\nSadhana days: "+days+"\nKatha topics: "+monthItems(state.katha).length+"\nShlokas / Stutis: "+monthItems(state.learning).length+"\n\nHare Krishna! Keep growing in Bhakti.\nThis is a preview summary, not a saved account report.");
  });
  renderStats();
})();