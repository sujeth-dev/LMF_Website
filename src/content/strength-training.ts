import type { Program } from "./programs";

/** The gym program page drawn in v5. */
export const strengthTraining = {
  slug: "strength-training",
  name: "Strength training",
  goal: "Build strength",
  tag: "Get strong",
  summary: "Powerlifting and muscle building, with a coach beside you.",
  detail:
    "Learn the squat, bench and deadlift properly, then load them week by week. A coach watches your form and decides when the weight goes up.",
  forWho: [
    "New lifters who want to learn the big three safely",
    "Gym regulars whose numbers have stopped moving",
    "Lifters preparing for a first powerlifting meet",
  ],
  week: [
    ["MON", "Squat", "Heavy, 5 sets"],
    ["TUE", "Bench", "Volume"],
    ["WED", "Rest", "Walk, mobility"],
    ["THU", "Deadlift", "Heavy, 3 sets"],
    ["FRI", "Press", "Accessories"],
    ["SAT", "Rest", "Optional cardio"],
    ["SUN", "Rest", "Recover"],
  ],
  steps: [
    ["Assess", "Your coach checks your movement and records your starting lifts."],
    ["Build", "Train to a written plan. Load goes up only when form holds."],
    ["Retest", "Every block ends with a retest, so you see the numbers move."],
  ],
} satisfies Program & { week: string[][]; steps: string[][] };
