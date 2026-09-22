# 22. Compliance Engine Architecture

**Status:** IN PROGRESS
**As-of Date:** 2026-09-21
**Target:** Backend Developer / Architect

This document details the architectural design and technical specifications for the Compliance Rule Engine. It specifically models the transition of Indian labour law from the legacy Acts to the new Labour Codes, as identified in `../compliance/INDIA_COMPLIANCE.md` and `ADR-003`. 

---

## 1. Architecture Overview

India's labour law framework is currently in a complex mid-transition state. The transition from legacy Acts (like the Minimum Wages Act, 1948 or the EPF Act, 1952) to the 4 new Labour Codes (which legally took effect on 21 November 2025, with central rules notified on 8 May 2026) is not uniform across all states. Different states will adopt and notify their rules at different times.

To support this reality, the system **must not hard-code compliance values**. The Compliance Engine is designed to support BOTH regimes simultaneously. 

Key architectural principles:
1. **Event Date Resolution:** Rule resolution is always based on the *event date* (the date work was performed, the date a shift occurred, the end date of a payroll period), NEVER the calculation date. If a payroll run for August 2026 is processed in December 2026, it must use the rules active in August.
2. **Jurisdiction Fallback:** Rules are defined at the `CENTRAL` level and overridden at the `STATE` level. 
3. **Immutability of History:** Effective-dated records ensure that we never overwrite historical facts. When a law changes, we create a new `ComplianceRuleVersion` with a new `effective_from` date, rather than mutating an existing record.
4. **Tenant Overrides:** Organizations may have specific legal exemptions (e.g., PF exemptions). The system must allow tenant-level overrides that preempt state and central rules.

---

## 2. Data Model

The Compliance Engine is backed by three primary tables: `ComplianceRule`, `ComplianceRuleVersion`, and `OrganizationComplianceOverride`.

### 2.1 ComplianceRule

This is a system-level table that defines the abstract *concept* of a rule. It has no values or effective dates itself.

| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Unique identifier for the rule. |
| `rule_code` | `VARCHAR(100)` | Unique, Not Null | The developer-friendly code used in code to fetch this rule (e.g., `'PF_WAGE_CEILING'`, `'OT_MULTIPLIER'`). |
| `name` | `VARCHAR(255)` | Not Null | Human-readable name (e.g., 'Provident Fund Wage Ceiling'). |
| `category` | `ENUM` | Not Null | One of: `WAGE`, `SOCIAL_SECURITY`, `WORKING_HOURS`, `LEAVE`, `SAFETY`, `TAX`, `DATA_PRIVACY`. |
| `description` | `TEXT` | Nullable | Detailed explanation of what this rule governs. |
| `created_at` | `TIMESTAMP` | Not Null, Default NOW() | Audit timestamp. |
| `updated_at` | `TIMESTAMP` | Not Null, Default NOW() | Audit timestamp. |

### 2.2 ComplianceRuleVersion

This system-level table holds the actual statutory values over time. There can be many versions per rule, separated by `jurisdiction_type`, `state_code`, and time.

| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Unique identifier for the version. |
| `compliance_rule_id` | `UUID` | FK -> `ComplianceRule(id)` | Link to the parent rule concept. |
| `jurisdiction_type` | `ENUM` | Not Null | `CENTRAL` or `STATE`. |
| `state_code` | `VARCHAR(10)` | Nullable | State code (e.g., `'KA'`, `'MH'`). Must be NULL if `jurisdiction_type` is `CENTRAL`. |
| `value_type` | `ENUM` | Not Null | `DECIMAL`, `BOOLEAN`, `STRING`, `JSON`. Determines which value column to read. |
| `numeric_value` | `DECIMAL(15,4)` | Nullable | The numeric value if `value_type` is `DECIMAL`. |
| `boolean_value` | `BOOLEAN` | Nullable | The boolean value if `value_type` is `BOOLEAN`. |
| `string_value` | `VARCHAR(255)` | Nullable | The string value if `value_type` is `STRING`. |
| `json_value` | `JSONB` | Nullable | Complex configurations like tax slabs or JSON payloads. |
| `effective_from` | `DATE` | Not Null | The date this rule becomes legally active. |
| `effective_to` | `DATE` | Nullable | The date this rule ceases to be active. NULL means it is currently active indefinitely. |
| `law_reference` | `VARCHAR(255)` | Not Null | Legal citation (e.g., 'Code on Wages, 2019, Sec 14'). |
| `is_active` | `BOOLEAN` | Not Null, Default TRUE | Soft-delete or draft flag. Only active rules are evaluated. |
| `created_at` | `TIMESTAMP` | Not Null | Audit timestamp. |
| `updated_at` | `TIMESTAMP` | Not Null | Audit timestamp. |

