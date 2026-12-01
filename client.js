window.setClientTab = (t) => { state.clientTab = t; state.msg = null; state.err = null; render(); };
window.setTestMonth = (m) => { state.testMonth = m ? parseInt(m, 10) : null; state.msg = null; state.err = null; render(); };

window.renderCustomer = async () => {
  const c = state.customer;
  state.clientTab = state.clientTab || "offres";
  const tab = state.clientTab;
  const canTest = !!c.is_test || c.role === "staff";

  const [{ data: rewards }, { data: allVouchers }] = await Promise.all([
    sb.from("rewards").select("*").eq("active", true).order("sort_order"),
    sb.from("vouchers").select("*").eq("customer_id", c.id).order("created_at", { ascending: false })
  ]);

  state.rewards = rewards || [];
  const vouchers = allVouchers || [];
  const activeVouchers = vouchers.filter((v) => v.status === "active");
  const activeBirthday = activeVouchers.find((v) => (v.code || "").startsWith("ANNIV-"));
  const regularVouchers = activeVouchers.filter((v) => !(v.code || "").startsWith("ANNIV-"));
  const isVip = !!c.vip_lifetime;

  const now = new Date();
  const moisNoms = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
  const activeMonth = canTest && state.testMonth ? state.testMonth : (now.getMonth() + 1);
  const moisNom = moisNoms[activeMonth - 1];
  const deMois = /^[ao]/i.test(moisNom) ? "d'" : "de ";
  const duelOffers = state.rewards.filter((r) => r.duel_month === activeMonth);
  const permOffers = state.rewards.filter((r) => r.duel_month === null);
  const anneeDuel = duelOffers[0]?.year || (activeMonth === 12 ? 2026 : 2027);
  const dernierJour = new Date(anneeDuel, activeMonth, 0).getDate();
  const periodeTxt = `Valable du 1er au ${dernierJour} ${moisNom}`;

  const usedIds = new Set(vouchers.filter((v) => v.status !== "cancelled").map((v) => v.reward_id));
  const usedDuelThisMonth = duelOffers.some((r) => usedIds.has(r.id));
  const hasBday = !!(c.birth_day && c.birth_month);
  const isBirthdayToday = hasBday && c.birth_day === now.getDate() && c.birth_month === (now.getMonth() + 1);
  const usedBirthdayThisYear = vouchers.some((v) => v.status === "used" && (v.code || "").startsWith("ANNIV-") && new Date(v.created_at).getFullYear() === now.getFullYear());
  const estInstalle = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;

  const testBarHtml = canTest ? `
    <div class="flex items-center justify-between gap-2 border-b border-stone-300/70 pb-2 text-xs text-stone-600">
      <span class="inline-flex items-center gap-1.5 font-medium">${ico("flask", "h-3.5 w-3.5 text-thot-forest")}<span>Mode test (mois simulé)</span></span>
      <select onchange="setTestMonth(this.value)" class="rounded-md border border-[#D1D5DB] bg-white px-2 py-1 text-xs font-medium text-thot-ink">
        <option value="" ${!state.testMonth ? "selected" : ""}>Mois réel (${moisNoms[now.getMonth()]})</option>
        <option value="12" ${state.testMonth === 12 ? "selected" : ""}>Décembre 2026</option>
        ${[1, 2, 3, 4, 5, 6].map((m) => `<option value="${m}" ${state.testMonth === m ? "selected" : ""}>${moisNoms[m - 1].charAt(0).toUpperCase() + moisNoms[m - 1].slice(1)} 2027</option>`).join("")}
      </select>
    </div>` : "";

  const birthdayBlockHtml = activeBirthday ? `
    <div class="flex items-center justify-between gap-3 rounded-xl border border-thot-gold border-t-[3px] bg-amber-50/80 p-4 shadow-sm">
      <div>
        <p class="flex items-center gap-1.5 font-serif text-lg font-bold text-thot-ink">${ico("cake", "h-4 w-4 text-thot-gold")}<span>Votre bon anniversaire</span></p>
        <p class="mt-0.5 text-xs text-stone-700">Formule Goûter Malin offerte • Pièce d'identité au nom du compte requise</p>
        <p class="mt-1 font-mono text-xs font-semibold text-thot-ink">${esc(activeBirthday.code)} • ${new Date(activeBirthday.created_at).toLocaleDateString("fr-FR")}</p>
      </div>
      <div class="rounded-lg border border-stone-200 bg-white p-1.5">${qrSvg(activeBirthday.code, 64)}</div>
    </div>`
  : (isBirthdayToday && !usedBirthdayThisYear) ? `
    <div class="flex items-center justify-between gap-3 rounded-xl border border-thot-gold/60 bg-thot-paper p-4 shadow-sm">
      <div>
        <p class="flex items-center gap-1.5 font-serif text-base font-bold text-thot-ink">${ico("cake", "h-4 w-4 text-thot-gold")}<span>Joyeux anniversaire</span></p>
        <p class="mt-0.5 text-xs text-stone-600">Votre Formule Goûter Malin vous attend aujourd'hui (pièce d'identité au nom du compte).</p>
      </div>
      <button onclick="claimBirthday()" class="shrink-0 rounded-lg bg-thot-forest px-3.5 py-2 text-xs font-semibold text-white">Activer</button>
    </div>`
  : (isBirthdayToday && usedBirthdayThisYear) ? `<p class="flex items-center gap-1.5 text-xs text-stone-500">${ico("cake", "h-3.5 w-3.5 text-thot-gold")}<span>Offre anniversaire utilisée aujourd'hui.</span></p>` : "";

  const bdaySetupHtml = hasBday ? `
    <div class="flex items-center justify-between border-b border-stone-200 pb-3 text-xs">
      <span class="inline-flex items-center gap-1.5 font-medium text-stone-600">${ico("cake", "h-4 w-4 text-thot-forest")}<span>Anniversaire enregistré</span></span>
      <span class="font-semibold text-thot-forest">${c.birth_day} ${moisNoms[c.birth_month - 1]}</span>
    </div>`
  : `<div class="rounded-xl border border-thot-gold/50 bg-thot-paper p-4 shadow-sm space-y-3">
      <div>
        <p class="flex items-center gap-1.5 font-serif text-base font-bold text-thot-ink">${ico("cake", "h-4 w-4 text-thot-gold")}<span>Renseignez votre jour d'anniversaire</span></p>
        <p class="text-xs text-stone-600 mt-0.5">Pour recevoir une surprise le jour de votre anniversaire.</p>
      </div>
      <button type="button" onclick="document.getElementById('bday-form').classList.toggle('hidden')" class="w-full rounded-lg border border-thot-forest py-2 text-xs font-semibold text-thot-forest hover:bg-thot-forest/5">
        Renseigner mon jour d'anniversaire
      </button>
      <form id="bday-form" onsubmit="saveBirthday(event)" class="hidden space-y-2 pt-1">
        <div class="grid grid-cols-2 gap-2">
          <select id="bd-day" required class="rounded-lg border border-[#D1D5DB] bg-white p-2 text-xs">
            <option value="">Jour...</option>
            ${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join("")}
          </select>
          <select id="bd-month" required class="rounded-lg border border-[#D1D5DB] bg-white p-2 text-xs">
            <option value="">Mois...</option>
            ${moisNoms.map((m, i) => `<option value="${i + 1}">${m.charAt(0).toUpperCase() + m.slice(1)}</option>`).join("")}
          </select>
        </div>
        <button class="w-full rounded-lg bg-thot-forest py-2 text-xs font-semibold text-white">Enregistrer</button>
      </form>
    </div>`;

  const regularVouchersHtml = regularVouchers.length ? `
    <section class="space-y-2">
      <h3 class="font-serif text-lg font-bold text-thot-ink">Mon bon à présenter en caisse</h3>
      ${regularVouchers.map((v) => `<div class="flex items-center justify-between gap-3 rounded-xl border border-dashed border-thot-gold bg-thot-paper p-4">
        <div>
          <p class="font-semibold text-thot-forest">${esc(v.reward_title)}</p>
          <p class="font-mono text-xs text-stone-500">${esc(v.code)} • ${new Date(v.created_at).toLocaleDateString("fr-FR")}</p>
        </div>${qrSvg(v.code, 64)}
      </div>`).join("")}
    </section>` : "";

  const renderCard = (r, isDuel) => {
    const already = usedIds.has(r.id);
    const blocked = isDuel && usedDuelThisMonth && !already;
    const enough = c.points >= r.points_cost;
    const isExclu = r.points_cost >= 4995 || (r.title || "").includes("à vie");
    const pct = already ? 100 : Math.min(100, Math.max(0, (c.points / r.points_cost) * 100));
    const accent = isExclu ? "bg-thot-gold" : "bg-thot-forest";
    return `<div class="${isDuel ? "min-h-[220px]" : ""} flex flex-col justify-between rounded-lg border border-thot-gold/55 border-t-[3px] border-t-thot-gold bg-thot-paper p-3.5 shadow-sm ${blocked ? "opacity-60" : ""}">
      <div>
        <div class="flex items-center justify-between border-b border-thot-gold/25 pb-2">
          ${rewardIcon(r, "h-5 w-5")}
          <span class="font-serif text-sm font-bold tracking-wide text-thot-forest">${r.points_cost} pts</span>
        </div>
        <p class="mt-2.5 font-serif text-[15px] font-bold leading-snug text-thot-ink">${esc(r.title)}</p>
        <p class="mt-1 text-[11px] text-stone-600 leading-snug">${esc(r.description || "")}</p>
        ${!isDuel ? `<p class="mt-1.5 text-[11px] font-medium text-thot-gold">Valable jusqu'au 31/12/2027</p>` : ""}
      </div>
      <div class="mt-4 space-y-2.5">
        <div class="h-1.5 w-full overflow-hidden rounded-full bg-stone-200">
          <div class="h-full rounded-full transition-all ${already ? "bg-thot-forest" : accent}" style="width:${pct}%"></div>
        </div>
        ${already ? `<div class="flex items-center justify-center gap-1 w-full rounded-md border border-thot-forest/30 bg-thot-forest/10 py-1.5 text-[11px] font-semibold text-thot-forest">${ico("check", "h-3.5 w-3.5")}<span>Offre choisie</span></div>`
        : blocked ? `<div class="w-full rounded-md border border-stone-200 bg-stone-100 py-1.5 text-center text-[11px] text-stone-500">Autre offre choisie</div>`
        : enough ? `<button onclick="redeemReward('${r.id}')" class="w-full rounded-md ${accent} py-2 text-xs font-semibold text-white hover:opacity-95">Choisir cette offre</button>`
        : `<button disabled class="w-full cursor-not-allowed rounded-md border border-stone-200 bg-stone-100 py-1.5 text-[11px] font-medium text-stone-400">Choisir cette offre</button>`}
      </div>
    </div>`;
  };

  const offresHtml = `
    ${regularVouchersHtml}
    ${birthdayBlockHtml}

    <section class="space-y-3">
      <div>
        <div class="flex items-baseline justify-between">
          <h3 class="font-serif text-2xl font-bold text-thot-ink">Duel ${deMois}${moisNom}</h3>
          <span class="text-[11px] font-semibold uppercase tracking-wider text-thot-gold">${periodeTxt}</span>
        </div>
        <p class="mt-1 text-xs leading-relaxed text-stone-600">
          Le 1er de chaque mois, un nouveau duel inédit d'offres fidélité apparaît. Choisissez l'une des deux propositions pendant le mois en cours.
        </p>
      </div>
      ${duelOffers.length === 2 ? `
        <div class="grid grid-cols-2 gap-3">
          ${renderCard(duelOffers[0], true)}
          ${renderCard(duelOffers[1], true)}
        </div>`
      : `<p class="border-l-2 border-thot-gold pl-3 text-xs text-stone-600">Le prochain duel arrive le 1er du mois. Cumulez vos points en boutique en attendant.</p>`}
    </section>

    ${permOffers.length ? `<section class="space-y-2.5 pt-2">
      <h3 class="font-serif text-xl font-bold text-thot-ink">Exclusivité 2027</h3>
      ${permOffers.map((r) => renderCard(r, false)).join("")}
    </section>` : ""}
  `;

  const agendaHtml = `
    <div class="rounded-xl border border-thot-gold/40 bg-thot-paper p-8 text-center shadow-sm space-y-2">
      <div class="flex justify-center">${ico("eye", "h-7 w-7 text-thot-forest")}</div>
      <h3 class="font-serif text-xl font-bold text-thot-ink">Agenda des événements</h3>
      <p class="text-sm text-stone-500">Arrive bientôt...</p>
    </div>
  `;

  const profilHtml = `
    ${!estInstalle ? `<button onclick="installApp()" class="flex w-full items-center justify-center gap-2 rounded-lg border border-thot-gold/60 bg-thot-paper px-4 py-2.5 text-xs font-semibold text-thot-ink shadow-sm">
      ${ico("smartphone", "h-4 w-4 text-thot-forest")}<span>Installer l'application sur mon écran d'accueil</span>
    </button>` : ""}

    <div class="rounded-xl bg-thot-forest p-6 text-white shadow-md">
      <div class="flex items-start justify-between gap-4">
        <div>
          <p class="text-[11px] uppercase tracking-widest text-emerald-200/90">Bouquinerie Thot</p>
          <h2 class="mt-1 font-serif text-2xl font-bold">${esc(c.full_name)}</h2>
          ${isVip ? `<span class="mt-1.5 inline-flex items-center gap-1 rounded-full bg-thot-gold px-2.5 py-0.5 text-[11px] font-semibold text-white">${ico("crown", "h-3 w-3 text-white")}<span>-10 % à vie actif</span></span>` : ""}
          <p class="mt-3 font-serif text-4xl font-bold text-amber-200">${c.points} <span class="font-sans text-sm font-normal text-white">pts</span></p>
          <p class="mt-1 text-xs text-emerald-100/80">1 € dépensé = 5 points</p>
        </div>
        <div class="rounded-lg bg-white p-2 text-center">${qrSvg(c.card_code, 84)}<p class="mt-1 font-mono text-[10px] font-semibold text-thot-ink">${esc(c.card_code)}</p></div>
      </div>
    </div>

    ${isVip ? `<div class="rounded-xl border border-thot-gold border-t-[3px] bg-thot-paper p-4 shadow-sm">
      <p class="flex items-center gap-2 font-serif text-lg font-bold text-thot-ink">${ico("crown", "h-4 w-4 text-thot-gold")}<span>Vos récompenses actives : -10 % à vie</span></p>
      <p class="mt-1.5 text-xs leading-relaxed text-stone-700">
        Valable uniquement sur les <strong>livres en boutique</strong> : hors promotions et autres offres fidélité, hors jeux de société et salon de thé, hors événements (déstockage, vente au kilo, au sac...), hors box et calendriers.
      </p>
    </div>` : ""}

    ${bdaySetupHtml}
    ${birthdayBlockHtml}
    ${regularVouchersHtml}
  `;

  appEl.innerHTML = headerHtml() + `
    <div class="space-y-5">
      ${testBarHtml}
      <div class="flex items-center justify-between gap-3 rounded-xl bg-thot-forest px-4 py-3 text-white shadow-sm">
        <div>
          <p class="text-[11px] text-emerald-200/90">Vos points • 1 € = 5 pts</p>
          <p class="font-serif text-3xl font-bold text-amber-200 leading-none mt-0.5">${c.points} <span class="font-sans text-xs font-normal text-white">pts</span></p>
        </div>
        <div class="text-right">
          <p class="text-xs font-medium text-emerald-50">${esc(c.full_name)}</p>
          ${isVip ? `<span class="mt-1 inline-flex items-center gap-1 rounded-full bg-thot-gold px-2 py-0.5 text-[10px] font-semibold text-white">${ico("crown", "h-3 w-3 text-white")}<span>-10 % à vie</span></span>` : ""}
        </div>
      </div>

      <div class="flex border-b border-stone-300">
        <button onclick="setClientTab('offres')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-semibold transition-colors ${tab === "offres" ? "border-thot-forest text-thot-forest" : "border-transparent text-stone-500"}">
          ${ico("gift", "h-3.5 w-3.5")}<span>Offres</span>${activeVouchers.length ? `<span class="rounded-full bg-thot-gold px-1.5 py-0.5 text-[10px] text-white">${activeVouchers.length}</span>` : ""}
        </button>
        <button onclick="setClientTab('agenda')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-semibold transition-colors ${tab === "agenda" ? "border-thot-forest text-thot-forest" : "border-transparent text-stone-500"}">
          ${ico("calendar", "h-3.5 w-3.5")}<span>Agenda</span>
        </button>
        <button onclick="setClientTab('profil')" class="flex flex-1 items-center justify-center gap-1.5 border-b-2 pb-2.5 pt-1 text-xs font-semibold transition-colors ${tab === "profil" ? "border-thot-forest text-thot-forest" : "border-transparent text-stone-500"}">
          ${ico("user", "h-3.5 w-3.5")}<span>Mon Profil</span>
        </button>
      </div>

      ${flashHtml()}
      <div class="space-y-5">${tab === "offres" ? offresHtml : tab === "agenda" ? agendaHtml : profilHtml}</div>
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
  const r = state.rewards.find((x) => x.id === id);
  if (!r || !confirm(`Choisir « ${r.title} » pour ${r.points_cost} pts ?`)) return;
  state.msg = null; state.err = null;
  const { error } = await sb.rpc("redeem_reward", { p_reward_id: id, p_test_month: state.testMonth || null });
  if (error) state.err = frError(error.message); else state.msg = `Offre « ${r.title} » débloquée. Présentez le bon en caisse.`;
  await loadProfile();
};

window.claimBirthday = async () => {
  if (!confirm("Attention : ce bon anniversaire est valable uniquement le jour exact de votre anniversaire, sur présentation d'une pièce d'identité au nom du compte en caisse.\n\nActiver aujourd'hui ?")) return;
  state.msg = null; state.err = null;
  const { error } = await sb.rpc("claim_birthday_gift");
  if (error) state.err = frError(error.message); else state.msg = "Votre bon anniversaire est prêt.";
  await loadProfile();
};
