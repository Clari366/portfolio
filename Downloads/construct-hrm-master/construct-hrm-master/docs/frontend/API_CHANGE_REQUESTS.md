# API Change Requests
# Construction Workforce HRM

This document tracks requests from the Frontend Architecture team to the Backend Architecture team. These requests identify gaps between the required UI/UX and the currently documented backend contracts.

## 1. Bulk Offline Sync Endpoint
*   **ID:** `REQ-API-001`
*   **Screen/Flow:** Mobile App - Background Sync Task
*   **Problem:** The mobile app stores check-ins offline in a SQLite database when there is no network. When the network returns, it needs to sync potentially dozens of events at once. Calling `POST /attendance/check-in` 50 times in a loop is inefficient and prone to race conditions or partial failures.
*   **Current API:** Only single-event endpoints exist (`/attendance/check-in`, `/attendance/check-out`).
*   **Required API:** 
    *   `POST /attendance/bulk-sync`
    *   Payload: `Array<{ eventType, timestamp, lat, lng, facePayload, localId }>`
    *   Response: Needs to return an array of `localId`s that succeeded and failed so the mobile app can clear the local queue accurately.
*   **Priority:** HIGH (Blocks offline-first reliability).

## 2. Geofence Radius Delivery
*   **ID:** `REQ-API-002`
*   **Screen/Flow:** Mobile App - Location Verification
*   **Problem:** To validate location instantly without a network round-trip, the mobile app needs to know the exact coordinates and radius of the Site the worker is assigned to when they log in.
*   **Current API:** `GET /employees/me/assignments` returns the site ID, but it's unclear if it includes the full Geofence definition (Lat, Lng, Radius in meters).
*   **Required Change:** Ensure the `/employees/me/assignments` payload includes a `site.geofence` object containing the center point and radius.
*   **Priority:** HIGH (Blocks instant offline location validation).

## 3. Roster Matrix Optimization
*   **ID:** `REQ-API-003`
*   **Screen/Flow:** Web App - `/roster`
*   **Problem:** A site with 500 workers across a 30-day month generates 15,000 shift blocks. Fetching these as individual JSON objects (`{ workerId, date, shiftId }`) might result in massive payloads.
*   **Current API:** Unknown exact payload structure for `GET /rosters`.
*   **Required Change:** Recommend a compacted matrix format for the bulk fetch, or ensure pagination works cleanly across both the X (dates) and Y (workers) axes.
*   **Priority:** MEDIUM (Performance optimization).
