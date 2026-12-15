# Longtail Desk, design direction

Name: The Tape Room. A Solana long-tail trading desk that reads like a
printed market tape crossed with a risk ledger.

User: a Solana trader hunting tokens below the top ranks who needs the
risk visible before sizing a position. Core flow: screen live CoinGecko
Solana-ecosystem markets, read why a token scores as it does, size the
position against a stop, check wallet exposure on Solana mainnet, log
the decision.

Colours, each with a job:
- Paper white #fbfbf8, page ground.
- Ink navy #14213d, text and table rules.
- Tape green #0e7c4a, trade verdicts and gains.
- Stamp red #b3261e, avoid verdicts and losses.
- Ledger amber #b7791f, watch verdicts and caution.
- Rule grey #d8dbe2, hairlines.

Type: IBM Plex Sans for words, IBM Plex Mono for numbers only, because
this is a numbers desk. Headline is a plain desk title, no hero.

Layout family: ledger table left, working rail right (sizer, wallet,
decision log). Sharp corners, hairline rules, no cards with shadows,
no gradients. Signature detail: the score is printed as a stamped
verdict word with its reasons listed under the token, like a clerk's
note in the margin.

States: loading tape line, empty filter result with reset, API error
with retry and labelled demo fallback, disabled sizer until inputs
are valid, wallet error with plain wording.

Scores and verdicts are computed by this app from CoinGecko fields.
They are not CoinGecko fields. The UI says so.
