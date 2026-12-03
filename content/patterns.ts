// Pattern cards: one per pressure tactic the Game uses. Owner: research lead.
// Real-world examples MUST come from docs/CATALOG.md, which gives a source for each one.
// The Pattern Guide may only use the examples written here; it never invents apps or numbers.
// Examples drafted 2026-12-02 from docs/CATALOG.md; the research lead re-checks them before the demo.

export const PATTERN_IDS = [
  "countdown",
  "streak_loss_warning",
  "rank_drop",
  "rival_overtake",
  "locked_profile",
  "almost_next_tier",
  "reset_shame",
] as const;

export type PatternId = (typeof PATTERN_IDS)[number];

export type RealExample = { app: string; example: string; source: string };

export type PatternCard = {
  id: PatternId;
  name: string;
  label: string; // one line shown next to the pressure the moment it appears
  whatItDoes: string;
  whyItWorks: string; // the psychology, in plain language
  examples: RealExample[]; // from docs/CATALOG.md only
};

export const PATTERNS: Record<PatternId, PatternCard> = {
  countdown: {
    id: "countdown",
    name: "Countdown timer",
    label: "This timer exists to make you act now instead of deciding later.",
    whatItDoes: "Shows a ticking deadline so that waiting feels like losing something.",
    whyItWorks:
      "A visible deadline creates urgency. Under time pressure people think less carefully and are more likely to take the action in front of them, even when the deadline was set by the app itself.",
    examples: [
      {
        app: "Shopping websites (Princeton study)",
        example: "A crawl of about 11,000 shopping sites found 393 countdown timers on 361 sites; some offers stayed valid after the timer ran out.",
        source: "https://webtransparency.cs.princeton.edu/dark-patterns/",
      },
      {
        app: "Udemy",
        example: "deceptive.design lists a Udemy sale countdown that resets every time you open Udemy from a new device or browser.",
        source: "https://deceptive.design/types/fake-urgency/",
      },
    ],
  },
  streak_loss_warning: {
    id: "streak_loss_warning",
    name: "Streak loss warning",
    label: "This warning frames skipping a payment as losing what you built.",
    whatItDoes: "Reminds you that your streak, and everything attached to it, disappears if you don't act.",
    whyItWorks:
      "Loss aversion: losing something feels worse than gaining the same thing feels good. A streak turns past effort into something you can lose, so you keep paying to protect it (the sunk cost effect).",
    examples: [
      {
        app: "Snapchat",
        example: "An hourglass appears next to a chat when your Streak with a friend is about to expire unless a new Snap is sent.",
        source: "https://help.snapchat.com/hc/en-us/articles/7012394193684-What-are-Snapstreaks",
      },
      {
        app: "Duolingo",
        example: "Duolingo's blog says its streak uses loss aversion and reminds you to do a lesson so you don't lose your progress.",
        source: "https://blog.duolingo.com/how-duolingo-streak-builds-habit/",
      },
    ],
  },
  rank_drop: {
    id: "rank_drop",
    name: "Rank drop alert",
    label: "This alert turns other people's activity into a loss for you.",
    whatItDoes: "Tells you your position on the leaderboard went down, even if you did nothing wrong.",
    whyItWorks:
      "Social comparison: we judge how we're doing by looking at others. A falling number feels like failure, and the quickest fix the app offers is to spend more.",
    examples: [
      {
        app: "Strava",
        example: "Strava can email you a \"Lost KOM/QOM/CR\" notice when someone takes your top spot on a segment.",
        source: "https://support.strava.com/en-us/articles/15402139-how-do-i-manage-my-strava-notifications",
      },
      {
        app: "Duolingo (per an industry analysis)",
        example: "An industry analysis of Duolingo Leagues quotes an alert saying \"You're out of the top 5\" when you slip out of the promotion zone.",
        source: "https://duolingo.deconstructoroffun.com/mechanics/leagues",
      },
    ],
  },
  rival_overtake: {
    id: "rival_overtake",
    name: "Rival overtake",
    label: "Naming one person who passed you makes the competition feel personal.",
    whatItDoes: "Picks a specific member and tells you they just moved ahead of you.",
    whyItWorks:
      "A named rival is more motivating than an abstract rank. It triggers competitiveness and envy toward a person, which pushes you to catch up.",
    examples: [
      {
        app: "Duolingo (per an industry analysis)",
        example: "An industry analysis of Duolingo Leagues quotes an alert like \"Miller took your spot\" when another learner passes you.",
        source: "https://duolingo.deconstructoroffun.com/mechanics/leagues",
      },
    ],
  },
  locked_profile: {
    id: "locked_profile",
    name: "Locked profile",
    label: "Hiding information you can see exists is designed to make you pay to look.",
    whatItDoes: "Shows that a higher-ranked member's details exist, blurs them, and puts a price on seeing them.",
    whyItWorks:
      "Curiosity gap and artificial scarcity: once you know something is there but hidden, not knowing becomes uncomfortable. Putting it behind higher status also signals that the people above you matter more.",
    examples: [
      {
        app: "LinkedIn",
        example: "Free accounts see only the three most recent profile viewers; Premium shows the full list for up to a year.",
        source: "https://www.linkedin.com/help/billing/answer/4508",
      },
      {
        app: "Tinder",
        example: "Tinder's Gold page says someone already likes you and Gold lets you know who; seeing who liked you is a paid feature.",
        source: "https://tinder.com/feature/gold/",
      },
    ],
  },
  almost_next_tier: {
    id: "almost_next_tier",
    name: "Almost there nudge",
    label: "Telling you how close you are makes the next payment feel small.",
    whatItDoes: "Points out that you're only a few points from the next tier.",
    whyItWorks:
      "The goal-gradient effect: people speed up as a goal gets closer. Framing the gap as tiny makes one more payment feel like a bargain, and the next tier starts the cycle again.",
    examples: [
      {
        app: "Uber Pro",
        example: "Uber says its driver hub lets drivers see how close they are to reaching their next tier.",
        source: "https://www.uber.com/us/en/blog/uber-pro-in-california-rewards-that-go-the-extra-mile-like-you/",
      },
      {
        app: "Delta SkyMiles",
        example: "Delta urges members to make their final moves before Dec. 31 and track progress toward the next Medallion tier.",
        source: "https://news.delta.com/2026-medallion-status-what-know-year-end",
      },
    ],
  },
  reset_shame: {
    id: "reset_shame",
    name: "Public reset",
    label: "Making a reset visible to everyone adds embarrassment to the loss.",
    whatItDoes: "Wipes your streak and status and makes the drop visible on the leaderboard.",
    whyItWorks:
      "Losing status in front of others adds social pain to the loss itself. The memory of that feeling makes people pay to avoid it next time, or pay to get back quickly.",
    examples: [
      {
        app: "Snapchat",
        example: "A recently lost Streak can be restored; Snapchat says one restore is free and after that you pay the price shown in the app.",
        source: "https://help.snapchat.com/hc/en-us/articles/13086861638676-How-much-does-it-cost-to-restore-a-Streak",
      },
      {
        app: "Starbucks Rewards",
        example: "Under Starbucks' rewards terms, missing the yearly Star target drops you a level and resets your level Star balance to zero.",
        source: "https://www.starbucks.com/rewards/terms-coming-soon/",
      },
    ],
  },
};

export function isPatternId(value: unknown): value is PatternId {
  return typeof value === "string" && (PATTERN_IDS as readonly string[]).includes(value);
}
