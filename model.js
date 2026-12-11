export const MIN_TIDE = 12;
export const MAX_TIDE = 92;
export const STILL_WATER_GAP = 1.5;

export const SEASONS = {
  monsoon: {
    initialPond: 64,
    gates: [
      ["auto", "Automatic drainage"],
      ["hold", "Hold water"],
    ],
    hint: "The gate opens when the pond is higher than the river. Choose “Hold water” to keep it shut.",
  },
  dry: {
    initialPond: 43,
    gates: [
      ["hold", "Hold shut"],
      ["manual", "Open by hand"],
    ],
    hint: "Choose “Open by hand” to try managed tidal exchange. Water moves from the higher side to the lower side.",
  },
};

export function initialState() {
  return { season: "monsoon", tide: 25, pond: SEASONS.monsoon.initialPond, gate: "auto" };
}

export function waterMovement(state) {
  const difference = state.tide - state.pond;
  const direction = Math.abs(difference) <= STILL_WATER_GAP ? 0 : Math.sign(difference);

  if (state.gate === "hold") {
    return { open: false, direction: 0, message: "held" };
  }

  if (state.gate === "auto" && direction >= 0) {
    return { open: false, direction: 0, message: direction > 0 ? "blocked" : "equal" };
  }

  return {
    open: true,
    direction,
    message: { "-1": "draining", 0: "equal", 1: "entering" }[direction],
  };
}

export function advancePond(state, seconds) {
  const { direction } = waterMovement(state);
  const rain = state.season === "monsoon" ? Math.max(0, (76 - state.pond) * .12) : 0;
  const levelGap = Math.max(0, Math.abs(state.tide - state.pond) - STILL_WATER_GAP);
  const exchange = direction * levelGap * (state.gate === "manual" ? .58 : .47);
  return Math.max(0, Math.min(100, state.pond + (rain + exchange) * seconds));
}
