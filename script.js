// Budget Planner — chat-type suggestion engine.
// Raj's pattern: income ₹6,000 -> expense ₹3,500, saving ₹2,500,
// from saving emergency ₹2,000 + investment ₹500. Scaled for any income.

const $ = (id) => document.getElementById(id);

const fmt = (n) =>
  "₹" + Math.round(n).toLocaleString("en-IN");

const pct = (part, whole) =>
  whole > 0 ? Math.round((part / whole) * 100) : 0;

let risk = "medium";

// No default values: needs/wants stay empty (placeholder shows)
// until the user writes their own.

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
  const entered = (id) => $(id).value.trim() !== "";
  return {
    income: Math.max(0, Number($("income").value) || 0),
    needs: Math.max(0, Number($("needs").value) || 0),
    wants: Math.max(0, Number($("wants").value) || 0),
    needsEntered: entered("needs"),
    wantsEntered: entered("wants"),
    savings: Math.max(0, Number($("savings").value) || 0),
    emergencyMonths: Number($("emergencyMonths").value) || 6,
    goal: $("goal").value.trim(),
    goalAmount: Math.max(0, Number($("goalAmount").value) || 0),
  };
}

function planBudget({ income, needs, wants, needsEntered, wantsEntered, savings, emergencyMonths }) {
  // Empty needs/wants = not entered yet: use the suggested amounts for
  // the detail cards/chart so nothing breaks or warns falsely.
  const sugg0 = incomeSuggestion({ income });
  const effNeeds = needsEntered ? needs : sugg0.needs;
  const effWants = wantsEntered ? wants : sugg0.wants;
  const expenses = effNeeds + effWants;
  const leftover = income - expenses;

  // Suggested targets from Raj's pattern (see incomeSuggestion).
  const suggestion = incomeSuggestion({ income });
  const needsTarget = suggestion.needs;
  const wantsTarget = suggestion.wants;
  const saveTarget = suggestion.saving;

  // Money actually free to save + invest this month.
  // If the user spends less than suggested, save the extra too.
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
    expenses, effNeeds, effWants, leftover, needsTarget, wantsTarget, saveTarget,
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

// Income-first recommendation: income alone gives the main answer.
// Raj's exact pattern at ₹6,000: expense ₹3,500, saving ₹2,500,
// from saving emergency ₹2,000 + investment ₹500.
// Generalised: expense = 7/12 of income (~58%), saving = 5/12 (~42%),
// emergency = 80% of saving, invest = 20% of saving.
// Rounded to nearest ₹10 with remainders kept, so sums always add up:
// expense + emergency + invest = income, emergency + invest = saving.
const round10 = (n) => Math.round(n / 10) * 10;
const round50 = (n) => Math.round(n / 50) * 50;

function incomeSuggestion({ income }) {
  const expense = Math.min(income, round10((income * 7) / 12));
  const saving = income - expense;
  const emergency = Math.min(saving, round10(saving * 0.8));
  const invest = saving - emergency;
  // Inside expense: needs ~65%, wants the rest.
  const needs = Math.min(expense, round50(expense * 0.65));
  const wants = expense - needs;
  return { needs, wants, expense, saving, emergency, invest };
}

// Resolve the plan the user actually gets. If the user wrote their
// own needs/wants, the plan is built from THOSE numbers, not the
// suggested ones: expense = needs + wants, saving = income - expense,
// emergency = 80% of saving, invest = 20% of saving.
// If only one of needs/wants is written, that one is fixed and the
// other keeps its suggested amount. If neither is written, the
// suggested income pattern is used (6000 -> 3500/2500/2000/500).
function resolvePlan(input) {
  const income = Math.max(0, Number(input && input.income) || 0);
  const sugg = incomeSuggestion({ income });
  const needsEntered = !!(input && input.needsEntered);
  const wantsEntered = !!(input && input.wantsEntered);
  if (!needsEntered && !wantsEntered) {
    return { ...sugg, mode: "suggested", needsEntered, wantsEntered, overspend: 0 };
  }
  const needs = needsEntered ? Math.max(0, Number(input.needs) || 0) : sugg.needs;
  const wants = wantsEntered ? Math.max(0, Number(input.wants) || 0) : sugg.wants;
  const expense = needs + wants;
  const saving = Math.max(0, income - expense);
  const emergency = Math.min(saving, round10(saving * 0.8));
  const invest = saving - emergency;
  return {
    needs, wants, expense, saving, emergency, invest,
    mode: needsEntered && wantsEntered ? "user" : "partial",
    needsEntered, wantsEntered,
    overspend: Math.max(0, expense - income),
  };
}

// Data for the downloadable plan image. Pure function (no DOM) so it
// can be unit-tested in Node. Returns null when income is not entered.
// kind "suggested": always the suggested income pattern, ignoring any
// needs/wants the user wrote. kind "user": the user's own needs/wants
// plan — returns null unless BOTH needs and wants are written.
// No kind: previous behaviour (resolvePlan).
function buildPlanData(input, date, kind) {
  const income = Math.max(0, Number(input && input.income) || 0);
  if (income <= 0) return null;
  let plan;
  if (kind === "suggested") {
    plan = { ...incomeSuggestion({ income }), mode: "suggested",
             needsEntered: false, wantsEntered: false, overspend: 0 };
  } else if (kind === "user") {
    if (!(input && input.needsEntered && input.wantsEntered)) return null;
    plan = resolvePlan(input);
  } else {
    plan = resolvePlan(input);
  }
  const d = date instanceof Date ? date : new Date();
  return {
    income,
    expense: plan.expense,
    saving: plan.saving,
    emergency: plan.emergency,
    invest: plan.invest,
    needs: plan.needs,
    wants: plan.wants,
    needsEntered: plan.needsEntered,
    wantsEntered: plan.wantsEntered,
    mode: plan.mode,
    planTitle: kind === "suggested" ? "Suggested Plan"
      : kind === "user" ? "My Needs/Wants Plan"
      : "My Monthly Money Plan",
    overspend: plan.overspend,
    dateText: d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }),
    url: "chauhanraj28102009-code.github.io/budget-planner",
  };
}

