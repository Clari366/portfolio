# 12. Geofence Engine Specification

## 1. Architecture Overview

In a construction environment, the accuracy and reliability of location data are paramount to ensure workers are genuinely present at the designated project site. The Geofence Engine is responsible for validating the location of a worker against authorized geographical boundaries.

### Server-Authoritative Design
The fundamental architectural principle for the Geofence Engine is that **the backend is exclusively authoritative**. 
- **Coordinates & Radius**: The backend owns the actual latitude, longitude, and radius meters for all site locations.
- **Active Periods & Policy**: The server determines if a geofence is currently active and applies the appropriate attendance policy.
- **Client Responsibilities**: The mobile application (or kiosk) is strictly responsible for capturing raw device sensor data (latitude, longitude, and GPS accuracy) and transmitting it to the server.
- **Zero Trust Client**: The server **never** trusts a client-submitted or client-calculated distance. Any payload containing `distanceToSite`, `isInsideGeofence`, or similar computed values must be ignored. The client merely submits raw claims; the server adjudicates truth.

By enforcing server-side validation, we mitigate common attacks such as modified APKs that hardcode an "inside geofence" boolean flag or tamper with distance calculations.

## 2. Data Model

The geofence engine relies on two primary entities to ensure that boundaries are effective-dated and historically immutable. This aligns with the core architectural rules defined in the Domain Model (`06_DOMAIN_MODEL.md`).

### 2.1 `site_locations`

This table defines the geographical boundaries associated with a project site. A single `project_site` can have multiple `site_locations` (e.g., the primary construction site, a secondary yard, and a temporary site office).

```sql
CREATE TABLE site_locations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id),
    project_site_id UUID NOT NULL REFERENCES project_sites(id),
    name VARCHAR(255) NOT NULL,
    latitude DECIMAL(10,7) NOT NULL,
    longitude DECIMAL(10,7) NOT NULL,
    radius_meters INTEGER NOT NULL DEFAULT 100,
    location_type VARCHAR(50) NOT NULL, -- Enum: PRIMARY, SECONDARY, MATERIAL_YARD, OFFICE, GATE
    attendance_policy_id UUID REFERENCES attendance_policies(id),
    active_from DATE NOT NULL,
    active_to DATE,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_site_locations_org_site ON site_locations(organization_id, project_site_id) WHERE is_active = true;
```

### 2.2 `site_location_policy_snapshots`

To satisfy the architectural rule of historical immutability, any time a `site_location`'s geofence boundaries or policies are updated, a new snapshot is created. Historical attendance events link to the snapshot, ensuring that retroactive changes do not invalidate past attendance.

```sql
CREATE TABLE site_location_policy_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    site_location_id UUID NOT NULL REFERENCES site_locations(id),
    policy_json JSONB NOT NULL,
    gps_required BOOLEAN NOT NULL DEFAULT true,
    face_required BOOLEAN NOT NULL DEFAULT true,
    liveness_required BOOLEAN NOT NULL DEFAULT true,
    gps_accuracy_threshold_meters INTEGER NOT NULL DEFAULT 50,
    geofence_radius_meters INTEGER NOT NULL, -- Snapshot of radius
    effective_from TIMESTAMPTZ NOT NULL,
    effective_to TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Ensure temporal contiguity
CREATE INDEX idx_snapshot_lookup ON site_location_policy_snapshots(site_location_id, effective_from, effective_to);
```

## 3. GeofenceService Interface

The core service is encapsulated in the `GeofenceService`. This service handles the injection of location context and produces deterministic, auditable results.

