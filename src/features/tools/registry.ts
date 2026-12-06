// Tools nav + route registry. The tools agent: keep each page as a default export in its own file.
export const TOOLS = [
  { path: '/rotating', label: 'Rotating categories', file: 'RotatingPage' },
  { path: '/bonuses', label: 'Sign-up bonuses', file: 'BonusesPage' },
  { path: '/points', label: 'Points portfolio', file: 'PointsPage' },
  { path: '/transfers', label: 'Transfer partners', file: 'TransfersPage' },
  { path: '/planner', label: 'Spend planner', file: 'PlannerPage' },
  { path: '/add-next', label: 'Which card next?', file: 'AddNextPage' },
  { path: '/compare', label: 'Compare cards', file: 'ComparePage' },
  { path: '/trip', label: 'Trip / purchase', file: 'TripPage' },
] as const;
