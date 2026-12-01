window.setCaisseTab = (t) => { state.caisseTab = t; state.msg = null; state.err = null; render(); };

window.renderStaff = async () => {
  state.caisseTab = state.caisseTab || "caisse";
  const cTab = state.caisseTab;
  state.vouchers = [];
  let txs = [];

  const [{ data: allDuels }, selRes] = await Promise.all([
    sb.from("rewards").select("*").eq("active", true).not("duel_month", "is", null).order("year").order("duel_month").order("sort_order"),
    state.selected ? Promise.all([
      sb.from("vouchers").select("*").eq("customer_id", state.selected.id).eq("status", "active"),
      sb.from("transactions").select("*").eq("customer_id", state.selected.id).order("created_at", { ascending: false }).limit(20)
    ]) : Promise.resolve([null, null])
  ]);
  state.allDuels = allDuels || [];
  if (state.selected && selRes[0]) { state.vouchers = selRes[0].data || []; txs = selRes[1].data || []; }

  const vip = !!state.selected?.vip_lifetime;
  const now = new Date();
  const jour = now.getDate();
  const moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${jour}`;
  const monthKey = `${now.getFullYear()}-${now.getMonth() + 1}`;
  const nextMonth = (now.getMonth() + 1) % 12 + 1;
  const nextDuels = state.allDuels.filter((r) => r.duel_month === nextMonth);
  const nextSummary = nextDuels.length === 2
    ? `${nextDuels[0].icon} ${nextDuels[0].title} (${nextDuels[0].points_cost} pts) VS ${nextDuels[1].icon} ${nextDuels[1].title} (${nextDuels[1].points_cost} pts)`
    : "Pas encore de duel complet configuré pour ce mois.";

  const showBackup = (jour === 1 || jour === 15) && localStorage.getItem("thot_last_backup_day") !== todayKey;
  const showDuelCheck = jour === 20 && localStorage.getItem("thot_duel_check_month") !== monthKey;

  const duelsByMonth = new Map();
  state.allDuels.forEach((r) => {
    const k = `${r.year}-${r.duel_month}`;
    if (!duelsByMonth.has(k)) duelsByMonth.set(k, { year: r.year, month: r.duel_month, items: [] });
    duelsByMonth.get(k).items.push(r);
  });

  const duelsTabHtml = `<div class="space-y-4">
    ${state.editingReward ? `<form onsubmit="saveReward(event)" class="space-y-3 rounded-2xl border-2 border-indigo-400 bg-indigo-50 p-4">
      <div class="flex justify-between items-center"><h3 class="font-bold text-sm text-indigo-950">✏️ Modifier l'offre</h3><button type="button" onclick="editReward(null)" class="text-xs text-gray-500">✕</button></div>
      <div class="flex gap-2">
        <input id="ed-icon" required value="${esc(state.editingReward.icon || "🎁")}" class="w-16 rounded-lg border p-2 text-center text-sm bg-white" />
        <input id="ed-pts" type="number" required value="${state.editingReward.points_cost}" class="w-28 rounded-lg border p-2 text-sm bg-white" placeholder="Points" />
      </div>
      <input id="ed-title" required value="${esc(state.editingReward.title)}" class="w-full rounded-lg border p-2 text-sm bg-white" placeholder="Titre" />
      <input id="ed-desc" value="${esc(state.editingReward.description || "")}" class="w-full rounded-lg border p-2 text-sm bg-white" placeholder="Description" />
      <button class="w-full rounded-lg bg-indigo-700 py-2 text-xs font-bold text-white">Enregistrer l'offre</button>
    </form>` : ""}
    ${[...duelsByMonth.values()].map((g) => {
      const mNom = moisNoms[g.month - 1];
      const isNext = g.month === nextMonth;
      const isCurr = g.month === (now.getMonth() + 1);
      return `<div class="rounded-2xl border ${isNext ? "border-2 border-indigo-400 bg-white" : isCurr ? "border-2 border-thot-forest bg-white" : "border-stone-200 bg-white"} p-4 space-y-2.5 shadow-sm">
        <div class="flex items-center justify-between">
          <h3 class="font-serif font-bold capitalize">${mNom} ${g.year}</h3>
          ${isCurr ? `<span class="rounded-full bg-thot-forest px-2 py-0.5 text-[10px] font-bold text-white">En cours</span>` : isNext ? `<span class="rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">Mois suivant</span>` : ""}
        </div>
        <div class="divide-y divide-stone-100">
          ${g.items.map((r) => `<div class="flex items-center justify-between gap-2 py-2">
            <div>
              <p class="text-xs font-bold">${esc(r.icon)} ${esc(r.title)} <span class="text-thot-forest">(${r.points_cost} pts)</span></p>
              <p class="text-[11px] text-gray-500">${esc(r.description || "")}</p>
            </div>
            <button onclick="editReward('${r.id}')" class="shrink-0 rounded-lg border border-stone-300 px-2.5 py-1 text-[11px] font-semibold">✏️ Modifier</button>
          </div>`).join("")}
        </div>
      </div>`;
    }).join("")}
  </div>`;

  const selBday = state.selected?.birth_day && state.selected?.birth_month ? `${state.selected.birth_day} ${moisNoms[state.selected.birth_month - 1]}` : null;

  const caisseTabHtml = `<div class="space-y-5">
    <div id="notif-banner" class="hidden rounded-xl border-2 border-red-400 bg-red-50 p-3 text-xs font-bold text-red-900"></div>
    <div class="flex flex-wrap gap-2">
      <button onclick="toggleScan()" class="rounded-xl bg-thot-forest px-4 py-2.5 text-sm font-bold text-white">${state.scanning ? "Fermer caméra" : "📷 Scanner QR"}</button>
      <button onclick="toggleNewForm()" class="rounded-xl border border-thot-forest bg-white px-4 py-2.5 text-sm font-bold text-thot-forest">+ Nouveau client</button>
      <label class="cursor-pointer rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700">📄 Importer CSV<input type="file" accept=".csv" onchange="importCsv(event)" class="hidden" /></label>
      <button onclick="exportCsv()" class="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-medium text-stone-700">💾 Export</button>
    </div>
    <div class="${state.scanning ? "" : "hidden"} rounded-xl overflow-hidden bg-black p-2"><div id="qr-reader" class="mx-auto max-w-sm"></div></div>
    <form id="new-client-form" onsubmit="createClient(event)" class="hidden space-y-3 rounded-xl border bg-white p-4">
      <h3 class="font-bold">Nouveau client</h3>
      <div class="grid grid-cols-2 gap-2">
        <input id="nc-first" required placeholder="Prénom *" class="w-full rounded-lg border p-2 text-sm" />
        <input id="nc-last" required placeholder="Nom *" class="w-full rounded-lg border p-2 text-sm" />
      </div>
      <input id="nc-email" type="email" required placeholder="Adresse e-mail *" class="w-full rounded-lg border p-2 text-sm" />
      <button class="rounded-lg bg-thot-forest px-4 py-2 text-sm font-bold text-white">Créer la carte</button>
    </form>
    ${state.selected ? `<div class="space-y-4 rounded-2xl border-2 border-thot-forest bg-white p-5 shadow-md">
      <div class="flex justify-between items-start">
        <div>
          <h3 class="font-serif text-xl font-bold">${esc(state.selected.full_name)}</h3>
          ${vip ? `<span class="mt-1 inline-block rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-bold text-thot-ink">👑 Récompense active : -10 % à vie</span>` : ""}
          <p class="text-xs text-gray-500 mt-1">${esc(state.selected.email || state.selected.card_code)}</p>
          ${selBday ? `<p class="text-xs text-pink-800 mt-1">🎂 Anniversaire : <strong>${selBday}</strong> <button type="button" onclick="resetCustBday()" class="ml-1 underline text-[11px] text-gray-500">Réinitialiser</button></p>` : ""}
          <p class="mt-2 text-2xl font-extrabold text-thot-forest">${state.selected.points} points</p>
        </div>
        <button onclick="clearSelected()" class="text-sm text-gray-400 px-2">✕</button>
      </div>
      <label class="flex items-start gap-2.5 rounded-xl border ${vip ? "border-thot-gold bg-amber-50" : "border-stone-200 bg-stone-50"} p-3 cursor-pointer">
        <input type="checkbox" ${vip ? "checked" : ""} onchange="toggleVip(this.checked)" class="mt-0.5 h-4 w-4 accent-amber-700" />
        <div><p class="text-xs font-bold text-thot-ink">Vos récompenses actives : 10 % à vie</p><p class="text-[10px] text-gray-600 leading-snug mt-0.5">Livres en boutique uniquement : hors promos/offres fidélité, hors jeux et salon de thé, hors déstockage/kilo/sac, hors box/calendriers.</p></div>
      </label>
      ${state.vouchers.length ? `<div class="space-y-2 rounded-xl bg-amber-50 p-3">
        <p class="text-xs font-bold uppercase text-amber-800">Bons à valider :</p>
        ${state.vouchers.map((v) => `<div class="flex items-center justify-between gap-2">
          <div><span class="text-sm font-semibold">${esc(v.reward_title)}</span><p class="font-mono text-[11px] text-gray-600">${esc(v.code)} • ${new Date(v.created_at).toLocaleDateString("fr-FR")}${v.points_cost ? " • " + v.points_cost + " pts" : ""}</p></div>
          <div class="flex shrink-0 gap-1.5">
            <button onclick="useVoucher('${v.id}')" class="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-bold text-white">Valider</button>
            <button onclick="cancelVoucher('${v.id}')" class="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1.5 text-xs font-bold text-red-700">Annuler</button>
          </div>
        </div>`).join("")}</div>` : ""}
      <div class="space-y-2">
        <div class="flex flex-wrap gap-2">
          <input id="pts-val" type="text" inputmode="decimal" oninput="updatePreview()" placeholder="Montant € (1€ = 5 pts)" class="w-44 rounded-lg border p-2 text-sm" />
          <input id="pts-reason" type="text" value="Achat boutique" class="flex-1 min-w-[130px] rounded-lg border p-2 text-sm" />
        </div>
        <div class="flex items-center justify-between text-xs">
          <label class="flex items-center gap-1.5 text-gray-600"><input id="pts-direct" type="checkbox" onchange="updatePreview()" /> Saisir en points directs</label>
          <span id="pts-preview" class="font-bold text-thot-forest"></span>
        </div>
        <div class="flex gap-2">
          <button type="button" onclick="adjustPoints(1)" class="flex-1 rounded-lg bg-thot-forest px-4 py-2 text-sm font-bold text-white">+ Créditer</button>
          <button type="button" onclick="adjustPoints(-1)" class="flex-1 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-bold text-red-700">− Retirer</button>
        </div>
      </div>
      <div class="pt-2 border-t border-stone-200">
        <p class="text-xs font-bold uppercase text-gray-500 mb-2">Historique du client</p>
        <div class="max-h-48 overflow-y-auto divide-y divide-stone-100 rounded-xl border border-stone-200 bg-stone-50">
          ${!txs.length ? `<p class="p-3 text-xs text-gray-500">Aucun mouvement.</p>` : txs.map((t) => `<div class="flex items-center justify-between px-3 py-2 text-xs">
            <div><p class="font-medium">${esc(t.reason)}</p><p class="text-[10px] text-gray-400">${new Date(t.created_at).toLocaleDateString("fr-FR")}</p></div>
            <span class="font-bold ${t.points_delta >= 0 ? "text-emerald-700" : "text-amber-700"}">${t.points_delta >= 0 ? "+" + t.points_delta : t.points_delta} pts</span>
          </div>`).join("")}
        </div>
      </div>
      ${state.selected.role !== "staff" ? `<button type="button" onclick="deleteCust()" class="w-full rounded-lg border border-red-200 py-2 text-xs font-semibold text-red-600 hover:bg-red-50">🗑️ Supprimer cette fiche client</button>` : ""}
    </div>` : ""}
    <div class="space-y-2">
      <input id="search-input" placeholder="Chercher nom, e-mail ou code..." value="${esc(state.searchQuery)}" oninput="onSearch(this.value)" class="w-full rounded-xl border border-stone-200 bg-white p-2.5 text-sm" />
      <div id="staff-list" class="divide-y divide-stone-100 rounded-xl border border-stone-200 bg-white"></div>
    </div>
  </div>`;

  appEl.innerHTML = headerHtml() + flashHtml() + `<div class="space-y-4">
    ${showBackup ? `<div id="backup-reminder" class="flex items-center justify-between gap-2 rounded-xl border-2 border-blue-400 bg-blue-50 p-3 text-xs text-blue-950">
      <div><strong>💾 Rappel sauvegarde (${jour === 1 ? "1er" : "15"} du mois) :</strong> téléchargez une copie de vos clients !</div>
      <div class="flex shrink-0 gap-1.5"><button onclick="exportCsv()" class="rounded-lg bg-blue-700 px-2.5 py-1.5 font-bold text-white">Exporter</button><button onclick="dismissBackup()" class="px-1.5 text-blue-600">✕</button></div>
    </div>` : ""}
    ${showDuelCheck ? `<div id="duel-reminder" class="rounded-xl border-2 border-indigo-400 bg-indigo-50 p-3 text-xs text-indigo-950 space-y-2">
      <div><strong>⚔️ Rappel du 20 :</strong> vérifiez le duel de <strong>${moisNoms[nextMonth - 1]}</strong> :<br/><span class="text-[11px]">${esc(nextSummary)}</span></div>
      <div class="flex gap-2"><button onclick="setCaisseTab('duels')" class="rounded-lg bg-indigo-700 px-3 py-1 font-bold text-white">Voir / Modifier</button><button onclick="dismissDuelCheck()" class="rounded-lg bg-white px-3 py-1 font-semibold text-indigo-700 border border-indigo-200">✓ C'est bon</button></div>
    </div>` : ""}
    <div class="grid grid-cols-2 gap-2 rounded-xl bg-stone-200/70 p-1">
      <button onclick="setCaisseTab('caisse')" class="rounded-lg py-2 text-xs font-bold ${cTab === "caisse" ? "bg-white text-thot-forest shadow-sm" : "text-gray-600"}">🏪 Caisse</button>
      <button onclick="setCaisseTab('duels')" class="rounded-lg py-2 text-xs font-bold ${cTab === "duels" ? "bg-white text-thot-forest shadow-sm" : "text-gray-600"}">⚔️ Prochains duels</button>
    </div>
    ${cTab === "duels" ? duelsTabHtml : caisseTabHtml}
  </div>`;

  if (!window._rtVouchers) { window._rtVouchers = sb.channel("vouchers-caisse").on("postgres_changes", { event: "*", schema: "public", table: "vouchers" }, () => { if (state.customer?.role === "staff" && state.staffMode && state.caisseTab === "caisse") window.refreshList(); }).subscribe(); }
  if (!window._caissePoll) { window._caissePoll = setInterval(() => { if (state.customer?.role === "staff" && state.staffMode && state.caisseTab === "caisse" && !state.scanning) window.refreshList(); }, 10000); }
  if (cTab === "caisse") await window.refreshList();
};

window.refreshList = async () => {
  const q = state.searchQuery.trim();
  const { data: actV } = await sb.from("vouchers").select("customer_id, reward_title, created_at").eq("status", "active").order("created_at", { ascending: false });
  const activeMap = new Map();
  (actV || []).forEach((v) => { if (!activeMap.has(v.customer_id)) activeMap.set(v.customer_id, v.reward_title); });
  state.activeCount = (actV || []).length;
  const banner = document.getElementById("notif-banner");
  if (banner) { if (state.activeCount > 0) { banner.classList.remove("hidden"); banner.innerHTML = `🔔 ${state.activeCount} bon${state.activeCount > 1 ? "s" : ""} en attente en caisse (en haut de liste) !`; } else banner.classList.add("hidden"); }
  let req = sb.from("customers").select("*").order("created_at", { ascending: false }).limit(20);
  if (q) req = sb.from("customers").select("*").or(`full_name.ilike.%${q}%,email.ilike.%${q}%,card_code.ilike.%${q}%,phone.ilike.%${q}%`).limit(20);
  const { data: list } = await req;
  let rows = list || [];
  if (!q && activeMap.size > 0) {
    const miss = [...activeMap.keys()].filter((id) => !rows.some((c) => c.id === id));
    if (miss.length) { const { data: ex } = await sb.from("customers").select("*").in("id", miss); rows = [...(ex || []), ...rows]; }
    const ord = [...activeMap.keys()];
    rows.sort((a, b) => { const ia = ord.indexOf(a.id), ib = ord.indexOf(b.id); return ia !== -1 && ib !== -1 ? ia - ib : ia !== -1 ? -1 : ib !== -1 ? 1 : 0; });
  }
  const box = document.getElementById("staff-list");
  if (box) box.innerHTML = rows.map((c) => {
    const bon = activeMap.get(c.id);
    return `<button onclick="selectCust('${c.id}')" class="flex w-full items-center justify-between px-4 py-3 text-left ${bon ? "bg-amber-50 hover:bg-amber-100/70" : "hover:bg-stone-50"}">
      <div><div class="flex items-center gap-2"><p class="font-semibold">${esc(c.full_name)}</p>${c.vip_lifetime ? `<span class="rounded bg-amber-200 px-1.5 py-0.5 text-[10px] font-bold text-amber-950">👑 -10%</span>` : ""}${bon ? `<span class="h-2.5 w-2.5 rounded-full bg-red-600"></span>` : ""}</div>
      <p class="text-xs ${bon ? "font-semibold text-amber-800" : "text-gray-500"}">${bon ? "🎁 " + esc(bon) : esc(c.email || c.card_code)}</p></div>
      <span class="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-thot-forest">${c.points} pts</span>
    </button>`;
  }).join("");
};
window.resetCustBday = async () => { if (!state.selected || !confirm(`Réinitialiser l'anniversaire de ${state.selected.full_name} ?`)) return; const { error } = await sb.from("customers").update({ birth_day: null, birth_month: null }).eq("id", state.selected.id); if (error) state.err = frError(error.message); else { state.selected.birth_day = null; state.selected.birth_month = null; state.msg = "Anniversaire réinitialisé : le client peut le saisir de nouveau."; } render(); };
window.dismissBackup = () => { const n = new Date(); localStorage.setItem("thot_last_backup_day", `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`); document.getElementById("backup-reminder")?.remove(); };
window.dismissDuelCheck = () => { const n = new Date(); localStorage.setItem("thot_duel_check_month", `${n.getFullYear()}-${n.getMonth() + 1}`); document.getElementById("duel-reminder")?.remove(); };
window.editReward = (id) => { state.editingReward = id ? (state.allDuels || []).find((x) => x.id === id) || null : null; render(); };
window.saveReward = async (e) => { e.preventDefault(); if (!state.editingReward) return; const { error } = await sb.from("rewards").update({ icon: document.getElementById("ed-icon").value.trim(), points_cost: parseInt(document.getElementById("ed-pts").value, 10), title: document.getElementById("ed-title").value.trim(), description: document.getElementById("ed-desc").value.trim() }).eq("id", state.editingReward.id); if (error) state.err = frError(error.message); else { state.editingReward = null; state.msg = "Offre mise à jour !"; } render(); };
window.exportCsv = async () => {
  state.err = null; state.msg = null; let all = [], from = 0;
  while (true) { const { data, error } = await sb.from("customers").select("full_name,email,phone,card_code,points,vip_lifetime,role,created_at").order("full_name").range(from, from + 999); if (error) { state.err = frError(error.message); return render(); } all = all.concat(data || []); if (!data || data.length < 1000) break; from += 1000; }
  const rows = all.map((c) => ({ Nom: c.full_name, Email: c.email || "", Telephone: c.phone || "", Code_Carte: c.card_code, Points: c.points, VIP_10_pourcent: c.vip_lifetime ? "Oui" : "Non", Role: c.role, Date_Creation: new Date(c.created_at).toLocaleDateString("fr-FR") }));
  const csv = "\uFEFF" + window.Papa.unparse(rows, { delimiter: ";" });
  const a = document.createElement("a"); const n = new Date(); const d = `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" })); a.download = `sauvegarde-thot-${d}.csv`; a.click(); URL.revokeObjectURL(a.href);
  localStorage.setItem("thot_last_backup_day", `${n.getFullYear()}-${n.getMonth() + 1}-${n.getDate()}`); state.msg = `Sauvegarde téléchargée (${all.length} fiches) !`; render();
};
window.toggleVip = async (chk) => { const { error } = await sb.from("customers").update({ vip_lifetime: chk }).eq("id", state.selected.id); if (error) state.err = frError(error.message); else { state.selected.vip_lifetime = chk; state.msg = chk ? "👑 -10 % à vie activé !" : "-10 % à vie désactivé."; } render(); };
window.updatePreview = () => { const n = parseFloat((document.getElementById("pts-val")?.value || "").replace(",", ".")), d = document.getElementById("pts-direct")?.checked, o = document.getElementById("pts-preview"); if (!o) return; o.textContent = !isNaN(n) && n > 0 ? `= ${d ? Math.floor(n) : Math.floor(n * 5)} points` : ""; };
window.onSearch = (v) => { state.searchQuery = v; window.refreshList(); };
window.selectCust = async (id) => { const { data } = await sb.from("customers").select("*").eq("id", id).single(); state.selected = data; state.msg = null; state.err = null; render(); };
window.clearSelected = () => { state.selected = null; render(); };
window.toggleNewForm = () => document.getElementById("new-client-form").classList.toggle("hidden");
window.createClient = async (e) => { e.preventDefault(); const fn = document.getElementById("nc-first").value.trim(), ln = document.getElementById("nc-last").value.trim(), em = document.getElementById("nc-email").value.trim().toLowerCase(), code = "THOT-" + Math.random().toString(36).substring(2, 8).toUpperCase(); const { data, error } = await sb.from("customers").insert({ full_name: `${fn} ${ln}`, email: em, card_code: code, points: 0 }).select().single(); if (error) state.err = frError(error.message); else { state.selected = data; state.msg = "Client créé ! Il peut maintenant se connecter avec son e-mail."; } render(); };
window.deleteCust = async () => { if (!state.selected || !confirm(`Supprimer définitivement la fiche de ${state.selected.full_name} et tous ses points ?`)) return; const { error } = await sb.rpc("staff_delete_customer", { p_customer_id: state.selected.id }); if (error) state.err = frError(error.message); else { state.msg = `Fiche de ${state.selected.full_name} supprimée.`; state.selected = null; } render(); };
window.adjustPoints = async (sign) => { const n = parseFloat((document.getElementById("pts-val")?.value || "").replace(",", ".")), d = document.getElementById("pts-direct")?.checked, pts = d ? Math.floor(n) : Math.floor(n * 5); if (isNaN(pts) || pts <= 0) return; let r = document.getElementById("pts-reason").value; if (sign < 0) { if (!confirm(`Retirer ${pts} points à ${state.selected.full_name} ?`)) return; if (r === "Achat boutique") r = "Retrait / Correction"; } const { data: tot, error } = await sb.rpc("staff_add_points", { p_customer_id: state.selected.id, p_points: sign * pts, p_reason: r }); if (error) state.err = frError(error.message); else { state.selected.points = tot; state.msg = `${sign > 0 ? "+" : "-"}${pts} pts enregistrés !`; } render(); };
window.useVoucher = async (id) => { const v = state.vouchers.find((x) => x.id === id); if (!v || !confirm(`Valider "${v.reward_title}" ?`)) return; const { error } = await sb.rpc("staff_use_voucher", { p_voucher_id: id }); if (error) state.err = frError(error.message); else { state.msg = `Bon "${v.reward_title}" validé !`; if (v.points_cost >= 4995 || (v.reward_title || "").includes("à vie")) state.selected.vip_lifetime = true; } render(); };
window.cancelVoucher = async (id) => { const v = state.vouchers.find((x) => x.id === id); if (!v || !confirm(`Annuler "${v.reward_title}" et rendre ${v.points_cost} pts ?`)) return; const { data: tot, error } = await sb.rpc("staff_cancel_voucher", { p_voucher_id: id }); if (error) state.err = frError(error.message); else { state.selected.points = tot; state.msg = v.points_cost > 0 ? `Bon annulé et ${v.points_cost} pts rendus !` : "Bon annulé !"; } render(); };
window.importCsv = (e) => { const f = e.target.files?.[0]; if (!f) return; window.Papa.parse(f, { header: true, skipEmptyLines: true, complete: async (res) => { const rows = res.data.map((row) => { const get = (ks) => { const k = Object.keys(row).find((c) => ks.some((t) => c.toLowerCase().includes(t))); return k ? row[k] : ""; }; return { full_name: get(["nom", "name", "client", "prenom", "prénom"]), email: get(["mail", "courriel"]), phone: get(["tel", "tél", "phone", "mobile"]), points: parseInt(get(["point", "pts", "solde"]) || "0", 10) || 0 }; }); const { data: cnt, error } = await sb.rpc("staff_import_customers", { p_rows: rows }); if (error) state.err = "Erreur import : " + frError(error.message); else state.msg = `${cnt} comptes importés / mis à jour !`; render(); } }); };
window.toggleScan = async () => { if (state.scanning && state.qrScanner) { await state.qrScanner.stop().catch(() => {}); state.scanning = false; return render(); } state.scanning = true; await render(); const sc = new window.Html5Qrcode("qr-reader"); state.qrScanner = sc; sc.start({ facingMode: "environment" }, { fps: 10, qrbox: { width: 220, height: 220 } }, async (txt) => { await sc.stop().catch(() => {}); state.scanning = false; const code = txt.trim().toUpperCase(); if (code.startsWith("BON-") || code.startsWith("ANNIV-")) { const { data: v } = await sb.from("vouchers").select("*").eq("code", code).single(); if (v) { const { data: c } = await sb.from("customers").select("*").eq("id", v.customer_id).single(); state.selected = c || null; } else state.err = `Bon ${code} introuvable.`; } else { const { data: c } = await sb.from("customers").select("*").eq("card_code", code).single(); if (c) state.selected = c; else state.err = `Carte ${code} introuvable.`; } render(); }, () => {}).catch(() => { state.scanning = false; state.err = "Caméra refusée ou indisponible."; render(); }); };
