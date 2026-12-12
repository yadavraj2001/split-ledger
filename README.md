# SplitLedger

[Open the live demo](https://yadavraj2001.github.io/split-ledger/)

SplitLedger makes group bills easy to settle. It separates the person who paid the merchant from the people who share the cost, and treats money already sent as repayments rather than new spending. Useful for flatmates, group trips, and shared meals.

- Add or rename up to 24 people; edit/delete up to 500 bills and repayments.
- Split a bill equally among any selected subset, even if the payer isn't part of that subset.
- Review balances and suggested settlements, prefill a repayment after payment, and copy a text summary.
- No account, backend, analytics, external fonts, or payment processing. Data is local to this browser profile and origin. Clearing site data removes it; the app does not sync or persist it across devices.
- Fictional demo data loads on the first visit. Use **Start fresh** for your own group. Both reset actions confirm before replacing data.

![SplitLedger sample ledger and suggested payments](./docs/split-ledger.png)

## Run

```sh
git clone https://github.com/yadavraj2001/split-ledger.git
cd split-ledger
python3 -m http.server 8031
```

Open [http://localhost:8031](http://localhost:8031). Serve via HTTP or HTTPS rather than double-clicking the HTML, because it uses ES modules. No npm dependencies or build step. For production hosting, serve the repo root through any static host; all imports and assets use relative paths.

## Test

Node.js 20+ and no packages needed:

```sh
npm test
```

Tests cover integer input, rounding, separate payer and share lists, direction of repayments, end-to-end settlement in the engine, blank ledgers, and invalid references.

## Calculation

Amounts are stored in integer paise. Split remainders go one paise at a time to selected participants in their ledger order, so no money disappears (₹1.01 for two people is ₹0.51 and ₹0.50). An expense increases the payer's balance and decreases each sharer's balance. A repayment increases the sender's balance and decreases the recipient's. A positive balance means the person should receive money; negative means they owe money.

The settlement pass matches debtors and creditors deterministically; it does not promise a globally minimum number of transfers. The app *suggests* payments and never moves money.

