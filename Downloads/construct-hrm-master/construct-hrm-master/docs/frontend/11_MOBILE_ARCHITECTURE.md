# 11. Mobile Architecture
# Construction Workforce HRM

## 1. Overview
The mobile app is primarily designed for the **Worker** (simple check-in, leave, payslips) and the **Site Supervisor** (team roster, quick approvals, operational oversight). It must perform reliably on budget Android devices and in low-connectivity environments typical of construction sites.

## 2. Core Technology Stack
| Component | Choice | Rationale |
|-----------|--------|-----------|
| **Framework** | Expo (React Native) | Managed workflow provides fast iteration, OTA (Over-The-Air) updates, and handles native module complexity. |
| **Language** | TypeScript | Type safety, shared interfaces with Web/Backend. |
| **Navigation** | React Navigation | Standard, performant routing (Native Stack + Bottom Tabs). |
| **State Management** | Zustand (Local) + TanStack Query (Server) | Same pattern as the web app for consistency. |
| **Offline Storage** | SQLite (expo-sqlite) | Robust persistence for offline attendance queues and sync states. |
| **UI Framework** | NativeWind (Tailwind for RN) | Allows reuse of utility-class styling paradigms from the web app. |
| **Maps & Location** | expo-location, react-native-maps | GPS coordinates, geofence radius calculations. |
| **Camera/Face** | expo-camera + Custom Native Module | High-performance frame capture for 1:1 face verification and liveness. |

## 3. Directory Structure
```text
apps/mobile/src/
├── app/                          # Expo Router (if using file-based routing) or standard App.tsx
├── navigation/                   # React Navigation navigators (WorkerTab, SupervisorTab)
├── screens/
│   ├── auth/                     # Login, OTP verification
│   ├── worker/                   # Worker-specific screens (Home, Attendance, Profile)
│   └── supervisor/               # Supervisor screens (Team, Approvals, Roster)
├── components/
│   ├── ui/                       # Reusable buttons, inputs, cards
│   ├── attendance/               # Timer, FaceCapture, GPSStatus
│   └── shared/                   # Shared components
├── services/
│   ├── api/                      # Axios instances, generated endpoints
│   ├── location/                 # Geofence math, location tracking
│   ├── face/                     # Biometric verification bridge
│   ├── offline/                  # Sync queue manager (SQLite)
│   └── notifications/            # Push notification handler
├── store/                        # Zustand stores
├── hooks/                        # Custom hooks
├── utils/                        # Formatting, date logic
└── types/                        # TypeScript types
```

## 4. Offline-First Architecture
Given construction site conditions, the core attendance loop must support offline degradation.

1.  **Local SQLite Queue:** Every action (Check-in, Lunch, Break) creates a record in an `AttendanceQueue` table.
2.  **Status Flags:** Records have states: `PENDING_SYNC`, `SYNCED`, `SYNC_FAILED`.
3.  **Background Sync:** An `expo-background-fetch` task periodically attempts to flush the queue when network is restored.
4.  **UI Feedback:** The worker's home screen always displays the sync status (e.g., "1 item waiting to sync" or a green checkmark).

**Critical Rule:** The mobile client captures the *event* (timestamp, GPS coords, face payload). It NEVER calculates "worked hours" or "late minutes". The backend processes the queued events chronologically.

## 5. Hardware Integration
*   **GPS:** Requires foreground location permissions. Accuracy is strictly validated. If accuracy is > 50 meters, the app warns the user before proceeding to avoid false "outside geofence" errors.
*   **Camera:** Used for Face Enrollment and Face Verification. Images are captured, compressed, and either processed via a lightweight on-device ML model for immediate liveness, or sent as payloads to the server for 1:1 verification depending on the final biometric vendor.

## 6. Performance Considerations
*   **Budget Android Focus:** Avoid heavy animations. Keep the component tree shallow.
*   **Bundle Size:** Only import necessary date-fns and lodash modules.
*   **Image Optimization:** Compress all captured images before storing them in SQLite or sending them over the network to save bandwidth and storage.
