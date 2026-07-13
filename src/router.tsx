import { createBrowserRouter, Outlet, useRouteError, Link, type RouteObject } from "react-router-dom";
import { FleetOverviewPage } from "./features/fleet/FleetOverviewPage";
import { BatteryDetailPage } from "./features/battery/BatteryDetailPage";
import { ErrorState } from "./components/ErrorState/ErrorState";
import { EmptyState } from "./components/EmptyState/EmptyState";

function RootLayout() {
  return (
    <div className="app-shell">
      <div style={{ marginBottom: 20 }}>
        <Link to="/" style={{ fontWeight: 700, fontSize: 15, color: "var(--text)" }}>
          ⚡ Coulomb · Fleet Telemetry
        </Link>
      </div>
      <Outlet />
    </div>
  );
}

/** Route-level error boundary (React Router errorElement, not a hand-rolled class). */
function RouteErrorElement() {
  const error = useRouteError();
  const message = error instanceof Error ? error.message : String(error);
  return (
    <div className="app-shell">
      <ErrorState
        title="Something went wrong"
        message={message}
        onRetry={() => window.location.assign("/")}
      />
    </div>
  );
}

function NotFoundPage() {
  return (
    <EmptyState
      title="Page not found"
      message="That route doesn’t exist."
      icon="🧭"
      action={
        <Link to="/" className="btn">
          Back to fleet
        </Link>
      }
    />
  );
}

export const routes: RouteObject[] = [
  {
    element: <RootLayout />,
    errorElement: <RouteErrorElement />,
    children: [
      { path: "/", element: <FleetOverviewPage /> },
      { path: "/battery/:id", element: <BatteryDetailPage /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export const router = createBrowserRouter(routes, {
  future: { v7_relativeSplatPath: true, v7_normalizeFormMethod: true },
});