```typescript
export interface GeofenceResult {
  /**
   * True if the computed distance is within the location's radius (inclusive of accuracy buffers if applicable).
   */
  isInside: boolean;
  
  /**
   * The calculated Haversine distance in meters from the worker to the location center.
   */
  distanceMeters: number;
  
  /**
   * The ID of the site location matched (useful for sites with multiple locations).
   */
  siteLocationId: string;
  
  /**
   * Human-readable name of the matched location.
   */
  siteLocationName: string;
  
  /**
   * The authorized radius of the geofence at the time of calculation.
   */
  radiusMeters: number;
  
  /**
   * The raw GPS accuracy provided by the device sensor.
   */
  accuracyMeters: number;
  
  /**
   * True if the GPS accuracy is within the configured threshold for the site.
   */
  isAccuracyAcceptable: boolean;
}

export interface GeofenceService {
  /**
   * Validates a worker's coordinates against a specific known site location.
   * Useful when checking against a specific gate or designated zone.
   */
  validateLocation(input: {
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    siteLocationId: string;
    organizationId: string;
  }): Promise<GeofenceResult>;
  
  /**
   * Discovers the nearest authorized location based on the worker's current assignment.
   * Checks all active locations linked to the assignment's project site.
   */
  findNearestAuthorizedLocation(input: {
    latitude: number;
    longitude: number;
    accuracyMeters: number;
    workAssignmentId: string;
    organizationId: string;
  }): Promise<GeofenceResult | null>;
}
```

## 4. Haversine Distance Calculation

We use the Haversine formula to compute the great-circle distance between two points on a sphere given their longitudes and latitudes. The Earth's radius is approximated at 6,371,000 meters. This calculation is deterministic and purely mathematical, requiring no external API calls (e.g., Google Maps API).

### TypeScript Implementation

```typescript
/**
 * Calculates the great-circle distance between two points on the Earth surface.
 * 
 * @param lat1 Latitude of point 1 in decimal degrees
 * @param lon1 Longitude of point 1 in decimal degrees
 * @param lat2 Latitude of point 2 in decimal degrees
 * @param lon2 Longitude of point 2 in decimal degrees
 * @returns The distance in meters
 */
export function calculateHaversineDistance(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const EARTH_RADIUS_METERS = 6371000;

  // Convert decimal degrees to radians
  const toRadians = (degrees: number) => (degrees * Math.PI) / 180;

  const rLat1 = toRadians(lat1);
  const rLat2 = toRadians(lat2);
  const deltaLat = toRadians(lat2 - lat1);
  const deltaLon = toRadians(lon2 - lon1);

  // Haversine formula
  const a = Math.sin(deltaLat / 2) * Math.sin(deltaLat / 2) +
            Math.cos(rLat1) * Math.cos(rLat2) *
            Math.sin(deltaLon / 2) * Math.sin(deltaLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return EARTH_RADIUS_METERS * c;
}
```

## 5. Validation Pipeline

The evaluation of a GPS payload follows a strict, multi-step pipeline ensuring both physical boundary enforcement and data quality checks (accuracy limits).

```mermaid
flowchart TD
    START([Receive Event Request]) --> S1
    
    S1[Step 1: Extract lat, lng, accuracy from payload] --> S2
    
    S2{Step 2: Basic Validation}
    S2 -- Invalid Range --> ERR1[Throw GEO_INVALID_COORDINATES]
    S2 -- Valid Range --> S3
    
    S3[Step 3: Resolve authorized site locations\nvia Work Assignment] --> S4
    
    S4{Authorized Locations Found?}
    S4 -- No --> ERR2[Throw GEO_NO_AUTHORIZED_LOCATION]
    S4 -- Yes --> S5
    
    S5[Step 4: Calculate Haversine distance\nto all authorized locations] --> S6
    
    S6[Step 5: Select location with\nminimum distance] --> S7
    
    S7{Step 6: Distance <= Radius?}
    S7 -- Yes (Inside) --> S8
    S7 -- No (Outside) --> S8
    
    S8{Step 7: Accuracy <= Threshold?}
    S8 -- Yes (Acceptable) --> FINISH([Return GeofenceResult])
    S8 -- No (Unacceptable) --> FINISH
```

