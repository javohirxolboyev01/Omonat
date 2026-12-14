/**
 * Admin-editable system settings (stored in the SystemSetting table).
 * Business rules such as fees are NOT here on purpose — see business-rules.ts.
 */
export interface MatchingWeights {
  category: number;
  text: number;
  location: number;
  date: number;
}

export interface SystemSettings {
  'matching.weights': MatchingWeights;
  /** Minimum total score (0..1) for a pair to be stored and shown as a suggestion. */
  'matching.suggestThreshold': number;
  /** Minimum total score (0..1) for a pair to trigger a Telegram notification. */
  'matching.notifyThreshold': number;
  /** Lost and found events further apart than this are not compared. */
  'matching.maxDateGapDays': number;
  /** PRE: every listing is reviewed before it goes live. POST: live immediately, reviewed afterwards. */
  'moderation.mode': 'PRE' | 'POST';
  'listings.durationDays': number;
  'listings.expiryWarningDays': number;
  /** How long a payment waits for the user's transfer + receipt before it expires. */
  'payments.expiryMinutes': number;
}

export const DEFAULT_SETTINGS: SystemSettings = {
  'matching.weights': { category: 0.3, text: 0.35, location: 0.2, date: 0.15 },
  'matching.suggestThreshold': 0.35,
  'matching.notifyThreshold': 0.6,
  'matching.maxDateGapDays': 60,
  'moderation.mode': 'PRE',
  'listings.durationDays': 30,
  'listings.expiryWarningDays': 3,
  'payments.expiryMinutes': 1440,
};

export type SettingKey = keyof SystemSettings;
export const SETTING_KEYS = Object.keys(DEFAULT_SETTINGS) as SettingKey[];
