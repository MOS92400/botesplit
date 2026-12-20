# Communities, currencies and payers

## Communities

A **community** gathers the groups of the same circle of people (friends, family, a yearly trip). Not everyone has to be in every group.

- A person who joins any group of a community becomes a **person of the community** automatically. Groups can also exist on their own (no community).
- Every **group has its own currency**. When you create a group, the currency defaults to the one of the **country you are in right now** (derived from the device time zone, `shared/geo.js`: Spain → EUR, Thailand → THB…). You can change it. The community has a **base currency** (your usual one by default).
- The community **Balances** tab adds up what each person owes or is owed across all its groups, **per currency** — never silently mixing currencies — and suggests who should pay whom, even between people who share no group.
- **Optional conversion:** an owner/administrator of the community enters an exchange rate for each foreign currency (`Exchange rates` tab). Rates are stored and editable; BoteSplit never fetches rates from the internet. When every currency has a rate, the tab also shows the whole settle-up in the base currency.
- **Community payments** (Balances → *Record payment*) change **only the community balance**. They never touch the balances inside each group.
- Common funds are settled inside their own group; the community view points there.

Community payments need a connection (they are not queued offline); group data keeps working offline as usual.

## Several payment methods in one payment

Recording a payment says **who paid whom, when, and how** — with any combination of methods (e.g. 3 € cash + 10 € Bizum + 3 € bank transfer). The parts must add up to the amount; methods come from the installation's enabled list ([PAYMENT-METHODS](PAYMENT-METHODS.md)). Single-method payments keep working (`method`), multi-method ones are stored in `settlement_parts` (`method = "multiple"`).

## Paying for several people (households)

People who settle together — a couple, a family — can be grouped into a **household**. Settle-up suggestions treat a household as one payer: the member who owes the most pays, and the one who is owed the most receives, so a couple pays once instead of twice. Households can be set per group (Members tab → *Who pays together*) or once for the whole community (People tab → *Edit who pays together*; groups in a community use those). Balances of individuals are unchanged: it only affects who hands over the money.
