window.setCaisseTab = (t) => { state.caisseTab = t; state.msg = null; state.err = null; render(); };

window.renderStaff = async () => {
  state.caisseTab = state.caisseTab || "caisse";
  state.caissePage = state.caissePage || 0;
  state.suiviFilter = state.suiviFilter || "all";
  const cTab = state.caisseTab;
  state.vouchers = []; let txs = []; let suiviVouchers = []; let vipTotal = 0;

  const [{ data: allDuels }, { data: allEvents }, selRes, suiviRes] = await Promise.all([
    sb.from("rewards").select("*").eq("active", true).not("duel_month", "is", null).order("year").order("duel_month").order("sort_order"),
    sb.from("events").select("*").eq("active", true).order("event_date").order("created_at"),
    state.selected ? Promise.all([
      sb.from("vouchers").select("*").eq("customer_id", state.selected.id).eq("status", "active"),
      sb.from("transactions").select("*").eq("customer_id", state.selected.id).order("created_at", { ascending: false }).limit(20)
    ]) : Promise.resolve([null, null]),
    cTab === "suivi" ? Promise.all([
      sb.from("vouchers").select("id,customer_id,reward_title,points_cost,code,status,created_at,used_at,customers(full_name,email)").in("status", ["active", "used"]).order("created_at", { ascending: false }).limit(60),
      sb.from("customers").select("id", { count: "exact", head: true }).eq("vip_lifetime", true)
    ]) : Promise.resolve([null, null])
  ]);
  state.allDuels = allDuels || []; state.allEvents = allEvents || [];
  if (state.selected && selRes[0]) { state.vouchers = selRes[0].data || []; txs = selRes[1].data || []; }
  if (cTab === "suivi" && suiviRes[0]) { suiviVouchers = suiviRes[0].data || []; vipTotal = suiviRes[1]?.count || 0; }

  const vip = !!state.selected?.vip_lifetime, now = new Date(), jour = now.getDate();
  const moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${jour}`, todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(jour).padStart(2, "0")}`;
  const monthKey = `${now.getFullYear()}-${now.getMonth() + 1}`, nextMonth = (now.getMonth() + 1) % 12 + 1;
  const nextDuels = state.allDuels.filter((r) => r.duel_month === nextMonth);
  const nextSummary = nextDuels.length === 2 ? `${nextDuels[0].title} (${nextDuels[0].points_cost} pts) VS ${nextDuels[1].title} (${nextDuels[1].points_cost} pts)` : "Pas encore de duel complet configuré pour ce mois.";
  const showBackup = (jour === 1 || jour === 15) && localStorage.getItem("thot_last_backup_day") !== todayKey;
  const showDuelCheck = jour === 20 && localStorage.getItem("thot_duel_check_month") !== monthKey;

  const duelsByMonth = new Map();
  state.allDuels.forEach((r) => { const k = `${r.year}-${r.duel_month}`; if (!duelsByMonth.has(k)) duelsByMonth.set(k, { year: r.year, month: r.duel_month, items: [] }); duelsByMonth.get(k).items.push(r); });
  const groups = [...duelsByMonth.values()];
  const freeMonth2027 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((m) => !state.allDuels.some((r) => r.year === 2027 && r.duel_month === m)) || 7;

  const inp = "w-full rounded-lg border border-[#D1D5DB] bg-white p-2 text-sm outline-none focus:border-thot-forest focus:ring-1 focus:ring-thot-forest";
  const upSvg = `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>`;
  const dnSvg = `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
  const iconOpts = `<option value="">Icône automatique</option><option value="livre">Livre / Manga</option><option value="boisson">Boisson</option><option value="goûter">Goûter</option><option value="jeu">Jeu de société</option><option value="€">Réduction en €</option><option value="box">Box / Coffret</option><option value="mystère">Offre mystère</option><option value="jeunesse">Jeunesse</option>`;

  const duelsTabHtml = `<div class="space-y-4">
    <div class="flex items-center justify-between gap-2"><p class="text-xs text-stone-600">Utilisez les flèches pour déplacer un duel d'un mois à l'autre.</p><button onclick="toggleNewDuel()" class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-thot-forest px-3.5 py-2 text-xs font-bold text-white shadow-sm">${ico("plus", "h-4 w-4 text-orange-300")}<span>Créer un duel</span></button></div>
    ${state.creatingDuel ? `<form onsubmit="createDuel(event)" class="space-y-3 rounded-2xl border-2 border-thot-forest bg-white p-4 shadow-md"><div class="flex justify-between items-center"><h3 class="font-serif text-base font-bold text-thot-forest">Nouveau duel mensuel</h3><button type="button" onclick="toggleNewDuel()" class="text-xs text-stone-500">Fermer</button></div><div class="grid grid-cols-2 gap-2"><select id="nd-month" class="${inp}">${moisNoms.map((m, i) => `<option value="${i + 1}" ${freeMonth2027 === i + 1 ? "selected" : ""}>${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join("")}</select><input id="nd-year" type="number" required value="2027" min="2026" max="2035" class="${inp}" /></div><div class="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3"><p class="text-xs font-bold text-thot-forest">Offre 1 (petits points)</p><div class="grid grid-cols-2 gap-2"><select id="nd-i1" class="${inp}">${iconOpts}</select><input id="nd-p1" type="number" required min="1" placeholder="Points *" class="${inp}" /></div><input id="nd-t1" required placeholder="Titre de l'offre 1 *" class="${inp}" /><input id="nd-d1" placeholder="Conditions / description" class="${inp}" /></div><div class="space-y-2 rounded-xl border border-orange-200 bg-orange-50/50 p-3"><p class="text-xs font-bold text-thot-gold">Offre 2 (plus gros points)</p><div class="grid grid-cols-2 gap-2"><select id="nd-i2" class="${inp}">${iconOpts}</select><input id="nd-p2" type="number" required min="1" placeholder="Points *" class="${inp}" /></div><input id="nd-t2" required placeholder="Titre de l'offre 2 *" class="${inp}" /><input id="nd-d2" placeholder="Conditions / description" class="${inp}" /></div><button class="w-full rounded-xl bg-thot-gold py-2.5 text-xs font-bold text-white shadow-sm">Enregistrer ce duel</button></form>` : ""}
    ${state.editingReward ? `<form onsubmit="saveReward(event)" class="space-y-3 rounded-xl border-2 border-thot-gold bg-orange-50/70 p-4"><div class="flex justify-between items-center"><h3 class="flex items-center gap-1.5 font-bold text-sm text-thot-ink">${ico("edit", "h-4 w-4 text-thot-gold")}<span>Modifier l'offre</span></h3><button type="button" onclick="editReward(null)" class="text-xs text-stone-500">Fermer</button></div><input id="ed-pts" type="number" required value="${state.editingReward.points_cost}" class="${inp}" placeholder="Points" /><input id="ed-title" required value="${esc(state.editingReward.title)}" class="${inp}" placeholder="Titre" /><input id="ed-desc" value="${esc(state.editingReward.description || "")}" class="${inp}" placeholder="Description" /><button class="w-full rounded-lg bg-thot-forest py-2 text-xs font-bold text-white">Enregistrer l'offre</button></form>` : ""}
    ${groups.map((g, idx) => {
      const mNom = moisNoms[g.month - 1], isNext = g.month === nextMonth, isCurr = g.month === (now.getMonth() + 1), prev = idx > 0 ? groups[idx - 1] : null, next = idx < groups.length - 1 ? groups[idx + 1] : null;
      return `<div class="rounded-2xl border ${isNext ? "border-thot-gold border-t-4" : isCurr ? "border-thot-forest border-t-4" : "border-stone-200"} bg-white p-4 space-y-2.5 shadow-sm"><div class="flex items-center justify-between gap-2"><div class="flex items-center gap-2"><h3 class="font-serif text-lg font-bold capitalize text-thot-forest">${mNom} ${g.year}</h3>${isCurr ? `<span class="rounded-full bg-thot-forest px-2.5 py-0.5 text-[10px] font-bold text-white">En cours</span>` : isNext ? `<span class="rounded-full bg-thot-gold px-2.5 py-0.5 text-[10px] font-bold text-white">Mois suivant</span>` : ""}</div><div class="flex items-center gap-1"><button ${prev ? `onclick="swapDuels(${g.year},${g.month},${prev.year},${prev.month})"` : "disabled"} title="Monter" class="inline-flex h-7 w-7 items-center justify-center rounded-md border ${prev ? "border-[#D1D5DB] bg-white text-thot-forest hover:bg-blue-50" : "border-stone-100 bg-stone-50 text-stone-300 cursor-not-allowed"}">${upSvg}</button><button ${next ? `onclick="swapDuels(${g.year},${g.month},${next.year},${next.month})"` : "disabled"} title="Descendre" class="inline-flex h-7 w-7 items-center justify-center rounded-md border ${next ? "border-[#D1D5DB] bg-white text-thot-forest hover:bg-blue-50" : "border-stone-100 bg-stone-50 text-stone-300 cursor-not-allowed"}">${dnSvg}</button></div></div><div class="divide-y divide-stone-100">${g.items.map((r) => `<div class="flex items-center justify-between gap-2 py-2.5"><div class="flex items-start gap-2.5">${rewardIcon(r, true)}<div><p class="text-xs font-bold text-thot-ink">${esc(r.title)} <span class="text-thot-gold">(${r.points_cost} pts)</span></p><p class="text-[11px] text-stone-500">${esc(r.description || "")}</p></div></div><button onclick="editReward('${r.id}')" class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-thot-forest">${ico("edit", "h-3 w-3 text-thot-gold")}<span>Modifier</span></button></div>`).join("")}</div></div>`;
    }).join("")}
  </div>`;

  const agendaTabHtml = `<div class="space-y-4">
    <div class="flex items-center justify-between gap-2"><p class="text-xs text-stone-600">Seuls les événements à venir s'affichent chez les clients.</p><button onclick="toggleNewEvent()" class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-thot-forest px-3.5 py-2 text-xs font-bold text-white shadow-sm">${ico("plus", "h-4 w-4 text-orange-300")}<span>Ajouter</span></button></div>
    ${state.creatingEvent ? `<form onsubmit="createEvent(event)" class="space-y-3 rounded-2xl border-2 border-thot-forest bg-white p-4 shadow-md"><div class="flex justify-between items-center"><h3 class="font-serif text-base font-bold text-thot-forest">Nouvel événement</h3><button type="button" onclick="toggleNewEvent()" class="text-xs text-stone-500">Fermer</button></div><div class="grid grid-cols-2 gap-2"><div><label class="text-[11px] font-semibold text-stone-600">Date début *</label><input id="ev-start" type="date" required value="${todayStr}" class="${inp}" /></div><div><label class="text-[11px] font-semibold text-stone-600">Date fin (facultatif)</label><input id="ev-end" type="date" class="${inp}" /></div></div><input id="ev-title" required placeholder="Titre de l'événement *" class="${inp}" /><input id="ev-time" placeholder="Horaires (ex : 10h–12h et 14h–17h)" class="${inp}" /><textarea id="ev-desc" rows="4" placeholder="Description..." class="${inp}"></textarea><button class="w-full rounded-xl bg-thot-gold py-2.5 text-xs font-bold text-white shadow-sm">Publier dans l'agenda</button></form>` : ""}
    ${state.editingEvent ? `<form onsubmit="saveEvent(event)" class="space-y-3 rounded-2xl border-2 border-thot-gold bg-orange-50/70 p-4"><div class="flex justify-between items-center"><h3 class="flex items-center gap-1.5 font-bold text-sm text-thot-ink">${ico("edit", "h-4 w-4 text-thot-gold")}<span>Modifier l'événement</span></h3><button type="button" onclick="editEvent(null)" class="text-xs text-stone-500">Fermer</button></div><input id="eev-date" type="date" required value="${state.editingEvent.event_date}" class="${inp}" /><input id="eev-title" required value="${esc(state.editingEvent.title)}" class="${inp}" placeholder="Titre" /><input id="eev-time" value="${esc(state.editingEvent.time_label || "")}" class="${inp}" placeholder="Horaires" /><textarea id="eev-desc" rows="4" class="${inp}" placeholder="Description">${esc(state.editingEvent.description || "")}</textarea><button class="w-full rounded-lg bg-thot-forest py-2 text-xs font-bold text-white">Enregistrer</button></form>` : ""}
    <div class="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white shadow-sm">${!state.allEvents.length ? `<p class="p-4 text-xs text-stone-500">Aucun événement enregistré.</p>` : state.allEvents.map((ev) => {
      const passed = ev.event_date < todayStr, [y, m, d] = ev.event_date.split("-").map(Number);
      return `<div class="flex items-start justify-between gap-2 p-3.5 ${passed ? "opacity-50" : ""}"><div><p class="text-[11px] font-bold ${passed ? "text-stone-400" : "text-thot-gold"}">${d} ${moisNoms[m - 1]} ${y}${passed ? " (passé)" : ""}</p><p class="text-xs font-bold text-thot-forest">${esc(ev.title)}</p>${ev.time_label ? `<p class="text-[11px] text-stone-500">${esc(ev.time_label)}</p>` : ""}</div><div class="flex shrink-0 gap-1"><button onclick="editEvent('${ev.id}')" class="rounded-lg border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-semibold text-thot-forest">${ico("edit", "h-3.5 w-3.5 text-thot-gold")}</button><button onclick="deleteEvent('${ev.id}')" class="rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] text-red-600">${ico("trash", "h-3.5 w-3.5")}</button></div></div>`;
    }).join("")}</div>
  </div>`;

  const filteredSuivi = suiviVouchers.filter((v) => state.suiviFilter === "all" || v.status === state.suiviFilter);
  const fBtn = (k, lbl) => `<button onclick="setSuiviFilter('${k}')" class="rounded-full border px-3 py-1 text-[11px] font-bold ${state.suiviFilter === k ? "border-thot-forest bg-thot-forest text-white" : "border-[#D1D5DB] bg-white text-stone-600"}">${lbl}</button>`;
  const suiviTabHtml = `<div class="space-y-4">
    <div class="flex items-center justify-between gap-3 rounded-2xl border border-thot-gold/60 bg-orange-50/70 p-4 shadow-sm">
      <div class="flex items-center gap-2.5"><span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-thot-gold text-white">${ico("crown", "h-4 w-4")}</span><div><p class="font-serif text-base font-bold text-thot-ink">${vipTotal} compte${vipTotal > 1 ? "s" : ""} avec -10 % à vie</p><p class="text-[11px] text-stone-600">Clients ayant l'avantage permanent activé.</p></div></div>
      <button onclick="openVipList()" class="shrink-0 rounded-lg bg-thot-forest px-3 py-1.5 text-xs font-bold text-white">Voir la liste</button>
    </div>
    <div class="flex items-center gap-1.5">${fBtn("all", "Toutes")}${fBtn("used", "Validées")}${fBtn("active", "En attente")}</div>
    <div class="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white shadow-sm">
      ${!filteredSuivi.length ? `<p class="p-4 text-xs text-stone-500">Aucune offre trouvée.</p>` : filteredSuivi.map((v) => {
        const used = v.status === "used", dt = new Date(used && v.used_at ? v.used_at : v.created_at).toLocaleDateString("fr-FR");
        return `<button onclick="selectCust('${v.customer_id}')" class="flex w-full items-start justify-between gap-2 p-3.5 text-left hover:bg-stone-50">
          <div>
            <p class="text-xs font-bold text-thot-forest">${esc(v.customers?.full_name || "Client")}</p>
            <p class="text-[11px] text-stone-500">${esc(v.customers?.email || "")}</p>
            <p class="mt-1 text-xs font-semibold text-thot-ink">${esc(v.reward_title)}</p>
            <p class="text-[10px] text-stone-400">${dt}${v.points_cost ? ` • ${v.points_cost} pts` : ""}</p>
          </div>
          <span class="shrink-0 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${used ? "bg-blue-50 text-thot-forest" : "bg-orange-100 text-thot-gold"}">${used ? "Validée" : "En attente"}</span>
        </button>`;
      }).join("")}
    </div>
  </div>`;

  const selBday = state.selected?.birth_day && state.selected?.birth_month ? `${state.selected.birth_day} ${moisNoms[state.selected.birth_month - 1]}` : null;

  const caisseTabHtml = `<div class="space-y-5">
    <div id="notif-banner" class="hidden flex items-center gap-2 rounded-xl border-2 border-thot-gold bg-orange-50 p-3 text-xs font-bold text-thot-ink"></div>
    <div class="flex flex-wrap gap-2">
      <button onclick="toggleScan()" class="inline-flex items-center gap-1.5 rounded-xl bg-thot-forest px-3.5 py-2.5 text-xs font-bold text-white shadow-sm">${ico("qr", "h-4 w-4 text-orange-300")}<span>${state.scanning ? "Fermer caméra" : "Scanner QR"}</span></button>
      <button onclick="toggleNewForm()" class="inline-flex items-center gap-1.5 rounded-xl border border-thot-forest bg-white px-3.5 py-2.5 text-xs font-bold text-thot-forest">${ico("plus", "h-4 w-4 text-thot-gold")}<span>Nouveau client</span></button>
      <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700">${ico("download", "h-4 w-4 text-thot-forest")}<span>Importer CSV</span><input type="file" accept=".csv" onchange="importCsv(event)" class="hidden" /></label>
      <button onclick="exportCsv()" class="inline-flex items-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700">${ico("upload", "h-4 w-4 text-thot-gold")}<span>Export</span></button>
    </div>
    <div class="${state.scanning ? "" : "hidden"} rounded-xl overflow-hidden bg-black p-2"><div id="qr-reader" class="mx-auto max-w-sm"></div></div>
    <form id="new-client-form" onsubmit="createClient(event)" class="hidden space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm"><h3 class="font-bold text-thot-forest">Nouveau client</h3><div class="grid grid-cols-2 gap-2"><input id="nc-first" required placeholder="Prénom *" class="${inp}" /><input id="nc-last" required placeholder="Nom *" class="${inp}" /></div><input id="nc-email" type="email" required placeholder="Adresse e-mail *" class="${inp}" /><button class="rounded-lg bg-thot-forest px-4 py-2 text-xs font-bold text-white">Créer la carte</button></form>
    ${state.selected ? `<div id="selected-card" class="scroll-mt-4 space-y-4 rounded-2xl border-2 border-thot-forest bg-white p-5 shadow-md">
      <div class="flex justify-between items-start"><div><h3 class="font-serif text-xl font-bold text-thot-forest">${esc(state.selected.full_name)}</h3>${vip ? `<span class="mt-1 inline-flex items-center gap-1 rounded-full bg-thot-gold px-2.5 py-0.5 text-[11px] font-bold text-white">${ico("crown", "h-3 w-3 text-white")}<span>Récompense active : -10 % à vie</span></span>` : ""}<p class="text-xs text-stone-500 mt-1">${esc(state.selected.email || "Aucun e-mail")} <button type="button" onclick="toggleEditCust()" class="ml-1 underline text-thot-forest font-semibold">Modifier</button></p>${selBday ? `<p class="flex items-center gap-1.5 text-xs text-stone-700 mt-1">${ico("cake", "h-3.5 w-3.5 text-thot-gold")}<span>Anniversaire : <strong>${selBday}</strong></span> <button type="button" onclick="resetCustBday()" class="ml-1 underline text-[11px] text-stone-500">Réinitialiser</button></p>` : ""}<p class="mt-2 text-2xl font-extrabold text-thot-forest">${state.selected.points} <span class="text-sm font-normal text-thot-gold">points</span></p></div><button onclick="clearSelected()" class="text-sm text-stone-400 px-2">✕</button></div>
      ${state.editingCust ? `<form onsubmit="saveCustInfo(event)" class="space-y-2 rounded-xl border border-blue-200 bg-blue-50/50 p-3"><input id="ec-name" required value="${esc(state.selected.full_name)}" placeholder="Nom et prénom *" class="${inp}" /><input id="ec-email" type="email" value="${esc(state.selected.email || "")}" placeholder="Adresse e-mail" class="${inp}" /><div class="flex gap-2"><button class="rounded-lg bg-thot-forest px-3 py-1.5 text-xs font-bold text-white">Enregistrer</button><button type="button" onclick="toggleEditCust()" class="rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-xs text-stone-600">Annuler</button></div></form>` : ""}
      <label class="flex items-start gap-2.5 rounded-xl border ${vip ? "border-thot-gold bg-orange-50/70" : "border-stone-200 bg-stone-50"} p-3 cursor-pointer"><input type="checkbox" ${vip ? "checked" : ""} onchange="toggleVip(this.checked)" class="mt-0.5 h-4 w-4 accent-[#EA580C]" /><div><p class="text-xs font-bold text-thot-ink">Vos récompenses actives : 10 % à vie</p><p class="text-[11px] text-stone-600 leading-snug mt-0.5">Livres en boutique uniquement : hors promos/offres fidélité, hors jeux et salon de thé, hors déstockage/kilo/sac, hors box/calendriers.</p></div></label>
      ${state.vouchers.length ? `<div class="space-y-2 rounded-xl border border-orange-200 bg-orange-50 p-3"><p class="text-xs font-bold uppercase text-thot-gold">Bons à valider</p>${state.vouchers.map((v) => `<div class="flex items-center justify-between gap-2"><div><span class="text-sm font-semibold">${esc(v.reward_title)}</span><p class="font-mono text-[11px] text-stone-600">${esc(v.code)} • ${new Date(v.created_at).toLocaleDateString("fr-FR")}${v.points_cost ? " • " + v.points_cost + " pts" : ""}</p></div><div class="flex shrink-0 gap-1.5"><button onclick="useVoucher('${v.id}')" class="rounded-lg bg-thot-forest px-3 py-1.5 text-xs font-bold text-white">Valider</button><button onclick="cancelVoucher('${v.id}')" class="rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs font-bold text-red-700">Annuler</button></div></div>`).join("")}</div>` : ""}
      <div class="space-y-2"><div class="flex flex-wrap gap-2"><input id="pts-val" type="text" inputmode="decimal" oninput="updatePreview()" placeholder="Montant € (1€ = 5 pts)" class="w-44 rounded-lg border border-[#D1D5DB] bg-white p-2 text-sm outline-none focus:border-thot-forest" /><input id="pts-reason" type="text" value="Achat boutique" class="flex-1 min-w-[130px] rounded-lg border border-[#D1D5DB] bg-white p-2 text-sm outline-none focus:border-thot-forest" /></div><div class="flex items-center justify-between text-xs"><label class="flex items-center gap-1.5 text-stone-600"><input id="pts-direct" type="checkbox" onchange="updatePreview()" /> Saisir en points directs</label><span id="pts-preview" class="font-bold text-thot-gold"></span></div><div class="flex gap-2"><button type="button" onclick="adjustPoints(1)" class="flex-1 rounded-lg bg-thot-forest px-4 py-2 text-sm font-bold text-white">+ Créditer</button><button type="button" onclick="adjustPoints(-1)" class="flex-1 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-bold text-red-700">− Retirer</button></div></div>
      <div class="pt-3 border-t border-stone-200"><p class="text-xs font-bold uppercase text-stone-500 mb-2">Historique du client</p><div class="max-h-48 overflow-y-auto divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50">${!txs.length ? `<p class="p-3 text-xs text-stone-500">Aucun mouvement.</p>` : txs.map((t) => `<div class="flex items-center justify-between px-3 py-2 text-xs"><div><p class="font-medium">${esc(t.reason)}</p><p class="text-[10px] text-stone-400">${new Date(t.created_at).toLocaleDateString("fr-FR")}</p></div><span class="font-bold ${t.points_delta >= 0 ? "text-thot-forest" : "text-thot-gold"}">${t.points_delta >= 0 ? "+" + t.points_delta : t.points_delta} pts</span></div>`).join("")}</div></div>
      ${state.selected.role !== "staff" ? `<button type="button" onclick="deleteCust()" class="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">${ico("trash", "h-3.5 w-3.5")}<span>Supprimer cette fiche client</span></button>` : ""}
    </div>` : ""}
    <div id="staff-list-wrap" class="scroll-mt-4 space-y-2">
      <input id="search-input" placeholder="Chercher nom, e-mail ou code..." value="${esc(state.searchQuery)}" oninput="onSearch(this.value)" class="${inp}" />
      <div class="flex flex-wrap items-center justify-between gap-2 px-1">
        <div id="staff-meta" class="flex items-center gap-2 text-xs text-stone-600"></div>
        <button type="button" onclick="toggleVipFilter()" class="inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-colors ${state.onlyVip ? "border-thot-gold bg-thot-gold text-white" : "border-[#D1D5DB] bg-white text-thot-forest hover:bg-orange-50"}">${ico("crown", "h-3 w-3")}<span>-10 % uniquement</span></button>
      </div>
      <div id="staff-list" class="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white"></div>
      <div id="staff-pager" class="flex flex-wrap items-center justify-center gap-1.5 pt-1"></div>
    </div>
  </div>`;

  appEl.innerHTML = headerHtml() + flashHtml() + `<div class="space-y-4">
    ${showBackup ? `<div id="backup-reminder" class="flex items-center justify-between gap-2 rounded-xl border-2 border-blue-300 bg-blue-50 p-3 text-xs text-thot-forest"><div class="flex items-center gap-2">${ico("upload", "h-4 w-4 text-thot-gold")}<span><strong>Rappel sauvegarde (${jour === 1 ? "1er" : "15"} du mois) :</strong> téléchargez une copie de vos clients.</span></div><div class="flex shrink-0 gap-1.5"><button onclick="exportCsv()" class="rounded-lg bg-thot-forest px-2.5 py-1.5 font-bold text-white">Exporter</button><button onclick="dismissBackup()" class="px-1.5 text-stone-500">✕</button></div></div>` : ""}
    ${showDuelCheck ? `<div id="duel-reminder" class="rounded-xl border-2 border-thot-gold bg-orange-50 p-3 text-xs text-thot-ink space-y-2"><div><strong>Rappel du 20 :</strong> vérifiez le duel de <strong>${moisNoms[nextMonth - 1]}</strong> :<br/><span class="text-[11px] text-stone-700">${esc(nextSummary)}</span></div><div class="flex gap-2"><button onclick="setCaisseTab('duels')" class="rounded-lg bg-thot-forest px-3 py-1 font-bold text-white">Voir / Modifier</button><button onclick="dismissDuelCheck()" class="rounded-lg border border-stone-300 bg-white px-3 py-1 font-semibold text-stone-600">C'est bon</button></div></div>` : ""}
    <div class="flex border-b border-stone-300">
      <button onclick="setCaisseTab('caisse')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[11px] font-bold ${cTab === "caisse" ? "border-thot-gold text-thot-forest" : "border-transparent text-stone-500"}">${ico("store", `h-3.5 w-3.5 ${cTab === "caisse" ? "text-thot-gold" : ""}`)}<span>Caisse</span></button>
      <button onclick="setCaisseTab('duels')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[11px] font-bold ${cTab === "duels" ? "border-thot-gold text-thot-forest" : "border-transparent text-stone-500"}">${ico("swords", `h-3.5 w-3.5 ${cTab === "duels" ? "text-thot-gold" : ""}`)}<span>Duels</span></button>
      <button onclick="setCaisseTab('agenda')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[11px] font-bold ${cTab === "agenda" ? "border-thot-gold text-thot-forest" : "border-transparent text-stone-500"}">${ico("calendar", `h-3.5 w-3.5 ${cTab === "agenda" ? "text-thot-gold" : ""}`)}<span>Agenda</span></button>
      <button onclick="setCaisseTab('suivi')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-[11px] font-bold ${cTab === "suivi" ? "border-thot-gold text-thot-forest" : "border-transparent text-stone-500"}">${ico("gift", `h-3.5 w-3.5 ${cTab === "suivi" ? "text-thot-gold" : ""}`)}<span>Suivi</span></button>
    </div>
    ${cTab === "duels" ? duelsTabHtml : cTab === "agenda" ? agendaTabHtml : cTab === "suivi" ? suiviTabHtml : caisseTabHtml}
  </div>`;

  if (!window._rtVouchers) { window._rtVouchers = sb.channel("vouchers-caisse").on("postgres_changes", { event: "*", schema: "public", table: "vouchers" }, () => { if (state.customer?.role === "staff" && state.staffMode && state.caisseTab === "caisse") window.refreshList(); }).subscribe(); }
  if (!window._caissePoll) { window._caissePoll = setInterval(() => { if (state.customer?.role === "staff" && state.staffMode && state.caisseTab === "caisse" && !state.scanning) window.refreshList(); }, 10000); }
  if (cTab === "caisse") await window.refreshList();
};

window.refreshList = async () => {
  const PER_PAGE = 200;
  const q = state.searchQuery.trim().replace(/[,()]/g, "");
  const { data: actV } = await sb.from("vouchers").select("customer_id, reward_title, created_at").eq("status", "active").order("created_at", { ascending: false });
  const activeMap = new Map(); (actV || []).forEach((v) => { if (!activeMap.has(v.customer_id)) activeMap.set(v.customer_id, v.reward_title); });
  state.activeCount = (actV || []).length;
  const banner = document.getElementById("notif-banner");
  if (banner) { if (state.activeCount > 0) { banner.classList.remove("hidden"); banner.innerHTML = `${ico("bell", "h-4 w-4 text-thot-gold")}<span>${state.activeCount} bon${state.activeCount > 1 ? "s" : ""} en attente en caisse (en haut de liste).</span>`; } else banner.classList.add("hidden"); }

  let page = state.caissePage || 0;
  let req = sb.from("customers").select("*", { count: "exact" }).order("full_name", { ascending: true });
  if (state.onlyVip) req = req.eq("vip_lifetime", true);
  if (q) req = req.or(`full_name.ilike.%${q}%,email.ilike.%${q}%,card_code.ilike.%${q}%,phone.ilike.%${q}%`);
  const from = page * PER_PAGE;
  const { data: list, count } = await req.range(from, from + PER_PAGE - 1);
  const total = count || 0;
  const totalPages = Math.max(1, Math.ceil(total / PER_PAGE));
  if (page >= totalPages) { state.caissePage = totalPages - 1; return window.refreshList(); }

  let rows = list || [];
  const activeIds = [...activeMap.keys()];
  if (!q && !state.onlyVip && page === 0 && activeIds.length > 0) {
    const miss = activeIds.filter((id) => !rows.some((c) => c.id === id));
    if (miss.length) { const { data: ex } = await sb.from("customers").select("*").in("id", miss); rows = [...(ex || []), ...rows]; }
    rows.sort((a, b) => {
      const ia = activeIds.indexOf(a.id), ib = activeIds.indexOf(b.id);
      if (ia !== -1 || ib !== -1) { if (ia !== -1 && ib !== -1) return ia - ib; return ia !== -1 ? -1 : 1; }
      return (a.full_name || "").localeCompare(b.full_name || "", "fr", { sensitivity: "base" });
    });
  } else {
    rows.sort((a, b) => (a.full_name || "").localeCompare(b.full_name || "", "fr", { sensitivity: "base" }));
  }

  const meta = document.getElementById("staff-meta");
  if (meta) {
    const label = q ? `${total} résultat${total > 1 ? "s" : ""}` : state.onlyVip ? `${total} compte${total > 1 ? "s" : ""} -10 %` : `${total} compte${total > 1 ? "s" : ""} au total`;
    meta.innerHTML = `<span class="font-bold text-thot-forest">${label}</span>${totalPages > 1 ? `<span>• Page ${page + 1} / ${totalPages}</span>` : ""}`;
  }

  const box = document.getElementById("staff-list");
  if (box) box.innerHTML = !rows.length ? `<p class="p-4 text-xs text-stone-500">Aucun compte trouvé.</p>` : rows.map((c) => {
    const bon = activeMap.get(c.id);
    return `<button onclick="selectCust('${c.id}')" class="flex w-full items-center justify-between px-4 py-3 text-left ${bon ? "bg-orange-50/70 hover:bg-orange-100/60" : "hover:bg-stone-50"}"><div><div class="flex items-center gap-2"><p class="font-semibold text-thot-ink">${esc(c.full_name)}</p>${c.vip_lifetime ? `<span class="inline-flex items-center gap-0.5 rounded bg-orange-100 px-1.5 py-0.5 text-[10px] font-bold text-thot-gold">${ico("crown", "h-3 w-3")}<span>-10%</span></span>` : ""}${bon ? `<span class="h-2.5 w-2.5 rounded-full bg-thot-gold"></span>` : ""}</div><p class="text-xs ${bon ? "font-semibold text-thot-gold" : "text-stone-500"}">${bon ? esc(bon) : esc(c.email || "Aucun e-mail")}</p></div><span class="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-thot-forest">${c.points} pts</span></button>`;
  }).join("");

  const pager = document.getElementById("staff-pager");
  if (pager) {
    if (totalPages <= 1) pager.innerHTML = "";
    else {
      const btnCls = (act) => act ? "bg-thot-forest text-white border-thot-forest" : "bg-white text-thot-forest border-[#D1D5DB] hover:bg-blue-50";
      const pagesHtml = Array.from({ length: totalPages }, (_, i) => `<button onclick="goStaffPage(${i})" class="h-8 min-w-[32px] rounded-lg border px-2 text-xs font-bold ${btnCls(i === page)}">${i + 1}</button>`).join("");
      pager.innerHTML = `<button ${page > 0 ? `onclick="goStaffPage(${page - 1})"` : "disabled"} class="rounded-lg border px-3 py-1.5 text-xs font-semibold ${page > 0 ? "border-[#D1D5DB] bg-white text-thot-forest" : "border-stone-200 bg-stone-50 text-stone-300 cursor-not-allowed"}">← Précédent</button>${pagesHtml}<button ${page < totalPages - 1 ? `onclick="goStaffPage(${page + 1})"` : "disabled"} class="rounded-lg border px-3 py-1.5 text-xs font-semibold ${page < totalPages - 1 ? "border-[#D1D5DB] bg-white text-thot-forest" : "border-stone-200 bg-stone-50 text-stone-300 cursor-not-allowed"}">Suivant →</button>`;
    }
  }
};

