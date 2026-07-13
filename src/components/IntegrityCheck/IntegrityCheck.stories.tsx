import type { Meta, StoryObj } from "@storybook/react";
import { IntegrityCheck } from "./IntegrityCheck";
import type { PhysicsCheck } from "../../domain/physics";

const base: PhysicsCheck = {
  id: "voltage-soc",
  law: "Open-circuit voltage rises monotonically with state of charge — the OCV curve is how a BMS infers SoC at all.",
  expectation: "Strong positive correlation, r ≈ +0.9.",
  observed: "r = -0.007 between voltage and state of charge.",
  verdict: "implausible",
  consequence:
    "Voltage carries no information about SoC here, so any OCV-based SoC estimate would be fiction.",
};

const meta: Meta<typeof IntegrityCheck> = {
  title: "Components/IntegrityCheck",
  component: IntegrityCheck,
  args: { check: base },
  decorators: [(Story) => <div style={{ maxWidth: 560 }}>{Story()}</div>],
};
export default meta;
type Story = StoryObj<typeof IntegrityCheck>;

export const Implausible: Story = {};

export const Coherent: Story = {
  args: {
    check: {
      ...base,
      id: "current-status",
      law: "Current is positive into the cell (charging) and negative out of it (discharging).",
      expectation: "Positive correlation between current sign and status, r > 0.",
      observed: "r = +1.000 between current sign and reported status.",
      verdict: "coherent",
      consequence: "Current sign agrees with reported status, so status-based filtering is reliable.",
    },
  },
};

export const Inconclusive: Story = {
  args: {
    check: {
      ...base,
      id: "soh-ageing",
      law: "Cells age irreversibly: state of health trends downward and never recovers.",
      expectation: "Negative correlation with time, r < 0.",
      observed: "r = +0.004 between state of health and time.",
      verdict: "inconclusive",
      consequence:
        "SoH is time-independent noise, so a fitted degradation trend would be an artefact.",
    },
  },
};
