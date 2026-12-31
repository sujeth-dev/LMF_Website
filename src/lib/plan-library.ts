/**
 * What trainers pick from. SAMPLES: an LMF trainer has to approve every plan here before members use them
 * (DECISIONS D75). "3 x 10" is what fills in; the trainer can change it.
 */
export const exerciseList: Record<string, [name: string, sets: string][]> = {
  Legs: [["Back squat", "4 x 6"], ["Front squat", "4 x 8"], ["Goblet squat", "3 x 12"], ["Bodyweight squat", "3 x 15"], ["Leg press", "3 x 10"], ["Romanian deadlift", "3 x 8"], ["Deadlift", "3 x 5"], ["Walking lunge", "3 x 12"], ["Reverse lunge", "3 x 10"], ["Split squat", "3 x 10"], ["Step-up", "3 x 12"], ["Hip thrust", "3 x 10"], ["Glute bridge", "3 x 15"], ["Leg extension", "3 x 12"], ["Leg curl", "3 x 12"], ["Calf raise", "3 x 15"]],
  Chest: [["Bench press", "4 x 6"], ["Incline dumbbell press", "3 x 10"], ["Dumbbell bench press", "3 x 10"], ["Machine chest press", "3 x 12"], ["Cable fly", "3 x 12"], ["Push-up", "3 x 10"], ["Incline push-up", "3 x 12"], ["Dip", "3 x 8"]],
  Back: [["Barbell row", "4 x 8"], ["One-arm dumbbell row", "3 x 10"], ["Seated cable row", "3 x 10"], ["Lat pulldown", "3 x 10"], ["Pull-up", "3 x 6"], ["Assisted pull-up", "3 x 8"], ["Face pull", "3 x 15"], ["Back extension", "3 x 12"], ["Superman hold", "3 x 20 sec"]],
  Shoulders: [["Overhead press", "3 x 8"], ["Dumbbell shoulder press", "3 x 10"], ["Lateral raise", "3 x 15"], ["Rear delt fly", "3 x 15"], ["Pike push-up", "3 x 8"], ["Shrug", "3 x 12"]],
  Arms: [["Biceps curl", "3 x 12"], ["Hammer curl", "3 x 12"], ["Triceps pushdown", "3 x 12"], ["Overhead triceps extension", "3 x 12"], ["Close-grip push-up", "3 x 8"]],
  Core: [["Plank", "3 x 40 sec"], ["Side plank", "3 x 30 sec"], ["Dead bug", "3 x 10"], ["Hanging knee raise", "3 x 10"], ["Bicycle crunch", "3 x 20"], ["Bird dog", "3 x 10"], ["Pallof press", "3 x 12"]],
  Cardio: [["Brisk walk", "30 min"], ["Treadmill incline walk", "20 min"], ["Cycling", "20 min"], ["Rowing machine", "15 min"], ["Easy jog", "20 min"], ["Skipping", "5 x 60 sec"], ["Mountain climber", "3 x 30 sec"], ["Kettlebell swing", "4 x 15"], ["Stretching", "10 min"]],
};

/** The amount, then the food. */
export const foodList: Record<string, [name: string, amount: string][]> = {
  Protein: [["boiled eggs", "3"], ["egg whites", "4"], ["paneer", "100 g"], ["tofu", "100 g"], ["soya chunks", "50 g"], ["chicken breast", "150 g"], ["fish", "150 g"], ["whey protein", "1 scoop"], ["Greek yoghurt", "150 g"], ["sprouts", "1 cup"]],
  Grains: [["rotis", "2"], ["cooked rice", "1 cup"], ["cooked brown rice", "1 cup"], ["oats", "50 g"], ["idlis", "3"], ["plain dosas", "2"], ["poha", "1 bowl"], ["upma", "1 bowl"], ["brown bread", "2 slices"], ["ragi mudde", "1"], ["sweet potato", "150 g"]],
  "Dal and vegetables": [["dal", "1 bowl"], ["sambar", "1 bowl"], ["rajma", "1 bowl"], ["chana", "1 bowl"], ["cooked vegetables", "1 bowl"], ["salad", "1 bowl"]],
  Fruit: [["banana", "1"], ["apple", "1"], ["papaya", "1 bowl"], ["guava", "1"], ["mixed fruit", "1 bowl"]],
  "Milk, nuts and drinks": [["curd", "1 bowl"], ["milk", "1 glass"], ["buttermilk", "1 glass"], ["almonds", "10"], ["peanut butter", "1 tbsp"], ["roasted chana", "1 handful"], ["black coffee", "1 cup"], ["tea without sugar", "1 cup"], ["warm water", "1 glass"], ["coconut water", "1 glass"]],
};

