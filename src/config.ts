export const scenarios = {
  baseline: 'Baseline control',
  'sticky-story': 'Sticky storytelling',
  'fixed-overlays': 'Fixed overlays',
  parallax: 'Parallax and Canvas',
  'dynamic-gallery': 'Dynamic gallery',
} as const

export const modes = {
  control: 'Unmodified',
  mitigation: 'Site-side mitigation',
  'effects-disabled': 'Effects disabled',
} as const

export type Scenario = keyof typeof scenarios
export type Mode = keyof typeof modes

export function configuration(search: string) {
  const params = new URLSearchParams(search)
  const scenario = params.get('scenario') ?? ''
  const mode = params.get('mode') ?? ''
  return {
    scenario: Object.hasOwn(scenarios, scenario) ? scenario as Scenario : 'baseline' as const,
    mode: Object.hasOwn(modes, mode) ? mode as Mode : 'control' as const,
  }
}
