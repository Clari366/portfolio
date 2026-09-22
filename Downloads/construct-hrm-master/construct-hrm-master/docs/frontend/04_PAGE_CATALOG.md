# 04. Page Catalog (Web)
# Construction Workforce HRM

This document maps all web routes (Next.js App Router paths) to their primary function and backend dependencies.

## 1. Authentication & Onboarding
| Route | Description | Backend Dependencies |
|-------|-------------|----------------------|
| `/auth/login` | Email/Phone + Password or OTP login. | `POST /auth/login` |
| `/auth/forgot-password` | Password reset flow. | `POST /auth/forgot-password` |
| `/onboarding` | 14-step company setup wizard for new tenants. | `POST /organizations`, `POST /projects`... |

## 2. Dashboards
| Route | Description | Backend Dependencies |
|-------|-------------|----------------------|
| `/dashboard` | Role-specific landing page. | Various analytics endpoints |

## 3. Workforce Management
| Route | Description | Backend Dependencies |
|-------|-------------|----------------------|
| `/employees` | Paginated data table of all workers. | `GET /employees` |
| `/employees/new` | Multi-step form to onboard a worker (KYC, Bank). | `POST /employees` |
| `/employees/[id]` | Employee 360 view (Profile, Docs, History). | `GET /employees/:id` |
| `/contractors` | List of labor contractors and their crews. | `GET /contractors` |
| `/assignments` | View and create Work Assignments. | `GET /work-assignments` |

## 4. Projects & Sites
| Route | Description | Backend Dependencies |
|-------|-------------|----------------------|
| `/projects` | List of company projects. | `GET /projects` |
| `/projects/[id]` | Project detail, associated sites and zones. | `GET /projects/:id` |
| `/sites/[id]/map` | Map view for drawing/editing Site Geofences. | `PUT /sites/:id/geofence` |

## 5. Attendance & Time
| Route | Description | Backend Dependencies |
|-------|-------------|----------------------|
| `/attendance/today` | Live view of who is currently on site. | `GET /attendance/today` |
| `/attendance/history` | Historical filterable view for dispute resolution. | `GET /attendance/history` |
| `/roster` | Interactive grid to assign shifts to workers. | `GET /rosters`, `PUT /rosters/bulk` |
| `/leave` | Approvals queue for leave requests. | `GET /leave/requests` |

## 6. Payroll & Compliance
| Route | Description | Backend Dependencies |
|-------|-------------|----------------------|
| `/payroll/runs` | List of monthly/weekly payroll calculation runs. | `GET /payroll-runs` |
| `/payroll/runs/[id]` | Detail view of a run (Calculate -> Review -> Lock). | `GET /payroll-runs/:id/entries` |
| `/compliance/reports` | Generated PF, ESI, and PT statutory reports. | `GET /reports/compliance` |
