import type { Meta, StoryObj } from "@storybook/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { DataProvider } from "../../state/dataContext";
import { FleetOverviewPage } from "./FleetOverviewPage";
import { mockIndexed } from "../../stories/mock";
import type { IndexedEvent } from "../../domain/types";

/** The loader is injected, so the composed page runs against mock data with no
 *  network and no MSW — the same seam the page tests would use. */
const ready = () => Promise.resolve<IndexedEvent[]>(mockIndexed);
const failing = () => Promise.reject(new Error("Could not load telemetry (HTTP 503)."));
const never = () => new Promise<IndexedEvent[]>(() => undefined);

function Harness({ loader }: { loader: () => Promise<IndexedEvent[]> }) {
  return (
    <MemoryRouter initialEntries={["/"]}>
      <DataProvider loader={loader}>
        <Routes>
          <Route path="/" element={<FleetOverviewPage />} />
        </Routes>
      </DataProvider>
    </MemoryRouter>
  );
}

const meta: Meta<typeof FleetOverviewPage> = {
  title: "Pages/FleetOverview",
  component: FleetOverviewPage,
  parameters: { layout: "fullscreen" },
};
export default meta;
type Story = StoryObj<typeof FleetOverviewPage>;

export const WithMockData: Story = { render: () => <Harness loader={ready} /> };
export const Loading: Story = { render: () => <Harness loader={never} /> };
export const FetchFailed: Story = { render: () => <Harness loader={failing} /> };
