export const MAX_EXP = 300;

export const LEVELS = [
  { level: 1, theme: 'level-1', name: 'Первый уровень', start: 0, target: 100, color: 'green' },
  { level: 2, theme: 'level-2', name: 'Второй уровень', start: 100, target: 200, color: 'red' },
  { level: 3, theme: 'level-3', name: 'Третий уровень', start: 200, target: 300, color: 'violet' }
];

export async function api(path, options = {}) {
  const res = await fetch(path, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
    body: options.body && typeof options.body !== 'string' ? JSON.stringify(options.body) : options.body
  });
  const text = await res.text();
  let data = {};

  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = { error: text.trim() || 'Некорректный ответ сервера' };
    }
  }

  if (!res.ok) {
    const error = new Error(data.error || 'Ошибка запроса');
    error.status = res.status;
    error.details = data.details;
    throw error;
  }
  return data;
}

export function getLevelInfo(exp = 0) {
  const value = Math.max(0, Math.min(MAX_EXP, Number(exp) || 0));
  if (value >= MAX_EXP) {
    return {
      level: 3,
      theme: 'complete',
      name: 'Практика завершена',
      start: 200,
      target: MAX_EXP,
      nextLabel: 'Финал открыт',
      progress: 100,
      totalProgress: 100,
      completed: true
    };
  }
  const level = LEVELS.find(item => value < item.target) || LEVELS[2];
  return {
    ...level,
    nextLabel: `${level.target} EXP`,
    progress: Math.round(((value - level.start) / (level.target - level.start)) * 100),
    totalProgress: Math.round((value / MAX_EXP) * 100),
    completed: false
  };
}

export function crossedLevel(before = 0, after = 0) {
  const previous = getLevelInfo(before).theme;
  const next = getLevelInfo(after).theme;
  return previous !== next ? next : null;
}

export const assessmentStatusOptions = [
  { value: 'in_progress', label: 'В процессе' },
  { value: 'approved', label: 'Забрать награду' }
];

export const visualStatusLabels = {
  in_progress: 'В процессе',
  approved: 'Забрать награду',
  done: 'Готово'
};

export const statusClass = {
  in_progress: 'info',
  approved: 'reward',
  done: 'success'
};

export function getVisualStatus(item) {
  if (item?.claimedAt) return 'done';
  if (item?.status === 'approved') return 'approved';
  return 'in_progress';
}
