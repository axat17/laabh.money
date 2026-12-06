// Tools routes (titles match docs/UX-SPEC.md "More" list). Keep each page as a default export in its own file.
export const TOOLS = [
  { path: '/planner', label: 'Find my best card combo', file: 'PlannerPage' },
  { path: '/add-next', label: 'Which card should I get next?', file: 'AddNextPage' },
  { path: '/compare', label: 'Compare two cards', file: 'ComparePage' },
  { path: '/trip', label: 'Planning a trip or big purchase?', file: 'TripPage' },
  { path: '/rotating', label: 'Bonus stores that change every 3 months', file: 'RotatingPage' },
  { path: '/bonuses', label: 'Welcome bonus tracker', file: 'BonusesPage' },
  { path: '/points', label: 'What are my points worth?', file: 'PointsPage' },
  { path: '/transfers', label: 'Turn points into flights & hotels', file: 'TransfersPage' },
] as const;
