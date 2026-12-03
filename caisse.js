window.setCaisseTab = (t) => { state.caisseTab = t; state.msg = null; state.err = null; render(); };

window.renderStaff = async () => {
  state.caisseTab = state.caisseTab || "caisse";
  const cTab = state.caisseTab;
  state.vouchers = [];
  let txs = [];

  const [{ data: allDuels }, { data: allEvents }, selRes] = await Promise.all([
    sb.from("rewards").select("*").eq("active", true).not("duel_month", "is", null).order("year").order("duel_month").order("sort_order"),
    sb.from("events").select("*").eq("active", true).order("event_date").order("created_at"),
    state.selected ? Promise.all([
      sb.from("vouchers").select("*").eq("customer_id", state.selected.id).eq("status", "active"),
      sb.from("transactions").select("*").eq("customer_id", state.selected.id).order("created_at", { ascending: false }).limit(20)
    ]) : Promise.resolve([null, null])
  ]);
  state.allDuels = allDuels || [];
  state.allEvents = allEvents || [];
  if (state.selected && selRes[0]) { state.vouchers = selRes[0].data || []; txs = selRes[1].data || []; }

  const vip = !!state.selected?.vip_lifetime;
  const now = new Date();
  const jour = now.getDate();
  const moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const todayKey = `${now.getFullYear()}-${now.getMonth() + 1}-${jour}`;
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(jour).padStart(2, "0")}`;
  const monthKey = `${now.getFullYear()}-${now.getMonth() + 1}`;
  const nextMonth = (now.getMonth() + 1) % 12 + 1;
  const nextDuels = state.allDuels.filter((r) => r.duel_month === nextMonth);
  const nextSummary = nextDuels.length === 2
    ? `${nextDuels[0].title} (${nextDuels[0].points_cost} pts) VS ${nextDuels[1].title} (${nextDuels[1].points_cost} pts)`
    : "Pas encore de duel complet configuré pour ce mois.";

  const showBackup = (jour === 1 || jour === 15) && localStorage.getItem("thot_last_backup_day") !== todayKey;
  const showDuelCheck = jour === 20 && localStorage.getItem("thot_duel_check_month") !== monthKey;

  const duelsByMonth = new Map();
  state.allDuels.forEach((r) => {
    const k = `${r.year}-${r.duel_month}`;
    if (!duelsByMonth.has(k)) duelsByMonth.set(k, { year: r.year, month: r.duel_month, items: [] });
    duelsByMonth.get(k).items.push(r);
  });
  const groups = [...duelsByMonth.values()];
  const freeMonth2027 = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].find((m) => !state.allDuels.some((r) => r.year === 2027 && r.duel_month === m)) || 7;

  const inp = "w-full rounded-lg border border-[#D1D5DB] bg-white p-2 text-sm outline-none focus:border-thot-forest focus:ring-1 focus:ring-thot-forest";
  const upSvg = `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>`;
  const dnSvg = `<svg class="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
  const iconOpts = `<option value="">Icône automatique</option><option value="livre">Livre / Manga</option><option value="boisson">Boisson</option><option value="goûter">Goûter</option><option value="jeu">Jeu de société</option><option value="€">Réduction en €</option><option value="box">Box / Coffret</option><option value="mystère">Offre mystère</option><option value="jeunesse">Jeunesse</option>`;

  const duelsTabHtml = `<div class="space-y-4">
    <div class="flex items-center justify-between gap-2">
      <p class="text-xs text-stone-600">Utilisez les flèches pour déplacer un duel d'un mois à l'autre.</p>
      <button onclick="toggleNewDuel()" class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-thot-forest px-3.5 py-2 text-xs font-bold text-white shadow-sm">${ico("plus", "h-4 w-4 text-orange-300")}<span>Créer un duel</span></button>
    </div>

    ${state.creatingDuel ? `<form onsubmit="createDuel(event)" class="space-y-3 rounded-2xl border-2 border-thot-forest bg-white p-4 shadow-md">
      <div class="flex justify-between items-center"><h3 class="font-serif text-base font-bold text-thot-forest">Nouveau duel mensuel</h3><button type="button" onclick="toggleNewDuel()" class="text-xs text-stone-500">Fermer</button></div>
      <div class="grid grid-cols-2 gap-2">
        <select id="nd-month" class="${inp}">${moisNoms.map((m, i) => `<option value="${i + 1}" ${freeMonth2027 === i + 1 ? "selected" : ""}>${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join("")}</select>
        <input id="nd-year" type="number" required value="2027" min="2026" max="2035" class="${inp}" />
      </div>
      <div class="space-y-2 rounded-xl border border-blue-100 bg-blue-50/50 p-3">
        <p class="text-xs font-bold text-thot-forest">Offre 1 (petits points)</p>
        <div class="grid grid-cols-2 gap-2"><select id="nd-i1" class="${inp}">${iconOpts}</select><input id="nd-p1" type="number" required min="1" placeholder="Points *" class="${inp}" /></div>
        <input id="nd-t1" required placeholder="Titre de l'offre 1 *" class="${inp}" />
        <input id="nd-d1" placeholder="Conditions / description" class="${inp}" />
      </div>
      <div class="space-y-2 rounded-xl border border-orange-200 bg-orange-50/50 p-3">
        <p class="text-xs font-bold text-thot-gold">Offre 2 (plus gros points)</p>
        <div class="grid grid-cols-2 gap-2"><select id="nd-i2" class="${inp}">${iconOpts}</select><input id="nd-p2" type="number" required min="1" placeholder="Points *" class="${inp}" /></div>
        <input id="nd-t2" required placeholder="Titre de l'offre 2 *" class="${inp}" />
        <input id="nd-d2" placeholder="Conditions / description" class="${inp}" />
      </div>
      <button class="w-full rounded-xl bg-thot-gold py-2.5 text-xs font-bold text-white shadow-sm">Enregistrer ce duel</button>
    </form>` : ""}

    ${state.editingReward ? `<form onsubmit="saveReward(event)" class="space-y-3 rounded-xl border-2 border-thot-gold bg-orange-50/70 p-4">
      <div class="flex justify-between items-center"><h3 class="flex items-center gap-1.5 font-bold text-sm text-thot-ink">${ico("edit", "h-4 w-4 text-thot-gold")}<span>Modifier l'offre</span></h3><button type="button" onclick="editReward(null)" class="text-xs text-stone-500">Fermer</button></div>
      <input id="ed-pts" type="number" required value="${state.editingReward.points_cost}" class="${inp}" placeholder="Points" />
      <input id="ed-title" required value="${esc(state.editingReward.title)}" class="${inp}" placeholder="Titre" />
      <input id="ed-desc" value="${esc(state.editingReward.description || "")}" class="${inp}" placeholder="Description" />
      <button class="w-full rounded-lg bg-thot-forest py-2 text-xs font-bold text-white">Enregistrer l'offre</button>
    </form>` : ""}

    ${groups.map((g, idx) => {
      const mNom = moisNoms[g.month - 1];
      const isNext = g.month === nextMonth, isCurr = g.month === (now.getMonth() + 1);
      const prev = idx > 0 ? groups[idx - 1] : null, next = idx < groups.length - 1 ? groups[idx + 1] : null;
      return `<div class="rounded-2xl border ${isNext ? "border-thot-gold border-t-4" : isCurr ? "border-thot-forest border-t-4" : "border-stone-200"} bg-white p-4 space-y-2.5 shadow-sm">
        <div class="flex items-center justify-between gap-2">
          <div class="flex items-center gap-2">
            <h3 class="font-serif text-lg font-bold capitalize text-thot-forest">${mNom} ${g.year}</h3>
            ${isCurr ? `<span class="rounded-full bg-thot-forest px-2.5 py-0.5 text-[10px] font-bold text-white">En cours</span>` : isNext ? `<span class="rounded-full bg-thot-gold px-2.5 py-0.5 text-[10px] font-bold text-white">Mois suivant</span>` : ""}
          </div>
          <div class="flex items-center gap-1">
            <button ${prev ? `onclick="swapDuels(${g.year},${g.month},${prev.year},${prev.month})"` : "disabled"} title="Monter au mois précédent" class="inline-flex h-7 w-7 items-center justify-center rounded-md border ${prev ? "border-[#D1D5DB] bg-white text-thot-forest hover:bg-blue-50" : "border-stone-100 bg-stone-50 text-stone-300 cursor-not-allowed"}">${upSvg}</button>
            <button ${next ? `onclick="swapDuels(${g.year},${g.month},${next.year},${next.month})"` : "disabled"} title="Descendre au mois suivant" class="inline-flex h-7 w-7 items-center justify-center rounded-md border ${next ? "border-[#D1D5DB] bg-white text-thot-forest hover:bg-blue-50" : "border-stone-100 bg-stone-50 text-stone-300 cursor-not-allowed"}">${dnSvg}</button>
          </div>
        </div>
        <div class="divide-y divide-stone-100">
          ${g.items.map((r) => `<div class="flex items-center justify-between gap-2 py-2.5">
            <div class="flex items-start gap-2.5">${rewardIcon(r, true)}<div><p class="text-xs font-bold text-thot-ink">${esc(r.title)} <span class="text-thot-gold">(${r.points_cost} pts)</span></p><p class="text-[11px] text-stone-500">${esc(r.description || "")}</p></div></div>
            <button onclick="editReward('${r.id}')" class="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#D1D5DB] bg-white px-2.5 py-1 text-[11px] font-semibold text-thot-forest">${ico("edit", "h-3 w-3 text-thot-gold")}<span>Modifier</span></button>
          </div>`).join("")}
        </div>
      </div>`;
    }).join("")}
  </div>`;

  const agendaTabHtml = `<div class="space-y-4">
    <div class="flex items-center justify-between gap-2">
      <p class="text-xs text-stone-600">Seuls les événements à venir s'affichent chez les clients.</p>
      <button onclick="toggleNewEvent()" class="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-thot-forest px-3.5 py-2 text-xs font-bold text-white shadow-sm">${ico("plus", "h-4 w-4 text-orange-300")}<span>Ajouter</span></button>
    </div>

    ${state.creatingEvent ? `<form onsubmit="createEvent(event)" class="space-y-3 rounded-2xl border-2 border-thot-forest bg-white p-4 shadow-md">
      <div class="flex justify-between items-center"><h3 class="font-serif text-base font-bold text-thot-forest">Nouvel événement</h3><button type="button" onclick="toggleNewEvent()" class="text-xs text-stone-500">Fermer</button></div>
      <div class="grid grid-cols-2 gap-2">
        <div><label class="text-[11px] font-semibold text-stone-600">Date début *</label><input id="ev-start" type="date" required value="${todayStr}" class="${inp}" /></div>
        <div><label class="text-[11px] font-semibold text-stone-600">Date fin (facultatif)</label><input id="ev-end" type="date" class="${inp}" /></div>
      </div>
      <input id="ev-title" required placeholder="Titre de l'événement *" class="${inp}" />
      <input id="ev-time" placeholder="Horaires (ex : 10h–12h et 14h–17h)" class="${inp}" />
      <textarea id="ev-desc" rows="4" placeholder="Description affichée quand le client déplie le jour..." class="${inp}"></textarea>
      <button class="w-full rounded-xl bg-thot-gold py-2.5 text-xs font-bold text-white shadow-sm">Publier dans l'agenda</button>
    </form>` : ""}

    ${state.editingEvent ? `<form onsubmit="saveEvent(event)" class="space-y-3 rounded-2xl border-2 border-thot-gold bg-orange-50/70 p-4">
      <div class="flex justify-between items-center"><h3 class="flex items-center gap-1.5 font-bold text-sm text-thot-ink">${ico("edit", "h-4 w-4 text-thot-gold")}<span>Modifier l'événement</span></h3><button type="button" onclick="editEvent(null)" class="text-xs text-stone-500">Fermer</button></div>
      <input id="eev-date" type="date" required value="${state.editingEvent.event_date}" class="${inp}" />
      <input id="eev-title" required value="${esc(state.editingEvent.title)}" class="${inp}" placeholder="Titre" />
      <input id="eev-time" value="${esc(state.editingEvent.time_label || "")}" class="${inp}" placeholder="Horaires" />
      <textarea id="eev-desc" rows="4" class="${inp}" placeholder="Description">${esc(state.editingEvent.description || "")}</textarea>
      <button class="w-full rounded-lg bg-thot-forest py-2 text-xs font-bold text-white">Enregistrer</button>
    </form>` : ""}

    <div class="divide-y divide-stone-100 rounded-2xl border border-stone-200 bg-white shadow-sm">
      ${!state.allEvents.length ? `<p class="p-4 text-xs text-stone-500">Aucun événement enregistré.</p>` : state.allEvents.map((ev) => {
        const passed = ev.event_date < todayStr;
        const [y, m, d] = ev.event_date.split("-").map(Number);
        return `<div class="flex items-start justify-between gap-2 p-3.5 ${passed ? "opacity-50" : ""}">
          <div>
            <p class="text-[11px] font-bold ${passed ? "text-stone-400" : "text-thot-gold"}">${d} ${moisNoms[m - 1]} ${y}${passed ? " (passé)" : ""}</p>
            <p class="text-xs font-bold text-thot-forest">${esc(ev.title)}</p>
            ${ev.time_label ? `<p class="text-[11px] text-stone-500">${esc(ev.time_label)}</p>` : ""}
          </div>
          <div class="flex shrink-0 gap-1">
            <button onclick="editEvent('${ev.id}')" class="rounded-lg border border-[#D1D5DB] bg-white px-2 py-1 text-[11px] font-semibold text-thot-forest">${ico("edit", "h-3.5 w-3.5 text-thot-gold")}</button>
            <button onclick="deleteEvent('${ev.id}')" class="rounded-lg border border-red-200 bg-white px-2 py-1 text-[11px] text-red-600">${ico("trash", "h-3.5 w-3.5")}</button>
          </div>
        </div>`;
      }).join("")}
    </div>
  </div>`;

  const selBday = state.selected?.birth_day && state.selected?.birth_month ? `${state.selected.birth_day} ${moisNoms[state.selected.birth_month - 1]}` : null;

  const caisseTabHtml = `<div class="space-y-5">
    <div id="notif-banner" class="hidden flex items-center gap-2 rounded-xl border-2 border-thot-gold bg-orange-50 p-3 text-xs font-bold text-thot-ink"></div>
    <div class="flex flex-wrap gap-2">
      <button onclick="toggleScan()" class="inline-flex items-center gap-1.5 rounded-xl bg-thot-forest px-3.5 py-2.5 text-xs font-bold text-white shadow-sm">${ico("qr", "h-4 w-4 text-orange-300")}<span>${state.scanning ? "Fermer caméra" : "Scanner QR"}</span></button>
      <button onclick="toggleNewForm()" class="inline-flex items-center gap-1.5 rounded-xl border border-thot-forest bg-white px-3.5 py-2.5 text-xs font-bold text-thot-forest">${ico("plus", "h-4 w-4 text-thot-gold")}<span>Nouveau client</span></button>
      <label class="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700">${ico("upload", "h-4 w-4 text-thot-forest")}<span>Importer CSV</span><input type="file" accept=".csv" onchange="importCsv(event)" class="hidden" /></label>
      <button onclick="exportCsv()" class="inline-flex items-center gap-1.5 rounded-xl border border-[#D1D5DB] bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-700">${ico("download", "h-4 w-4 text-thot-gold")}<span>Export</span></button>
    </div>
    <div class="${state.scanning ? "" : "hidden"} rounded-xl overflow-hidden bg-black p-2"><div id="qr-reader" class="mx-auto max-w-sm"></div></div>
    <form id="new-client-form" onsubmit="createClient(event)" class="hidden space-y-3 rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
      <h3 class="font-bold text-thot-forest">Nouveau client</h3>
      <div class="grid grid-cols-2 gap-2">
        <input id="nc-first" required placeholder="Prénom *" class="${inp}" />
        <input id="nc-last" required placeholder="Nom *" class="${inp}" />
      </div>
      <input id="nc-email" type="email" required placeholder="Adresse e-mail *" class="${inp}" />
      <button class="rounded-lg bg-thot-forest px-4 py-2 text-xs font-bold text-white">Créer la carte</button>
    </form>
    ${state.selected ? `<div class="space-y-4 rounded-2xl border-2 border-thot-forest bg-white p-5 shadow-md">
      <div class="flex justify-between items-start">
        <div>
          <h3 class="font-serif text-xl font-bold text-thot-forest">${esc(state.selected.full_name)}</h3>
          ${vip ? `<span class="mt-1 inline-flex items-center gap-1 rounded-full bg-thot-gold px-2.5 py-0.5 text-[11px] font-bold text-white">${ico("crown", "h-3 w-3 text-white")}<span>Récompense active : -10 % à vie</span></span>` : ""}
          <p class="text-xs text-stone-500 mt-1">${esc(state.selected.email || state.selected.card_code)}</p>
          ${selBday ? `<p class="flex items-center gap-1.5 text-xs text-stone-700 mt-1">${ico("cake", "h-3.5 w-3.5 text-thot-gold")}<span>Anniversaire : <strong>${selBday}</strong></span> <button type="button" onclick="resetCustBday()" class="ml-1 underline text-[11px] text-stone-500">Réinitialiser</button></p>` : ""}
          <p class="mt-2 text-2xl font-extrabold text-thot-forest">${state.selected.points} <span class="text-sm font-normal text-thot-gold">points</span></p>
        </div>
        <button onclick="clearSelected()" class="text-sm text-stone-400 px-2">✕</button>
      </div>
      <label class="flex items-start gap-2.5 rounded-xl border ${vip ? "border-thot-gold bg-orange-50/70" : "border-stone-200 bg-stone-50"} p-3 cursor-pointer">
        <input type="checkbox" ${vip ? "checked" : ""} onchange="toggleVip(this.checked)" class="mt-0.5 h-4 w-4 accent-[#EA580C]" />
        <div><p class="text-xs font-bold text-thot-ink">Vos récompenses actives : 10 % à vie</p><p class="text-[11px] text-stone-600 leading-snug mt-0.5">Livres en boutique uniquement : hors promos/offres fidélité, hors jeux et salon de thé, hors déstockage/kilo/sac, hors box/calendriers.</p></div>
      </label>
      ${state.vouchers.length ? `<div class="space-y-2 rounded-xl border border-orange-200 bg-orange-50 p-3">
        <p class="text-xs font-bold uppercase text-thot-gold">Bons à valider</p>
        ${state.vouchers.map((v) => `<div class="flex items-center justify-between gap-2">
          <div><span class="text-sm font-semibold">${esc(v.reward_title)}</span><p class="font-mono text-[11px] text-stone-600">${esc(v.code)} • ${new Date(v.created_at).toLocaleDateString("fr-FR")}${v.points_cost ? " • " + v.points_cost + " pts" : ""}</p></div>
          <div class="flex shrink-0 gap-1.5">
            <button onclick="useVoucher('${v.id}')" class="rounded-lg bg-thot-forest px-3 py-1.5 text-xs font-bold text-white">Valider</button>
            <button onclick="cancelVoucher('${v.id}')" class="rounded-lg border border-red-300 bg-white px-2.5 py-1.5 text-xs font-bold text-red-700">Annuler</button>
          </div>
        </div>`).join("")}</div>` : ""}
      <div class="space-y-2">
        <div class="flex flex-wrap gap-2">
          <input id="pts-val" type="text" inputmode="decimal" oninput="updatePreview()" placeholder="Montant € (1€ = 5 pts)" class="w-44 rounded-lg border border-[#D1D5DB] bg-white p-2 text-sm outline-none focus:border-thot-forest" />
          <input id="pts-reason" type="text" value="Achat boutique" class="flex-1 min-w-[130px] rounded-lg border border-[#D1D5DB] bg-white p-2 text-sm outline-none focus:border-thot-forest" />
        </div>
        <div class="flex items-center justify-between text-xs">
          <label class="flex items-center gap-1.5 text-stone-600"><input id="pts-direct" type="checkbox" onchange="updatePreview()" /> Saisir en points directs</label>
          <span id="pts-preview" class="font-bold text-thot-gold"></span>
        </div>
        <div class="flex gap-2">
          <button type="button" onclick="adjustPoints(1)" class="flex-1 rounded-lg bg-thot-forest px-4 py-2 text-sm font-bold text-white">+ Créditer</button>
          <button type="button" onclick="adjustPoints(-1)" class="flex-1 rounded-lg border border-red-300 bg-red-50 px-4 py-2 text-sm font-bold text-red-700">− Retirer</button>
        </div>
      </div>
      <div class="pt-3 border-t border-stone-200">
        <p class="text-xs font-bold upper
