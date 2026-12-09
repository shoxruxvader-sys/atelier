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

export function getStepNeighbors(current: WizardStepKey) {
  const idx = WIZARD_STEPS.findIndex((s) => s.key === current);
  return {
    index: idx,
    prev: idx > 0 ? WIZARD_STEPS[idx - 1].key : null,
    next: idx >= 0 && idx < WIZARD_STEPS.length - 1 ? WIZARD_STEPS[idx + 1].key : null,
    optional: idx >= 0 ? WIZARD_STEPS[idx].optional : false,
  };
}
