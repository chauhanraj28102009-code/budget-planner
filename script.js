// Budget Planner — smart suggestion engine based on the 50/30/20 rule,
// adapted to the user's real expenses and emergency-fund status.

const $ = (id) => document.getElementById(id);

const fmt = (n) =>
  "₹" + Math.round(n).toLocaleString("en-IN");

const pct = (part, whole) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

let risk = "medium";

// Suggested investing split by risk level (general educational info only).
const RISK_SPLITS = {
  low: [
    ["Bank FD / RD", 60],
    ["Debt / liquid mutual fund", 30],
    ["Index mutual fund SIP", 10],
  ],
  medium: [
    ["Index mutual fund SIP", 60],
    ["Bank FD / RD", 25],
    ["Debt / liquid mutual fund", 15],
  ],
  high: [
    ["Equity index fund SIP", 80],
    ["Debt / liquid mutual fund", 10],
    ["Bank FD / RD", 10],
  ],
};

function readInputs() {
  return {
    income: Math.max(0, Number($("income").value) || 0),
    needs: Math.max(0, Number($("needs").value) || 0),
    wants: Math.max(0, Number($("wants").value) || 0),
    savings: Math.max(0, Number($("savings").value) || 0),
    emergencyMonths: Number($("emergencyMonths").value) || 6,
    goal: $("goal").value.trim(),
    goalAmount: Math.max(0, Number($("goalAmount").value) || 0),
  };
}

function planBudget({ income, needs, wants, savings, emergencyMonths }) {
  const expenses = needs + wants;
  const leftover = income - expenses;

  // 50/30/20 targets
  const needsTarget = income * 0.5;
  const wantsTarget = income * 0.3;
  const saveTarget = income * 0.2;

  // Money actually free to save + invest this month.
  // If the user spends less than 80%, save the extra too (don't waste it).
  // If they overspend, whatever is left (could be 0) is the saving pool.
  const savePool = Math.max(0, leftover);

  // Emergency fund: target = months x monthly expenses.
  // Current savings count towards it first.
  const emergencyTarget = expenses * emergencyMonths;
  const emergencyHave = Math.min(savings, emergencyTarget);
  const emergencyGap = Math.max(0, emergencyTarget - emergencyHave);
  const emergencyDone = emergencyGap <= 0 && emergencyTarget > 0;

  // Split the saving pool: emergency fund first until it is built,
  // but keep at least 20% of the pool investing so the habit starts.
  let emergencyMonthly, investMonthly;
  if (emergencyDone || emergencyTarget === 0) {
    emergencyMonthly = 0;
    investMonthly = savePool;
  } else {
    emergencyMonthly = Math.min(emergencyGap, Math.round(savePool * 0.8));
    investMonthly = savePool - emergencyMonthly;
  }
  const monthsToEmergency =
    emergencyMonthly > 0 ? Math.ceil(emergencyGap / emergencyMonthly) : 0;

  return {
    expenses, leftover, needsTarget, wantsTarget, saveTarget,
    savePool, emergencyTarget, emergencyHave, emergencyGap,
    emergencyDone, emergencyMonthly, investMonthly, monthsToEmergency,
  };
}

