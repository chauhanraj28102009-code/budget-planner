# Budget Planner 💰

A simple website that helps you manage your monthly budget. Enter your income and expenses, and it suggests:

- **How much to spend** — needs (rent, food, bills) and wants (fun, shopping)
- **How much to save** — based on the famous **50/30/20 rule**
- **How much for an emergency fund** — monthly amount, target, and how many months it will take
- **How much to invest** — with a suggested split based on your risk level (low / medium / high)

🔗 **Live link:** _(coming soon — GitHub Pages link will be added here)_

## Features

- Live sliders for income, needs and wants — the plan updates instantly
- Smart suggestions: if expenses are too high, it tells you where to cut
- Emergency fund is built first (3–6 months of expenses) before heavy investing
- Investing split suggestions by risk level (FD/RD, debt fund, index fund SIP)
- Donut chart showing your full money split (pure SVG, no libraries)
- Goal planner — enter a goal and amount to see how many months it will take
- Amounts in ₹ with Indian number formatting
- Dark blue theme, fully mobile responsive, works offline (no external dependencies)

## How the suggestion logic works

1. **50/30/20 rule:** Needs ≈ 50% of income, Wants ≈ 30%, Save + Invest ≈ 20%.
2. Whatever is left after expenses becomes the **saving pool**. Spend less, save more — extra money is added to savings, not wasted.
3. **Emergency fund first:** until you have 3–6 months of expenses saved, 80% of the saving pool goes to the emergency fund and 20% to investing (so the habit starts).
4. **After the emergency fund is ready,** the full saving pool goes to investing.
5. Investing split changes with risk level — low risk favours FD/RD, high risk favours equity index SIP.

## How to use

Just open `index.html` in any browser. No installation, no server needed.

## Tech

- HTML, CSS, JavaScript (vanilla — no frameworks, no CDN)

## Disclaimer

This planner gives general educational information based on the 50/30/20 rule. It is **not financial advice**. Please do your own research or talk to a qualified financial advisor before investing. Mutual fund investments are subject to market risks.

---

Built by **Raj Chauhan** — Diploma in Computer Engineering student, learning web development.
