# 01. Product Vision

## 1.1 What we are building

**A Construction Workforce Operating System with HR and Payroll at its center** — not a generic HRMS with a few construction-flavored fields bolted on.

> **From worker onboarding to site attendance to payroll, manage your entire construction workforce in one system.**

## 1.2 Why this, and why now

[`02_MARKET_RESEARCH.md`](02_MARKET_RESEARCH.md) shows two disconnected markets today:

- **Construction platforms** (Procore, Autodesk Construction Cloud, Raken, Buildertrend, Assignar) already connect time entry to jobs, cost codes, and crew qualifications — but they are not HR systems of record. They don't run statutory Indian payroll, employment lifecycle, or compliance.
- **Indian HRMS vendors** (Zoho, Keka, greytHR, Pocket HRMS, factoHR) have commoditized GPS attendance, face/biometric attendance, and shift/roster automation — but treat "project" as, at best, a cost-center tag, not a first-class operational hierarchy of Project → Site → Zone → Work Assignment.

No vendor reviewed combines statutory-grade Indian payroll depth **with** a construction-native operational data model **with** commoditized smart attendance, as one connected, historized system. That gap is this product's reason to exist.

## 1.3 Core promise

The central business chain that every module ultimately serves:

```text
Employee
   → Work Assignment
   → Project
   → Site
   → Zone
   → Supervisor
   → Roster
   → Shift
   → Attendance
   → Exception
   → Permission
   → Payroll
   → Project Labour Cost
```

Everything in this architecture — the domain model, the database, the APIs, the mobile UX — is designed so this chain stays intact and query-able at every step, for every employee and contract worker, at every point in time (not just "as of today").

## 1.4 Product principles

1. **Simple for the worker.** A site worker's entire mobile surface is: today's site, today's shift, check in, lunch, break, check out, leave, permissions, payslip. Nothing else competes for their attention.
2. **Powerful for the admin.** Owners, HR, payroll, and project managers get the full operational and financial picture: employees, projects, sites, workforce, attendance, payroll, compliance, reports.
3. **Project-aware, always.** An employee is never "just an employee." The system always knows who, working where, doing what, under whom, on which shift, for which project — and can answer that question for any historical date, not only today.
4. **Configuration over hard-coding.** Shift lengths, breaks, overtime rules, approval chains, payroll rules, onboarding requirements, and statutory compliance values differ by company, by site, and by state, and change over time. None of them are hard-coded.
5. **One system for direct and contract labour.** Daily-wage workers, permanent staff, and contractor-supplied labour are first-class citizens of the same attendance, eligibility, and (eventually) costing engines — not a bolted-on second system.

## 1.5 Target customers

Indian construction MSMEs with **5–500 workers**: civil contractors, electrical/plumbing/MEP contractors, infrastructure/road contractors, building contractors, interior/renovation contractors. Workforce mix: salaried staff, site engineers, project managers, supervisors/foremen, skilled/semi-skilled workers, helpers, drivers, contract/daily-wage/temporary workers.

## 1.6 Non-goals (explicitly out of scope for the foreseeable roadmap)

Per brief §56 and the market read in §1.2, this product deliberately does **not** try to become, at least through V3:

- A general-purpose construction project-management suite (BIM, design coordination, procurement, estimating) — that is Procore/Autodesk's domain, not ours.
- A generic enterprise HRMS competing feature-for-feature with Zoho/Keka/greytHR on office-worker HR sophistication (360° performance reviews, large-scale recruitment marketplaces, benefits marketplaces, enterprise SSO federation).
- A payroll/compliance authority. The Compliance Rule Engine encodes configurable, versioned, sourced rules — it never claims to *be* the law, and the product never markets itself as guaranteeing legal compliance.

## 1.7 Three-year outlook (directional, refined further in `47_IMPLEMENTATION_ROADMAP.md`)

- **Year 1:** Prove the core chain end-to-end for direct employees and a real Indian MSME payroll cycle (V1 scope, §1.8).
- **Year 2:** Deepen contractor/vendor workforce management, training/safety/eligibility, and construction intelligence (manpower planning, labour cost, daily muster) to the point where the product is materially more useful to a project manager than spreadsheets.
- **Year 3:** AI-assisted workforce querying and reporting, kiosk/biometric-device integrations, accounting integrations, and contractor billing — always gated behind the tool-mediated AI architecture in `41_AI_ARCHITECTURE.md`, never a database-querying chatbot.

## 1.8 V1 scope at a glance

Auth, Organization, Employees, Contractors, Onboarding · Projects, Sites, Locations, Zones, Work Assignments, Trades, Supervisors · Shifts, Roster · GPS check-in/out, Face verification, Liveness, Lunch, Breaks · Late detection, Auto-permission, Early checkout, Missing checkout, Correction, Overtime · Leave, Approval Center · Salary, Payroll, Payslips · Project Workforce view, Daily Muster, Project Labour Cost · Notifications, Reports, Audit.

Full detail in [`03_PRD.md`](03_PRD.md) §Scope and [`05_MODULE_CATALOG.md`](05_MODULE_CATALOG.md).