### Pipeline Details
- **Step 2**: Ensure `latitude` is between -90 and 90, `longitude` is between -180 and 180, and `accuracy` is a positive number.
- **Step 6**: The physical distance check compares the calculated Haversine distance against the `radius_meters` of the selected location snapshot.
- **Step 7**: The accuracy check determines whether the GPS signal was strong enough to trust. Note that high accuracy numbers (e.g., 2000m) mean *low* precision (a large circle of uncertainty).

## 6. Multi-Location Support

A construction project often spans vast areas or disjointed plots. A single `ProjectSite` (e.g., "Metro Line A") may not be definable by a single circle. Therefore, the system supports multiple `SiteLocation` records per site.
- **Types of locations**: `PRIMARY` (main site), `MATERIAL_YARD` (storage area off-site), `OFFICE` (regional site office).
- **Resolution**: When `findNearestAuthorizedLocation` is invoked, the engine retrieves all active locations for the project site. It computes the distance to all of them and selects the one with the smallest distance. The validation then applies the specific radius and rules of that closest location.
- **Authorization**: A worker's `WorkAssignment` inherently grants them permission to be present at any location legally belonging to their assigned site.

## 7. Versioned Location Policies

Construction sites evolve. A foundation phase may have a 50m radius, but as the site expands, the geofence may be widened to 200m. 
- **The Rule of Immutability**: If a radius is expanded on Wednesday, an attendance event on Monday that was deemed "OUTSIDE" (distance 100m vs 50m radius) must remain "OUTSIDE". The system must not retroactively alter historical facts.
- **Implementation**: The `SiteLocationPolicySnapshot` acts as a historical ledger. When an event is recorded, the engine looks up the snapshot where `effective_from <= event.timestamp` and `(effective_to IS NULL OR effective_to > event.timestamp)`.
- **References**: The `attendance_events` table stores a reference to the `snapshot_id`, guaranteeing that future reports run against historical data remain perfectly consistent.

## 8. GPS Accuracy Handling

Raw GPS data can be notoriously inaccurate, especially in deep basements, amidst high-rises, or during poor weather. A device might report a location inside the geofence but with an accuracy of 500 meters, meaning the worker could be half a kilometer away.

The system uses `gps_accuracy_threshold_meters` (default 50m) to manage this:

1. **Inside & Acceptable**: `accuracy <= threshold` AND `distance <= radius`. Result: `INSIDE`. Attendance marked successful.
2. **Outside & Acceptable**: `accuracy <= threshold` AND `distance > radius`. Result: `OUTSIDE`. The worker is genuinely not at the site. This triggers a `LOCATION_MISMATCH` exception.
3. **Unacceptable (Low Accuracy)**: `accuracy > threshold`. Even if the computed distance puts them inside the circle, the data is too poor to trust. Result: `UNKNOWN`. This triggers a `GPS_LOW_ACCURACY` exception.

### Accuracy Buffer
To reduce false negatives at the boundary line, a tolerance buffer may be implemented: `Effective Radius = radius_meters + min(accuracy, max_buffer_allowance)`. However, the pure form relies strictly on the threshold logic above.

## 9. Edge Cases

The Geofence Engine must robustly handle edge cases inherent in field operations:

1. **GPS Not Available (Hardware/Permission issue)**: 
   If a device completely fails to provide coordinates, the client payload sends nulls or a specific error code. If the site policy permits "Offline Sync" or "Supervisor Override", the attendance event is accepted but instantly flagged with a `MISSING_LOCATION` exception, requiring manual permission workflow resolution.
   
2. **Worker at the Exact Boundary**: 
   GPS drift can cause a worker standing still at the gate to bounce in and out of a 100m radius. The engine should evaluate borderline cases using the device's accuracy radius intersecting with the geofence radius.

3. **Multiple Active Assignments on Same Day**: 
   If a worker is assigned to Site A in the morning and Site B in the afternoon, `findNearestAuthorizedLocation` must prioritize the assignment whose shift schedule overlaps with the current time, or query both sites and select the absolute closest.

