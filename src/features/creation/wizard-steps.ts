export const WIZARD_STEPS = [
  { key: 'occasion', optional: false },
  { key: 'design', optional: false },
  { key: 'stationery', optional: false },
  { key: 'content', optional: false },
  { key: 'decorate', optional: true },
  { key: 'music', optional: true },
  { key: 'opening', optional: false },
  { key: 'editor', optional: false },
  { key: 'preview', optional: false },
  { key: 'publish', optional: false },
] as const;

export type WizardStepKey = (typeof WIZARD_STEPS)[number]['key'];

export const WEDDING_WIZARD_STEPS: ReadonlyArray<{ key: WizardStepKey; optional: boolean }> = [
  { key: 'occasion', optional: false },
  { key: 'content', optional: false },
  { key: 'stationery', optional: false },
  { key: 'music', optional: true },
  { key: 'preview', optional: false },
  { key: 'publish', optional: false },
];

export function getWizardStepsForOccasion(occasion?: string) {
  return occasion === 'wedding' ? WEDDING_WIZARD_STEPS : WIZARD_STEPS;
}

export function getStepNeighbors(current: WizardStepKey, occasion?: string) {
  const steps = getWizardStepsForOccasion(occasion);
  const idx = steps.findIndex((s) => s.key === current);
  return {
    index: idx,
    prev: idx > 0 ? steps[idx - 1].key : null,
    next: idx >= 0 && idx < steps.length - 1 ? steps[idx + 1].key : null,
    optional: idx >= 0 ? steps[idx].optional : false,
  };
}
