/* Browser stand-in for the ClaimGuard API. The marts are in desk-data.js. */
(() => {
  const CG = window.CG;
  const RULES = {
    R1: { points: 15, label: "Claim soon after the policy started", basis: "IVASS CON1" },
    R2: { points: 10, label: "Claim just before the policy expires", basis: "IVASS CON1" },
    R3: { points: 10, label: "Late notification (>30 days)", basis: "IVASS VEI4 / SCO4" },
    R4: { points: 15, label: "Repeat claimant (2+ claims in 12 months)", basis: "IVASS VEI2 / SCO2" },
    R5: { points: 20, label: "Description does not match the damage", basis: "GDV dubious-claim definition, 2017 review" },
    R6: { points: 15, label: "Amount higher than the repair estimate", basis: "GDV 2017 review" },
    R7: { points: 20, label: "Receipt or photo looks manipulated", basis: "GDV press release 2 May 2024" },
    R8: { points: 10, label: "Serious claim and no police report", basis: "GDV dossier; BKA PKS key 517400" },
    R9: { points: 8, label: "Injury claim with no witness", basis: "GDV description test; IVASS SCO6" },
    R10: { points: 5, label: "Vehicle older than 15 years", basis: "IVASS VEI8" },
  };
  const yes = (value) => value === true || ["yes", "true", "1", "ja", "y"].includes(String(value ?? "").trim().toLowerCase());
  const num = (value, fallback = 0) => {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  };

  function scoreClaim(claim) {
    const fired = [];
    if (num(claim.days_after_policy_start, 999) <= 30) fired.push("R1");
    const before = num(claim.days_before_policy_expiry, 999);
    if (before >= 1 && before <= 30) fired.push("R2");
    if (num(claim.days_to_report, 0) > 30) fired.push("R3");
    if (num(claim.prior_claims_12_months, 0) >= 2) fired.push("R4");
    if (!yes(claim.description_matches_damage ?? "yes")) fired.push("R5");
    if (yes(claim.amount_inflated ?? "no")) fired.push("R6");
    if (yes(claim.document_manipulated ?? "no")) fired.push("R7");
    const claimed = num(claim.claimed_amount_eur, 0);
    if (!yes(claim.police_report ?? "no") && (yes(claim.injury ?? "no") || claimed >= 5000)) fired.push("R8");
    if (yes(claim.injury ?? "no") && !yes(claim.witness ?? "yes")) fired.push("R9");
    if (num(claim.vehicle_age_years, 0) > 15) fired.push("R10");
    const score = fired.reduce((sum, id) => sum + RULES[id].points, 0);
    const band = score >= 35 ? "red" : score >= 15 ? "amber" : "green";
    const action = band === "red" ? "Investigator queue" : band === "amber" ? "Second look by a claims handler" : "Pay or handle in the normal queue";
    return {
      score,
      band,
      action,
      route: action,
      fired: fired.map((id) => ({ rule_id: id, ...RULES[id] })),
      anomaly: { anomaly_score: 0, second_look: false, threshold: 0.5 },
    };
  }

  function claimById(id) {
    const key = String(id || "").toUpperCase();
    return CG.claims.find((row) => String(row.claim_id).toUpperCase() === key) || null;
  }

  function briefFor(claim, result, lang) {
    const flags = result.fired.map((rule) => `${rule.rule_id} ${rule.label}`).join("; ") || (lang === "de" ? "keine" : "none");
    const where = claim.geo_name ? ` in ${claim.geo_name} (${claim.bundesland})` : "";
    const claimed = num(claim.claimed_amount_eur, 0);
    const repair = num(claim.repair_estimate_eur, 0);
    const text = lang === "de"
      ? `SIMULIERTER Schaden ${claim.claim_id || "(neu)"}${where}. Gefordert ${claimed.toLocaleString("de-DE")} € gegen Reparaturschätzung ${repair.toLocaleString("de-DE")} €. Punktzahl ${result.score} → ${result.band.toUpperCase()}. Warnregeln: ${flags}. Eine rote Einstufung ist ein Grund zur Prüfung, kein Betrugsnachweis.`
      : `SIMULATED claim ${claim.claim_id || "(new)"}${where}. Claimed €${claimed.toLocaleString("en-US")} vs repair estimate €${repair.toLocaleString("en-US")}. Score ${result.score} → ${result.band.toUpperCase()}. Red flags: ${flags}. Anomaly score 0.00. Next steps: verify the accident story against the damage photos, request the police report if missing, and check prior claims. A red band is a reason to investigate, not a finding of fraud.`;
    return { claim_id: claim.claim_id, band: result.band, score: result.score, route: result.route, brief: text };
  }

  function searchPassages(query, k = 4) {
    const terms = String(query || "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((term) => term.length > 2);
    return CG.passages
      .map((passage) => {
        const hay = `${passage.source} ${passage.locator} ${passage.text}`.toLowerCase();
        const score = terms.reduce((sum, term) => sum + (hay.includes(term) ? 1 : 0), 0);
        return { ...passage, score };
      })
      .filter((passage) => passage.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, k);
  }

  function findDistrictName(question) {
    const q = question.toLowerCase();
    return CG.names.find((name) => q.includes(name.toLowerCase())) || null;
  }

  function districtCard(name) {
    const hit = Object.values(CG.cards).find((card) => card.district.geo_name.toLowerCase().split(",")[0].trim() === name.toLowerCase());
    return hit || null;
  }

  function answerQuestion(question, lang) {
    const q = question.toLowerCase();
    const claimMatch = q.match(/sim-\d{1,4}/);
    if (claimMatch) {
      const id = `SIM-${claimMatch[0].split("-")[1].padStart(4, "0")}`;
      const claim = claimById(id);
      if (!claim) return { text: lang === "de" ? `Kein simulierter Schaden ${id}.` : `No simulated claim ${id}.`, sources: [] };
      const result = scoreClaim(claim);
      const brief = briefFor(claim, result, lang);
      return { text: brief.brief, sources: ["SIMULATED claims inbox"] };
    }
    const name = findDistrictName(question);
    if (name && /tell me|warum|why|erzähl|about|klasse|class|gelsenkirchen|district|kreis/.test(q) || (name && !/top|highest|europe|fraud|police|model/.test(q))) {
      const card = name && districtCard(name);
      if (card) {
        const d = card.district;
        const text = lang === "de"
          ? `**${d.geo_name}** (${d.bundesland}, ${d.area_type}). Haftpflicht **${d.liability_class_2027 ?? "k. A."}**/12, Vollkasko ${d.comprehensive_class_2027 ?? "k. A."}/9, Teilkasko ${d.partial_cover_class_2027 ?? "k. A."}/16. Verletzungsunfälle je 1.000 Pkw: ${d.accidents_per_1000_cars ?? "k. A."}.`
          : `**${d.geo_name}** (${d.bundesland}, ${d.area_type}). Haftpflicht class **${d.liability_class_2027 ?? "n/a"}**/12, Vollkasko ${d.comprehensive_class_2027 ?? "n/a"}/9, Teilkasko ${d.partial_cover_class_2027 ?? "n/a"}/16. Injury accidents per 1,000 cars: ${d.accidents_per_1000_cars ?? "n/a"}. The published model explanation is not in this static copy; the class and the public accident and fleet figures are.`;
        return { text, sources: card.sources };
      }
    }
    if (/police|polizei|bka|pks/.test(q)) {
      const last = CG.police.latest;
      const peak = CG.police.peak;
      const text = lang === "de"
        ? `**Polizeilich erfasster Versicherungsbetrug (PKS 517400):** ${last.recorded_offences} Fälle im Jahr ${last.year}. Höchststand ${peak.recorded_offences} im Jahr ${peak.year}. Die Polizeizahlen erfassen nur angezeigte Taten.`
        : `**German police-recorded insurance fraud (PKS 517400):** ${last.recorded_offences} cases in ${last.year}. Peak ${peak.recorded_offences} in ${peak.year}. Police figures capture only reported crime.`;
      return { text, sources: CG.police.sources };
    }
    if (/europe|europa|road death|verkehrstote|länder/.test(q)) {
      const yearRows = CG.europe.filter((row) => row.year === 2022 || row.year === "2022").concat(CG.europe);
      const latestYear = String(Math.max(...CG.europe.map((row) => Number(row.year) || 0).filter((year) => year > 0)));
      const rows = CG.europe.filter((row) => String(row.year) === latestYear && row.road_deaths_per_100000 != null)
        .sort((a, b) => b.road_deaths_per_100000 - a.road_deaths_per_100000);
      const rank = rows.findIndex((row) => row.geo_code === "DE") + 1;
      const de = rows.find((row) => row.geo_code === "DE");
      const top = rows.slice(0, 5).map((row, index) => `${index + 1}. ${row.country}: ${row.road_deaths_per_100000}`).join("\n");
      const text = `**Road deaths per 100,000 people, ${latestYear}.** Germany is rank ${rank} of ${rows.length}. Germany: ${de ? de.road_deaths_per_100000 : "n/a"}.\n${top}`;
      return { text, sources: ["Eurostat sdg_11_40"] };
    }
    if (/top|highest|teuer|expensive|rural|ländlich|bayern/.test(q)) {
      let rows = CG.districts.filter((row) => row.liability_class_2027 != null);
      if (/bayern|bavaria/.test(q)) rows = rows.filter((row) => String(row.bundesland).toLowerCase() === "bayern");
      if (/rural|ländlich/.test(q)) rows = rows.filter((row) => row.area_type === "rural");
      rows = rows.slice().sort((a, b) => b.liability_class_2027 - a.liability_class_2027).slice(0, 10);
      const lines = rows.map((row, index) => `${index + 1}. ${row.geo_name} (${row.bundesland}) — ${row.liability_class_2027}`).join("\n");
      return { text: `**Highest Haftpflicht class**\n${lines}`, sources: ["GDV Regionalklassen 2027"] };
    }
    const hits = searchPassages(question, 3);
    if (!hits.length) {
      return {
        text: lang === "de"
          ? "Dazu steht in dieser statischen Fassung nichts. Fragen Sie nach einem Kreis, SIM-0373, Europa oder der Polizeistatistik."
          : "Nothing in this static copy matches that. Ask about a district, SIM-0373, Europe, or the police series.",
        sources: [],
      };
    }
    const quotes = hits.map((hit) => `> ${hit.text.slice(0, 420)}\n> — *${hit.source}, ${hit.locator}*`).join("\n\n");
    return { text: `**From the documents:**\n\n${quotes}`, sources: hits.map((hit) => `${hit.source} — ${hit.locator}`) };
  }

  function sse(events) {
    const body = events.map((event) => `data: ${JSON.stringify(event)}\n\n`).join("");
    return new Response(body, { status: 200, headers: { "content-type": "text/event-stream" } });
  }

  const mlTarget = (label, best, spatial, random, persistence, drivers) => ({
    label,
    n: 395,
    scores: {
      best_model: best,
      spatial,
      random,
      persistence_2026: { mae: persistence },
      gate: {
        passed: true,
        rule: { max_mae: 2.5, min_within_one: 0.5, must_beat_baseline_by: 0.1 },
        checks: { mae_below_max: true, within_one_above_min: true, beats_baseline: true },
      },
    },
    points: [{ geo_code: "09162", geo_name: "München", actual: 8, predicted: 8, residual: 0, bundesland: "Bayern" }],
    importance: drivers.map((feature, index) => ({ feature, mae_increase: Math.round((0.2 - index * 0.03) * 1000) / 1000 })),
    partial_dependence: {},
  });
  const model = (mae, within) => ({ mae, within_one_class: within, exact_class: null });
  const ML = {
    version: "published-card",
    feature_labels: {
      log_density: "population density (log)",
      share_hybrid: "hybrid share of cars",
      share_with_bicycle: "share involving bicycles",
      share_with_pedestrian: "share involving pedestrians",
      share_bev: "battery-electric share of cars",
      motorcycles_per_1000_people: "motorcycles per 1,000 people",
      accidents_per_1000_cars: "injury accidents per 1,000 cars",
      area_km2: "district area (log km²)",
      is_urban: "urban district",
    },
    targets: {
      liability_class_2027: mlTarget(
        "Kfz-Haftpflicht",
        "gradient_boosting",
        { gradient_boosting: model(1.5, 0.58), ridge: model(1.6, 0.57), baseline_median: model(2.33, 0.36) },
        { gradient_boosting: model(1.08, 0.7), ridge: model(1.1, 0.68), baseline_median: model(2.19, 0.36) },
        0.26,
        ["log_density", "share_hybrid", "share_with_bicycle", "share_with_pedestrian", "share_bev"],
      ),
      comprehensive_class_2027: mlTarget(
        "Vollkasko",
        "ridge",
        { ridge: model(1.22, 0.68), gradient_boosting: model(1.37, 0.6), baseline_median: model(1.55, 0.53) },
        { ridge: model(1.06, 0.7), gradient_boosting: model(1.11, 0.66), baseline_median: model(1.55, 0.53) },
        0.12,
        ["share_with_bicycle", "motorcycles_per_1000_people", "accidents_per_1000_cars", "log_density", "share_hybrid"],
      ),
      partial_cover_class_2027: mlTarget(
        "Teilkasko",
        "ridge",
        { ridge: model(2.14, 0.42), gradient_boosting: model(2.28, 0.37), baseline_median: model(2.88, 0.33) },
        { ridge: model(1.89, 0.5), gradient_boosting: model(1.83, 0.5), baseline_median: model(2.78, 0.33) },
        0.18,
        ["area_km2", "share_with_bicycle", "is_urban", "accidents_per_1000_cars", "share_bev"],
      ),
    },
  };
  const REGISTRY = {
    models: {
      regionalklasse: {
        production: "published-card",
        versions: { "published-card": { stage: "production", gate_passed: true, headline: { mae: 1.5 }, created: "2026-01-01T00:00:00Z" } },
      },
    },
  };
  const DRIFT = { status: "unknown", current: "KBA 2026", reference: "training fleet", thresholds: { watch: 0.1, retrain: 0.25 }, features: [] };

  function jsonResponse(body, status = 200) {
    return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
  }

  async function handle(path, init) {
    const url = new URL(path, location.href);
    let pathname = url.pathname;
    const base = "/ClaimGuard-Agent";
    if (pathname.startsWith(base)) pathname = pathname.slice(base.length) || "/";
    const method = ((init && init.method) || "GET").toUpperCase();
    const body = init && init.body ? JSON.parse(init.body) : {};
    if (pathname === "/api/health") return jsonResponse({ status: "ok", agent: { mode: "offline" }, models: {} });
    if (pathname === "/api/overview") return jsonResponse(CG.overview);
    if (pathname === "/api/insights") return jsonResponse(CG.insights);
    if (pathname === "/api/geo/districts") return jsonResponse(CG.geo);
    if (pathname === "/api/geo/states") return jsonResponse(CG.statesGeo);
    if (pathname === "/api/districts") return jsonResponse(CG.districts);
    if (pathname === "/api/states") return jsonResponse(CG.states);
    if (pathname === "/api/germany/trends") return jsonResponse(CG.trends);
    if (pathname === "/api/germany/profiles") return jsonResponse(CG.profiles);
    if (pathname === "/api/germany/scatter") return jsonResponse(CG.scatter);
    if (pathname === "/api/europe") return jsonResponse(CG.europe);
    if (pathname === "/api/fraud/landscape") return jsonResponse(CG.landscape);
    if (pathname === "/api/fraud/police") return jsonResponse(CG.police);
    if (pathname === "/api/fraud/rules") return jsonResponse(CG.rules);
    if (pathname === "/api/ml/regionalklasse") return jsonResponse(ML);
    if (pathname === "/api/ml/registry") return jsonResponse(REGISTRY);
    if (pathname === "/api/ml/drift") return jsonResponse(DRIFT);
    if (pathname === "/api/ml/anomaly") return jsonResponse({ version: null, headline: {} });
    const district = pathname.match(/^\/api\/districts\/([^/]+)$/);
    if (district) {
      const card = CG.cards[decodeURIComponent(district[1])];
      return card ? jsonResponse(card) : jsonResponse({ error: "not found" }, 404);
    }
    const claim = pathname.match(/^\/api\/claims\/([^/]+)$/);
    if (claim && method === "GET") {
      const row = claimById(decodeURIComponent(claim[1]));
      if (!row) return jsonResponse({ error: "not found" }, 404);
      return jsonResponse({ claim: row, result: scoreClaim(row), sources: ["SIMULATED claims inbox"] });
    }
    const brief = pathname.match(/^\/api\/agent\/brief\/([^/]+)$/);
    if (brief) {
      const row = claimById(decodeURIComponent(brief[1]));
      if (!row) return jsonResponse({ error: "not found" }, 404);
      const lang = url.searchParams.get("lang") === "de" ? "de" : "en";
      return jsonResponse(briefFor(row, scoreClaim(row), lang));
    }
    if (pathname === "/api/claims/score" && method === "POST") {
      const result = scoreClaim(body);
      return jsonResponse({ claim: body, result });
    }
    if (pathname === "/api/agent/brief" && method === "POST") {
      const claimBody = body.claim || body;
      const lang = body.lang === "de" ? "de" : "en";
      return jsonResponse(briefFor(claimBody, scoreClaim(claimBody), lang));
    }
    if (pathname === "/api/agent/chat" && method === "POST") {
      const lang = body.lang === "de" ? "de" : "en";
      const answer = answerQuestion(String(body.question || ""), lang);
      return sse([
        { type: "plan", text: lang === "de" ? "Offline-Planer auf den veröffentlichten Tabellen." : "Offline planner on the published tables." },
        { type: "answer", text: answer.text, sources: answer.sources, mode: "offline" },
      ]);
    }
    if (pathname === "/api/rag/search") {
      return jsonResponse({ hits: searchPassages(url.searchParams.get("q") || "", 5) });
    }
    return null;
  }

  const orig = window.fetch.bind(window);
  window.fetch = async (input, init) => {
    const raw = typeof input === "string" ? input : (input && input.url) || "";
    if (raw.includes("/api/")) {
      const response = await handle(raw, init);
      if (response) return response;
    }
    return orig(input, init);
  };

  class LocalStream {
    constructor(url) {
      this.readyState = 1;
      this.onmessage = null;
      this.onerror = null;
      const speed = Number(new URL(url, location.href).searchParams.get("speed") || 1);
      const rows = CG.claims.map((claim) => {
        const result = scoreClaim(claim);
        return {
          claim_id: claim.claim_id,
          geo_code: claim.geo_code,
          geo_name: claim.geo_name,
          bundesland: claim.bundesland,
          claimed_amount_eur: claim.claimed_amount_eur,
          score: result.score,
          band: result.band,
          route: result.route,
          fired: result.fired.map((rule) => rule.rule_id),
          anomaly: 0,
          label: "SIMULATED",
        };
      });
      for (let i = rows.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [rows[i], rows[j]] = [rows[j], rows[i]];
      }
      let index = 0;
      const tick = () => {
        if (this.readyState === 2) return;
        if (index >= rows.length) {
          this.readyState = 2;
          if (this.onerror) this.onerror();
          return;
        }
        if (this.onmessage) this.onmessage({ data: JSON.stringify(rows[index]) });
        index += 1;
        this._timer = setTimeout(tick, (600 + Math.random() * 1200) / speed);
      };
      this._timer = setTimeout(tick, 300);
    }
    close() {
      this.readyState = 2;
      clearTimeout(this._timer);
    }
  }
  window.EventSource = LocalStream;
})();
