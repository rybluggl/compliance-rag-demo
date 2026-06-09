# SYNTHETIC Sanctions List Sample (OFAC-SDN style)

> **This is fictional sample data for demonstration only.** It is NOT the real OFAC
> Specially Designated Nationals (SDN) list. All names, addresses and wallets below
> are invented. Do not use this for any compliance decision.

## Listed entities (fictional)

### ACME SHELL CORP
- Type: Entity
- Program: DEMO-SANCTIONS
- Jurisdiction: Unknown
- Associated crypto wallet: 0x0000000000000000000000000000000000DEMO1
- Reason: Listed for acting as a front company in this synthetic example.

### John Q. Placeholder
- Type: Individual
- Aliases: "J. Placeholder", "Mr. Example"
- Program: DEMO-SANCTIONS
- Associated crypto wallet: 0x0000000000000000000000000000000000DEMO2
- Reason: Synthetic individual used to illustrate name + alias matching.

### Globex Demo Holdings
- Type: Entity
- Program: DEMO-SANCTIONS
- Associated crypto wallet: bc1qdemodemodemodemodemodemodemodemo000
- Reason: Synthetic entity used to illustrate non-EVM address handling.

## How to read this list

A sanctioned party means regulated institutions are generally prohibited from
transacting with that party, including via crypto wallets attributed to them.
Screening involves matching counterparties and wallet addresses against the list,
accounting for aliases and fuzzy name variations. When a match is found, the
transaction must be blocked or frozen and reported to the relevant authority.

Wallet attribution is probabilistic: an address is added when there is sufficient
evidence it is controlled by, or acting on behalf of, a listed party.
