# 02. Market Research — Synthesis

**Full cited evidence:** [`research/MARKET_RESEARCH.md`](research/MARKET_RESEARCH.md). This document is the conclusion drawn from that evidence, kept short enough to actually inform product decisions.

## 2.1 Two disconnected markets today

| | Construction platforms (Procore, Autodesk Construction Cloud, Raken, Buildertrend, Assignar) | Indian HRMS (Zoho, Keka, greytHR, Pocket HRMS, factoHR) | Indian contract-labour platforms (BiOKnox) |
|---|---|---|---|
| Time ↔ job/cost-code linkage | Strong | Weak/absent | Present |
| GPS / geofenced attendance | Present (job-site geofencing) | Commoditized, standard | Present |
| Face / biometric attendance | Rare | Commoditized, standard | Present |
| Statutory Indian payroll (PF/ESI/PT/TDS, wage compliance) | Absent | Strong | Present |
| Project / Site / Zone as first-class HR hierarchy | Implicit (project-linked time), not an HR entity | Absent | Partially (contractor/site linkage) |
| Work Assignment as a historized, effective-dated aggregate | Not exposed this way | Absent | Not documented this way |
| Contractor/vendor workforce (KYC, docs, compliance-gated site access) | Absent | Absent | Strong — closest match found |
| Manpower planning (required vs. assigned vs. present, by trade/site) | Adjacent (crew scheduling by qualification) | Absent | Not documented |
| Project labour costing tied to statutory payroll | Time/cost-code costing only, not payroll-linked | Absent | Not documented |
| Daily muster as a dedicated construction report | Absent | Absent | Implied (emergency/muster visibility) |

## 2.2 Feature classification for scoping

**Table-stakes** (customers will assume these exist; building them well is necessary but not differentiating): employee master data, employment types, leave management, **Geofencing** and GPS attendance, face/biometric attendance, **Shift Management** (fixed/flexible/rotating/split/night), payroll with statutory deductions, rule-based auto-approval for common exceptions, **Maker-Checker Workflows**, and **Multi-Tier Approvals**.

**Construction-specific** (expected once a customer understands this is a construction product, but not yet common even in construction-adjacent tools): daily-wage/contract-labour payroll in the same run as monthly staff, **Site/Zone assignments** and Project→Site→Zone hierarchy as HR data, **Contractor workforce tracking** and vendor workforce management with compliance-gated site access, PPE/asset tracking, daily muster exports, **Safety Inductions**, and **Face Verification for site access**.

**Current differentiators** (the combination no competitor reviewed ships as one system): Work Assignment as a historized effective-dated aggregate; site eligibility as a configurable rules engine; manpower planning (required/assigned/present/shortage) as an HR-side view; **Automated Attendance Correction workflows**; **Project Labour Cost allocation tied directly to payroll** computed from real attendance and statutory payroll rather than a separate time-tracking export; **Granular RBAC (Site/Project scoping)**; and **AI HR Assistant intent-based execution (not raw DB access)**.

**Future** (real, but not urgent for a sellable V1): AI-assisted natural-language workforce queries, contractor billing/worker settlement, site gate/kiosk hardware integration, accounting-system integrations, advanced workforce analytics.

## 2.3 Market Realities for MSMEs

**MSME Field Considerations:** MSMEs require zero-friction mobile attendance for site workers because of generally low technology literacy in the field. Consequently, strict server-authoritative calculations must be enforced. MSME management frequently exhibits trust issues regarding field data, meaning the system can never blindly trust client-submitted distances, timestamps, or derived calculations without server-side validation.

## 2.4 Product conclusion

**Do not build "Construction HRMS" as a generic HRMS with a construction logo.** Build the connected chain — Projects → Sites → Locations → Work Assignments → Trades → Supervisors → Shifts → Rosters → GPS/Face attendance → Site workforce visibility → Exceptions → Payroll → Project labour cost — as the product's spine, and treat commoditized attendance tech (GPS, face, geofencing) as necessary plumbing rather than the pitch.

This conclusion drives the V1/V2/V3 phasing in [`01_PRODUCT_VISION.md`](01_PRODUCT_VISION.md) §1.7–1.8 and [`47_IMPLEMENTATION_ROADMAP.md`](47_IMPLEMENTATION_ROADMAP.md), and the module prioritization in [`05_MODULE_CATALOG.md`](05_MODULE_CATALOG.md).

## 2.5 What we will not claim

No vendor named in this document is described as "worse than" or "beaten by" this product. Competitive positioning in customer-facing material must be evidence-based and non-superlative, consistent with brief §3's instruction not to make unsupported "best in market" claims.