window.toggleVipFilter = () => { state.onlyVip = !state.onlyVip; state.caissePage = 0; render(); };
window.openVipList = () => { state.onlyVip = true; state.caissePage = 0; state.caisseTab = "caisse"; render(); };
window.setSuiviFilter = (f) => { state.suiviFilter = f; render(); };
window.goStaffPage = async (p) => { state.caissePage = Math.max(0, p); await window.refreshList(); document.getElementById("staff-list-wrap")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
window.toggleEditCust = () => { state.editingCust = !state.editingCust; render(); };
window.saveCustInfo = async (e) => {
  e.preventDefault(); if (!state.selected) return;
  const full_name = document.getElementById("ec-name").value.trim(), email = document.getElementById("ec-email").value.trim().toLowerCase() || null;
  const { data, error } = await sb.from("customers").update({ full_name, email }).eq("id", state.selected.id).select().single();
  if (error) state.err = frError(error.message); else { state.selected = data; state.editingCust = false; state.msg = "Fiche client mise à jour."; }
  render();
};
window.toggleNewEvent = () => { state.creatingEvent = !state.creatingEvent; state.editingEvent = null; render(); };
window.editEvent = (id) => { state.creatingEvent = false; state.editingEvent = id ? (state.allEvents || []).find((x) => x.id === id) || null : null; render(); };
window.createEvent = async (e) => {
  e.preventDefault();
  const start = document.getElementById("ev-start").value, end = document.getElementById("ev-end").value || start, title = document.getElementById("ev-title").value.trim(), time_label = document.getElementById("ev-time").value.trim(), description = document.getElementById("ev-desc").value.trim();
  if (end < start) { state.err = "La date de fin doit être après la date de début."; return render(); }
  const inserts = []; let cur = new Date(start + "T12:00:00"), stop = new Date(end + "T12:00:00");
  while (cur <= stop && inserts.length < 31) { inserts.push({ event_date: `${cur.getFullYear()}-${String(cur.getMonth() + 1).padStart(2, "0")}-${String(cur.getDate()).padStart(2, "0")}`, title, time_label, description }); cur.setDate(cur.getDate() + 1); }
  const { error } = await sb.from("events").insert(inserts);
  if (error) state.err = frError(error.message); else { state.creatingEvent = false; state.msg = `${inserts.length} événement${inserts.length > 1 ? "s créés" : " créé"} dans l'agenda.`; }
  render();
};
window.saveEvent = async (e) => {
  e.preventDefault(); if (!state.editingEvent) return;
  const { error } = await sb.from("events").update({ event_date: document.getElementById("eev-date").value, title: document.getElementById("eev-title").value.trim(), time_label: document.getElementById("eev-time").value.trim(), description: document.getElementById("eev-desc").value.trim() }).eq("id", state.editingEvent.id);
  if (error) state.err = frError(error.message); else { state.editingEvent = null; state.msg = "Événement mis à jour."; }
  render();
};
window.deleteEvent = async (id) => {
  const ev = (state.allEvents || []).find((x) => x.id === id); if (!ev || !confirm(`Supprimer l'événement « ${ev.title} » du ${ev.event_date} ?`)) return;
  const { error } = await sb.from("events").delete().eq("id", id);
  if (error) state.err = frError(error.message); else state.msg = "Événement supprimé.";
  render();
};
window.toggleNewDuel = () => { state.creatingDuel = !state.creatingDuel; state.editingReward = null; render(); };
window.createDuel = async (e) => {
  e.preventDefault();
  const m = parseInt(document.getElementById("nd-month").value, 10), y = parseInt(document.getElementById("nd-year").value, 10), moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  if ((state.allDuels || []).some((r) => r.year === y && r.duel_month === m)) { state.err = `Un duel existe déjà pour ${moisNoms[m - 1]} ${y}. Modifiez-le ou choisissez un autre mois.`; return render(); }
  const { error } = await sb.from("rewards").insert([{ icon: document.getElementById("nd-i1").value || "cadeau", title: document.getElementById("nd-t1").value.trim(), description: document.getElementById("nd-d1").value.trim(), points_cost: parseInt(document.getElementById("nd-p1").value, 10), year: y, duel_month: m, sort_order: 1, active: true }, { icon: document.getElementById("nd-i2").value || "cadeau", title: document.getElementById("nd-t2").value.trim(), description: document.getElementById("nd-d2").value.trim(), points_cost: parseInt(document.getElementById("nd-p2").value, 10), year: y, duel_month: m, sort_order: 2, active: true }]);
  if (error) state.err = frError(error.message); else { state.creatingDuel = false; state.msg = `Duel de ${moisNoms[m - 1]} ${y} créé.`; }
  render();
};
window.swapDuels = async (y1, m1, y2, m2) => { state.err = null; state.msg = null; state.editingReward = null; const { error } = await sb.rpc("staff_swap_duels", { p_y1: y1, p_m1: m1, p_y2: y2, p_m2: m2 }); if (error) state.err = frError(error.message); else state.msg = "Ordre des duels mis à jour."; render(); };
window.resetCustBday = async () => { if (!state.selected || !confirm(`Réinitialiser l'anniversaire de ${state.selected.full_name} ?`)) return; const { error } = await sb.from("customers").update({ birth_day: null, birth_month: null }).eq("id", state.selected.id); if (error) state.err = frError(error.message); else { state.selected.birth_day = null; state.selected.birth_month = null; state.msg = "Anniversaire réinitialisé."; } render(); };
window.dismissBackup = () => { const n = new Date(); localStorage.setItem("thot_last_backup_day", `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`); document.getElementById("backup-reminder")?.remove(); };
window.dismissDuelCheck = () => { const n = new Date(); localStorage.setItem("thot_duel_check_month", `${n.getFullYear()}-${n.getMonth() + 1}`); document.getElementById("duel-reminder")?.remove(); };
window.editReward = (id) => { state.creatingDuel = false; state.editingReward = id ? (state.allDuels || []).find((x) => x.id === id) || null : null; render(); };
window.saveReward = async (e) => { e.preventDefault(); if (!state.editingReward) return; const { error } = await sb.from("rewards").update({ points_cost: parseInt(document.getElementById("ed-pts").value, 10), title: document.getElementById("ed-title").value.trim(), description: document.getElementById("ed-desc").value.trim() }).eq("id", state.editingReward.id); if (error) state.err = frError(error.message); else { state.editingReward = null; state.msg = "Offre mise à jour."; } render(); };
window.exportCsv = async () => { state.err = null; state.msg = null; let all = [], from = 0; while (true) { const { data, error } = await sb.from("customers").select("full_name,email,phone,card_code,points,vip_lifetime,role,created_at").order("full_name").range(from, from + 999); if (error) { state.err = frError(error.message); return render(); } all = all.concat(data || []); if (!data || data.length < 1000) break; from += 1000; } const rows = all.map((c) => ({ Nom: c.full_name, Email: c.email || "", Telephone: c.phone || "", Code_Carte: c.card_code, Points: c.points, VIP_10_pourcent: c.vip_lifetime ? "Oui" : "Non", Role: c.role, Date_Creation: new Date(c.created_at).toLocaleDateString("fr-FR") })); const csv = "\uFEFF" + window.Papa.unparse(rows, { delimiter: ";" }); const a = document.createElement("a"), n = new Date(), d = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`; a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" })); a.download = `sauvegarde-thot-${d}.csv`; a.click(); URL.revokeObjectURL(a.href); localStorage.setItem("thot_last_backup_day", `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`); state.msg = `Sauvegarde téléchargée (${all.length} fiches).`; render(); };
window.toggleVip = async (chk) => { const { error } = await sb.from("customers").update({ vip_lifetime: chk }).eq("id", state.selected.id); if (error) state.err = frError(error.message); else { state.selected.vip_lifetime = chk; state.msg = chk ? "-10 % à vie activé." : "-10 % à vie désactivé."; } render(); };
window.updatePreview = () => { const n = parseFloat((document.getElementById("pts-val")?.value || "").replace(",", ".")), d = document.getElementById("pts-direct")?.checked, o = document.getElementById("pts-preview"); if (!o) return; o.textContent = !isNaN(n) && n > 0 ? `= ${d ? Math.floor(n) : Math.floor(n * 5)} points` : ""; };
window.onSearch = (v) => { state.searchQuery = v; state.caissePage = 0; window.refreshList(); };
window.selectCust = async (id) => { const { data } = await sb.from("customers").select("*").eq("id", id).single(); state.selected = data; state.editingCust = false; state.caisseTab = "caisse"; state.msg = null; state.err = null; await render(); document.getElementById("selected-card")?.scrollIntoView({ behavior: "smooth", block: "start" }); };
window.clearSelected = () => { state.selected = null; state.editingCust = false; render(); };
window.toggleNewForm = () => document.getElementById("new-client-form").classList.toggle("hidden");
window.createClient = async (e) => { e.preventDefault(); const fn = document.getElementById("nc-first").value.trim(), ln = document.getElementById("nc-last").value.trim(), em = document.getElementById("nc-email").value.trim().toLowerCase(), code = "THOT-" + Math.random().toString(36).substring(2, 8).toUpperCase(); const { data, error } = await sb.from("customers").insert({ full_name: `${fn} ${ln}`, email: em, card_code: code, points: 0 }).select().single(); if (error) state.err = frError(error.message); else { state.selected = data; state.msg = "Client créé. Il peut maintenant se connecter avec son e-mail."; } render(); };
window.deleteCust = async () => { if (!state.selected || !confirm(`Supprimer définitivement la fiche de ${state.selected.full_name} et tous ses points ?`)) return; const { error } = await sb.rpc("staff_delete_customer", { p_customer_id: state.selected.id }); if (error) state.err = frError(error.message); else { state.msg = `Fiche de ${state.selected.full_name} supprimée.`; state.selected = null; } render(); };
window.adjustPoints = async (sign) => { const n = parseFloat((document.getElementById("pts-val")?.value || "").replace(",", ".")), d = document.getElementById("pts-direct")?.checked, pts = d ? Math.floor(n) : Math.floor(n * 5); if (isNaN(pts) || pts <= 0) return; let r = document.getElementById("pts-reason").value; if (sign < 0) { if (!confirm(`Retirer ${pts} points à ${state.selected.full_name} ?`)) return; if (r === "Achat boutique") r = "Retrait / Correction"; } const { data: tot, error } = await sb.rpc("staff_add_points", { p_customer_id: state.selected.id, p_points: sign * pts, p_reason: r }); if (error) state.err = frError(error.message); else { state.selected.points = tot; state.msg = `${sign > 0 ? "+" : "-"}${pts} pts enregistrés.`; } render(); };
window.useVoucher = async (id) => { const v = state.vouchers.find((x) => x.id === id); if (!v || !confirm(`Valider "${v.reward_title}" ?`)) return; const { error } = await sb.rpc("staff_use_voucher", { p_voucher_id: id }); if (error) state.err = frError(error.message); else { state.msg = `Bon "${v.reward_title}" validé.`; if (v.points_cost >= 4995 || (v.reward_title || "").includes("à vie")) state.selected.vip_lifetime = true; } render(); };
window.cancelVoucher = async (id) => { const v = state.vouchers.find((x) => x.id === id); if (!v || !confirm(`Annuler "${v.reward_title}" et rendre ${v.points_cost} pts ?`)) return; const { data: tot, error } = await sb.rpc("staff_cancel_voucher", { p_voucher_id: id }); if (error) state.err = frError(error.message); else { state.selected.points = tot; state.msg = v.points_cost > 0 ? `Bon annulé et ${v.points_cost} pts rendus.` : "Bon annulé."; } render(); };
window.importCsv = (e) => { const f = e.target.files?.[0]; if (!f) return; window.Papa.parse(f, { header: true, skipEmptyLines: true, complete: async (res) => { const rows = res.data.map((row) => { const get = (ks) => { const k = Object.keys(row).find((c) => ks.some((t) => c.toLowerCase().includes(t))); return k ? String(row[k] ?? "") : ""; }; const vipTxt = get(["vip", "10", "vie"]).trim().toLowerCase(); const rawMail = get(["email", "e-mail", "mail", "courriel"]).trim().toLowerCase(); return { full_name: get(["nom", "name", "client", "prenom", "prénom"]), email: rawMail.includes("@") ? rawMail : "", phone: get(["tel", "tél", "phone", "mobile"]), card_code: get(["code_carte", "carte", "card"]), points: parseInt(get(["point", "pts", "solde"]) || "0", 10) || 0, vip_lifetime: ["oui", "yes", "true", "1", "x"].includes(vipTxt) }; }); const { data: resImp, error } = await sb.rpc("staff_import_customers", { p_rows: rows }); if (error) state.err = "Erreur import : " + frError(error.message); else state.msg = `Import terminé : ${resImp?.created ?? 0} créé(s), ${resImp?.updated ?? 0} mis à jour (aucun doublon).`; e.target.value = ""; render(); } }); };
window.toggleScan = async () => { if (state.scanning && state.qrScanner) { await state.qrScanner.stop().catch(() => {}); state.scanning = false; return render(); } state.scanning = true; await render(); const sc = new window.Html5Qrcode("qr-reader"); state.qrScanner = sc; sc.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 220, height: 220 } }, async (txt) => { await sc.stop().catch(() => {}); state.scanning = false; const code = txt.trim().toUpperCase(); if (code.startsWith("BON-") || code.startsWith("ANNIV-")) { const { data: v } = await sb.from("vouchers").select("*").eq("code", code).single(); if (v) { const { data: c } = await sb.from("customers").select("*").eq("id", v.customer_id).single(); state.selected = c || null; } else state.err = `Bon ${code} introuvable.`; } else { const { data: c } = await sb.from("customers").select("*").eq("card_code", code).single(); if (c) state.selected = c; else state.err = `Carte ${code} introuvable.`; } render(); }, () => {}).catch(() => { state.scanning = false; state.err = "Caméra refusée ou indisponible."; render(); }); };
