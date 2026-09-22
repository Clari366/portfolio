# 15. Accessibility (A11y)
# Construction Workforce HRM

## 1. Web Accessibility Guidelines
Compliance with WCAG 2.1 AA is required to ensure the platform is usable by administrators using assistive technologies.

### 1.1 Keyboard Navigation
*   All interactive elements (buttons, links, form fields, table headers for sorting) must be reachable via the `Tab` key.
*   Focus rings must be clearly visible. We use Tailwind's `focus-visible:ring-2 focus-visible:ring-offset-2` globally on all inputs and buttons.
*   Complex components like the Roster Grid must support arrow-key navigation.

### 1.2 Screen Reader Support
*   **ARIA Labels:** Icon-only buttons (like a trash can icon for "Delete") must have `aria-label="Delete item"`.
*   **Roles:** UI elements like Modals, Dialogs, and Tooltips must use correct ARIA roles. (Handled natively by `shadcn/ui` and Radix UI primitives).
*   **Live Regions:** Dynamic updates, such as toast notifications or form validation errors, must use `aria-live="polite"` or `aria-live="assertive"`.

## 2. Mobile Accessibility Guidelines (Construction Context)
The mobile app presents unique accessibility challenges due to the physical environment (sunlight, dirt, gloves).

### 2.1 High Contrast & Outdoor Visibility
*   Construction workers use the app outdoors. Contrast ratios for critical text (like Check-in status) must exceed the standard 4.5:1, targeting 7:1 (WCAG AAA) where possible.
*   Dark mode should be supported, but a specific "High Contrast Light Mode" is recommended for direct sunlight.

### 2.2 Motor Control & Touch Targets
*   Users may be wearing gloves or have dirty screens.
*   **Minimum Touch Target:** 48x48 dp (density-independent pixels) for all interactive elements.
*   The primary "Check In" button should be massive (e.g., 200x200 dp) and centrally located.

### 2.3 Literacy & Localization
*   Many end-users (Workers) may have low literacy.
*   **Iconography:** Every critical action must be paired with a universally understood icon.
*   **Color Coding:** Consistent use of Red/Green/Amber to convey status without reading.
*   **Internationalization (i18n):** The mobile app must support multiple Indian regional languages (Hindi, Tamil, Telugu, Marathi, etc.) alongside English. Language toggles should be immediately accessible on the login screen.
