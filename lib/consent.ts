// The consent notice shown before signup. OWNER: research lead.
// docs/CONSENT.md must contain these exact paragraphs (a test checks this).
// Bump CONSENT_VERSION whenever the text changes.

export const CONSENT_VERSION = "draft-2026-11-21";

export const CONSENT_TITLE = "Before you join: Echelon is a research study";

export const CONSENT_PARAGRAPHS = [
  "Echelon is a class research project for TCSS 490 at the University of Washington Tacoma. It is a social app where members spend play credits to keep a streak, climb status tiers, and unlock contact with higher-tier members. We are studying how people respond to status in an app.",
  "Credits are not real money. Nothing in Echelon costs real money, and credits cannot be bought, sold, or cashed out.",
  "We record what you do in the app, such as check-ins, dues paid, tiers reached, and profiles unlocked. These records are stored with a random account ID, never your name or email. Results are reported only as group totals.",
  "Echelon includes an AI concierge that comments on your standing in the club. Members may see different versions of the concierge. It talks only about your tier, streak, and credits.",
  "You must be 18 or older to join. Taking part is voluntary. You can stop at any time and delete your account and all of your data from Settings.",
  "Data collection ends on December 11, 2026. After that, you can read a short explanation of the study and what we found.",
] as const;
