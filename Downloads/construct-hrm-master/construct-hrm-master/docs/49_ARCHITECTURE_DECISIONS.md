# 49. Architecture Decision Records (ADR Log)

This log is written incrementally as the architecture is built. Every decision that resolves a conflict between source documents, closes an ambiguity in the brief, or locks in a technical/product choice is recorded here with rationale. Later documents reference these ADRs by ID instead of re-litigating the decision.

Status values: `PROPOSED`, `ACCEPTED`, `SUPERSEDED`.

---

## ADR-001 — Source-of-truth precedence

**Status:** ACCEPTED
**Date:** 2026-09-21

**Context:** Before this engagement began, the project owner had already produced two prior research artifacts in the project root:

- `I researched the current Indian HRM.txt` / `I researched the current Indian.txt` (byte-identical duplicates) — market scan of Indian HRMS vendors (Zoho People/Payroll, Keka, greytHR, Pocket HRMS, factoHR, BiOKnox) plus an initial product structure.
- `Yes. Based on the current construct.txt` — a fuller product/architecture recommendation (modules, domain model, engines, tech stack, backend domain breakdown, database core, API shape, roadmap, and a draft of this very architecture brief).

Both carry dated, first-party citations (many resolving into 2026), so they are treated as real research, not hallucinated filler.

**Decision:** These two files are the **primary source of truth** for product direction and are authoritative over anything this architecture invents from scratch. Where the current brief (the 57-section instruction set) and these files agree, that direction is locked in without re-derivation. Where they are silent, new material is produced and flagged as new. Where they conflict with each other or with newer research, the conflict is resolved explicitly below (see ADR-002 onward) rather than silently picking one.

**Consequence:** `docs/` documents synthesize and restructure this prior research into the 49-document deliverable format; they do not discard it. `New Text Document.txt` is empty and is ignored.

---

## ADR-002 — Two conflicting locations for market research and compliance output

**Status:** ACCEPTED
**Date:** 2026-09-21

**Context:** Section 3 of the brief says record market research in `docs/research/MARKET_RESEARCH.md` and compliance findings in `docs/compliance/INDIA_COMPLIANCE.md`. Section 49's document list separately requires `docs/02_MARKET_RESEARCH.md` and `docs/28_COMPLIANCE.md`. These are not actually the same file under two names — they serve different readers.

**Decision:**
- `docs/research/MARKET_RESEARCH.md` = the **working research paper**: raw competitor-by-competitor findings, dated citations, access dates, direct quotes/paraphrases used as evidence.
- `docs/02_MARKET_RESEARCH.md` = the **synthesized product deliverable**: table-stakes vs. construction-specific vs. differentiator vs. future classification, the resulting product conclusion, and a pointer back to the research paper for evidence.
- `docs/compliance/INDIA_COMPLIANCE.md` = the **compliance rule inventory**: one entry per statutory/regulatory requirement in the mandated 8-field format (Requirement, Jurisdiction, Applicability, Effective Date, Rule Version, Configurability, Source, Caveats).
- `docs/28_COMPLIANCE.md` = the **compliance engine architecture**: how the rule inventory above is modeled, versioned, and evaluated in software (entities, lifecycle, admin review flow), referencing the inventory rather than repeating it.

**Consequence:** No content is duplicated across the two pairs; each pair has one owner.

---

## ADR-003 — India's labour-law framework is in a live transition; the product must not assume a single settled ruleset

**Status:** ACCEPTED
**Date:** 2026-09-21

