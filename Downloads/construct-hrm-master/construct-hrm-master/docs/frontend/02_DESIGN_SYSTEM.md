# 02. Design System
# Construction Workforce HRM

## 1. Principles
The design system for the Construction HRM is built on utility and clarity. 
*   **Web (Admin/HR):** Information-dense, structured, data-first.
*   **Mobile (Worker/Supervisor):** High contrast, large touch targets, minimal text, icon-heavy.

## 2. Tailwind Configuration (Web & Mobile)
We use a unified Tailwind theme across Next.js and React Native (via NativeWind).

### Color Palette
*   **Primary (Brand):** Deep Blue (`#0f172a` - slate-900) - Conveys trust and enterprise reliability.
*   **Secondary:** Construction Orange (`#f97316` - orange-500) - Used for primary actions and highlights.
*   **Status Colors:**
    *   Success/Present: Green (`#22c55e` - green-500)
    *   Warning/Late: Yellow/Amber (`#eab308` - yellow-500)
    *   Danger/Absent: Red (`#ef4444` - red-500)
    *   Info/Leave: Blue (`#3b82f6` - blue-500)
*   **Surface:** White (`#ffffff`), Light Gray (`#f8fafc` - slate-50)
*   **Text:** Dark Slate (`#0f172a` - slate-900), Muted Slate (`#64748b` - slate-500)

### Typography
*   **Font Family:** Inter (Web), System Default (Mobile).
*   **Hierarchy:** Standard tailwind utility scale (`text-sm`, `text-base`, `text-lg`, `text-2xl`, `text-4xl`).

## 3. shadcn/ui Customizations
We use `shadcn/ui` as the baseline for the web application, heavily customized for our domain.

*   **Buttons:** Standardized `h-10` for web, but customized to `h-14` (56px) on mobile for better touchability.
*   **Tables:** Striped rows enabled by default for readability in large rosters. Sticky headers are mandatory for all data grids.
*   **Badges:** Extensive use of customized badges for statuses (e.g., `<Badge variant="success">Present</Badge>`).
*   **Cards:** Used extensively to wrap modular data (e.g., an Employee's basic info vs. their PF/ESI details).

## 4. Mobile Specific Components
Given the React Native environment, specific native components augment the design system:
*   **Floating Action Button (FAB):** Used for primary actions on supervisor lists (e.g., 'Add Worker').
*   **Bottom Sheet Modals:** Used instead of center-screen dialogs for mobile forms (e.g., 'Filter Attendance', 'Request Leave') to keep actions close to the user's thumb.
*   **Swipeable Rows:** Used in the Supervisor Roster view to quickly mark workers as Present/Absent without opening a new screen.
