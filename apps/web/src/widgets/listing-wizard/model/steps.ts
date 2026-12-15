import type { CreateListingInput } from '@omonat/validation';

export type StepId = 'category' | 'details' | 'location' | 'photos' | 'reward' | 'review';

export const STEP_FIELDS: Record<StepId, Array<keyof CreateListingInput>> = {
  category: ['categoryId'],
  details: ['title', 'description', 'contactPhone', 'privateDetails'],
  location: ['regionId', 'districtId', 'addressDescription', 'latitude', 'longitude', 'eventDate'],
  photos: ['mediaIds'],
  reward: ['rewardEnabled', 'rewardAmount'],
  review: [],
};

export function buildSteps(withReward: boolean): StepId[] {
  return withReward
    ? ['category', 'details', 'location', 'photos', 'reward', 'review']
    : ['category', 'details', 'location', 'photos', 'review'];
}

/** The first step that owns any of the given (possibly dotted) field paths. */
export function stepForFields(steps: StepId[], paths: string[]): number {
  for (let i = 0; i < steps.length; i++) {
    const fields = STEP_FIELDS[steps[i]!] as string[];
    if (paths.some((p) => fields.includes(p.split('.')[0]!))) return i;
  }
  return -1;
}