**Constraints:**
- No overlapping date ranges for the same `(compliance_rule_id, jurisdiction_type, state_code)`.

### 2.3 OrganizationComplianceOverride

This tenant-level table allows a specific organization to override a system rule if they have obtained a legal exemption or court stay.

| Column Name | Data Type | Constraints | Description |
| :--- | :--- | :--- | :--- |
| `id` | `UUID` | Primary Key | Unique identifier for the override. |
| `organization_id` | `UUID` | FK -> `Organization(id)` | The tenant this applies to. |
| `compliance_rule_id` | `UUID` | FK -> `ComplianceRule(id)` | The rule being overridden. |
| `override_value` | `JSONB` | Not Null | The custom value applied to the organization (schema matches the rule's `value_type`). |
| `effective_from` | `DATE` | Not Null | The date the exemption starts. |
| `effective_to` | `DATE` | Nullable | The date the exemption ends (if temporary). |
| `exemption_reference` | `VARCHAR(255)` | Not Null | Document reference proving the exemption (e.g., court order number). |
| `created_at` | `TIMESTAMP` | Not Null | Audit timestamp. |
| `updated_at` | `TIMESTAMP` | Not Null | Audit timestamp. |

---

## 3. Rule Resolution Logic

The core logic for fetching a compliance rule value relies on a multi-step fallback approach. We check for a tenant override, then a state rule, then a central rule. The resolution must happen within the context of an event date.

### TypeScript Implementation

Below is the definitive reference implementation for the rule resolution logic. This should be placed in the `ComplianceService` (NestJS).

```typescript
import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ComplianceEngineService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Resolves the active value for a specific compliance rule on a specific date.
   * 
   * @param ruleCode - The developer-friendly identifier (e.g., 'PF_WAGE_CEILING')
   * @param date - The event date to evaluate against (YYYY-MM-DD)
   * @param stateCode - The state where the work occurred (e.g., 'KA')
   * @param organizationId - The ID of the tenant requesting the rule
   * @returns The resolved value in its native type
   */
  async getRuleValue(
    ruleCode: string,
    date: Date,
    stateCode: string,
    organizationId: string
  ): Promise<any> {
    
    // 0. Find the abstract rule to get its ID and type
    const rule = await this.prisma.complianceRule.findUnique({
      where: { rule_code: ruleCode }
    });
    
    if (!rule) {
      throw new NotFoundException(`Compliance rule ${ruleCode} does not exist in the system.`);
    }

    // Step 1: Check OrganizationComplianceOverride active on `date`
    const override = await this.prisma.organizationComplianceOverride.findFirst({
      where: {
        organization_id: organizationId,
        compliance_rule_id: rule.id,
        effective_from: { lte: date },
        OR: [
          { effective_to: null },
          { effective_to: { gte: date } }
        ]
      },
      orderBy: { effective_from: 'desc' }
    });

    if (override) {
      return this.parseValue(override.override_value, rule.value_type);
    }

    // Step 2: Check ComplianceRuleVersion for specific `stateCode` active on `date`
    const stateVersion = await this.prisma.complianceRuleVersion.findFirst({
      where: {
        compliance_rule_id: rule.id,
        jurisdiction_type: 'STATE',
        state_code: stateCode,
        is_active: true,
        effective_from: { lte: date },
        OR: [
          { effective_to: null },
          { effective_to: { gte: date } }
        ]
      },
      orderBy: { effective_from: 'desc' }
    });

    if (stateVersion) {
      return this.extractValue(stateVersion, rule.value_type);
    }

    // Step 3: Check ComplianceRuleVersion for `jurisdiction_type = CENTRAL` active on `date`
    const centralVersion = await this.prisma.complianceRuleVersion.findFirst({
      where: {
        compliance_rule_id: rule.id,
        jurisdiction_type: 'CENTRAL',
        is_active: true,
        effective_from: { lte: date },
        OR: [
          { effective_to: null },
          { effective_to: { gte: date } }
        ]
      },
      orderBy: { effective_from: 'desc' }
    });

    if (centralVersion) {
      return this.extractValue(centralVersion, rule.value_type);
    }

    // Step 4: Throw error if no rule found
    throw new NotFoundException(
      `No active rule version found for ${ruleCode} on ${date.toISOString()} in state ${stateCode}.`
    );
  }

  private extractValue(version: any, type: string): any {
    switch(type) {
      case 'DECIMAL': return Number(version.numeric_value);
      case 'BOOLEAN': return Boolean(version.boolean_value);
      case 'STRING': return String(version.string_value);
      case 'JSON': return version.json_value;
      default: throw new Error(`Unknown value_type ${type}`);
    }
  }

  private parseValue(jsonVal: any, type: string): any {
    // Handling extraction from JSONB wrapper used in OrganizationComplianceOverride
    return jsonVal.value;
  }
}
```

---

## 4. Versioned Calculation Examples

The real power of this architecture becomes obvious when looking at upcoming transitions.

### 4.1 PF Wage Ceiling
The Employees' Provident Fund wage ceiling is set to change on 17-Sep-2026.
- **Rule Code:** `PF_WAGE_CEILING`
- **Category:** `SOCIAL_SECURITY`

**Version 1 (Historical):**
- `jurisdiction_type`: `CENTRAL`
- `value_type`: `DECIMAL`
- `numeric_value`: `15000.00`
- `effective_from`: `2014-09-01`
- `effective_to`: `2026-09-16`

**Version 2 (Upcoming):**
- `jurisdiction_type`: `CENTRAL`
- `value_type`: `DECIMAL`
- `numeric_value`: `25000.00`
- `effective_from`: `2026-09-17`
- `effective_to`: `NULL`

**Impact:** If payroll is run for the period `2026-09-01` to `2026-09-30`, the calculation engine must segment the wage check. Wages earned up to Sept 16 hit a ceiling of ₹15,000 (prorated), and wages from Sept 17 onwards hit the ₹25,000 ceiling.

### 4.2 OT Multiplier
The statutory overtime multiplier.
- **Rule Code:** `OT_MULTIPLIER`
- **Category:** `WAGE`

**Version 1:**
- `jurisdiction_type`: `CENTRAL`
- `value_type`: `DECIMAL`
- `numeric_value`: `2.0`
- `effective_from`: `1948-04-01`
- `effective_to`: `NULL`
- `law_reference`: `Minimum Wages Act, 1948 / Code on Wages, 2019`

### 4.3 Maternity Leave
- **Rule Code:** `MATERNITY_LEAVE_DAYS`
- **Category:** `LEAVE`

**Version 1:**
- `jurisdiction_type`: `CENTRAL`
- `value_type`: `DECIMAL`
- `numeric_value`: `182.0` (Represents 26 weeks)
- `effective_from`: `2017-04-01` (Maternity Benefit Amendment Act)
- `effective_to`: `NULL`

### 4.4 Adult Working Hours
Defines the maximum hours an adult can work.
- **Rule Code:** `MAX_WORKING_HOURS_ADULT`
- **Category:** `WORKING_HOURS`

**Version 1:**
- `jurisdiction_type`: `CENTRAL`
- `value_type`: `JSON`
- `json_value`: `{ "daily_cap": 9, "weekly_cap": 48, "spread_over": 12 }`
- `effective_from`: `1948-04-01`
- `effective_to`: `NULL`

---

## 5. Integration Points

The Compliance Engine acts as a central nervous system for other modules. It is rarely called directly by the frontend, but is instead heavily utilized internally.

1. **Payroll Engine:**
   - Queries `WAGE` and `SOCIAL_SECURITY` rules during the payroll calculation cycle.
   - Passes the `period_end` date (or individual day dates, for daily-wage workers) to resolve exact deduction slabs and wage floors.
2. **Overtime Engine:**
   - Queries `OT` rules to enforce the statutory floor. If an organization configures their OT multiplier to `1.5`, the system blocks the configuration or flags it if the statutory floor is `2.0`. (Company policy can be >= statutory, but never < statutory).
3. **Shift Engine:**
   - Queries `WORKING_HOURS` rules. When a project manager creates a shift template (e.g., 8:00 AM to 8:00 PM), the system queries the `MAX_WORKING_HOURS_ADULT` rule (and `spread_over` rules). If a shift exceeds 9 working hours or 12 hours spread-over, it throws a validation error.
4. **Leave Engine:**
   - Queries `LEAVE` rules. Ensures that statutory leave types like Earned Leave accrue at the state-mandated rate (e.g., 1 day per 20 days worked in Maharashtra).
5. **Geofence / Face Verification Modules:**
   - Queries `DATA_PRIVACY` rules (DPDP) to determine if explicit consent must be re-captured before taking a GPS ping or comparing a facial biometric hash.

---

## 6. Central vs State Overrides

Most labour legislation in India is on the Concurrent List, meaning both the Central and State governments can pass laws. Where states have specific laws, they override or add to central laws.

### Professional Tax (PT)
Professional Tax is strictly a state-level subject. There is no central PT law.

- **Rule Code:** `PT_SLAB`
- **Category:** `TAX`

Because it only exists at the state level, there will never be a `CENTRAL` version of this rule.
**Version for Maharashtra (MH):**
- `jurisdiction_type`: `STATE`
- `state_code`: `MH`
- `value_type`: `JSON`
- `json_value`: 
  ```json
  [
    {"min": 0, "max": 7499, "tax_amount": 0},
    {"min": 7500, "max": 10000, "tax_amount": 175},
    {"min": 10001, "max": 9999999, "tax_amount": 200, "february_tax": 300}
  ]
  ```
If the Compliance Engine is queried for `PT_SLAB` in a state that does not levy PT (e.g., Delhi), the query will naturally fail to find a `STATE` rule, and fail to find a `CENTRAL` rule, returning a handled "Rule Not Found / Not Applicable" outcome.

---

## 7. System vs Tenant Rules

A critical distinction in this SaaS architecture:

- **System Rules:** `ComplianceRule` and `ComplianceRuleVersion` tables lack an `organization_id` column. They are global. They are maintained by **Platform Administrators** (us), not by individual MSME tenants.
- **Tenant Benefit:** Because system rules are centrally managed, all MSMEs automatically benefit from compliance updates (e.g., when the minimum wage changes in Karnataka, the platform admin updates it once, and all tenants in Karnataka are instantly compliant).
- **Tenant Overrides:** Individual MSMEs are NOT allowed to edit `ComplianceRuleVersion`. They can only create an `OrganizationComplianceOverride` if they have a verifiable, legal exemption (like a startup exemption from certain labour inspections).

---

## 8. Admin Workflow for Law Changes

When a government announces a new rule or rate change, the platform undergoes a structured update process without requiring a code deployment.

**Scenario:** Karnataka announces a new Minimum Wage effective next month.
1. **Announcement:** The Platform Compliance team monitors state gazettes.
2. **Data Entry:** A Platform Admin logs into the super-admin dashboard and creates a new `ComplianceRuleVersion` for `KA_MINIMUM_WAGE_UNSKILLED`.
3. **Effective Date Setup:** They set `effective_from` to the 1st of next month.
4. **Current Operations Unaffected:** All current-month payrolls continue to use the existing active rule.
5. **Automatic Cutover:** When the 1st of next month arrives, the `getRuleValue()` function automatically resolves the new version for any event date >= the 1st.
6. **No Code Deployment:** Because this is entirely data-driven, engineering is not involved in regular rate updates.

---

## 9. Data Privacy (DPDP) Rules

The Digital Personal Data Protection (DPDP) Act imposes strict rules on how we handle GPS and biometric data. These are modeled as rules just like wages.

- **Rule Code:** `DPDP_RETENTION_LIMITS`
- **Category:** `DATA_PRIVACY`

**Version 1 (Stage 3 Implementation - May 14, 2027):**
- `jurisdiction_type`: `CENTRAL`
- `value_type`: `JSON`
- `effective_from`: `2027-05-14`
- `json_value`:
  ```json
  {
    "biometric_days_after_exit": 30,
    "financial_days_after_exit": 2920,
    "geolocation_days_after_shift": 90
  }
  ```
The background cron job that purges old data will query this rule to determine the retention threshold dynamically based on the current date.

---

## 10. API Endpoints

### 10.1 Platform Admin Endpoints
*(Accessible only by super-admins)*

- `POST /api/v1/system/compliance/rules` - Create a new rule definition.
- `GET /api/v1/system/compliance/rules` - List all rules.
- `POST /api/v1/system/compliance/versions` - Add a new version (rate change) for an existing rule.
- `PUT /api/v1/system/compliance/versions/:id` - Edit a draft version before it goes live.

### 10.2 Tenant Admin Endpoints
*(Accessible by tenant HR/Admins)*

- `GET /api/v1/compliance/active-rules`
  - **Query Params:** `date=2026-09-21`, `state=KA`
  - **Response:** Returns the computed set of active rules for that tenant on that date, useful for displaying current rates in the UI.
- `POST /api/v1/compliance/overrides`
  - **Body:** `{ "rule_id": "uuid", "override_value": { "value": 1.5 }, "effective_from": "YYYY-MM-DD", "reference": "Doc-123" }`
  - Allows the tenant to record a legal exemption.

---

## 11. Caching Strategy

Compliance rules are highly read-heavy. Every single attendance punch, shift creation, and payroll calculation depends on these rules.

1. **Redis Implementation:**
   - Active rules are cached in Redis.
   - **Cache Key:** `compliance:rule:{ruleCode}:state:{stateCode}`
   - **Cache Value:** A sorted list (by date) of all known versions for that jurisdiction combo.
2. **In-Memory Evaluation:**
   - The database lookup `WHERE effective_from <= date` is replaced by an application-memory filter.
   - The application fetches the cached list of versions from Redis and iterates through them to find the applicable version for the given `eventDate`.
3. **Cache Invalidation:**
   - When a Platform Admin creates a new `ComplianceRuleVersion`, the backend fires a cache invalidation event for the affected `ruleCode` + `stateCode` combination.
   - Because changes happen infrequently (usually bi-annually), the cache hit rate will remain consistently > 99%.

---

## 12. Security and RBAC Implications

As defined in `29_RBAC.md`, interacting with the compliance engine has strict permissions:
- **`SUPER_ADMIN`**: Can modify `ComplianceRule` and `ComplianceRuleVersion`.
- **`TENANT_ADMIN`**: Can view resolved rules and create `OrganizationComplianceOverride`.
- **`PROJECT_MANAGER` / `SITE_SUPERVISOR`**: Can only indirectly invoke rules (e.g., getting an error when trying to schedule a 14-hour shift).

All endpoints must be protected by the central RBAC middleware, ensuring no tenant can inadvertently alter the global compliance thresholds.