**Context:** Fresh research as of 2026-09-21 shows a genuinely unsettled picture:
- The four Labour Codes (Wages; Industrial Relations; Occupational Safety, Health & Working Conditions — OSH Code; Social Security) took legal effect from **21 November 2025**.
- Final **Central Rules** under all four Codes were notified **8 May 2026**.
- As of mid-2026, **30+ states/UTs** have notified rules for at least one Code, but a **uniform pan-India commencement date has not been announced**, and multiple trackers describe the practical position as "continue operating under existing legislation [the 29 predecessor Acts, including the standalone BOCW Act, Minimum Wages Act, Payment of Wages Act, EPF & MP Act, ESI Act, Contract Labour (R&A) Act] until a state's rules are notified and a formal commencement position is confirmed for that jurisdiction."
- EPFO's wage ceiling is separately set to rise from ₹15,000 to ₹25,000/month effective **17 September 2026** (Cabinet-approved), independent of the Codes' commencement.
- DPDP Rules, 2025 (notified 13 Nov 2025) commence in **three stages**: 14 Nov 2025 (Rules 1, 2, 17–21), 14 Nov 2026 (Rule 4 — Consent Manager registration, enforcement machinery), 14 May 2027 (Rules 3, 5–16, 22, 23 — notice/consent standards, DP rights, security safeguards, breach reporting, retention/deletion, children's data, cross-border conditions).

**Decision:** The product does **not** hard-code a single "the law is X" answer anywhere. Every compliance-bearing document and every payroll/attendance/privacy engine in this architecture is built on the versioned, jurisdiction-aware Compliance Rule Engine (see `28_COMPLIANCE.md`), with an explicit `effective_from` / `effective_to` per rule per state, and a documented **as-of date** on every compliance claim. `docs/compliance/INDIA_COMPLIANCE.md` records both the old-Act regime and the new-Code regime per requirement, with the caveat that the customer's own counsel must confirm which regime currently binds their establishment and state.

**Consequence:** No feature may assume Codes-regime values (e.g., the new wage/OT definitions) are universally in force. The system must be able to run a customer under the pre-Code Acts, the Codes, or a state-specific mixture, purely through configuration.

---

## ADR-004 — Target technology stack

**Status:** ACCEPTED
**Date:** 2026-09-21

**Context:** The prior research (`Yes. Based on the current construct.txt`, §34–35, §60–61) already recommended a stack consistent with a modular-monolith, TypeScript-everywhere approach.

**Decision:** Lock in: Next.js + TypeScript + Tailwind + shadcn/ui + TanStack Query + React Hook Form + Zod (web); React Native + TypeScript (mobile); Node.js + TypeScript + NestJS (backend, modular monolith, domain-bounded modules — not microservices at V1); PostgreSQL + Prisma (data); Redis (cache/queues); S3-compatible object storage (documents/media); Docker + Nginx + CI/CD + background workers (infra). Microservice extraction is deferred until a specific module has a real, measured scaling or team-ownership reason (per brief §56 constraint).

**Consequence:** All later API, database, and deployment documents assume this stack unless a specific document argues a deviation and records a new ADR.

---

## ADR-005 — Multi-tenancy: shared schema, row-level tenant scoping, tenant context never trusted from the client

**Status:** ACCEPTED
**Date:** 2026-09-21

**Decision:** Single shared PostgreSQL schema for all tenants (organizations) with a mandatory `organization_id` column on every tenant-owned table, enforced two ways: (1) application-layer query scoping derived from the authenticated session's organization membership, never from a client-supplied `organization_id`; (2) PostgreSQL Row-Level Security (RLS) policies as the defense-in-depth layer, keyed off a session variable set once per request from the verified membership. See `29_RBAC.md` and `30_SECURITY.md`.

**Rationale:** Shared-schema keeps operational cost sane for MSME-priced SaaS at this scale (5–500 workers per org, expecting hundreds to low-thousands of tenants before this needs revisiting), while RLS closes the single biggest risk named in the brief: a query missing its tenant filter. Schema-per-tenant is rejected as premature operational overhead; it is revisited only if a specific enterprise customer's compliance requirement forces physical isolation.

---

## ADR-006 — Attendance is event-sourced, not a two-timestamp record

**Status:** ACCEPTED
**Date:** 2026-09-21

**Decision:** Confirmed from prior research and brief §15/§64: an `attendance_sessions` aggregate holds an ordered list of `attendance_events` (`CHECK_IN`, `BREAK_START`, `BREAK_END`, `CHECK_OUT`, with `break_type`). All derived figures (late minutes, early-checkout minutes, break duration, net worked time, overtime) are **computed server-side from the event stream at read time or via a materialization job**, never stored as client-submitted values and never treated as the source of truth in place of the events themselves. See `13_ATTENDANCE_ENGINE.md`.

---

## ADR-007 — Practical build plan produced ahead of the formal 32–37 / 47–48 documents

**Status:** ACCEPTED
**Date:** 2026-09-21

**Context:** The project owner asked directly for "a frontend and backend plan" before the full sequential document set (09→48) was authored. The master document list (§49 of the brief) reserves `32_DATABASE_DESIGN.md`, `33_DATABASE_ERD.md`, `34_API_ARCHITECTURE.md`, `35_API_SPECIFICATION.md` for backend/data detail, `36_WEB_UI_UX.md` / `37_MOBILE_APP.md` for frontend detail, and `47_IMPLEMENTATION_ROADMAP.md` / `48_TASK_BREAKDOWN.md` for phasing — none of which can be fully authored yet because they depend on domain engine docs (11–28) that don't exist yet.

**Decision:** Produce two standalone documents now — `docs/BACKEND_PLAN.md` and `docs/FRONTEND_PLAN.md` — that give an actionable, phased engineering plan at the level of detail currently supportable (confirmed stack, confirmed domain/module boundaries from `05_MODULE_CATALOG.md` and `06_DOMAIN_MODEL.md`, confirmed roles from `04_USER_ROLES.md`), without inventing database column-level detail or a full OpenAPI spec that the not-yet-written engine docs would otherwise drive.

**Consequence:** These two files are **provisional build plans**, not the final `32`–`37`/`47`–`48` deliverables. When the remaining engine docs (09–28) and the formal database/API/UX/mobile docs are authored, their phasing and module content must be reconciled back into this pair (or these files retired in favor of the numbered ones) — tracked as an open item, not a silent divergence.

---

*This log will continue to grow as remaining domains (`07`–`48`) are authored. Each new ADR is appended, never edited in place once ACCEPTED — a reversal is recorded as a new ADR that supersedes the old one.*
