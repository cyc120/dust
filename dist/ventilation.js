// Window openings follow the scene descriptions. Twenty centimetres is the
// reference opening for the second chapter's balcony window.
const HOME_OPENINGS = {
  bedroom: [6, 8, 3, 5, 3, 0],
  kitchen: [3, 3, 3, 3, 3, 3],
  balcony: [20, 20, 10, 20, 10, 20],
};
const CHAPTER_THREE_OPENINGS = [0, 1, .18, 0, 0, .08];

export function homeWindowOpening(room, act) {
  return (HOME_OPENINGS[room]?.[act] ?? 0) / 20;
}

export function chapterThreeWindowOpening(act) {
  return CHAPTER_THREE_OPENINGS[act] ?? 0;
}

export function resolveWindowOpening(value, fallback) {
  if (typeof value === 'boolean') return Number(value);
  if (typeof value === 'number' && Number.isFinite(value)) {
    return Math.max(0, Math.min(1, value));
  }
  return fallback;
}
