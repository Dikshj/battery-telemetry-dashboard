import { createBrowserRouter } from "react-router-dom";
import { App } from "./App";
import { RouteError } from "./RouteError";
import { FleetOverviewPage } from "./features/fleet/FleetOverviewPage";
import { BatteryDetailPage } from "./features/battery/BatteryDetailPage";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <App />,
    errorElement: <RouteError />,
    children: [
      { index: true, element: <FleetOverviewPage /> },
      { path: "battery/:id", element: <BatteryDetailPage /> },
    ],
  },
]);
