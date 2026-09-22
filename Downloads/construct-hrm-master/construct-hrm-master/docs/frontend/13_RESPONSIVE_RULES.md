# 13. Responsive Rules
# Construction Workforce HRM

## 1. Approach: Desktop-First for Web
Unlike standard consumer apps, the B2B administrative web application (used by HR, Finance, and Owners) is primarily accessed via desktop monitors in site offices or corporate headquarters. Therefore, we design **Desktop-First** for the web portal.

*   **Primary Target:** 1080p Desktop (1920x1080) and 13-inch Laptops (1440x900).
*   **Secondary Target:** Tablets (iPad landscape) for on-site managers.
*   **Fallback:** Mobile Web (Graceful degradation for HR checking something urgently on their phone).

## 2. Layout Breakpoints (Tailwind)
*   `sm`: 640px (Mobile Web Fallback)
*   `md`: 768px (Tablets portrait)
*   `lg`: 1024px (Tablets landscape / Small laptops)
*   `xl`: 1280px (Standard desktops)
*   `2xl`: 1536px (Large monitors)

## 3. Data-Dense UI Adaptations
The biggest challenge is handling massive data tables (e.g., 50 columns of employee compliance data) on smaller screens.

### 3.1 Table Handling
*   **Large Screens (`xl`, `2xl`):** Full TanStack Data Table. Columns are sized to fit.
*   **Medium Screens (`lg`):** Table remains, but lower-priority columns (e.g., "Middle Name", "Secondary Phone") are hidden via Tailwind classes (`hidden xl:table-cell`).
*   **Small Screens (`sm`, `md`):** Tables completely transform into a **Card List View**. 

### Table-to-Card Transformation Pattern
```tsx
// On desktop:
<table className="hidden md:table">
  {/* Standard table structure */}
</table>

// On mobile:
<div className="flex flex-col gap-4 md:hidden">
  {data.map(item => (
    <Card key={item.id}>
      <CardHeader>{item.name}</CardHeader>
      <CardContent>
         <div><label>Role:</label> {item.role}</div>
         <div><label>Status:</label> {item.status}</div>
      </CardContent>
    </Card>
  ))}
</div>
```

## 4. Navigation Adaptation
*   **Desktop (`lg` and up):** Persistent left sidebar (240px wide).
*   **Tablet (`md`):** Collapsed left sidebar (icons only, 64px wide).
*   **Mobile (`sm`):** Sidebar disappears. Replaced by a Hamburger menu in the Top Navigation bar that opens a Drawer.

## 5. Modal and Dialog Adaptation
*   **Desktop:** Standard centered Dialog/Modal (`max-w-lg`).
*   **Mobile:** Dialogs automatically convert to full-screen or bottom-anchored sheets using `vaul` or shadcn's `Sheet` component to ensure keyboard usage doesn't break the layout.