export type ReadyPlan = { id: string; type: "workout" | "diet"; name: string; about: string; content: string };

const workout = (id: string, name: string, about: string, days: Record<string, [title: string, ...exercises: string[]]>): ReadyPlan =>
  ({ id, type: "workout", name, about, content: Object.entries(days).flatMap(([d, [title, ...list]]) => [`${d}: ${title}`, ...list.map((x) => `- ${x}`)]).join("\n") });
const diet = (id: string, name: string, about: string, meals: Record<string, string[]>): ReadyPlan =>
  ({ id, type: "diet", name, about, content: Object.entries(meals).flatMap(([m, list]) => [`${m}:`, ...list.map((x) => `- ${x}`)]).join("\n") });

export const readyPlans: ReadyPlan[] = [
  workout("beginner-3", "Beginner, 3 days", "Whole body, simple lifts", {
    Mon: ["Full body A", "Goblet squat 3 x 12", "Machine chest press 3 x 12", "Seated cable row 3 x 10", "Plank 3 x 20 sec"],
    Wed: ["Full body B", "Leg press 3 x 12", "Dumbbell shoulder press 3 x 10", "Lat pulldown 3 x 10", "Dead bug 3 x 10"],
    Fri: ["Full body C", "Romanian deadlift 3 x 8", "Incline push-up 3 x 12", "One-arm dumbbell row 3 x 10", "Brisk walk 15 min"],
  }),
  workout("fat-loss-4", "Fat loss, 4 days", "Weights plus easy cardio", {
    Mon: ["Lower body", "Goblet squat 3 x 12", "Romanian deadlift 3 x 10", "Walking lunge 3 x 12", "Treadmill incline walk 15 min"],
    Tue: ["Upper body", "Dumbbell bench press 3 x 10", "Seated cable row 3 x 10", "Lateral raise 3 x 15", "Cycling 15 min"],
    Thu: ["Lower body and core", "Leg press 3 x 12", "Hip thrust 3 x 10", "Plank 3 x 40 sec", "Treadmill incline walk 15 min"],
    Fri: ["Upper body and core", "Dumbbell shoulder press 3 x 10", "Lat pulldown 3 x 10", "Push-up 3 x 10", "Bicycle crunch 3 x 20"],
    Sun: ["Easy walk", "Brisk walk 30 min"],
  }),
  workout("muscle-5", "Muscle gain, 5 days", "Push, pull, legs, upper, lower", {
    Mon: ["Push", "Bench press 4 x 8", "Incline dumbbell press 3 x 10", "Lateral raise 3 x 15", "Triceps pushdown 3 x 12"],
    Tue: ["Pull", "Barbell row 4 x 8", "Lat pulldown 3 x 10", "Face pull 3 x 15", "Biceps curl 3 x 12"],
    Wed: ["Legs", "Back squat 4 x 8", "Romanian deadlift 3 x 8", "Leg extension 3 x 12", "Calf raise 3 x 15"],
    Fri: ["Upper body", "Overhead press 3 x 8", "Seated cable row 3 x 10", "Cable fly 3 x 12", "Hammer curl 3 x 12"],
    Sat: ["Lower body", "Leg press 3 x 10", "Hip thrust 3 x 10", "Leg curl 3 x 12", "Hanging knee raise 3 x 10"],
  }),
  workout("strength-3", "Strength, 3 days", "Fewer, heavier lifts", {
    Mon: ["Squat day", "Back squat 5 x 5", "Leg press 3 x 8", "Plank 3 x 40 sec"],
    Wed: ["Bench day", "Bench press 5 x 5", "Barbell row 4 x 6", "Overhead triceps extension 3 x 12"],
    Fri: ["Deadlift day", "Deadlift 3 x 5", "Overhead press 4 x 6", "Lat pulldown 3 x 8"],
  }),
  workout("home-4", "Home, no equipment", "4 days, bodyweight only", {
    Mon: ["Legs", "Bodyweight squat 3 x 15", "Reverse lunge 3 x 10", "Glute bridge 3 x 15"],
    Tue: ["Upper body and core", "Incline push-up 3 x 12", "Superman hold 3 x 20 sec", "Plank 3 x 30 sec"],
    Thu: ["Legs and cardio", "Split squat 3 x 10", "Bodyweight squat 3 x 15", "Mountain climber 3 x 30 sec"],
    Sat: ["Whole body", "Push-up 3 x 10", "Reverse lunge 3 x 10", "Dead bug 3 x 10", "Brisk walk 20 min"],
  }),
  diet("veg-loss", "Vegetarian, fat loss", "Paneer, dal and curd", {
    Breakfast: ["50 g oats", "1 glass milk", "1 apple"], "Mid-morning": ["1 glass buttermilk"],
    Lunch: ["2 rotis", "1 bowl dal", "1 bowl cooked vegetables", "1 bowl salad"], "Evening snack": ["1 cup sprouts"], Dinner: ["1 roti", "100 g paneer", "1 bowl cooked vegetables"],
  }),
  diet("veg-gain", "Vegetarian, muscle gain", "Bigger meals, more protein", {
    Breakfast: ["80 g oats", "1 glass milk", "1 banana", "1 tbsp peanut butter"], "Mid-morning": ["1 bowl curd", "10 almonds"],
    Lunch: ["2 cups cooked rice", "1 bowl rajma", "100 g paneer", "1 bowl salad"], "Evening snack": ["1 bowl chana", "1 banana"], Dinner: ["3 rotis", "50 g soya chunks", "1 bowl dal"], "Before bed": ["1 glass milk"],
  }),
  diet("egg-loss", "Eggs, fat loss", "Eggs, no meat", {
    Breakfast: ["3 boiled eggs", "2 slices brown bread"], "Mid-morning": ["1 guava"],
    Lunch: ["2 rotis", "1 bowl dal", "1 bowl cooked vegetables", "1 bowl curd"], "Evening snack": ["1 handful roasted chana"], Dinner: ["4 egg whites", "1 roti", "1 bowl salad"],
  }),
  diet("egg-gain", "Eggs, muscle gain", "Eggs, no meat, bigger meals", {
    Breakfast: ["4 boiled eggs", "3 slices brown bread", "1 banana"], "Mid-morning": ["1 glass milk", "10 almonds"],
    Lunch: ["2 cups cooked rice", "1 bowl dal", "2 boiled eggs", "1 bowl curd"], "Evening snack": ["1 bowl chana"], Dinner: ["3 rotis", "3 boiled eggs", "1 bowl cooked vegetables"],
  }),
  diet("nonveg-loss", "Non-veg, fat loss", "Chicken, fish and eggs", {
    Breakfast: ["3 boiled eggs", "50 g oats"], "Mid-morning": ["1 apple"],
    Lunch: ["1 cup cooked rice", "150 g chicken breast", "1 bowl salad"], "Evening snack": ["1 bowl curd"], Dinner: ["1 roti", "150 g fish", "1 bowl cooked vegetables"],
  }),
  diet("nonveg-gain", "Non-veg, muscle gain", "Bigger meals, more protein", {
    Breakfast: ["4 boiled eggs", "80 g oats", "1 banana"], "Mid-morning": ["1 glass milk", "10 almonds"],
    Lunch: ["2 cups cooked rice", "200 g chicken breast", "1 bowl dal"], "Evening snack": ["3 idlis", "1 bowl sambar"], Dinner: ["3 rotis", "150 g fish", "1 bowl cooked vegetables"], "Before bed": ["1 glass milk"],
  }),
];
