# India Compliance — Rule Inventory (Working Document)

**As-of date:** 2026-09-21
**Status:** Living document, re-verify before any release. This is **not legal advice**; it is an engineering input describing what the Compliance Rule Engine (`28_COMPLIANCE.md`) must be able to represent and version. A qualified labour-law/compliance professional must sign off on the values loaded into production for any given customer/state.

## 0. Why this document reads the way it does

As of 2026-09-21, India's labour-law framework is **mid-transition**, not settled (see [`../49_ARCHITECTURE_DECISIONS.md`](../49_ARCHITECTURE_DECISIONS.md) ADR-003):

- The four Labour Codes (Code on Wages 2019; Industrial Relations Code 2020; Occupational Safety, Health & Working Conditions Code 2020 — "OSH Code"; Code on Social Security 2020) took **legal effect from 21 November 2025**.
- **Central Rules** under all four Codes were notified **8 May 2026**.
- As of mid-2026, **30+ states/UTs** have notified rules for at least one Code, but **no uniform pan-India commencement date has been announced**; multiple trackers describe the practical position as: an establishment continues under the **predecessor Acts** (Minimum Wages Act 1948, Payment of Wages Act 1936, EPF & MP Act 1952, ESI Act 1948, Contract Labour (Regulation & Abolition) Act 1970, the standalone Building and Other Construction Workers (BOCW) Act 1996, Factories Act 1948, etc.) **until that establishment's state has notified rules and a commencement position applies to it**.
- Source: [ipleaders — Labour Codes 2026 Implementation Guide](https://blog.ipleaders.in/labour-codes-2026-implementation-complete-guide-to-what-is-in-force-what-changed-and-what-to-do-now/), [Beacon Filing — India Labour Code Tracker: State Status 2026](https://beaconfiling.com/blog/labour-code-implementation-tracker-states), [Lawrbit — New Labour Codes: State-wise Status](https://www.lawrbit.com/article/indias-new-labour-codes/), [DLA Piper GENIE — Government of India notifies the Labour Codes](https://knowledge.dlapiper.com/dlapiperknowledge/globalemploymentlatestdevelopments/2025/government-of-india-notifies-the-labour-codes-ushers-a-new-era-of-compliances)

**Engineering consequence:** every rule below is recorded **twice where applicable** — once under the pre-Code Act regime, once under the Code regime — with its own jurisdiction, effective date, and source. The compliance engine must let an organization (and, within it, each registered establishment/state) be pinned to whichever regime actually applies to it, and must let that pin change over time without rewriting history (payroll periods already run must keep the rule version they were actually calculated under).

---

## 1. Wages & Minimum Wages

| Field | Old-Act regime | Code regime |
|---|---|---|
| Requirement | Minimum wage fixed by appropriate government (central/state) per scheduled employment, revised periodically; wages paid in the prescribed cycle | Code on Wages 2019 introduces a national **floor wage** below which no state minimum wage may be set, plus state minimum wages |
| Jurisdiction | Central + State (varies by state and scheduled employment, e.g., "building and construction work") | Central (floor wage) + State (minimum wage ≥ floor) |
| Applicability | All establishments employing workers in a scheduled employment, including construction | All employers, once the Code is in force for that state/establishment |
| Effective date | Continuing, pre-existing regime | Code in force from 21 Nov 2025; Central Rules notified 8 May 2026; **state-by-state commencement still not uniform as of 2026-09-21** |
| Rule version | Versioned per state minimum-wage notification (these are revised roughly every 6–12 months per state/scheduled employment) | To be versioned per central floor-wage notification + per-state minimum wage notification once each state confirms |
| Configurability | Must be configurable per state, per scheduled employment category, per skill category (unskilled/semi-skilled/skilled/highly-skilled — standard construction wage bands) | Same structure, additive floor-wage constraint |
| Source | State Labour Department minimum-wage notifications (per state) | [ipleaders — Labour Codes 2026 Implementation Guide](https://blog.ipleaders.in/labour-codes-2026-implementation-complete-guide-to-what-is-in-force-what-changed-and-what-to-do-now/) |
| Caveats | Rates differ by state and by skill band; must never be hard-coded as a single national number | Whether a given customer is under old-Act or Code minimum wage depends on their state's notification status — **must be an explicit per-organization configuration, confirmed by the customer's own compliance advisor**, not inferred by the software |

## 2. Overtime (OT)

| Field | Value |
|---|---|
| Requirement | Employers must maintain overtime records; where an employee's wage is fixed under the applicable minimum-wage condition, overtime is payable at **not less than twice the normal rate of wages** for each hour (or part) worked beyond the normal working day/week |
| Jurisdiction | Central + State |
| Applicability | Workers covered by the relevant minimum-wage/working-hours conditions; construction workers are commonly covered |
| Effective date | Reflected in the Ministry's current employer compliance handbook (2026) | 
| Rule version | v1 (2026 handbook edition) |
| Configurability | OT multiplier, minimum OT threshold (minutes before OT accrues), rounding, and daily/weekly OT caps must all be configurable per organization/state — never hard-coded as "1.5x" or "2x" globally |
| Source | [Ministry of Labour & Employment — Compliance Handbook for Employers](https://www.labour.gov.in/static/uploads/2026/02/83978455025732b99b0165def80ab171.pdf) |
| Caveats | Only **approved** overtime should be treated as payable in payroll (see `20_OVERTIME_ENGINE.md`); the statutory floor is a minimum, not a ceiling — company policy may pay more but never less |

## 3. Attendance / Muster Records & Wage Records

| Field | Value |
|---|---|
| Requirement | Employers must maintain attendance/muster records, wage registers, and issue wage slips to employees |
| Jurisdiction | Central + State |
| Applicability | All employers, with specific muster-roll formats historically prescribed for establishments covered under the Payment of Wages Act / Minimum Wages Act / BOCW Act (construction-specific muster obligations) |
| Effective date | Continuing obligation under both old Acts and the Code regime |
| Rule version | v1 |
| Configurability | Register/slip **format** must be templated per applicable regime and exportable (PDF/Excel/CSV) — this maps directly to the Daily Muster (`24_DAILY_MUSTER.md`) and payroll wage-slip generation |
| Source | [Ministry of Labour & Employment — Compliance Handbook for Employers](https://www.labour.gov.in/static/uploads/2026/02/83978455025732b99b0165def80ab171.pdf) |
| Caveats | Retention period for these records must be configurable and defaulted to the longest applicable statutory period; do not assume a single retention window across all record types |

## 4. Appointment Letters

| Field | Value |
|---|---|
| Requirement | Employers are required to issue appointment letters to employees |
| Jurisdiction | Central (Code regime formalizes this obligation more broadly than before) |
| Applicability | All employees, including construction workforce, once applicable |
| Effective date | Formalized under the Code regime; commencement follows the same state-by-state uncertainty as §0 |
| Rule version | v1 |
| Configurability | Appointment-letter template must be configurable per employment type (permanent/contract/temporary/daily-wage/apprentice) and must be generatable from the onboarding engine (`08_ONBOARDING_ENGINE.md`) |
| Source | [ipleaders — Labour Codes 2026 Implementation Guide](https://blog.ipleaders.in/labour-codes-2026-implementation-complete-guide-to-what-is-in-force-what-changed-and-what-to-do-now/) |
| Caveats | Document template content itself is a legal drafting exercise outside this architecture's scope; the system must support attaching/generating and versioning it |

## 5. Deductions from Wages

| Field | Value |
|---|---|
| Requirement | Deductions from wages are only permissible for specified categories (fines, absence, damage/loss, advances, statutory deductions like PF/ESI/PT/TDS, etc.) and are subject to caps |
| Jurisdiction | Central + State |
| Applicability | All employers |
| Effective date | Continuing under both regimes |
| Rule version | v1 |
| Configurability | Each deduction type must be its own configurable Salary Component with a cap rule, not a free-text line item |
| Source | [Ministry of Labour & Employment — Compliance Handbook for Employers](https://www.labour.gov.in/static/uploads/2026/02/83978455025732b99b0165def80ab171.pdf) |
| Caveats | Statutory deduction *rates* (PF/ESI/PT/TDS) are separately versioned — see §6–§7 |

## 6. Provident Fund (EPFO)

| Field | Value |
|---|---|
| Requirement | Employer + employee PF contributions on wages up to the statutory wage ceiling |
| Jurisdiction | Central |
| Applicability | Establishments covered under the EPF & MP Act (employee-count threshold applies; many construction contractors/sub-contractors are covered as "principal employer" arrangements under contract-labour rules) |
| Effective date | **Wage ceiling rising from ₹15,000 to ₹25,000/month effective 17 September 2026** (Cabinet-approved), independent of the four Labour Codes' commencement |
| Rule version | v1 = ₹15,000 ceiling (pre-17-Sep-2026); v2 = ₹25,000 ceiling (from 17-Sep-2026) |
| Configurability | Wage ceiling, contribution percentages, and the effective date of each version must be stored as versioned Compliance Rules, not constants in code |
| Source | [CorpLawUpdates — Cabinet Approves Higher EPFO Wage Ceiling of ₹25,000 Effective 17 September 2026](https://www.corplawupdates.in/updates/epfo-wage-ceiling-rs-25000-cabinet-approval-2026) |
| Caveats | Under the Code on Social Security 2020, wage *ceilings* for PF/ESI are ultimately intended to be removed in favor of a different coverage design, but as of 2026-09-21 implementation is **pending** because states have not finalized rules; treat the ₹25,000 ceiling as the near-term operative figure and the ceiling-removal design as a **future rule version**, not yet active |

## 7. Employees' State Insurance (ESIC)

| Field | Value |
|---|---|
| Requirement | Employer + employee ESI contributions on wages up to the statutory wage ceiling, for covered establishments |
| Jurisdiction | Central, with area-based coverage notifications |
| Applicability | Establishments in ESIC-notified areas above the employee-count threshold; construction project sites often fall outside standard ESIC area coverage and are more commonly addressed via BOCW welfare-board mechanisms instead — **this must be confirmed per site/state, not assumed** |
| Effective date | Continuing under existing ESI Act; Code on Social Security's ceiling-removal design is pending as in §6 |
| Rule version | v1 (current ceiling regime) |
| Configurability | Wage ceiling, contribution percentages, and area-coverage flag per site/state must be configurable |
| Source | [toolisky — ESIC vs EPF: Key Differences, Eligibility & Rates (2026)](https://toolisky.com/blog/esic-vs-epf-key-differences-2026) |
| Caveats | Do not assume every construction site is ESIC-covered; the eligibility engine (`13_ATTENDANCE_ENGINE.md` / onboarding) should treat ESIC applicability as a configurable per-site flag, defaulting to "unknown / confirm with compliance advisor" rather than silently on or off |

## 8. Building & Other Construction Workers (BOCW) — Welfare Registration & Cess

| Field | Old-Act regime | Code regime |
|---|---|---|
| Requirement | Registration of construction workers with the state BOCW Welfare Board; employer pays a **welfare cess** on construction cost to fund the board | Welfare boards, worker registration, welfare funds and cess collection move under the **Code on Social Security 2020**; safety and working-conditions obligations at construction sites move under the **OSH Code 2020** |
| Jurisdiction | State (Welfare Boards are state bodies) + Central (cess framework) | Same split, re-homed across two Codes |
| Applicability | Construction establishments/projects above the applicable cost/worker threshold | Same, once state rules under the relevant Codes are notified |
| Effective date | Continuing under the standalone BOCW Act until superseded per state | Codes in force from 21 Nov 2025; **residential-construction cess exemption threshold raised 5× — from ₹10 lakh to ₹50 lakh — effective 21 Nov 2025** |
| Rule version | v1 = cess rate 1% of construction cost, exemption ≤ ₹10 lakh | v2 = cess rate 1% of construction cost (unchanged), exemption ≤ ₹50 lakh, **employer self-assessment of cess** (previously authority-assessed), paid in advance using a chartered-engineer-certified self-assessed construction cost |
| Configurability | Cess rate, exemption threshold, and assessment mode (authority-assessed vs. self-assessed) must all be versioned rule fields, keyed by effective date | |
| Source | [Veritect — BOCW Welfare Cess: Registration, 1% Cess Calculation & Annual Return Playbook (2026)](https://veritect.ai/osh-whs-law/bocw-welfare-cess-registration-annual-return-sop), [Taxmann — Govt notifies enforcement of OSH Code](https://www.taxmann.com/post/blog/govt-notifies-enforcement-of-occupational-safety-health-working-conditions-code) |
| Caveats | This is the single most construction-specific compliance item in the whole system — it belongs conceptually to the *company/project* (cess liability, worker registration with the welfare board), not to individual payroll runs; model it as its own Compliance Rule category referenced from the Project entity, not folded into generic payroll |

## 9. Occupational Safety, Health & Working Conditions (Safety at Construction Sites)

| Field | Value |
|---|---|
| Requirement | Safe working conditions, health checks, safety arrangements, accident / dangerous-occurrence reporting, and (historically, under BOCW) safety-committee and welfare-amenity obligations at construction sites |
| Jurisdiction | Central (OSH Code 2020) + State rules |
| Applicability | Construction establishments above the applicable worker-count threshold |
| Effective date | OSH Code enforcement notified; consolidates 13 predecessor laws (including the Factories Act and the safety provisions of BOCW) | 
| Rule version | v1 |
| Configurability | Required safety inductions, PPE, and periodic health-check obligations must be configurable per project/site/trade and drive the Site Eligibility engine (`09_PROJECT_SITE_MODEL.md`, eligibility engine referenced in the master brief §13) |
| Source | [Taxmann — Govt notifies enforcement of Occupational Safety, Health & Working Conditions Code](https://www.taxmann.com/post/blog/govt-notifies-enforcement-of-occupational-safety-health-working-conditions-code) |
| Caveats | This document tracks the *existence and shape* of the obligation for engineering purposes; specific safety-induction curricula and reporting formats are a customer/compliance-advisor input, not something this software prescribes |

## 10. Digital Personal Data / Privacy (DPDP Act 2023 + DPDP Rules 2025)

| Field | Value |
|---|---|
| Requirement | Clear, standalone, understandable notice identifying personal data collected and purpose; consent/legal-basis mechanisms; Data Principal rights; security safeguards; breach reporting; retention/deletion; special treatment for children's data; cross-border transfer conditions |
| Jurisdiction | Central |
| Applicability | Any processing of personal data of Data Principals in India — directly applicable to this product's GPS location capture and face-biometric capture/verification |
| Effective date | DPDP Rules, 2025 notified **13 Nov 2025**, phased commencement: **Stage 1 (14 Nov 2025)** — Rules 1, 2, 17–21 (operational/Board-adjacent provisions); **Stage 2 (14 Nov 2026)** — Rule 4 (Consent Manager registration) + enforcement/penalty machinery; **Stage 3 (14 May 2027)** — Rules 3, 5–16, 22, 23 (notice standards, consent standards, Data Principal rights, security safeguards, breach reporting, retention/deletion, children's data, cross-border conditions) |
| Rule version | v1 = Stage 1 obligations only (current, as of 2026-09-21); v2 = adds Stage 2 (from 14 Nov 2026); v3 = full regime (from 14 May 2027) |
| Configurability | Notice text, consent capture flow, retention windows for face-template and GPS-event data, and breach-notification workflow must all be configurable and must be **built ahead of the Stage 3 deadline (14 May 2027)**, since the full notice/consent/rights/security regime is not yet legally mandatory today but will be well within this product's operating life |
| Source | [Mondaq — DPDP Act and Rules 2025: The 2026 Compliance Milestones](https://www.mondaq.com/india/data-protection/1830402/dpdp-act-and-rules-2025-the-2026-compliance-milestones-businesses-cant-afford-to-miss), [Khurana & Khurana — MeitY Notifies Rules Operationalising the DPDP Framework](https://www.khuranaandkhurana.com/update-meity-notifies-rules-operationalising-the-dpdp-framework-in-india) |
| Caveats | Building only to Stage-1-minimum today would create rework pressure in 2027; `31_PRIVACY.md` designs to the **full Stage 3 shape** now, with features gated on/off by the effective-date table above, so the product is compliant on day one of Stage 3 without a re-architecture |

## 11. Leave (Statutory Minimums)

| Field | Value |
|---|---|
| Requirement | Statutory leave entitlements (earned/annual leave accrual, historically under the Factories Act / Shops & Establishments Acts, now consolidating under the OSH Code) |
| Jurisdiction | Central (OSH Code) + State (Shops & Establishments Acts remain state subjects and vary widely) |
| Applicability | All employees; specific accrual rates vary by state and establishment type |
| Effective date | Continuing under existing state Acts pending OSH Code state-level commencement |
| Rule version | Versioned per state |
| Configurability | Leave accrual rate, carry-forward cap, and encashment rules must be configurable per state/company policy — see `19_LEAVE_ENGINE.md` |
| Source | General category knowledge; **no dedicated first-party source fetched in this pass — flagged in §12 below as a follow-up** |
| Caveats | Company policy leave (casual/sick/comp-off) is not statutorily mandated in most states and is a pure configuration matter, separate from the statutory earned-leave floor |

## 12. Follow-ups for a later research pass

- State-specific Shops & Establishments Act leave-accrual rates were not individually fetched (would require a 28-state sweep; deferred until a specific customer's state needs onboarding).
- Gratuity (Payment of Gratuity Act, folding into the Code on Social Security) was not independently re-verified in this pass.
- Professional Tax (a state subject with per-state slabs) was not itemized here; must be built as a per-state slab table in the compliance engine before payroll GA.
- State-by-state Labour Code rule-notification status should be re-checked immediately before each release, not treated as static — see ADR-003.

---

## 13. Engineering summary for the Compliance Rule Engine

Every row above must be representable as:

```text
ComplianceRule
 ├── requirement_key        (e.g. "epfo.wage_ceiling")
 ├── jurisdiction            (central | state:<code>)
 ├── applicability_criteria  (establishment type, worker count, employment type, trade)
 ├── regime                  (pre_code | code)
 ├── effective_from
 ├── effective_to            (nullable = still active)
 ├── version
 ├── value / formula
 ├── source_url
 ├── caveats (free text)
 └── review_status           (draft | reviewed_by_advisor | active | retired)
```

A payroll run or attendance calculation always resolves the rule that was **active on the date the event occurred**, not the rule active at calculation time — this is what makes historical payroll immune to a later rule-version correction. See `28_COMPLIANCE.md` for the full engine design.
