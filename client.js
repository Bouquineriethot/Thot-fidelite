window.setClientTab = (t) => { state.clientTab = t; state.msg = null; state.err = null; render(); };
window.setTestMonth = (m) => { state.testMonth = m ? parseInt(m, 10) : null; state.msg = null; state.err = null; render(); };
window.toggleAgendaEv = (id) => {
  document.getElementById("ev-body-" + id)?.classList.toggle("hidden");
  document.getElementById("ev-chev-" + id)?.classList.toggle("rotate-180");
};

window.renderCustomer = async () => {
  const c = state.customer;
  state.clientTab = state.clientTab || "offres";
  const tab = state.clientTab, canTest = !!c.is_test || c.role === "staff";
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  const [{ data: rewards }, { data: allVouchers }, { data: upcomingEvents }] = await Promise.all([
    sb.from("rewards").select("*").eq("active", true).order("sort_order"),
    sb.from("vouchers").select("*").eq("customer_id", c.id).order("created_at", { ascending: false }),
    sb.from("events").select("*").eq("active", true).gte("event_date", todayStr).order("event_date").order("created_at")
  ]);

  state.rewards = rewards || [];
  const vouchers = allVouchers || [];
  const activeVouchers = vouchers.filter((v) => v.status === "active");
  const hasBday = !!(c.birth_day && c.birth_month);
  const isBirthdayToday = hasBday && c.birth_day === now.getDate() && c.birth_month === (now.getMonth() + 1);
  const activeBirthday = isBirthdayToday ? activeVouchers.find((v) => (v.code || "").startsWith("ANNIV-")) : null;
  const regularVouchers = activeVouchers.filter((v) => !(v.code || "").startsWith("ANNIV-"));
  const visibleVouchersCount = regularVouchers.length + (activeBirthday ? 1 : 0);
  const isVip = !!c.vip_lifetime;

  const moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const joursAbr = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];
  const activeMonth = canTest && state.testMonth ? state.testMonth : (now.getMonth() + 1);
  const moisNom = moisNoms[activeMonth - 1];
  const deMois = /^[ao]/i.test(moisNom) ? "d'" : "de ";
  const duelOffers = state.rewards.filter((r) => r.duel_month === activeMonth);
  const permOffers = state.rewards.filter((r) => r.duel_month === null);
  const anneeDuel = duelOffers[0]?.year || (activeMonth === 12 ? 2026 : 2027);
  const periodeTxt = `Valable du 1er au ${new Date(anneeDuel, activeMonth, 0).getDate()} ${moisNom}`;

  const usedIds = new Set(vouchers.filter((v) => v.status !== "cancelled").map((v) => v.reward_id));
  const usedDuelThisMonth = duelOffers.some((r) => usedIds.has(r.id));
  const usedBirthdayThisYear = vouchers.some((v) => v.status === "used" && (v.code || "").startsWith("ANNIV-") && new Date(v.created_at).getFullYear() === now.getFullYear());
  const estInstalle = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;

  const testBarHtml = canTest ? `<div class="flex items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-thot-forest"><span class="inline-flex items-center gap-1.5 font-bold">${ico("flask", "h-3.5 w-3.5 text-thot-gold")}<span>Mode test (mois simulé)</span></span><select onchange="setTestMonth(this.value)" class="rounded-lg border border-blue-300 bg-white px-2 py-1 text-xs font-semibold text-thot-ink"><option value="" ${!state.testMonth ? "selected" : ""}>Mois réel (${moisNoms[now.getMonth()]})</option><option value="12" ${state.testMonth === 12 ? "selected" : ""}>Décembre 2026</option>${[1, 2, 3, 4, 5, 6].map((m) => `<option value="${m}" ${state.testMonth === m ? "selected" : ""}>${moisNoms[m - 1].charAt(0).toUpperCase() + moisNoms[m - 1].slice(1)} 2027</option>`).join("")}</select></div>` : "";

  const birthdayBlockHtml = activeBirthday ? `<div class="flex items-center justify-between gap-3 rounded-2xl border-2 border-thot-gold bg-orange-50 p-4 shadow-sm"><div><p class="flex items-center gap-1.5 font-serif text-base font-bold text-thot-ink">${ico("cake", "h-4 w-4 text-thot-gold")}<span>Votre bon anniversaire</span></p><p class="mt-0.5 text-xs text-stone-700">Formule Goûter Malin offerte aujourd'hui (0h00 à 23h59) • Sur présentation d'une pièce d'identité au nom du compte</p><p class="mt-1 font-mono text-xs font-bold text-thot-forest">${esc(activeBirthday.code)} • ${new Date(activeBirthday.created_at).toLocaleDateString("fr-FR")}</p></div><div class="rounded-xl border border-orange-200 bg-white p-1.5">${qrSvg(activeBirthday.code, 64)}</div></div>`
    : (isBirthdayToday && !usedBirthdayThisYear) ? `<div class="flex items-center justify-between gap-3 rounded-2xl border-2 border-thot-gold/60 bg-orange-50/80 p-4 shadow-sm"><div class="flex items-start gap-2.5"><span class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-thot-gold text-white">${ico("cake", "h-4 w-4")}</span><div><p class="font-serif text-sm font-bold text-thot-ink">Joyeux anniversaire</p><p class="text-[11px] text-stone-700">Votre Formule Goûter Malin offerte vous attend aujourd'hui (sur présentation d'une pièce d'identité au nom du compte).</p></div></div><button onclick="claimBirthday()" class="shrink-0 rounded-xl bg-thot-gold px-3.5 py-2 text-xs font-bold text-white shadow-sm">Activer</button></div>`
    : (isBirthdayToday && usedBirthdayThisYear) ? `<p class="flex items-center gap-1.5 text-xs text-stone-500">${ico("cake", "h-3.5 w-3.5 text-thot-gold")}<span>Offre anniversaire utilisée aujourd'hui.</span></p>` : "";

  const bdaySetupHtml = hasBday ? `<div class="flex items-center justify-between rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs"><span class="inline-flex items-center gap-1.5 font-semibold text-stone-700">${ico("cake", "h-4 w-4 text-thot-gold")}<span>Anniversaire enregistré</span></span><span class="font-bold text-thot-forest">${c.birth_day} ${moisNoms[c.birth_month - 1]}</span></div>`
    : `<div class="rounded-2xl border border-orange-200 bg-orange-50/70 p-4 shadow-sm space-y-3"><div class="flex items-start gap-2.5"><span class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-orange-100 text-thot-gold">${ico("cake", "h-4 w-4")}</span><div><p class="font-serif text-sm font-bold text-thot-ink">Renseignez votre jour d'anniversaire</p><p class="text-[11px] text-stone-600 mt-0.5">Pour recevoir une surprise le jour de votre anniversaire !</p></div></div><button type="button" onclick="document.getElementById('bday-form').classList.toggle('hidden')" class="w-full rounded-xl bg-thot-gold py-2.5 text-xs font-bold text-white shadow-sm">Renseigner mon jour d'anniversaire</button><form id="bday-form" onsubmit="saveBirthday(event)" class="hidden space-y-2 pt-1"><div class="grid grid-cols-2 gap-2"><select id="bd-day" required class="rounded-lg border border-[#D1D5DB] bg-white p-2 text-xs"><option value="">Jour...</option>${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("")}</select><select id="bd-month" required class="rounded-lg border border-[#D1D5DB] bg-white p-2 text-xs"><option value="">Mois...</option>${moisNoms.map((m, i) => `<option value="${i + 1}">${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join("")}</select></div><button class="w-full rounded-lg bg-thot-forest py-2 text-xs font-bold text-white">Enregistrer</button></form></div>`;

  const regularVouchersHtml = regularVouchers.length ? `<section class="space-y-2"><h3 class="font-serif text-lg font-bold text-thot-forest">Mon bon à présenter en caisse</h3>${regularVouchers.map((v) => {
    const isVie = v.points_cost >= 4995 || (v.reward_title || "").includes("à vie");
    return `<div class="flex items-center justify-between gap-3 rounded-xl border-2 border-dashed border-thot-gold bg-white p-4 shadow-sm"><div class="space-y-1"><p class="font-bold text-thot-forest">${esc(v.reward_title)}</p><p class="font-mono text-xs text-stone-500">${esc(v.code)} • ${new Date(v.created_at).toLocaleDateString("fr-FR")}</p><p class="text-[11px] font-semibold text-thot-gold">${isVie ? "À présenter en caisse pour confirmation et activation de votre avantage -10 % à vie." : "Ce bon doit être présenté en caisse pendant le mois en cours pour bénéficier de l'offre."}</p></div>${qrSvg(v.code, 64)}</div>`;
  }).join("")}</section>` : "";

  const renderCard = (r, isDuel, idx = 0) => {
    const isExclu = r.points_cost >= 4995 || (r.title || "").includes("à vie"), isOrange = isExclu || idx === 1;
    const already = usedIds.has(r.id) || (isExclu && isVip), blocked = isDuel && usedDuelThisMonth && !already, enough = c.points >= r.points_cost;
    const pct = already ? 100 : Math.min(100, Math.max(0, (c.points / r.points_cost) * 100));
    const fill = already ? "bg-thot-forest" : isOrange ? "bg-thot-gold" : "bg-thot-forest";
    const btnBg = isOrange ? "bg-thot-gold hover:bg-orange-700" : "bg-thot-forest hover:bg-blue-950";
    return `<div class="${isDuel ? "min-h-[225px]" : ""} flex flex-col justify-between rounded-xl border ${isExclu ? "border-thot-gold/70 bg-gradient-to-br from-orange-50/70 to-white" : "border-stone-200 bg-white"} ${isOrange ? "border-t-4 border-t-thot-gold" : "border-t-4 border-t-thot-forest"} p-3.5 shadow-sm ${blocked ? "opacity-60" : ""}">
      <div>
        <div class="flex items-center justify-between border-b border-stone-100 pb-2">${rewardIcon(r, true)}<span class="rounded-full px-2.5 py-0.5 text-[11px] font-bold ${isOrange ? "bg-orange-100 text-thot-gold" : "bg-blue-50 text-thot-forest"}">${r.points_cost} pts</span></div>
        <p class="mt-2.5 font-serif text-sm font-bold leading-snug text-thot-ink">${esc(r.title)}</p>
        <p class="mt-1 text-[11px] text-stone-600 leading-snug">${esc(r.description || "")}</p>
        ${!isDuel ? `<p class="mt-1.5 text-[11px] font-bold text-thot-gold">Vous avez jusqu'au 31/12/2027 pour atteindre ce palier !</p>` : ""}
      </div>
      <div class="mt-4 space-y-2">
        <div class="h-2 w-full overflow-hidden rounded-full bg-stone-200"><div class="h-full rounded-full transition-all ${fill}" style="width:${pct}%"></div></div>
        ${already ? `<div class="flex items-center justify-center gap-1 w-full rounded-lg bg-blue-50 py-1.5 text-[11px] font-bold text-thot-forest">${ico("check", "h-3.5 w-3.5 text-thot-gold")}<span>${isExclu && isVip ? "Avantage actif" : "Offre choisie"}</span></div>`
        : blocked ? `<div class="w-full rounded-lg bg-stone-100 py-1.5 text-center text-[11px] font-medium text-stone-400">Autre offre choisie</div>`
        : enough ? `<button onclick="redeemReward('${r.id}')" class="w-full rounded-lg ${btnBg} py-2 text-xs font-bold text-white shadow-sm">Choisir cette offre</button>`
        : `<button disabled class="w-full cursor-not-allowed rounded-lg border border-stone-200 bg-stone-50 py-1.5 text-[11px] font-semibold text-stone-400">Choisir cette offre</button>`}
      </div>
    </div>`;
  };

  const offresHtml = `${regularVouchersHtml}${birthdayBlockHtml}
    <div class="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/90 p-3.5 text-xs leading-snug text-thot-forest shadow-sm"><span class="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-thot-forest text-white">${ico("swords", "h-4 w-4 text-orange-300")}</span><p><strong>Le 1er de chaque mois</strong>, un nouveau duel inédit d'offres fidélité apparaît ! Choisissez l'une des deux propositions pendant le mois en cours.</p></div>
    <section class="space-y-3">
      <div><div class="flex items-center justify-between"><h3 class="font-serif text-xl font-bold text-thot-forest">Duel ${deMois}${moisNom}</h3><span class="rounded-full bg-thot-gold px-2.5 py-1 text-[10px] font-bold text-white">1 choix / mois</span></div><p class="mt-0.5 text-xs font-bold text-thot-gold">${periodeTxt}</p></div>
      ${duelOffers.length === 2 ? `<div class="relative grid grid-cols-2 gap-3">${renderCard(duelOffers[0], true, 0)}${renderCard(duelOffers[1], true, 1)}<div class="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-full border-2 border-white bg-thot-gold text-xs font-extrabold text-white shadow-lg">VS</div></div>`
      : `<div class="rounded-2xl border border-stone-200 bg-white p-4 text-xs text-stone-600">Le prochain duel arrive le 1er du mois ! Cumulez vos points en boutique en attendant.</div>`}
    </section>
    ${permOffers.length ? `<section class="space-y-2.5"><h3 class="font-serif text-xl font-bold text-thot-forest">Exclusivité 2027</h3>${permOffers.map((r) => renderCard(r, false, 1)).join("")}</section>` : ""}`;

  const evList = upcomingEvents || [], byDate = new Map();
  evList.forEach((ev) => { if (!byDate.has(ev.event_date)) byDate.set(ev.event_date, []); byDate.get(ev.event_date).push(ev); });
  let lastYM = "";

  const agendaHtml = evList.length === 0 ? `<div class="rounded-2xl border border-blue-100 bg-white p-8 text-center shadow-sm space-y-2.5"><div class="flex justify-center"><span class="inline-flex h-12 w-12 items-center justify-center rounded-full bg-orange-100 text-thot-gold">${ico("calendar", "h-6 w-6")}</span></div><h3 class="font-serif text-lg font-bold text-thot-forest">Aucun événement prévu pour le moment</h3><p class="text-sm text-stone-500">De nouveaux rendez-vous arrivent bientôt.</p></div>`
    : `<div class="space-y-3">${[...byDate.entries()].map(([dateStr, items]) => {
        const [y, m, d] = dateStr.split("-").map(Number), dt = new Date(y, m - 1, d), ym = `${y}-${m}`;
        const mHead = ym !== lastYM ? `<h3 class="pt-1 font-serif text-xl font-bold capitalize text-thot-forest">${moisNoms[m - 1]} ${y}</h3>` : "";
        lastYM = ym;
        const isToday = dateStr === todayStr;
        return `${mHead}<div class="flex items-start gap-2.5"><div class="w-10 shrink-0 pt-1 text-center"><p class="text-[11px] font-medium ${isToday ? "text-thot-gold" : "text-stone-500"}">${joursAbr[dt.getDay()]}</p><p class="mx-auto mt-0.5 flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${isToday ? "bg-thot-gold text-white" : "text-thot-forest"}">${d}</p></div><div class="flex-1 min-w-0 space-y-2">${items.map((ev) => `<div><button type="button" onclick="toggleAgendaEv('${ev.id}')" class="flex w-full items-center justify-between gap-2 rounded-xl bg-thot-forest px-3.5 py-2.5 text-left text-white shadow-sm hover:bg-blue-950"><div class="min-w-0"><p class="text-xs font-bold leading-snug">${esc(ev.title)}</p>${ev.time_label ? `<p class="mt-0.5 text-[11px] font-semibold text-orange-300">${esc(ev.time_label)}</p>` : ""}</div><svg id="ev-chev-${ev.id}" class="h-4 w-4 shrink-0 text-white transition-transform" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button><div id="ev-body-${ev.id}" class="hidden mt-1.5 rounded-xl border border-stone-200 bg-white p-3.5 text-xs leading-relaxed text-thot-ink whitespace-pre-line shadow-sm">${esc(ev.description || "Aucune précision supplémentaire.")}</div></div>`).join("")}</div></div>`;
      }).join("")}</div>`;

  const profilHtml = `${!estInstalle ? `<button onclick="installApp()" class="flex w-full items-center justify-center gap-2 rounded-xl border border-thot-gold bg-orange-50 px-4 py-2.5 text-xs font-bold text-thot-ink shadow-sm">${ico("smartphone", "h-4 w-4 text-thot-gold")}<span>Installer l'application sur mon écran d'accueil</span></button>` : ""}
    <div class="rounded-2xl bg-gradient-to-br from-[#1B2E59] to-[#1E3A8A] p-6 text-white shadow-lg"><div class="flex items-start justify-between gap-4"><div><p class="text-xs uppercase tracking-widest text-blue-200">Bouquinerie Thot</p><h2 class="mt-1 font-serif text-xl font-bold">${esc(c.full_name)}</h2>${isVip ? `<span class="mt-1.5 inline-flex items-center gap-1 rounded-full bg-thot-gold px-2.5 py-0.5 text-[11px] font-bold text-white">${ico("crown", "h-3 w-3 text-white")}<span>-10 % à vie actif</span></span>` : ""}<p class="mt-3 text-4xl font-extrabold text-orange-300">${c.points} <span class="text-base font-normal text-white">pts</span></p><p class="mt-1 text-xs text-blue-100">1 € dépensé = 5 points</p></div><div class="rounded-xl bg-white p-2 text-center">${qrSvg(c.card_code, 84)}<p class="mt-1 font-mono text-[10px] font-bold text-thot-ink">${esc(c.card_code)}</p></div></div></div>
    ${isVip ? `<div class="rounded-2xl border-2 border-thot-gold bg-orange-50/70 p-4 shadow-sm"><p class="flex items-center gap-2 font-serif text-base font-bold text-thot-ink">${ico("crown", "h-4 w-4 text-thot-gold")}<span>Vos récompenses actives : -10 % à vie</span></p><p class="mt-2 text-xs leading-relaxed text-stone-700">Valable uniquement sur les <strong>livres en boutique</strong> : hors promotions et autres offres fidélité, hors jeux de société et salon de thé, hors événements (déstockage, vente au kilo, au sac...), hors box et calendriers.</p></div>` : ""}
    ${bdaySetupHtml}${birthdayBlockHtml}${regularVouchersHtml}`;

  appEl.innerHTML = headerHtml() + `<div class="space-y-4">${testBarHtml}
    <div class="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-r from-[#1B2E59] to-[#1E3A8A] px-4 py-3 text-white shadow"><div><p class="text-[11px] text-blue-200">Vos points • 1 € = 5 pts</p><p class="font-serif text-2xl font-extrabold text-orange-300 leading-tight">${c.points} <span class="font-sans text-sm font-normal text-white">pts</span></p></div><div class="text-right"><p class="text-xs font-semibold text-blue-50">${esc(c.full_name)}</p>${isVip ? `<span class="mt-1 inline-flex items-center gap-1 rounded-full bg-thot-gold px-2.5 py-0.5 text-[10px] font-bold text-white">${ico("crown", "h-3 w-3 text-white")}<span>-10 % à vie</span></span>` : ""}</div></div>
    <div class="flex border-b border-stone-300">
      <button onclick="setClientTab('offres')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-bold transition-colors ${tab === "offres" ? "border-thot-gold text-thot-forest" : "border-transparent text-stone-500"}">${ico("gift", `h-3.5 w-3.5 ${tab === "offres" ? "text-thot-gold" : ""}`)}<span>Offres</span>${visibleVouchersCount ? `<span class="rounded-full bg-thot-gold px-1.5 py-0.5 text-[10px] text-white">${visibleVouchersCount}</span>` : ""}</button>
      <button onclick="setClientTab('agenda')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-bold transition-colors ${tab === "agenda" ? "border-thot-gold text-thot-forest" : "border-transparent text-stone-500"}">${ico("calendar", `h-3.5 w-3.5 ${tab === "agenda" ? "text-thot-gold" : ""}`)}<span>Agenda</span></button>
      <button onclick="setClientTab('profil')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-bold transition-colors ${tab === "profil" ? "border-thot-gold text-thot-forest" : "border-transparent text-stone-500"}">${ico("user", `h-3.5 w-3.5 ${tab === "profil" ? "text-thot-gold" : ""}`)}<span>Mon Profil</span></button>
    </div>
    ${flashHtml()}<div class="space-y-5">${tab === "offres" ? offresHtml : tab === "agenda" ? agendaHtml : profilHtml}</div>
  </div>`;
};

window.saveBirthday = async (e) => {
  e.preventDefault();
  const d = parseInt(document.getElementById("bd-day").value, 10), m = parseInt(document.getElementById("bd-month").value, 10);
  const moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  if (!d || !m || !confirm(`Confirmer votre anniversaire le ${d} ${moisNoms[m - 1]} ?\n(Une fois enregistré, seule la caisse pourra le corriger en cas d'erreur.)`)) return;
  state.msg = null; state.err = null;
  const { error } = await sb.rpc("set_my_birthday", { p_day: d, p_month: m });
  if (error) state.err = frError(error.message); else state.msg = `Anniversaire enregistré pour le ${d} ${moisNoms[m - 1]}.`;
  await loadProfile();
};
window.redeemReward = async (id) => {
  if (state.redeeming) return;
  const r = state.rewards.find((x) => x.id === id);
  if (!r || !confirm(`Choisir « ${r.title} » pour ${r.points_cost} pts ?`)) return;
  state.redeeming = true; state.msg = null; state.err = null;
  try {
    const { error } = await sb.rpc("redeem_reward", { p_reward_id: id, p_test_month: state.testMonth || null });
    if (error) state.err = frError(error.message);
    else state.msg = (r.points_cost >= 4995 || (r.title || "").includes("à vie"))
      ? `Offre « ${r.title} » débloquée ! Présentez ce bon en caisse pour activer votre avantage.`
      : `Offre « ${r.title} » débloquée ! Ce bon doit être présenté en caisse pendant le mois en cours pour bénéficier de l'offre.`;
    await loadProfile();
  } finally { state.redeeming = false; }
};
window.claimBirthday = async () => {
  if (state.redeeming) return;
  if (!confirm("Attention : ce bon anniversaire est valable uniquement le jour exact de votre anniversaire, sur présentation d'une pièce d'identité au nom du compte en caisse.\n\nActiver aujourd'hui ?")) return;
  state.redeeming = true; state.msg = null; state.err = null;
  try {
    const { error } = await sb.rpc("claim_birthday_gift");
    if (error) state.err = frError(error.message); else state.msg = "Votre bon anniversaire est prêt.";
    await loadProfile();
  } finally { state.redeeming = false; }
};
