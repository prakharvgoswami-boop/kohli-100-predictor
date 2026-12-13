(() => {
  const WEB3FORMS_ACCESS_KEY = "8d2f66c6-c6cb-46f3-ae98-6ad7ae8fca8d";
  const TRIALS = 10000;
  const WC_FINAL_DATE = new Date("2027-11-21T00:00:00Z");
  const BASE_SUPPORTERS = 14872;
  const STORAGE_KEY_SIGN_COUNT = "kohli100_local_signs";

  let statsData = {
    internationalCenturies: 87,
    odiCenturies: 56,
    testCenturies: 30,
    t20iCenturies: 1,
    targetCenturies: 100,
    defaultRemainingInnings: 30,
    defaultCenturyRatePct: 18,
    lastUpdated: "2026-12-13",
    recentLog: [],
    upcomingMatches: [],
  };

  let distributionChart = null;
  let toastTimeout = null;

  const els = {
    wcCountdownPill: document.getElementById("wc-countdown-pill"),
    lastUpdated: document.getElementById("last-updated"),
    currentCenturies: document.getElementById("current-centuries"),
    targetCenturies: document.getElementById("target-centuries"),
    remainingBadge: document.getElementById("remaining-badge"),
    odiCenturies: document.getElementById("odi-centuries"),
    testCenturies: document.getElementById("test-centuries"),
    t20iCenturies: document.getElementById("t20i-centuries"),
    progressTrack: document.getElementById("progress-track"),
    progressFill: document.getElementById("progress-fill"),
    progressPctLabel: document.getElementById("progress-pct-label"),
    inningsSlider: document.getElementById("innings-slider"),
    inningsValue: document.getElementById("innings-value"),
    rateSlider: document.getElementById("rate-slider"),
    rateValue: document.getElementById("rate-value"),
    presetButtons: document.querySelectorAll(".preset-btn"),
    prob100: document.getElementById("prob-100"),
    prob100Sub: document.getElementById("prob-100-sub"),
    likelyTally: document.getElementById("likely-tally"),
    likelyTallySub: document.getElementById("likely-tally-sub"),
    requiredRate: document.getElementById("required-rate"),
    requiredRateSub: document.getElementById("required-rate-sub"),
    chartCanvas: document.getElementById("distribution-chart"),
    recentLogList: document.getElementById("recent-log-list"),
    upcomingMatchesList: document.getElementById("upcoming-matches-list"),
    supporterCount: document.getElementById("supporter-count"),
    petitionForm: document.getElementById("petition-form"),
    fanName: document.getElementById("fan-name"),
    fanCity: document.getElementById("fan-city"),
    fanMessage: document.getElementById("fan-message"),
    petitionSubmitBtn: document.getElementById("petition-submit-btn"),
    copyLinkBtn: document.getElementById("copy-link-btn"),
    whatsappShareBtn: document.getElementById("whatsapp-share-btn"),
    toast: document.getElementById("toast"),
  };

  function showToast(message, isError = false) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.toggle("toast--error", isError);
    els.toast.hidden = false;
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
      els.toast.hidden = true;
    }, 4200);
  }

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function updateCountdown() {
    const now = new Date();
    const diffDays = Math.max(0, Math.ceil((WC_FINAL_DATE - now) / (1000 * 60 * 60 * 24)));
    els.wcCountdownPill.textContent = `WC 2027 Final: ${diffDays}d away`;
  }

  function renderHeroStats() {
    const current = Number(statsData.internationalCenturies) || 0;
    const target = Number(statsData.targetCenturies) || 100;
    const remaining = Math.max(0, target - current);
    const pct = clamp((current / target) * 100, 0, 100);

    els.lastUpdated.textContent = statsData.lastUpdated || "--";
    els.currentCenturies.textContent = String(current);
    els.targetCenturies.textContent = String(target);
    els.remainingBadge.textContent = remaining === 0 ? "100 Achieved!" : `${remaining} Remaining`;
    els.odiCenturies.textContent = String(statsData.odiCenturies ?? 0);
    els.testCenturies.textContent = String(statsData.testCenturies ?? 0);
    els.t20iCenturies.textContent = String(statsData.t20iCenturies ?? 0);

    els.progressTrack.setAttribute("aria-valuenow", String(current));
    els.progressFill.style.width = `${pct.toFixed(1)}%`;
    els.progressPctLabel.textContent = `${pct.toFixed(1)}% Complete`;
  }

  function parseUpcomingEntry(entry) {
    if (typeof entry === "string") {
      const parts = entry.split("|").map((p) => p.trim());
      return {
        date: parts[0] || "",
        match: parts[1] || entry,
        venue: parts[2] || "",
      };
    }
    return {
      date: entry.date || "",
      match: entry.match || "",
      venue: entry.venue || "",
    };
  }

  function renderMatchTracker() {
    els.recentLogList.innerHTML = "";
    const recent = Array.isArray(statsData.recentLog) ? statsData.recentLog : [];
    if (recent.length === 0) {
      const empty = document.createElement("li");
      empty.className = "match-item";
      empty.textContent = "No recent innings logged yet.";
      els.recentLogList.appendChild(empty);
    } else {
      recent.forEach((item) => {
        const li = document.createElement("li");
        li.className = "match-item";

        const main = document.createElement("div");
        main.className = "match-main";

        const title = document.createElement("div");
        title.className = "match-title";
        title.textContent = item.match || "ODI Match";

        if (item.isCentury || Number(item.runs) >= 100) {
          const badge = document.createElement("span");
          badge.className = "badge-century";
          badge.textContent = "100+";
          title.appendChild(badge);
        }

        const meta = document.createElement("div");
        meta.className = "match-meta";
        meta.textContent = `${item.date || ""}${item.venue ? " • " + item.venue : ""}`;

        main.appendChild(title);
        main.appendChild(meta);

        const score = document.createElement("div");
        score.className = "match-score";

        const runs = document.createElement("span");
        runs.className = "score-runs";
        runs.textContent = `${item.runs ?? "-"} runs`;

        const balls = document.createElement("span");
        balls.className = "score-balls";
        const sr =
          Number(item.balls) > 0
            ? ` • SR ${((Number(item.runs) / Number(item.balls)) * 100).toFixed(1)}`
            : "";
        balls.textContent = `${item.balls ?? "-"} balls${sr}`;

        score.appendChild(runs);
        score.appendChild(balls);

        li.appendChild(main);
        li.appendChild(score);
        els.recentLogList.appendChild(li);
      });
    }

    els.upcomingMatchesList.innerHTML = "";
    const upcoming = Array.isArray(statsData.upcomingMatches) ? statsData.upcomingMatches : [];
    if (upcoming.length === 0) {
      const empty = document.createElement("li");
      empty.className = "match-item";
      empty.textContent = "No upcoming fixtures listed.";
      els.upcomingMatchesList.appendChild(empty);
    } else {
      upcoming.forEach((raw) => {
        const item = parseUpcomingEntry(raw);
        const li = document.createElement("li");
        li.className = "match-item";

        const main = document.createElement("div");
        main.className = "match-main";

        const title = document.createElement("div");
        title.className = "match-title";
        title.textContent = item.match;

        const meta = document.createElement("div");
        meta.className = "match-meta";
        meta.textContent = `${item.date}${item.venue ? " • " + item.venue : ""}`;

        main.appendChild(title);
        main.appendChild(meta);

        const tag = document.createElement("span");
        const isWC = /wc\s*2027|world cup/i.test(item.match);
        tag.className = isWC ? "badge-wc" : "badge-bilateral";
        tag.textContent = isWC ? "WC 2027" : "ODI";

        li.appendChild(main);
        li.appendChild(tag);
        els.upcomingMatchesList.appendChild(li);
      });
    }
  }

  function runMonteCarloSimulation(innings, ratePct) {
    const current = Number(statsData.internationalCenturies) || 87;
    const target = Number(statsData.targetCenturies) || 100;
    const p = ratePct / 100;

    const counts = new Map();
    let hitsTarget = 0;

    for (let t = 0; t < TRIALS; t++) {
      let added = 0;
      for (let i = 0; i < innings; i++) {
        if (Math.random() < p) {
          added++;
        }
      }
      const total = current + added;
      if (total >= target) {
        hitsTarget++;
      }
      counts.set(total, (counts.get(total) || 0) + 1);
    }

    let modeTally = current;
    let modeCount = -1;
    let minTally = Infinity;
    let maxTally = -Infinity;

    for (const [tally, count] of counts.entries()) {
      if (tally < minTally) minTally = tally;
      if (tally > maxTally) maxTally = tally;
      if (count > modeCount) {
        modeCount = count;
        modeTally = tally;
      }
    }

    const displayMin = Math.max(current, minTally);
    const displayMax = Math.max(maxTally, target);

    const labels = [];
    const probabilities = [];
    const trialCounts = [];
    const barColors = [];
    const borderColors = [];

    for (let x = displayMin; x <= displayMax; x++) {
      const c = counts.get(x) || 0;
      labels.push(String(x));
      probabilities.push(Number(((c / TRIALS) * 100).toFixed(2)));
      trialCounts.push(c);
      if (x >= target) {
        barColors.push("rgba(16, 185, 129, 0.85)");
        borderColors.push("#34d399");
      } else {
        barColors.push("rgba(56, 189, 248, 0.72)");
        borderColors.push("#38bdf8");
      }
    }

    const probPct = (hitsTarget / TRIALS) * 100;
    const needed = Math.max(0, target - current);
    const requiredPct = innings > 0 ? (needed / innings) * 100 : 0;

    return {
      probPct,
      hitsTarget,
      modeTally,
      modePct: (modeCount / TRIALS) * 100,
      requiredPct,
      needed,
      innings,
      labels,
      probabilities,
      trialCounts,
      barColors,
      borderColors,
    };
  }

  function renderChart(sim) {
    if (typeof Chart === "undefined" || !els.chartCanvas) return;

    const datasetConfig = {
      label: "Probability (%)",
      data: sim.probabilities,
      backgroundColor: sim.barColors,
      borderColor: sim.borderColors,
      borderWidth: 1,
      borderRadius: 5,
      maxBarThickness: 34,
    };

    if (distributionChart) {
      distributionChart.data.labels = sim.labels;
      distributionChart.data.datasets[0].data = sim.probabilities;
      distributionChart.data.datasets[0].backgroundColor = sim.barColors;
      distributionChart.data.datasets[0].borderColor = sim.borderColors;
      distributionChart._simTrialCounts = sim.trialCounts;
      distributionChart.update("none");
      return;
    }

    distributionChart = new Chart(els.chartCanvas, {
      type: "bar",
      data: {
        labels: sim.labels,
        datasets: [datasetConfig],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: "#0e1525",
            borderColor: "rgba(148, 163, 184, 0.3)",
            borderWidth: 1,
            titleColor: "#f1f5f9",
            bodyColor: "#cbd5e1",
            padding: 10,
            callbacks: {
              title: (items) => `${items[0].label} International Centuries`,
              label: (ctx) => {
                const count = distributionChart._simTrialCounts?.[ctx.dataIndex] ?? 0;
                return ` ${ctx.parsed.y.toFixed(2)}% (${count.toLocaleString()} of 10,000 trials)`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: {
              color: "#94a3b8",
              font: { size: 11 },
            },
            title: {
              display: true,
              text: "Projected Final International Centuries",
              color: "#94a3b8",
              font: { size: 11 },
            },
          },
          y: {
            beginAtZero: true,
            grid: { color: "rgba(148, 163, 184, 0.1)" },
            ticks: {
              color: "#94a3b8",
              font: { size: 11 },
              callback: (v) => `${v}%`,
            },
          },
        },
      },
    });
    distributionChart._simTrialCounts = sim.trialCounts;
  }

  function syncPresetButtons(ratePct) {
    els.presetButtons.forEach((btn) => {
      const btnRate = Number(btn.dataset.rate);
      btn.classList.toggle("active", btnRate === ratePct);
    });
  }

  function updateSimulation() {
    const innings = Number(els.inningsSlider.value);
    const ratePct = Number(els.rateSlider.value);

    els.inningsValue.textContent = `${innings} innings`;
    els.rateValue.textContent = `${ratePct}%`;
    syncPresetButtons(ratePct);

    const sim = runMonteCarloSimulation(innings, ratePct);

    const probFormatted =
      sim.probPct > 0 && sim.probPct < 1 ? sim.probPct.toFixed(2) : sim.probPct.toFixed(1);
    els.prob100.textContent = `${probFormatted}%`;
    els.prob100Sub.textContent = `${sim.hitsTarget.toLocaleString()} of ${TRIALS.toLocaleString()} trials`;

    els.likelyTally.textContent = `${sim.modeTally}`;
    els.likelyTallySub.textContent = `${sim.modePct.toFixed(1)}% of outcomes`;

    if (sim.needed === 0) {
      els.requiredRate.textContent = "0.0%";
      els.requiredRateSub.textContent = "Target achieved!";
    } else if (sim.requiredPct > 100) {
      els.requiredRate.textContent = ">100%";
      els.requiredRateSub.textContent = `${sim.needed} needed in ${sim.innings} inn.`;
    } else {
      els.requiredRate.textContent = `${sim.requiredPct.toFixed(1)}%`;
      els.requiredRateSub.textContent = `${sim.needed} needed in ${sim.innings} inn.`;
    }

    renderChart(sim);
  }

  function initPetitionAndShare() {
    const savedSigns = Number(localStorage.getItem(STORAGE_KEY_SIGN_COUNT) || "0");
    let currentSupporters = BASE_SUPPORTERS + (Number.isFinite(savedSigns) ? savedSigns : 0);
    els.supporterCount.textContent = currentSupporters.toLocaleString();

    const shareUrl = window.location.href;
    const shareText = `Back Virat Kohli to reach 100 international centuries! Track his live odds & sign the fan petition to BCCI: ${shareUrl}`;
    els.whatsappShareBtn.href = `https://wa.me/?text=${encodeURIComponent(shareText)}`;

    els.copyLinkBtn.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(window.location.href);
        } else {
          const temp = document.createElement("input");
          temp.value = window.location.href;
          document.body.appendChild(temp);
          temp.select();
          document.execCommand("copy");
          document.body.removeChild(temp);
        }
        showToast("Link copied to clipboard!");
      } catch {
        showToast("Could not copy link automatically.", true);
      }
    });

    els.petitionForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = els.fanName.value.trim();
      const city = els.fanCity.value.trim();
      const message = els.fanMessage.value.trim();

      if (!name || !city) {
        showToast("Please enter both your name and city.", true);
        return;
      }

      if (WEB3FORMS_ACCESS_KEY === "YOUR_WEB3FORMS_ACCESS_KEY") {
        showToast("Petition key not configured yet. Add your Web3Forms Access Key to submit.", true);
        return;
      }

      els.petitionSubmitBtn.disabled = true;
      els.petitionSubmitBtn.textContent = "Submitting...";

      try {
        const response = await fetch("https://api.web3forms.com/submit", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            access_key: WEB3FORMS_ACCESS_KEY,
            subject: "New Fan Petition Signature: Retain Virat Kohli Until 100 Centuries",
            from_name: "Kohli 100 Centuries Predictor",
            name,
            city,
            message: message || "Keep Virat Kohli in ODIs until he reaches 100 international centuries!",
          }),
        });

        const result = await response.json();
        if (!response.ok || !result.success) {
          throw new Error(result.message || "Submission failed");
        }

        const nextLocalSigns = Number(localStorage.getItem(STORAGE_KEY_SIGN_COUNT) || "0") + 1;
        localStorage.setItem(STORAGE_KEY_SIGN_COUNT, String(nextLocalSigns));
        currentSupporters += 1;
        els.supporterCount.textContent = currentSupporters.toLocaleString();

        els.petitionForm.reset();
        showToast(`Thank you, ${name}! Your petition signature from ${city} has been recorded.`);
      } catch (err) {
        showToast(`Could not submit petition: ${err.message}`, true);
      } finally {
        els.petitionSubmitBtn.disabled = false;
        els.petitionSubmitBtn.textContent = "Sign Petition";
      }
    });
  }

  async function init() {
    updateCountdown();
    initPetitionAndShare();

    try {
      const res = await fetch(`./data/kohli-stats.json?t=${Date.now()}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      statsData = { ...statsData, ...json };
    } catch (err) {
      showToast("Loaded fallback stats (live JSON unavailable).", true);
    }

    const defaultInnings = clamp(Number(statsData.defaultRemainingInnings) || 30, 10, 50);
    const defaultRate = clamp(Number(statsData.defaultCenturyRatePct) || 18, 5, 35);
    els.inningsSlider.value = String(defaultInnings);
    els.rateSlider.value = String(defaultRate);

    renderHeroStats();
    renderMatchTracker();
    updateSimulation();

    els.inningsSlider.addEventListener("input", updateSimulation);
    els.rateSlider.addEventListener("input", updateSimulation);
    els.presetButtons.forEach((btn) => {
      btn.addEventListener("click", () => {
        els.rateSlider.value = String(btn.dataset.rate);
        updateSimulation();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
