// The built-in demo persona. Its tickets and handover doc are created by "Load demo data".
export const DEMO_ID = 'demo';
export const DEMO_PERSONA = {
  id: DEMO_ID,
  name: 'Alex Chen',
  role: 'Operations Manager',
  avatar: '👨🏻‍💼',
  demo: true,
};

export const VACATION_DAYS = 14;

// Jira labels used for demo tickets.
export const LABEL_TRAIN = 'vac-sim';
export const LABEL_HOLDOUT = 'vac-sim-holdout';

export const DEMO_PROJECT_KEY = 'VACSIM';
export const DEMO_SPACE_KEY = 'VACSIM';
export const DEMO_PAGE_TITLE = 'Alex Chen – Operations Handover';
// Answer sheet for testers role-playing Alex. Never read by the stand-in.
export const DEMO_ANSWERS_TITLE = "Demo: Alex Chen's Interview Answers (for testers)";

// How many tickets a real employee's simulation replays.
export const TRAIN_SIZE = 10;
export const HOLDOUT_SIZE = 5;

// Forge LLM models, tried in order.
export const MODELS = ['claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-sonnet-4-6'];
