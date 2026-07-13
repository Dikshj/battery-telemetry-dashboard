import { RouterProvider } from "react-router-dom";
import { DataProvider } from "./state/dataContext";
import { router } from "./router";

/** Data loads once at the top; the whole router shares one telemetry bundle. */
export function App() {
  return (
    <DataProvider>
      <RouterProvider router={router} />
    </DataProvider>
  );
}