4. **Location Deactivated Mid-Shift**: 
   If an administrator sets `is_active = false` on a location while a worker is currently checked in, the check-out event later that day will evaluate against the current active locations. If the location is gone, it throws an exception. `site_locations.active_to` is preferred over abrupt `is_active` toggling to allow graceful end-of-day expiration.

## 10. Geofence for Breaks

Sites have different policies regarding meal and rest breaks.
- **Confined Sites**: Workers must remain within the geofence. `BREAK_START` and `BREAK_END` events require the same strict GPS validation as `CHECK_IN`. Leaving the site during a break triggers a `BREAK_OVERRUN` or `UNAUTHORIZED_EXIT` exception.
- **Open Sites**: Workers are allowed to travel to nearby external canteens. The site policy configuration disables GPS validation for break events. The system records the location for audit purposes but does not generate exceptions if the distance exceeds the radius during the break session.

## 11. Security

1. **Server Calculations**: As stated in the Architecture Overview, all distances are strictly calculated via the server-side Haversine function.
2. **Mock Location Detection**: While mobile OSs flag "mock locations," the server adds a secondary heuristic layer. If successive events (e.g., check-out then check-in 1 minute later) show a distance of 100km, this implies impossible speed (GPS spoofing).
3. **Altitude and Speed Anomalies**: Future iterations will analyze altitude and speed vectors. A stationary worker should not have a speed of 60km/h when clocking in. 
4. **Audit Trail**: The complete `GeofenceResult` (including the exact snapshot ID, raw coords, and calculated distance) is persisted inside the `attendance_events` JSON payload. This allows investigators to recalculate and verify the system's decision at any time.

## 12. Performance

Given the high volume of attendance events during shift start times, the engine is optimized for throughput.

- **Calculation Complexity**: The Haversine formula is purely mathematical and executes in $O(1)$ time. For a site with 5 locations, it performs 5 rapid float calculations, which is negligible CPU overhead.
- **Caching**: The active `SiteLocation` records and their latest `SiteLocationPolicySnapshot` are heavily read and rarely updated. These are cached in Redis.
  - **Cache Key**: `org:{orgId}:site:{siteId}:locations`
  - **Invalidation**: Any mutation (POST/PUT/DELETE) to a location clears the cache for that site.
- **Database Indexing**: The query to fetch active locations hits a targeted index on `(organization_id, project_site_id)` with a partial index `WHERE is_active = true`, ensuring instant retrieval if the cache is missed.

## 13. API Endpoints

The management of geofences is exposed via the following REST APIs:

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/locations` | Create a new site location. Automatically generates the first policy snapshot. |
| `GET` | `/api/v1/locations?site_id=UUID` | List all active locations for a given project site. |
| `PUT` | `/api/v1/locations/:id` | Update coordinates, radius, or policy. Creates a new policy snapshot. |
| `DELETE` | `/api/v1/locations/:id` | Soft delete a location (sets `is_active = false` and `active_to = NOW()`). |
| `GET` | `/api/v1/locations/:id/policy-history` | View the timeline of policy snapshots for audit purposes. |

*(Note: Validation happens internally during the `POST /api/v1/attendance/events` endpoint, not via a standalone public geofence validation endpoint).*

## 14. Error Codes

When exceptions occur during the validation pipeline, the following standardized error codes are utilized:

- `GEO_OUTSIDE_GEOFENCE`: The worker's computed distance is definitively outside the authorized radius.
- `GEO_LOW_ACCURACY`: The device GPS accuracy exceeds the site's acceptable threshold. The location cannot be trusted.
- `GEO_INVALID_COORDINATES`: The supplied latitude or longitude values are mathematically invalid (e.g., lat > 90).
- `GEO_NO_AUTHORIZED_LOCATION`: The worker has no active assignments that map to any active site locations.
- `GEO_LOCATION_INACTIVE`: The referenced site location has been deactivated or expired.
- `GEO_SPOOFING_DETECTED`: Impossible movement vectors or zero-altitude mock locations were detected.
