import type { Preview } from "@storybook/react";
import { MemoryRouter } from "react-router-dom";
import "../src/styles.css";

const preview: Preview = {
  parameters: {
    backgrounds: {
      default: "steel",
      values: [{ name: "steel", value: "#0e1419" }],
    },
    controls: { matchers: { color: /(background|color)$/i } },
  },
  decorators: [
    (Story) => (
      <MemoryRouter>
        <div style={{ padding: 20, maxWidth: 1200 }}>
          <Story />
        </div>
      </MemoryRouter>
    ),
  ],
};

export default preview;