// Draw the plan as a downloadable PNG (1080x1520) on a canvas
// matching the site's dark blue theme. Row layout puts label/amount,
// subtitle and percentage on three separate lines, so no two texts
// ever share a baseline and overlap is impossible.
function drawPlanCanvas(data) {
  const W = 1080, H = 1520, PAD = 80;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  const font = (weight, size) => `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#0f2027");
  bg.addColorStop(0.55, "#203a43");
  bg.addColorStop(1, "#2c5364");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const roundRect = (x, y, w, h, r) => {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  };
  const fitFont = (text, weight, size, maxWidth) => {
    let s = size;
    ctx.font = font(weight, s);
    while (ctx.measureText(text).width > maxWidth && s > 24) {
      s -= 4;
      ctx.font = font(weight, s);
    }
    return s;
  };

  // Title
  ctx.textBaseline = "alphabetic";
  ctx.font = font(800, 76);
  ctx.fillStyle = "#f2f6f8";
  ctx.fillText("Budget", PAD, 130);
  const budgetW = ctx.measureText("Budget").width;
  ctx.fillStyle = "#2c9cdb";
  ctx.fillText("Planner", PAD + budgetW + 18, 130);

  ctx.font = font(600, 36);
  ctx.fillStyle = "#b8c7ce";
  ctx.fillText(data.planTitle || "My Monthly Money Plan", PAD, 188);
  ctx.textAlign = "right";
  ctx.font = font(600, 32);
  ctx.fillText(data.dateText, W - PAD, 188);
  ctx.textAlign = "left";

  // Income card
  roundRect(PAD, 230, W - PAD * 2, 190, 28);
  ctx.fillStyle = "rgba(255,255,255,0.08)";
  ctx.fill();
  ctx.strokeStyle = "rgba(44,156,219,0.7)";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.font = font(700, 34);
  ctx.fillStyle = "#b8c7ce";
  ctx.fillText("MONTHLY INCOME", PAD + 44, 290);
  const incomeText = fmt(data.income);
  fitFont(incomeText, 800, 92, W - PAD * 2 - 88);
  ctx.fillStyle = "#f2c94c";
  ctx.fillText(incomeText, PAD + 44, 400);

  // Plan rows
  const rows = [
    { label: "Expense", amount: data.expense, color: "#f2994a",
      sub: `Needs ${fmt(data.needs)}  ·  Wants ${fmt(data.wants)}` },
    { label: "Saving", amount: data.saving, color: "#f2c94c",
      sub: data.overspend > 0 ? `Expense is ${fmt(data.overspend)} more than income` : "Emergency + investment" },
    { label: "Emergency Fund", amount: data.emergency, color: "#6fcf97",
      sub: "Keep safe for bad days" },
    { label: "Investment", amount: data.invest, color: "#2c9cdb",
      sub: "Invest every month for your future" },
  ];
  // Three separate text lines per row — label/amount, subtitle,
  // percentage — so nothing can overlap regardless of font metrics.
  const ROW_H = 196, ROW_GAP = 22;
  let y = 456;
  for (const row of rows) {
    roundRect(PAD, y, W - PAD * 2, ROW_H, 24);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    // colour bar
    roundRect(PAD, y, 16, ROW_H, 8);
    ctx.fillStyle = row.color;
    ctx.fill();

    const left = PAD + 48, right = W - PAD - 40;
    const amountText = fmt(row.amount);
    const pctText = `${pct(row.amount, data.income)}% of income`;

    // Line 1: label left, amount right (amount capped at 40% width,
    // label fitted into the remaining space).
    fitFont(amountText, 800, 58, 380);
    const amountWidth = ctx.measureText(amountText).width;
    ctx.textAlign = "right";
    ctx.fillStyle = row.color;
    ctx.fillText(amountText, right, y + 66);
    ctx.textAlign = "left";
    fitFont(row.label, 800, 44, right - amountWidth - 32 - left);
    ctx.fillStyle = "#f2f6f8";
    ctx.fillText(row.label, left, y + 66);

    // Line 2: subtitle alone, full inner width.
    fitFont(row.sub, 600, 32, right - left);
    ctx.fillStyle = "#b8c7ce";
    ctx.fillText(row.sub, left, y + 120);

    // Line 3: percentage alone.
    ctx.font = font(700, 30);
    ctx.fillStyle = "#8fb8c9";
    ctx.fillText(pctText, left, y + 166);

    y += ROW_H + ROW_GAP;
  }

  if (data.overspend > 0) {
    ctx.textAlign = "center";
    ctx.font = font(700, 30);
    ctx.fillStyle = "#f2994a";
    ctx.fillText("Cut expense first, then saving can start.", W / 2, H - 152);
    ctx.textAlign = "left";
  }

  // Footer
  ctx.textAlign = "center";
  ctx.font = font(700, 34);
  ctx.fillStyle = "#f2f6f8";
  ctx.fillText("Make your free plan:", W / 2, H - 108);
  ctx.font = font(800, 36);
  ctx.fillStyle = "#2c9cdb";
  fitFont(data.url, 800, 36, W - PAD * 2);
  ctx.fillText(data.url, W / 2, H - 58);
  ctx.textAlign = "left";

  return canvas;
}

function downloadPlan(kind) {
  const input = readInputs();
  const msg = $("downloadMsg");
  if (!(input.income > 0)) {
    msg.textContent = "Write your income first, then download your plan. 🙂";
    $("income").focus();
    return;
  }
  if (kind === "user" && !(input.needsEntered && input.wantsEntered)) {
    msg.textContent = "Write your need and want first, then download your needs/wants plan. 🙂";
    $(input.needsEntered ? "wants" : "needs").focus();
    return;
  }
  const data = buildPlanData(input, undefined, kind);
  if (!data) {
    msg.textContent = "Write your income first, then download your plan. 🙂";
    $("income").focus();
    return;
  }
  msg.textContent = "";
  const canvas = drawPlanCanvas(data);
  const save = (href) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = kind === "suggested" ? "suggested-budget-plan.png" : "my-budget-plan.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  if (canvas.toBlob) {
    canvas.toBlob((blob) => {
      if (!blob) { save(canvas.toDataURL("image/png")); return; }
      const url = URL.createObjectURL(blob);
      save(url);
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    }, "image/png");
  } else {
    save(canvas.toDataURL("image/png"));
  }
  msg.textContent = "Your plan image is downloading. 🎉";
}

function render() {
  const input = readInputs();
  const { income, needs, wants, needsEntered, wantsEntered, savings, emergencyMonths, goal, goalAmount } = input;
  const plan = planBudget(input);
  const tips = [];

  // Recommendation for You — chat-type pattern, income alone gives
  // this answer instantly, e.g. ₹6,000 -> expense ₹3,500, saving ₹2,500,
  // emergency ₹2,000, investment ₹500.
  const suggestion = resolvePlan(input);
  if (income <= 0) {
    $("chatUser").textContent = "Hi! Tell me my plan.";
    $("chatBot1").textContent = "Tell me your income, I will make your plan.";
    $("chatBot2").style.display = "none";
    $("chatBot3").style.display = "none";
    $("recExpenseAmount").textContent = "₹0";
    $("recEmergencyAmount").textContent = "₹0";
    $("recInvestAmount").textContent = "₹0";
    $("recExpensePercent").textContent = "0% of income";
    $("recEmergencyPercent").textContent = "0% of income";
    $("recInvestPercent").textContent = "0% of income";
    $("recExpenseDetail").textContent = "Needs + wants";
    $("recNote").textContent = "";
  } else {
    $("chatBot2").style.display = "";
    $("chatBot3").style.display = "";
    $("chatUser").textContent = suggestion.mode === "suggested"
      ? `My income is ${fmt(income)}.`
      : `My income is ${fmt(income)}, needs ${fmt(suggestion.needs)}, wants ${fmt(suggestion.wants)}.`;
    $("chatBot1").innerHTML = suggestion.overspend > 0
      ? `Your expense is <b>${fmt(suggestion.expense)}</b>, which is <b>${fmt(suggestion.overspend)}</b> more than your income. Saving is <b>₹0</b> right now.`
      : suggestion.mode === "suggested"
      ? `Okay! From <b>${fmt(income)}</b>, keep <b>${fmt(suggestion.expense)}</b> for expense. You will save <b>${fmt(suggestion.saving)}</b>.`
      : `Okay! Your expense is <b>${fmt(suggestion.expense)}</b> (needs <b>${fmt(suggestion.needs)}</b> + wants <b>${fmt(suggestion.wants)}</b>). You will save <b>${fmt(suggestion.saving)}</b>.`;
    $("chatBot2").innerHTML =
      `From your <b>${fmt(suggestion.saving)}</b> saving, keep <b>${fmt(suggestion.emergency)}</b> for emergency fund and <b>${fmt(suggestion.invest)}</b> for investment.`;
    $("chatBot3").innerHTML = suggestion.mode === "suggested"
      ? `Inside <b>${fmt(suggestion.expense)}</b> expense: needs <b>${fmt(suggestion.needs)}</b> and wants <b>${fmt(suggestion.wants)}</b>. Simple!`
      : suggestion.mode === "partial"
      ? `One amount is yours, the other is suggested. Write both needs and wants for your full plan.`
      : `This plan is made from your own needs and wants. Download it below!`;
    $("recExpenseAmount").textContent = fmt(suggestion.expense);
    $("recExpensePercent").textContent = `${pct(suggestion.expense, income)}% of income`;
    $("recExpenseDetail").innerHTML =
      `Needs: <b>${fmt(suggestion.needs)}</b><br>Wants: <b>${fmt(suggestion.wants)}</b><br>Saving: <b>${fmt(suggestion.saving)}</b>`;
    $("recEmergencyAmount").textContent = fmt(suggestion.emergency);
    $("recEmergencyPercent").textContent = `${pct(suggestion.emergency, income)}% of income`;
    $("recInvestAmount").textContent = fmt(suggestion.invest);
    $("recInvestPercent").textContent = `${pct(suggestion.invest, income)}% of income`;

    const notes = [];
    if (suggestion.mode === "partial") {
      notes.push("One amount is yours, the other is suggested. Write both needs and wants to make the plan fully yours.");
    }
    $("recNote").textContent = notes.join(" ");
    if ($("downloadMsg").textContent.startsWith("Write your income")) {
      $("downloadMsg").textContent = "";
    }
    if (needsEntered && wantsEntered &&
        $("downloadMsg").textContent.startsWith("Write your need")) {
      $("downloadMsg").textContent = "";
    }
  }

  drawDonut([
    { label: "Needs", value: plan.effNeeds, color: "#f2994a" },
    { label: "Wants", value: plan.effWants, color: "#bb6bd9" },
    { label: "Emergency Fund", value: plan.emergencyMonthly, color: "#27ae60" },
    { label: "Investing", value: plan.investMonthly, color: "#2c9cdb" },
  ]);

  // Verdict
  const saveRate = pct(plan.savePool, income);
  let verdict;
  if (income === 0) {
    verdict = "Enter your monthly income to see your plan.";
  } else if (!needsEntered && !wantsEntered) {
    verdict = `This plan is made from your income only. If you want, write your real needs and wants on the left — the detail below will change.`;
  } else if (plan.leftover < 0) {
    verdict = `<b>Note:</b> Your actual expenses below are ${fmt(-plan.leftover)} more than your income, so the detail cards show ₹0 saving. Follow the recommendation above, or edit needs/wants to match your real spending.`;
  } else if (saveRate >= 42) {
    verdict = `<b>Great job!</b> You can save ${saveRate}% of your income — that matches the plan above.`;
  } else {
    verdict = `You can save <b>${saveRate}%</b> of your income. The plan above suggests saving ${fmt(plan.saveTarget)}. Small cuts in wants can close the gap.`;
  }
  $("verdict").innerHTML = verdict;

  // Expenses card
  $("expensesAmount").textContent = fmt(plan.expenses) + " / month";
  $("expensesDetail").textContent =
    `${pct(plan.expenses, income)}% of income · Needs ${fmt(plan.effNeeds)}${needsEntered ? "" : " (suggested)"} · Wants ${fmt(plan.effWants)}${wantsEntered ? "" : " (suggested)"}`;
  const expenseNotes = [];
  if (needsEntered && needs > plan.needsTarget && income > 0) {
    expenseNotes.push(
      `Needs are above the suggested ${fmt(plan.needsTarget)}. Try to reduce rent, bills or travel by about ${fmt(needs - plan.needsTarget)} if possible.`
    );
  }
  if (wantsEntered && wants > plan.wantsTarget && income > 0) {
    expenseNotes.push(
      `Wants are above the suggested ${fmt(plan.wantsTarget)}. Cutting about ${fmt(wants - plan.wantsTarget)} from eating out / shopping would free money for saving.`
    );
  }
  if (!expenseNotes.length && income > 0) {
    expenseNotes.push(needsEntered || wantsEntered
      ? "Your spending fits the plan above. Keep expense near the suggested amount and saving will stay strong."
      : "These are the suggested needs and wants from your income. Write your own needs and wants to see your real plan.");
  }
  $("expensesAdvice").textContent = expenseNotes.join(" ");

  // Savings card
  $("savingsAmount").textContent = fmt(plan.savePool) + " / month";
  $("savingsDetail").textContent =
    `${saveRate}% of income · Suggested saving: ${fmt(plan.saveTarget)}`;
  $("savingsAdvice").textContent =
    income <= 0
      ? "Write your income first, then your saving plan will show here."
      : plan.savePool <= 0
      ? "Nothing is left to save right now. First bring expenses below income, then start saving."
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
  if ((needsEntered || wantsEntered) && plan.leftover < 0) tips.push("Track every expense for 1 week — small daily spends usually hide the leak.");
  if (wantsEntered && wants > plan.wantsTarget && income > 0) tips.push("Try a 'no-spend weekend' or cook at home 2 extra days a week to cut wants.");
  if (!plan.emergencyDone) tips.push("Keep the emergency fund in a separate account so you don't spend it by mistake.");
  if (saveRate >= 42) tips.push("Saving 42% is strong. When income rises, increase investing first, lifestyle later.");
  if (plan.investMonthly > 0) tips.push("Start investing with a monthly SIP on salary day — automatic is better than 'whatever is left'.");
  tips.push("Review this plan every month. Income or expenses change, so the plan should change too.");
  $("tipsList").innerHTML = tips.map((t) => `<li>${t}</li>`).join("");
}

// Link sliders <-> number inputs, live update on any change.
function linkPair(rangeId, numberId, onChange) {
  const range = $(rangeId), number = $(numberId);
  range.addEventListener("input", () => { number.value = range.value; if (onChange) onChange(); render(); });
  number.addEventListener("input", () => {
    range.value = Math.min(Number(range.max), Math.max(Number(range.min), Number(number.value) || 0));
    if (onChange) onChange();
    render();
  });
}
if (typeof document !== "undefined") {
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

  $("downloadSuggestedBtn").addEventListener("click", () => downloadPlan("suggested"));
  $("downloadPlanBtn").addEventListener("click", () => downloadPlan("user"));

  render();
}

// For Node unit tests of the pure logic (no effect in the browser).
if (typeof module !== "undefined" && module.exports) {
  module.exports = { incomeSuggestion, resolvePlan, buildPlanData, fmt, pct };
}
