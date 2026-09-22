# 08. Onboarding Engine

## 8.1 Design constraint

Per brief §12 and §56: **no single universal onboarding form**, and no giant one-size-fits-all checklist. A mason and a site engineer must not walk through the same form.

## 8.2 Structure

```mermaid
flowchart TD
    T[Onboarding Template] --> S[Steps]
    S --> R[Requirements]
    R --> ASN[Assignments]
    ASN --> APR[Approvals]
    APR --> RDY[Readiness]
```

- **Onboarding Template** — configurable by worker type, trade, project, site, department, or job role. Example templates: Site Engineer, Supervisor, Electrician, Mason, Welder, Plumber, Driver, Helper, Contract Worker.
- **Steps** — an ordered set of stages a given template requires (e.g., Personal Details → Documents → Trade/Skill → Project Assignment → Safety Induction → Face Enrollment).
- **Requirements** — the concrete items a step demands: personal details, emergency contact, documents, bank/payroll details, trade, skills, project, site, supervisor, shift, safety induction, training, certification, PPE, face enrollment. Each requirement is independently configurable as **mandatory**, **optional**, or **conditionally required** (e.g., "required only if assigned to Site X").
- **Assignments** — the actual Work Assignment(s), supervisor, and shift produced as onboarding progresses (this is where onboarding hands off into `10_WORK_ASSIGNMENT.md`).
- **Approvals** — HR/Safety Officer sign-off on specific requirements (e.g., document verification, safety induction sign-off), routed through the generic workflow engine (`07_WORKFLOWS.md`).
- **Readiness** — the computed output of the Eligibility Engine (§8.5) determining whether the worker can actually check in at a site.

## 8.3 Employee/worker onboarding status lifecycle

```text
DRAFT → ONBOARDING → PENDING_REQUIREMENTS → READY_FOR_WORK → ACTIVE → ON_NOTICE → OFFBOARDED
```

- `DRAFT` — record created, template not yet fully applied.
- `ONBOARDING` — template applied, steps in progress.
- `PENDING_REQUIREMENTS` — one or more mandatory requirements outstanding (e.g., missing document, incomplete safety induction).
- `READY_FOR_WORK` — all mandatory requirements for the assigned template satisfied; eligible to be scheduled and check in.
- `ACTIVE` — has an active Work Assignment and attendance history.
- `ON_NOTICE` / `OFFBOARDED` — see the offboarding flow referenced from `10_WORK_ASSIGNMENT.md`.

## 8.4 Bulk onboarding

For MSMEs onboarding 50–200 workers at once (brief §27):

```text
Upload Excel → Validate → Duplicate detection → Worker creation → Template assignment → Assignment creation → Onboarding tasks generated
```

Minimum expected columns: Name, Mobile, Trade, Contractor (if applicable), Project, Site, Supervisor, Joining Date, Daily Rate (if applicable). Validation errors are returned per-row, not as a single opaque batch failure, so an admin can fix and re-upload only the failing rows.

## 8.5 Eligibility Engine (reusable, not onboarding-specific)

This engine is invoked at three points: during onboarding readiness, whenever a Work Assignment is created/changed, and continuously as documents/certifications approach expiry.

**Inputs:** current Work Assignment, the target Site's configured requirements, required documents, required training, required certification, safety induction status, face enrollment status, and any other org-configured requirement.

**Outputs:**

```text
ELIGIBLE           — every configured requirement satisfied
WARNING            — a non-blocking requirement is missing/expiring soon
REVIEW_REQUIRED    — a requirement needs human judgment (e.g., ambiguous document validity)
BLOCKED            — a blocking requirement is missing/expired, per site policy
```

Whether a given missing/expired requirement produces `WARNING` vs. `BLOCKED` is itself a per-site, per-requirement configuration (brief §13) — safety-critical items on a high-risk site can be configured as blocking, while the same requirement on a low-risk office assignment might only warn. This output feeds the mobile check-in flow (`14_GPS_GEOFENCE.md`) and the admin Site Eligibility view (`09_PROJECT_SITE_MODEL.md`).

## 8.6 What onboarding is not allowed to do

It cannot hard-code all eligibility logic into the UI (brief §13) — the UI renders whatever the template + eligibility engine currently require, so adding a new requirement type is a configuration change, not a UI redeploy.
