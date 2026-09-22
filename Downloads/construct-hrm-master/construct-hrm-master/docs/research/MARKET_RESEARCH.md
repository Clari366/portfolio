# Market Research — Working Paper

**As-of date:** 2026-09-21
**Status:** Living document. Re-verify vendor claims before relying on them for a competitive claim in customer-facing material — vendor feature sets and pricing pages change without notice.
**Purpose:** Raw, cited findings that feed the synthesized conclusion in [`../02_MARKET_RESEARCH.md`](../02_MARKET_RESEARCH.md). This file is evidence; that file is the decision.

Research method: first-party vendor documentation, help centers, and product pages were prioritized. Where a listed source resolves through a search-engine redirect (`utm_source=chatgpt.com` etc.), the underlying destination is still the vendor's own first-party page and is cited by its final URL. No competitor's marketing superlative ("best," "#1") is repeated as fact.

---

## 1. Construction / project / field-workforce management systems

### 1.1 Procore
- Timecards are linked to **projects, cost codes, work locations, and regular/OT time**, feeding job costing directly. Time entry supports crew/foreman entry as well as individual self-entry.
- Source: [Procore — Create a Timesheet](https://support.procore.com/products/online/user-guide/project-level/timesheets/tutorials/create-a-timesheet), [Procore — Construction Time Tracking](https://www.procore.com/project-management/timecard)

### 1.2 Autodesk Construction Cloud / Forma
- Positions as a single platform spanning **project management, cost management, design coordination, and field workflows**, not primarily an HR/workforce system.
- 2026 releases emphasize **role-based product access** (restrict modules per user role, hide unused modules per project template), field-quality notification controls, and Workplan metrics drilldown/bulk actions.
- Field data (in-field, real-time worker/task data) is surfaced **alongside** project management data rather than as a dedicated HRM.
- Source: [Autodesk — January 2026 Construction Cloud Releases](https://www.autodesk.com/blogs/construction/january-2026-autodesk-construction-cloud-releases-built-for-whats-next/), [Autodesk Construction Cloud](https://construction.autodesk.com/)

### 1.3 Raken
- Worker records are attached to specific **projects**; supports adding/managing workers per project as a first-class action, consistent with a "workforce assigned to a job" model.
- Source: [Raken Help Center — Add Workers to a Project](https://help.rakenapp.com/en/articles/14231741-how-to-add-workers-to-a-project-in-raken)

### 1.4 Buildertrend
- Time Clock supports **job-linked time entry, geofencing, break tracking, labor codes**, feeding job costing. Mobile time clock is a core supported workflow, including breaks as discrete events rather than a full clock-out.
- Source: [Buildertrend — Time Clock Overview](https://buildertrend.com/help-article/time-clock-overview/), [Buildertrend — Time Clock on Mobile](https://buildertrend.com/help-article/time-clock-on-mobile/)

### 1.5 Assignar
- Scheduling is built around **worker/crew availability and qualifications** matched against jobs — i.e., "can this person legally/safely work this job today" is a first-class scheduling constraint, not an afterthought.
- Source: [Assignar — Crew Scheduling](https://assignar.com/crew-scheduling/)

### 1.6 ConstructionOnline (and comparable construction-management suites)
- General pattern across this category: project-centric scheduling, daily logs, and field-to-office reporting, with workforce/time tracking as one module among many (estimating, scheduling, client communication) rather than the product's center of gravity.
- Note: no first-party ConstructionOnline citation was independently re-verified in this pass; treat its specific feature claims as unverified until a dedicated fetch is done, and do not repeat vendor-specific superlatives from memory.

**Read-across for this product:** construction platforms already treat **time ↔ job/cost-code ↔ crew qualification ↔ geofence** as one connected chain. None of them are primarily an *HR system of record* (statutory payroll, leave, onboarding, employment lifecycle) — that gap is exactly where an HRM built around the construction chain, rather than bolted onto a generic HRMS, can sit.

---

## 2. Indian HR/workforce/payroll systems

### 2.1 Zoho People / Zoho Payroll
- Established baseline: leave, attendance, shift management (including flexible/rotating/split/night patterns), geofenced/GPS attendance, payroll, and leave↔attendance↔payroll integration as one connected system rather than separate tools.
- Source: [Zoho Payroll — Features](https://www.zoho.com/in/payroll/features/), [Zoho People — Attendance Management System glossary](https://www.zoho.com/people/hr-glossary/attendance-management-system.html), [Zoho Payroll — Leave and Attendance](https://www.zoho.com/in/payroll/features/leave-and-attendance-management/), [Zoho Payroll Help — Leave and Attendance](https://www.zoho.com/in/payroll/help/employer/leave-and-attendance/)

### 2.2 Keka
- Facial-recognition attendance and general attendance-management are shipped, standard-tier capabilities, not an advanced add-on — meaning face attendance alone is market parity, not a differentiator.
- Source: [Keka — Facial Recognition Attendance](https://www.keka.com/facial-recognition-system), [Keka — Attendance Management System](https://www.keka.com/attendance-management-system)

### 2.3 greytHR
- GPS/geofenced attendance marking is an established, marketed capability.
- Source: [greytHR — GPS-based attendance marking](https://www.greythr.com/middle-east/blog/track-attendance-in-a-smart-way-with-gps-based-attendance-marking/)

### 2.4 Pocket HRMS
- GPS attendance system marketed as a standard module; broader positioning emphasizes rule-based attendance automation (late/early notifications, workflow-based regularization) as a category norm.
- Source: [Pocket HRMS — GPS Attendance System](https://www.pockethrms.com/gps-attendance-system/)

### 2.5 factoHR
- Explicitly positions for **industrial/contract-labour payroll**: daily-wage and contract labour processed in the same payroll run as monthly staff, multi-site attendance without fixed hardware, face recognition + geofencing feeding payroll directly (OT, shift differentials, contract-labour variable pay), native PF/ESI/PT/TDS/gratuity/bonus/Form 16, and an explicit construction-industry payroll page.
- This is the closest generic-HRMS vendor to construction-specific payroll needs found in this pass — still not a construction *operations* platform (no projects/sites/zones/work-assignment/labour-costing model), but the payroll-compliance depth is real and first-party.
- Source: [factoHR — Payroll Software for Construction](https://factohr.com/payroll-software/construction/), [factoHR — Attendance Management System India](https://factohr.com/attendance-management-system/india/), [factoHR — Payroll Software](https://factohr.com/payroll-software/)

### 2.6 BiOKnox (Indian contract-labour management)
- Combines **HRMS + Contract Labour Management System (CLMS)**: worker KYC, contractor/vendor records, geo + biometric/face attendance, shift/OT, safety training, gate passes, compliance status tracking, workforce analytics, and (per FAQ) movement toward vendor billing.
- This is the vendor closest in spirit to "construction workforce OS," and its scope (contractor-first, compliance-status-driven site access) is direct evidence for this product's Contractor Management and Site Eligibility domains.
- Source: [BiOKnox — CLMS Software](https://www.bioknox.in/clms-software), [BiOKnox — FAQs](https://www.bioknox.in/faq)

**Read-across for this product:** the Indian HRMS market has already normalized GPS attendance, face/biometric attendance, geofencing, shift/roster automation, and workflow-based approvals. **None of these alone are a differentiator anymore.** The differentiation gap is the *combination* with a construction-native project/site/zone/work-assignment/contractor/labour-cost model, which none of the pure-play Indian HRMS vendors reviewed here build natively, and which the construction platforms (§1) build without the HR/payroll/compliance depth.

---

## 3. Feature classification

| Capability | Classification | Evidence |
|---|---|---|
| Employee master data, employment types | Table-stakes | All Indian HRMS vendors reviewed |
| Leave management, balances, approvals | Table-stakes | Zoho, Keka, greytHR |
| GPS / geofenced attendance | Table-stakes (already commoditized) | Zoho, greytHR, Pocket HRMS, Keka, factoHR |
| Face / biometric attendance | Table-stakes (already commoditized) | Keka, Pocket HRMS, factoHR, BiOKnox |
| Shift management (fixed/flexible/rotating/split/night) | Table-stakes | Zoho, generic HRMS category |
| Payroll: monthly salary, statutory deductions | Table-stakes | Zoho Payroll, factoHR |
| Daily-wage / contract-labour payroll in the same run | Construction-specific (rare in generic HRMS) | factoHR (explicit), BiOKnox |
| Project / Site / Zone hierarchy as first-class HR data | Construction-specific / current differentiator | Not found as a *native HR* concept in any generic HRMS reviewed; present in construction platforms (§1) but without HR/payroll depth |
| Work Assignment as an effective-dated aggregate (employee↔project↔site↔trade↔supervisor↔shift, historized) | Construction-specific / current differentiator | Implied by Raken/Assignar's project-linked worker model, but not exposed as an HR-grade historized entity anywhere reviewed |
| Contractor/vendor workforce management (KYC, documents, compliance status gating site access) | Construction-specific | BiOKnox (closest match) |
| Site eligibility / readiness-for-site gating | Potential differentiator | Not found as a generalized configurable engine in any vendor reviewed; BiOKnox implies compliance-gated access but not documented as a rules engine |
| Manpower planning (required vs. assigned vs. present vs. shortage, by trade/site/date) | Potential differentiator | Not found natively in generic HRMS; adjacent to Assignar's scheduling-by-qualification but not an HR-side planning view |
| Daily muster as a first-class, exportable construction report | Construction-specific / potential differentiator | Implied by India's attendance/muster record-keeping obligations (see compliance doc); not found as a dedicated feature in generic HRMS |
| Project labour costing (attendance → payable time → rate → project cost) | Construction-specific / current differentiator | Procore/Buildertrend do this for *time and cost codes*, not integrated with statutory payroll; no HRMS reviewed connects payroll output to project cost |
| Emergency/site headcount view | Potential differentiator | BiOKnox implies emergency/muster-type visibility; not documented as a real-time dashboard feature elsewhere |
| PPE / asset tracking tied to worker | Construction-specific, useful but not urgent | Not standard in generic HRMS |
| Rule-based auto-approval for late/early/OT permissions | Table-stakes trend (emerging norm) | Pocket HRMS (workflow-based regularization), Keka (configurable approval chains) |
| AI HR assistant / natural-language workforce queries | Future (emerging across category, not yet standard) | Category-wide trend, not yet a shipped norm in the vendors reviewed |
| Contractor billing / worker settlement | Future (V2/V3) | BiOKnox FAQ implies direction, not a confirmed shipped feature |
| Site gate/kiosk hardware integration | Future (V3) | Category pattern (biometric device integrations), not core to MVP |

---

## 4. Strategic read

No single competitor reviewed combines (a) statutory-grade Indian payroll/compliance depth, (b) commoditized GPS+face attendance, and (c) a construction-native Project → Site → Zone → Work Assignment → Trade → Contractor → Labour-Cost data model as one connected system with historized, effective-dated records. That combination — not any single feature in isolation — is this product's addressable gap. See [`../02_MARKET_RESEARCH.md`](../02_MARKET_RESEARCH.md) for the synthesized conclusion and the table-stakes/differentiator classification used to scope V1–V3.

## 5. Gaps to close in a later research pass

- No first-party ConstructionOnline feature audit performed yet (only category-pattern inference).
- No first-party review of Indian contract-labour platforms beyond BiOKnox (e.g., other CLMS vendors) — worth a follow-up pass before finalizing the Contractor Management doc (`22_CONTRACTOR_MANAGEMENT.md`).
- Pricing/packaging was intentionally not researched in this pass (out of scope for architecture; relevant to `46_SUBSCRIPTION_BILLING.md` later).