function drawDonut(parts) {
  // parts: [{label, value, color}] — pure SVG donut, no libraries.
  const svg = $("donut");
  const total = parts.reduce((s, p) => s + p.value, 0);
  const cx = 100, cy = 100, r = 78, stroke = 30;
  const circumference = 2 * Math.PI * r;
  let offset = circumference * 0.25; // start at top
  let html = "";

  if (total <= 0) {
    html = `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="rgba(255,255,255,0.12)" stroke-width="${stroke}"/>`;
  } else {
    for (const p of parts) {
      if (p.value <= 0) continue;
      const len = (p.value / total) * circumference;
      html += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"
        stroke="${p.color}" stroke-width="${stroke}"
        stroke-dasharray="${len} ${circumference - len}"
        stroke-dashoffset="${offset}"/>`;
      offset -= len;
    }
  }
  html += `<text x="${cx}" y="${cy - 4}" text-anchor="middle" font-size="15" font-weight="700">${fmt(total)}</text>`;
  html += `<text x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="10" opacity="0.7">per month</text>`;
  svg.innerHTML = html;

  $("legend").innerHTML = parts
    .map(
      (p) =>
        `<li><span class="dot" style="background:${p.color}"></span>${p.label} <b>${fmt(p.value)} (${pct(p.value, total)}%)</b></li>`
    )
    .join("");
}

// Personalised recommendation shown as soon as the user enters income.
// Uses the same plan numbers as the cards/chart so everything matches.
function buildRecommendation({ income, needs, wants }, plan) {
  if (income <= 0) {
    return {
      bracket: "",
      summary: "Enter your monthly income and your personal recommendation will appear here.",
      steps: [],
    };
  }

  let bracket, bracketAdvice, extraStep;
  if (income < 20000) {
    bracket = "🌱 Starting income plan (under ₹20,000/month)";
    bracketAdvice = "Focus first on a small emergency fund — even ₹500–₹1,000 a month in an RD builds the habit. Avoid loans and EMI as much as possible; interest eats a small income fast.";
    extraStep = "Grow income side by side: one new skill or side work can change this plan more than any cut.";
  } else if (income < 50000) {
    bracket = "🚀 Building income plan (₹20,000–₹50,000/month)";
    bracketAdvice = "Follow the 50/30/20 rule, build a 3–6 month emergency fund, and start a small monthly SIP — starting early matters more than starting big.";
    extraStep = "When income increases, raise your SIP first and lifestyle later — that one habit builds wealth.";
  } else if (income < 100000) {
    bracket = "📈 Growing income plan (₹50,000–₹1,00,000/month)";
    bracketAdvice = "You can aim to save/invest more than 20%. After the emergency fund, increase investing and learn tax-saving basics like ELSS and PPF (general info — check what fits you).";
    extraStep = "Set separate goals (home, travel, education) with their own monthly amounts instead of one mixed saving.";
  } else {
    bracket = "🏆 High income plan (above ₹1,00,000/month)";
    bracketAdvice = "Diversify your investing across equity, debt and safe options, plan big goals early, and check basics like term insurance and health insurance so one emergency does not break the plan.";
    extraStep = "Review tax planning and asset allocation once a year, or talk to a qualified financial advisor for a full plan.";
  }

  let summary;
  if (plan.expenses > income) {
    // Overspending: do NOT present current expenses as a "spend up to" target.
    summary =
      `⚠️ <b>Your expenses (${fmt(plan.expenses)}) are ${fmt(plan.expenses - income)} more than your income (${fmt(income)}).</b> ` +
      `First bring spending below ${fmt(income)} — cut wants first, then look at needs. ` +
      `Until then, emergency fund and investing stay ${fmt(0)}/month because nothing is left to save. ` +
      `Ideal for your income: needs up to ${fmt(plan.needsTarget)}, wants up to ${fmt(plan.wantsTarget)}, save+invest at least ${fmt(plan.saveTarget)}.`;
  } else {
    summary =
      `With <b>${fmt(income)}</b> income, you should: spend up to <b>${fmt(plan.expenses)}</b> ` +
      `(needs ${fmt(needs)} + wants ${fmt(wants)}), save <b>${fmt(plan.savePool)}</b> in total — ` +
      `<b>${fmt(plan.emergencyMonthly)}/month</b> for your emergency fund and ` +
      `<b>${fmt(plan.investMonthly)}/month</b> for investing. ` +
      `Ideal 50/30/20 caps for your income: needs ${fmt(plan.needsTarget)}, wants ${fmt(plan.wantsTarget)}, save+invest at least ${fmt(plan.saveTarget)}.`;
  }

  const steps = [bracketAdvice];

  if (plan.leftover < 0) {
    steps.push(`You are spending ${fmt(-plan.leftover)} more than you earn. Cut wants first until expenses come below ${fmt(income)} — saving starts only after that.`);
  } else if (needs > plan.needsTarget) {
    steps.push(`Needs are ${pct(needs, income)}% of income (guide: 50%). Reducing rent, bills or travel by about ${fmt(needs - plan.needsTarget)} would free real saving money.`);
  } else if (wants > plan.wantsTarget) {
    steps.push(`Wants are ${pct(wants, income)}% of income (guide: 30%). Cutting about ${fmt(wants - plan.wantsTarget)} from fun/shopping can go straight to saving.`);
  } else {
    steps.push(`Your spending fits the 50/30/20 guide — keep needs under ${fmt(plan.needsTarget)} and wants under ${fmt(plan.wantsTarget)}.`);
  }

  if (plan.emergencyDone) {
    steps.push("Emergency fund is ready ✅ — keep it in a savings account or liquid fund, and put your full saving amount into investing.");
  } else if (plan.emergencyMonthly > 0) {
    steps.push(`Keep ${fmt(plan.emergencyMonthly)}/month in a separate account for emergencies — target ${fmt(plan.emergencyTarget)} reached in about ${plan.monthsToEmergency} month${plan.monthsToEmergency === 1 ? "" : "s"}.`);
  } else {
    steps.push("Start the emergency fund with even a small fixed amount every month — first goal is 1 month of expenses.");
  }

  if (plan.investMonthly > 0) {
    const top = RISK_SPLITS[risk][0];
    steps.push(`Invest ${fmt(plan.investMonthly)}/month (${risk} risk) — biggest part ${fmt((plan.investMonthly * top[1]) / 100)} in ${top[0]}. Set it automatic on salary day.`);
  } else {
    steps.push("Nothing is left for investing yet — free up even ₹500/month by cutting wants and start a small SIP/RD.");
  }

  steps.push(extraStep);
  return { bracket, summary, steps: steps.slice(0, 5) };
}

function render() {
  const input = readInputs();
  const { income, needs, wants, savings, emergencyMonths, goal, goalAmount } = input;
  const plan = planBudget(input);
  const tips = [];

  // Recommendation for You — updates live with income and other inputs.
  const rec = buildRecommendation(input, plan);
  $("recBracket").textContent = rec.bracket;
  $("recSummary").innerHTML = rec.summary;
  $("recSteps").innerHTML = rec.steps.map((s) => `<li>${s}</li>`).join("");

  drawDonut([
    { label: "Needs", value: needs, color: "#f2994a" },
    { label: "Wants", value: wants, color: "#bb6bd9" },
    { label: "Emergency Fund", value: plan.emergencyMonthly, color: "#27ae60" },
    { label: "Investing", value: plan.investMonthly, color: "#2c9cdb" },
  ]);

  // Verdict
  const saveRate = pct(plan.savePool, income);
  let verdict;
  if (income === 0) {
    verdict = "Enter your monthly income to see your plan.";
  } else if (plan.leftover < 0) {
    verdict = `<b>Warning:</b> You spend ${fmt(-plan.leftover)} more than you earn. Cut wants first, then look at needs — saving is impossible until expenses come below income.`;
  } else if (saveRate >= 20) {
    verdict = `<b>Great job!</b> You can save + invest ${saveRate}% of your income — that meets or beats the 20% target of the 50/30/20 rule.`;
  } else {
    verdict = `You can save + invest <b>${saveRate}%</b> of your income. The 50/30/20 rule suggests 20% (${fmt(plan.saveTarget)}). Small cuts in wants can close the gap.`;
  }
  $("verdict").innerHTML = verdict;

  // Expenses card
  $("expensesAmount").textContent = fmt(plan.expenses) + " / month";
  $("expensesDetail").textContent =
    `${pct(plan.expenses, income)}% of income · Needs ${fmt(needs)} (${pct(needs, income)}%) · Wants ${fmt(wants)} (${pct(wants, income)}%)`;
  const expenseNotes = [];
  if (needs > plan.needsTarget && income > 0) {
    expenseNotes.push(
      `Needs are above the 50% guide (${fmt(plan.needsTarget)}). Try to reduce rent, bills or travel by about ${fmt(needs - plan.needsTarget)} if possible.`
    );
  }
  if (wants > plan.wantsTarget && income > 0) {
    expenseNotes.push(
      `Wants are above the 30% guide (${fmt(plan.wantsTarget)}). Cutting about ${fmt(wants - plan.wantsTarget)} from eating out / shopping would free money for saving.`
    );
  }
  if (!expenseNotes.length && income > 0) {
    expenseNotes.push("Your spending fits the 50/30/20 guide. Keep needs under 50% and wants under 30% of income.");
  }
  $("expensesAdvice").textContent = expenseNotes.join(" ");

  // Savings card
  $("savingsAmount").textContent = fmt(plan.savePool) + " / month";
  $("savingsDetail").textContent =
    `${saveRate}% of income · 50/30/20 target: ${fmt(plan.saveTarget)} (20%)`;
  $("savingsAdvice").textContent =
    plan.savePool <= 0
      ? "Nothing is left to save right now. First bring expenses below income, even by ₹500 — then start."
      : `Pay yourself first: move ${fmt(plan.savePool)} to savings/investments on salary day, before spending. In 1 year that is ${fmt(plan.savePool * 12)} (before any returns).`;

  // Emergency fund card
  $("emergencyAmount").textContent =
    plan.emergencyDone ? "Done ✅" : fmt(plan.emergencyMonthly) + " / month";
  $("emergencyDetail").textContent =
    `Target: ${fmt(plan.emergencyTarget)} (${emergencyMonths} months of expenses) · You have: ${fmt(plan.emergencyHave)}`;
  $("emergencyProgress").style.width =
    (plan.emergencyTarget > 0
      ? Math.min(100, (plan.emergencyHave / plan.emergencyTarget) * 100)
      : 0) + "%";
  $("emergencyAdvice").textContent = plan.emergencyDone
    ? "Your emergency fund is ready. Keep it in a savings account or liquid fund — easy to take out in a real emergency. Now put the full saving amount into investing."
    : plan.emergencyMonthly > 0
      ? `Keep ${fmt(plan.emergencyMonthly)} every month in a separate savings account. You will reach the target in about ${plan.monthsToEmergency} month${plan.monthsToEmergency === 1 ? "" : "s"}. Build this before heavy investing.`
      : "Start with even a small amount every month. First goal: 1 month of expenses, then grow to 3–6 months.";

  // Investing card
  $("investAmount").textContent = fmt(plan.investMonthly) + " / month";
  $("investDetail").textContent =
    `${pct(plan.investMonthly, income)}% of income · Risk level: ${risk}`;
  $("investSplit").innerHTML = RISK_SPLITS[risk]
    .map(
      ([name, share]) =>
        `<li><span>${name} (${share}%)</span><b>${fmt((plan.investMonthly * share) / 100)}</b></li>`
    )
    .join("");
  $("investAdvice").textContent = plan.emergencyDone
    ? "Emergency fund is done, so your full saving amount can go into investing. Stay regular every month — consistency beats timing."
    : "Small investing is fine while the emergency fund is building, so the habit starts. Increase it once the emergency fund is ready.";

  // Goal card
  const goalCard = $("goalCard");
  if (goal && goalAmount > 0) {
    goalCard.hidden = false;
    const months = plan.savePool > 0 ? Math.ceil(goalAmount / plan.savePool) : 0;
    $("goalAdvice").textContent = months
      ? `Goal "${goal}" needs ${fmt(goalAmount)}. Saving ${fmt(plan.savePool)} per month, you can reach it in about ${months} month${months === 1 ? "" : "s"} (before any returns). Keep goal money in FD/RD or a liquid fund if the goal is within 2 years.`
      : `Goal "${goal}" needs ${fmt(goalAmount)}, but nothing is left to save right now. Cut expenses first, then set a monthly amount for this goal.`;
  } else {
    goalCard.hidden = true;
  }

  // Tips
  if (plan.leftover < 0) tips.push("Track every expense for 1 week — small daily spends usually hide the leak.");
  if (wants > plan.wantsTarget && income > 0) tips.push("Try a 'no-spend weekend' or cook at home 2 extra days a week to cut wants.");
  if (!plan.emergencyDone) tips.push("Keep the emergency fund in a separate account so you don't spend it by mistake.");
  if (saveRate >= 20) tips.push("Saving 20%+ is strong. When income rises, increase investing first, lifestyle later.");
  if (plan.investMonthly > 0) tips.push("Start investing with a monthly SIP on salary day — automatic is better than 'whatever is left'.");
  tips.push("Review this plan every month. Income or expenses change, so the plan should change too.");
  $("tipsList").innerHTML = tips.map((t) => `<li>${t}</li>`).join("");
}

// Link sliders <-> number inputs, live update on any change.
function linkPair(rangeId, numberId) {
  const range = $(rangeId), number = $(numberId);
  range.addEventListener("input", () => { number.value = range.value; render(); });
  number.addEventListener("input", () => {
    range.value = Math.min(Number(range.max), Math.max(Number(range.min), Number(number.value) || 0));
    render();
  });
}
linkPair("incomeRange", "income");
linkPair("needsRange", "needs");
linkPair("wantsRange", "wants");

["savings", "emergencyMonths", "goal", "goalAmount"].forEach((id) =>
  $(id).addEventListener("input", render)
);

$("riskGroup").addEventListener("click", (e) => {
  const btn = e.target.closest("button[data-risk]");
  if (!btn) return;
  risk = btn.dataset.risk;
  document.querySelectorAll("#riskGroup button").forEach((b) =>
    b.classList.toggle("active", b === btn)
  );
  render();
});

render();
