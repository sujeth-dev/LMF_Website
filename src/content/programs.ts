// Program names, goals and copy from the approved v5 pages. Prices and lengths
// live in the `plans` table; plans point here by `slug`.
export type Program = {
  slug: string;
  name: string;
  goal: string;
  tag: string;
  summary: string;
  detail: string;
  forWho: string[];
};

export const onlinePrograms: Program[] = [
  {
    slug: "lean-fit",
    name: "Lean Fit",
    goal: "Lose fat",
    tag: "Lose fat",
    summary: "Lose fat and keep your strength.",
    detail:
      "Strength training stays in the week while your food is brought under control. Your coach adjusts both as your weight moves.",
    forWho: [
      "You want to lose fat without losing strength",
      "You have tried dieting alone and stalled",
      "You want eating targets that fit Indian meals",
    ],
  },
  {
    slug: "bear-build",
    name: "Bear Build",
    goal: "Build muscle",
    tag: "Build muscle",
    summary: "Add size and raw strength.",
    detail:
      "Heavy, simple lifting with a plan to eat for it. Load goes up when your form holds.",
    forWho: [
      "You want to add size and lift heavier",
      "Your numbers have stopped moving",
      "You can train with weights at home or at a gym",
    ],
  },
  {
    slug: "model-fit",
    name: "Model Fit",
    goal: "Look lean and defined",
    tag: "Look lean",
    summary: "A lean, defined physique.",
    detail:
      "Muscle and definition trained together, with nutrition guidance to match. Your coach reviews progress and adjusts the plan.",
    forWho: [
      "You already train and want more definition",
      "You want balance, not just size",
      "You are ready to follow a plan week by week",
    ],
  },
  {
    slug: "athlete-fit",
    name: "Athlete Fit",
    goal: "Perform better at a sport",
    tag: "Perform",
    summary: "Speed, power and conditioning for sport.",
    detail:
      "Strength, speed and conditioning written around your sport and your season.",
    forWho: [
      "You play a sport and want to perform better",
      "You need more speed, power or stamina",
      "You want gym work that fits around practice",
    ],
  },
  {
    slug: "longevity-fit",
    name: "Longevity Fit",
    goal: "Stay strong and mobile",
    tag: "Stay strong",
    summary: "Strength and mobility for the years ahead.",
    detail:
      "Steady strength and mobility work at a pace that suits you, with a coach checking your form.",
    forWho: [
      "You want to stay strong and move well",
      "You are starting again after a long break",
      "You prefer steady progress to extremes",
    ],
  },
];

export const programBySlug = (slug: string | null | undefined) =>
  onlinePrograms.find((p) => p.slug === slug);
