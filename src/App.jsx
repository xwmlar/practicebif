import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, CheckCircle2, ChevronDown, ClipboardList, Database, Download, Eye, KeyRound, LogOut, Plus, Printer, Search, ShieldCheck, Sparkles, Trophy, UserRound, UsersRound } from 'lucide-react';
import { api, assessmentStatusOptions, crossedLevel, getLevelInfo, getVisualStatus, MAX_EXP, statusClass, visualStatusLabels } from './api.js';

function cx(...classes) {
  return classes.filter(Boolean).join(' ');
}

function ErrorBox({ error }) {
  if (!error) return null;
  return <div className="alert error">{error.message || String(error)}</div>;
}

function ProgressBar({ value }) {
  const safe = Math.max(0, Math.min(MAX_EXP, value || 0));
  const level = getLevelInfo(safe);
  return (
    <div className="progress-wrap" aria-label={`Опыт ${safe} из ${MAX_EXP}`}>
      <div className="progress-top">
        <span>{level.name}</span>
        <strong>{safe} / {level.completed ? MAX_EXP : level.target} EXP</strong>
      </div>
      <div className="progress-bar"><div style={{ width: `${level.progress}%` }} /></div>
      <div className="progress-caption">
        {level.completed ? 'Все 3 уровня пройдены' : `Цель уровня: ${level.nextLabel}`}
      </div>
    </div>
  );
}



function trophyStageFromLevel(level) {
  if (level?.completed) return 4;
  return Math.max(1, Math.min(3, level?.level || 1));
}

function LevelTrophy({ level, mode = 'compact' }) {
  const stage = trophyStageFromLevel(level);
  const title = level?.completed ? 'Финальный трофей' : `Трофей: ${level?.name || 'Первый уровень'}`;
  return (
    <div className={cx('level-trophy', `trophy-stage-${stage}`, `trophy-${mode}`)} aria-label={title}>
      <span className="trophy-glow" />
      <span className="trophy-ring ring-a" />
      <span className="trophy-ring ring-b" />
      <span className="trophy-spark spark-a">✦</span>
      <span className="trophy-spark spark-b">◆</span>
      <span className="trophy-spark spark-c">✧</span>
      <span className="trophy-crown">♛</span>
      <div className="trophy-core"><Trophy size={mode === 'celebration' ? 112 : 54} strokeWidth={1.8} /></div>
      <span className="trophy-base-label">LVL {stage === 4 ? 'MAX' : stage}</span>
    </div>
  );
}

function LevelUpModal({ levelUp, onClose }) {
  if (!levelUp) return null;
  const level = getLevelInfo(levelUp.after);
  const title = level.completed ? 'Поздравляем! Практика завершена' : `Поздравляем! Вы достигли: ${level.name}`;
  const subtitle = level.completed
    ? 'Все три уровня пройдены. Открыт финальный режим и кнопка генерации грамоты.'
    : `Новая цель открыта: ${level.nextLabel}. Интерфейс получил новый неоновый стиль.`;
  return (
    <div className="level-up-backdrop" onClick={onClose}>
      <section className={cx('level-up-card', `level-up-${level.theme}`)} onClick={e => e.stopPropagation()}>
        <div className="level-up-particles" aria-hidden="true">
          <span /> <span /> <span /> <span /> <span /> <span />
        </div>
        <p className="eyebrow">LEVEL UP</p>
        <LevelTrophy level={level} mode="celebration" />
        <h2>{title}</h2>
        <p>{subtitle}</p>
        <div className="level-up-meter">
          <span>{levelUp.before} EXP</span>
          <strong>→</strong>
          <span>{levelUp.after} EXP</span>
        </div>
        <button className="btn primary" onClick={onClose}>Продолжить</button>
      </section>
    </div>
  );
}


function GameSelect({ value, onChange, options, placeholder = 'Выберите', disabled = false, className = '' }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  
  const selected = options.find(option => String(option.value) === String(value));
  const label = selected?.label || placeholder;

  useEffect(() => {
    if (!open) return;
    const onKey = event => { if (event.key === 'Escape') setOpen(false); };
    const onMouseDown = event => {
      if (rootRef.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, [open]);

  function choose(option) {
    if (disabled || option.disabled) return;
    onChange(option.value);
    setOpen(false);
  }

  return (
    <div ref={rootRef} className={cx('game-select', open && 'open', disabled && 'disabled', className)}>
      <button type="button" className="game-select-trigger" onClick={() => !disabled && setOpen(current => !current)} disabled={disabled}>
        <span>{label}</span>
        <ChevronDown size={18} />
      </button>
      {open && (
        <div className="game-select-menu-inline">
          {options.map(option => (
            <button
              type="button"
              key={String(option.value)}
              className={cx('game-select-option', String(option.value) === String(value) && 'selected')}
              onMouseDown={event => event.preventDefault()}
              onClick={() => choose(option)}
              disabled={option.disabled}
            >
              <span>{option.label}</span>
              {option.meta ? <small>{option.meta}</small> : null}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean).slice(0, 2);
  return parts.map(part => part[0]?.toUpperCase()).join('') || 'PQ';
}

function ProfileCard({ user, stats = {}, title = 'Личный кабинет', onCertificate }) {
  const isTrainee = user.role === 'trainee';
  const exp = Number(user.expTotal || 0);
  const level = isTrainee ? getLevelInfo(exp) : null;
  const profileStats = [
    { label: 'Роль', value: user.role === 'admin' ? 'Администратор' : 'Практикант' },
    { label: 'Telegram', value: user.username ? `@${user.username}` : 'Не указан' },
    { label: 'Группа', value: user.groupName || 'Без группы' }
  ];

  if (isTrainee) {
    profileStats.push(
      { label: 'EXP', value: `${exp}/${MAX_EXP}` },
      { label: 'Текущий уровень', value: level.completed ? 'Финал' : level.name },
      { label: 'Готово задач', value: `${stats.completedTasks ?? 0}/${stats.totalTasks ?? 0}` }
    );
  }

  return (
    <section className="profile-grid">
      <article className="card profile-hero-card">
        <div className="profile-avatar-wrap">
          <div className="profile-avatar">{initials(user.fullName)}</div>
          {isTrainee ? <LevelTrophy level={level} /> : <div className="admin-avatar-mark"><ShieldCheck size={54} /></div>}
        </div>
        <div className="profile-info-main">
          <p className="eyebrow">{title}</p>
          <h2>{user.fullName}</h2>
          <p>{isTrainee ? 'Персональный прогресс, уровень, награды и принадлежность к группе.' : 'Профиль администратора с доступом к управлению практикой и профилями практикантов.'}</p>
          {isTrainee ? <ProgressBar value={exp} /> : null}
          {level?.completed && onCertificate ? <button className="btn primary finish-btn" onClick={onCertificate}><Trophy size={19} /> Завершить практику</button> : null}
        </div>
      </article>

      <article className="card profile-details-card">
        <h2>Данные профиля</h2>
        <div className="profile-data-list">
          {profileStats.map(item => (
            <div key={item.label} className="profile-data-row">
              <span>{item.label}</span>
              <strong>{item.value}</strong>
            </div>
          ))}
        </div>
      </article>

      {isTrainee ? (
        <article className="card profile-details-card">
          <h2>Игровая статистика</h2>
          <div className="profile-metrics">
            <div><span>Всего квестов</span><strong>{stats.totalTasks ?? 0}</strong></div>
            <div><span>Можно забрать</span><strong>{stats.readyRewards ?? 0}</strong></div>
            <div><span>Готово</span><strong>{stats.completedTasks ?? 0}</strong></div>
          </div>
        </article>
      ) : (
        <article className="card profile-details-card">
          <h2>Возможности</h2>
          <div className="profile-data-list">
            <div className="profile-data-row"><span>Рейтинг</span><strong>просмотр всех практикантов</strong></div>
            <div className="profile-data-row"><span>Чек-листы</span><strong>создание и назначение</strong></div>
            <div className="profile-data-row"><span>Оценка</span><strong>выдача наград</strong></div>
          </div>
        </article>
      )}
    </section>
  );
}

function ProfileModal({ user, onClose }) {
  const level = getLevelInfo(user.expTotal || 0);
  const stats = {
    totalTasks: user.tasksTotal || 0,
    readyRewards: user.pendingExp ? 1 : 0,
    completedTasks: user.tasksApproved || 0
  };
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <section className="modal-card profile-modal" onClick={event => event.stopPropagation()}>
        <button className="modal-close" onClick={onClose}>×</button>
        <ProfileCard user={{ ...user, role: 'trainee' }} stats={stats} title={`Профиль: ${level.name}`} />
      </section>
    </div>
  );
}

function LoginPage({ onLogin }) {
  const [session, setSession] = useState(null);
  const [state, setState] = useState('idle');
  const [error, setError] = useState(null);

  const start = useCallback(async () => {
    setError(null);
    setState('loading');
    try {
      const data = await api('/api/auth/start', { method: 'POST', body: {} });
      setSession(data);
      setState('pending');
    } catch (e) {
      setError(e);
      setState('idle');
    }
  }, []);

  useEffect(() => { start(); }, [start]);

  useEffect(() => {
    if (!session?.sessionId || state !== 'pending') return undefined;
    const id = setInterval(async () => {
      try {
        const data = await api(`/api/auth/poll/${session.sessionId}`);
        if (data.status === 'authorized') {
          clearInterval(id);
          onLogin(data.user);
        }
        if (data.status === 'expired') {
          clearInterval(id);
          setState('expired');
        }
      } catch (e) {
        if (e.status === 410) setState('expired');
        if (e.status !== 409) setError(e);
      }
    }, 3000);
    return () => clearInterval(id);
  }, [session, state, onLogin]);

  return (
    <main className="login-screen">
      <section className="login-card glass">
        <div className="login-badge">GAME LOGIN</div>
        <div className="login-icon"><KeyRound size={38} /></div>
        <h1>Вход в Practice Quest</h1>
        <p>Отправьте код боту в Telegram — сайт сам определит роль по Telegram ID.</p>
        <div className="login-code" aria-label="Код входа">{session?.code || '••••••'}</div>
        <div className="bot-actions">
          {session?.telegramLink ? (
            <a className="btn primary" href={session.telegramLink} target="_blank" rel="noreferrer">Открыть @{session.botUsername}</a>
          ) : (
            <div className="alert warning">Укажите TELEGRAM_BOT_TOKEN и TELEGRAM_BOT_USERNAME в .env</div>
          )}
          <button className="btn ghost" onClick={start}>{state === 'expired' ? 'Получить новый код' : 'Обновить код'}</button>
        </div>
        <div className="login-hints">
          <div><strong>1</strong><span>Откройте Telegram-бота</span></div>
          <div><strong>2</strong><span>Отправьте код</span></div>
          <div><strong>3</strong><span>Вернитесь на сайт</span></div>
        </div>
        <p className="mini">{state === 'pending' ? 'Ожидаем подтверждения…' : state === 'loading' ? 'Создаём код…' : 'Код действует 10 минут'}</p>
        <ErrorBox error={error} />
      </section>
    </main>
  );
}

function Layout({ user, setUser, children }) {
  const level = user.role === 'trainee' ? getLevelInfo(user.expTotal) : { theme: 'level-1' };
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  async function logout() {
    await api('/api/auth/logout', { method: 'POST' });
    setUser(null);
  }
  return (
    <div className={cx('app-shell', `theme-${level.theme}`)}>
      <aside className={cx('sidebar', sidebarOpen && 'sidebar-open')}>
        <div className="sidebar-brand">
          <div className="brand-logo"><Sparkles size={20} /></div>
          <div className="sidebar-brand-text">
            <strong>Школа 21</strong>
            <span>{user.role === 'trainee' ? level.name : 'Администратор'}</span>
          </div>
        </div>
        <div className="sidebar-user">
          <div className="sidebar-avatar">{user.fullName?.split(' ').slice(0,2).map(w=>w[0]).join('') || 'PQ'}</div>
          <div className="sidebar-user-info">
            <strong>{user.fullName}</strong>
            <span>{user.role === 'admin' ? 'Администратор' : `${user.expTotal}/${MAX_EXP} EXP`}</span>
          </div>
        </div>
        <button className="sidebar-logout" onClick={logout} title="Выйти">
          <LogOut size={17} />
          <span>Выйти</span>
        </button>
      </aside>
      <button className="sidebar-toggle" onClick={() => setSidebarOpen(v => !v)} aria-label="Меню">
        <span /><span /><span />
      </button>
      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}
      <div className="main-wrap">
        {children}
      </div>
    </div>
  );
}

function CertificateModal({ user, onClose }) {
  const today = new Date().toISOString().slice(0, 10);
  const [form, setForm] = useState({ fullName: user.fullName || '', university: '', startedAt: '', endedAt: today });
  const ready = form.fullName.trim() && form.university.trim() && form.startedAt && form.endedAt;
  return (
    <div className="modal-backdrop">
      <section className="modal-card certificate-modal">
        <button className="modal-close" onClick={onClose}>×</button>
        <h2>Генерация грамоты</h2>
        <p>Заполните данные — грамота появится ниже. Её можно распечатать или сохранить как PDF через печать браузера.</p>
        <div className="certificate-form">
          <input placeholder="ФИО" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
          <input placeholder="Университет" value={form.university} onChange={e => setForm({ ...form, university: e.target.value })} />
          <label><span>Дата начала</span><input type="date" value={form.startedAt} onChange={e => setForm({ ...form, startedAt: e.target.value })} /></label>
          <label><span>Дата окончания</span><input type="date" value={form.endedAt} onChange={e => setForm({ ...form, endedAt: e.target.value })} /></label>
        </div>
        {ready ? (
          <>
            <div className="certificate-print-zone">
              <div className="certificate">
                <div className="certificate-frame">
                  <div className="certificate-kicker">Школа 21</div>
                  <h1>Грамота</h1>
                  <p className="certificate-subtitle">подтверждает успешное прохождение практики</p>
                  <div className="certificate-name">{form.fullName}</div>
                  <p>обучающийся(аяся) в</p>
                  <div className="certificate-university">{form.university}</div>
                  <p>успешно прошёл(ла) практику в период</p>
                  <div className="certificate-dates">с {form.startedAt} по {form.endedAt}</div>
                  <div className="certificate-footer">
                    <span>Всего получено: {MAX_EXP} EXP</span>
                    <span>Уровень завершения: 3/3</span>
                  </div>
                </div>
              </div>
            </div>
            <div className="certificate-actions no-print">
              <button className="btn primary" onClick={() => window.print()}><Printer size={18} /> Распечатать / сохранить PDF</button>
              <button className="btn ghost" onClick={onClose}><Download size={18} /> Закрыть</button>
            </div>
          </>
        ) : <div className="alert warning">Заполните ФИО, университет и даты прохождения практики.</div>}
      </section>
    </div>
  );
}

function TraineeDashboard({ currentUser, setUser }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [reward, setReward] = useState(null);
  const [paintTheme, setPaintTheme] = useState(null);
  const [certificateOpen, setCertificateOpen] = useState(false);
  const [levelUp, setLevelUp] = useState(null);
  const [view, setView] = useState('quests');

  async function load() {
    try {
      const res = await api('/api/trainee/checklists');
      setData(res);
      setUser(res.user);
    } catch (e) { setError(e); }
  }
  useEffect(() => { load(); }, []);

  async function claim(progressId) {
    setError(null);
    try {
      const res = await api(`/api/trainee/claim/${progressId}`, { method: 'POST' });
      const transition = crossedLevel(res.before, res.after);
      setReward(res);
      if (transition) {
        setPaintTheme(transition);
        setLevelUp({ theme: transition, before: res.before, after: res.after });
        setTimeout(() => setPaintTheme(null), 3200);
        setTimeout(() => setLevelUp(null), 7200);
      }
      if (res.user) setUser(res.user);
      await load();
      setTimeout(() => setReward(null), 1900);
    } catch (e) { setError(e); }
  }

  const user = data?.user || currentUser;
  const level = getLevelInfo(user.expTotal);
  const allItems = data?.checklists?.flatMap(c => c.items) || [];
  const totalTasks = allItems.length;
  const readyRewards = allItems.filter(i => getVisualStatus(i) === 'approved').length;
  const completedTasks = allItems.filter(i => getVisualStatus(i) === 'done').length;

  return (
    <main className={cx('content', paintTheme && 'repaint', paintTheme && `repaint-${paintTheme}`)}>
      {reward && <div className="reward-pop">+{reward.reward} EXP</div>}
      {certificateOpen && <CertificateModal user={user} onClose={() => setCertificateOpen(false)} />}
      {levelUp && <LevelUpModal levelUp={levelUp} onClose={() => setLevelUp(null)} />}
      <section className="hero green-card">
        <div>
          <p className="eyebrow">{level.name}</p>
          <h1>{level.completed ? 'Финальный режим открыт' : `До цели уровня: ${level.nextLabel}`}</h1>
          <p>{level.completed ? 'Все три уровня пройдены. Теперь можно сформировать грамоту о прохождении практики.' : 'Проходите задачи как квесты: админ переводит задачу в состояние «Забрать награду», а вы активируете EXP и меняете уровень сайта.'}</p>
          {level.completed ? <button className="btn primary finish-btn" onClick={() => setCertificateOpen(true)}><Trophy size={19} /> Завершить практику</button> : null}
        </div>
        <div className="level-side">
          <LevelTrophy level={level} />
          <ProgressBar value={user.expTotal} />
        </div>
      </section>
      <div className="stats-grid">
        <div className="stat"><ClipboardList /><span>Всего квестов</span><strong>{totalTasks}</strong></div>
        <div className="stat"><Award /><span>Можно забрать</span><strong>{readyRewards}</strong></div>
        <div className="stat"><ShieldCheck /><span>Готово</span><strong>{completedTasks}</strong></div>
      </div>
      <ErrorBox error={error} />
      <nav className="tabs view-tabs">
        <button className={cx('tab-pill', view === 'quests' && 'active')} onClick={() => setView('quests')}><ClipboardList size={18} /> Мои квесты</button>
        <button className={cx('tab-pill', view === 'profile' && 'active')} onClick={() => setView('profile')}><UserRound size={18} /> Личный кабинет</button>
      </nav>
      {view === 'profile' ? (
        <ProfileCard user={user} stats={{ totalTasks, readyRewards, completedTasks }} onCertificate={() => setCertificateOpen(true)} />
      ) : (
      <section className="grid-list">
        {(data?.checklists || []).map(checklist => (
          <article key={checklist.id} className="card checklist-card">
            <div className="card-head">
              <div>
                <h2>{checklist.title}</h2>
                <p>{checklist.description}</p>
              </div>
              <span className="scope-pill">{checklist.scope === 'group' ? 'Групповой квест' : 'Личный квест'}</span>
            </div>
            <div className="task-list">
              {checklist.items.map(item => {
                const visualStatus = getVisualStatus(item);
                return (
                  <div key={item.id} className="task-row">
                    <div className="task-main">
                      <strong>{item.title}</strong>
                      <span>{item.description}</span>
                      {item.adminComment ? <em>Комментарий администратора: {item.adminComment}</em> : null}
                    </div>
                    <div className="task-side">
                      <span className={cx('badge', statusClass[visualStatus])}>{visualStatusLabels[visualStatus]}</span>
                      <b>{item.rewardExp} EXP</b>
                      {visualStatus === 'approved' ? (
                        <button className="btn primary small shimmer" onClick={() => claim(item.progressId)}>Забрать награду</button>
                      ) : visualStatus === 'done' ? <span className="claimed">EXP начислен</span> : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </article>
        ))}
      </section>
      )}
    </main>
  );
}

function AdminPanel({ user }) {
  const [tab, setTab] = useState('trainees');
  const adminTabs = [
    { key: 'trainees',   icon: <Database size={18} />,     label: 'База и рейтинг' },
    { key: 'groups',     icon: <UsersRound size={18} />,   label: 'Группы' },
    { key: 'checklists', icon: <ClipboardList size={18} />,label: 'Чек-листы' },
    { key: 'assessment', icon: <CheckCircle2 size={18} />, label: 'Оценка' },
    { key: 'profile',    icon: <UserRound size={18} />,    label: 'Личный кабинет' },
  ];
  return (
    <div className="page-with-nav">
      <nav className="page-nav">
        <p className="page-nav-label">Навигация</p>
        {adminTabs.map(t => (
          <button
            key={t.key}
            className={cx('page-nav-btn', tab === t.key && 'active')}
            onClick={() => setTab(t.key)}
          >
            {t.icon}
            <span>{t.label}</span>
            <span className="nav-indicator" />
          </button>
        ))}
      </nav>
      <main className="content admin-content">
        <div className="tab-panel" key={tab}>
          {tab === 'trainees' && <TraineesTab />}
          {tab === 'groups' && <GroupsTab />}
          {tab === 'checklists' && <ChecklistsTab />}
          {tab === 'assessment' && <AssessmentTab />}
          {tab === 'profile' && (
            <section className="hero admin-hero">
              <ProfileCard user={user} title="Личный кабинет администратора" />
            </section>
          )}
        </div>
      </main>
    </div>
  );
}

function useAdminLists() {
  const [trainees, setTrainees] = useState([]);
  const [groups, setGroups] = useState([]);
  const [error, setError] = useState(null);
  const load = useCallback(async (params = {}) => {
    try {
      const query = new URLSearchParams(params).toString();
      const [tr, gr] = await Promise.all([
        api(`/api/admin/trainees${query ? `?${query}` : ''}`),
        api('/api/admin/groups')
      ]);
      setTrainees(tr.trainees);
      setGroups(gr.groups);
    } catch (e) { setError(e); }
  }, []);
  useEffect(() => { load(); }, [load]);
  return { trainees, groups, load, error };
}

function TraineesTab() {
  const { trainees, groups, load, error } = useAdminLists();
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('rating');
  const [form, setForm] = useState({ fullName: '', username: '', groupId: '' });
  const [localError, setLocalError] = useState(null);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const id = setTimeout(() => load({ search, sort }), 220);
    return () => clearTimeout(id);
  }, [search, sort, load]);

  async function createTrainee(e) {
    e.preventDefault();
    try {
      await api('/api/admin/trainees', { method: 'POST', body: { ...form, groupId: form.groupId || null } });
      setForm({ fullName: '', username: '', groupId: '' });
      await load({ search, sort });
    } catch (e) { setLocalError(e); }
  }

  const sortOptions = [
    { value: 'rating', label: 'По рейтингу', meta: 'сильнейшие сверху' },
    { value: 'alphabet', label: 'По алфавиту', meta: 'А → Я' }
  ];
  const groupOptions = [{ value: '', label: 'Без группы' }, ...groups.map(g => ({ value: g.id, label: g.name, meta: `${g.membersCount || 0} чел.` }))];

  return (
    <>
    {profile ? <ProfileModal user={profile} onClose={() => setProfile(null)} /> : null}
    <section className="two-col">
      <div className="card wide">
        <div className="toolbar">
          <label className="search"><Search size={18} /><input placeholder="Поиск по ФИО" value={search} onChange={e => setSearch(e.target.value)} /></label>
          <GameSelect className="toolbar-select" value={sort} onChange={setSort} options={sortOptions} />
        </div>
        <ErrorBox error={error} />
        <div className="table-wrap">
          <table>
            <thead><tr><th>ФИО</th><th>Группа</th><th>EXP</th><th>Уровень</th><th>Награды</th><th>Задачи</th><th>Статус</th><th>Профиль</th></tr></thead>
            <tbody>
              {trainees.map(t => {
                const lvl = getLevelInfo(t.expTotal);
                return <tr key={t.id}>
                  <td><strong>{t.fullName}</strong><span>@{t.username || '—'}</span></td>
                  <td>{t.groupName || 'Без группы'}</td>
                  <td><b>{t.expTotal}/{MAX_EXP}</b></td>
                  <td>{lvl.name}</td>
                  <td>{t.pendingExp}</td>
                  <td>{t.tasksApproved}/{t.tasksTotal}</td>
                  <td><span className={cx('badge', lvl.completed ? 'success' : 'info')}>{lvl.completed ? 'Финал' : 'В процессе'}</span></td>
                  <td><button className="btn small ghost" type="button" onClick={() => setProfile(t)}><Eye size={15} /> Открыть</button></td>
                </tr>;
              })}
            </tbody>
          </table>
        </div>
      </div>
      <form className="card form-card" onSubmit={createTrainee}>
        <h2>Добавить практиканта</h2>
        <input required placeholder="ФИО" value={form.fullName} onChange={e => setForm({ ...form, fullName: e.target.value })} />
        <input placeholder="Telegram username" value={form.username} onChange={e => setForm({ ...form, username: e.target.value })} />
        <GameSelect value={form.groupId} onChange={value => setForm({ ...form, groupId: value })} options={groupOptions} placeholder="Выберите группу" />
        <button className="btn primary"><Plus size={16} /> Создать</button>
        <ErrorBox error={localError} />
      </form>
    </section>
    </>
  );
}

function GroupsTab() {
  const { groups, load, error } = useAdminLists();
  const [form, setForm] = useState({ name: '', description: '' });
  const [localError, setLocalError] = useState(null);
  async function createGroup(e) {
    e.preventDefault();
    try {
      await api('/api/admin/groups', { method: 'POST', body: form });
      setForm({ name: '', description: '' });
      await load();
    } catch (e) { setLocalError(e); }
  }
  return (
    <section className="two-col">
      <div className="card wide grid-list compact">
        <h2>Группы практикантов</h2>
        <ErrorBox error={error} />
        {groups.map(g => <article key={g.id} className="mini-card">
          <div><strong>{g.name}</strong><span>{g.description || 'Без описания'}</span></div>
          <b>{g.membersCount} чел.</b>
        </article>)}
      </div>
      <form className="card form-card" onSubmit={createGroup}>
        <h2>Новая группа</h2>
        <input required placeholder="Название группы" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
        <textarea placeholder="Описание" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        <button className="btn primary"><Plus size={16} /> Создать группу</button>
        <ErrorBox error={localError} />
      </form>
    </section>
  );
}

function ChecklistsTab() {
  const { trainees, groups } = useAdminLists();
  const [checklists, setChecklists] = useState([]);
  const [error, setError] = useState(null);
  const [form, setForm] = useState({ title: '', description: '', scope: 'group', groupId: '', traineeId: '' });
  const [itemForms, setItemForms] = useState({});

  async function load() {
    try { setChecklists((await api('/api/admin/checklists')).checklists); }
    catch (e) { setError(e); }
  }
  useEffect(() => { load(); }, []);

  async function createChecklist(e) {
    e.preventDefault();
    try {
      const body = { ...form, groupId: form.scope === 'group' ? form.groupId : null, traineeId: form.scope === 'personal' ? form.traineeId : null };
      await api('/api/admin/checklists', { method: 'POST', body });
      setForm({ title: '', description: '', scope: 'group', groupId: '', traineeId: '' });
      await load();
    } catch (e) { setError(e); }
  }

  async function addItem(checklistId) {
    const item = itemForms[checklistId] || { title: '', description: '', exp: 10 };
    try {
      await api(`/api/admin/checklists/${checklistId}/items`, { method: 'POST', body: { ...item, exp: Number(item.exp) } });
      setItemForms({ ...itemForms, [checklistId]: { title: '', description: '', exp: 10 } });
      await load();
    } catch (e) { setError(e); }
  }

  const scopeOptions = [
    { value: 'group', label: 'Для группы', meta: 'общий квест' },
    { value: 'personal', label: 'Личный', meta: 'индивидуальный квест' }
  ];
  const groupOptions = [{ value: '', label: 'Выберите группу' }, ...groups.map(g => ({ value: g.id, label: g.name, meta: `${g.membersCount || 0} чел.` }))];
  const traineeOptions = [{ value: '', label: 'Выберите практиканта' }, ...trainees.map(t => ({ value: t.id, label: t.fullName, meta: `${t.expTotal}/${MAX_EXP} EXP` }))];

  return (
    <section className="two-col">
      <div className="card wide">
        <h2>Чек-листы</h2>
        <ErrorBox error={error} />
        <div className="grid-list compact">
          {checklists.map(ch => (
            <article key={ch.id} className="mini-card vertical">
              <div className="card-head">
                <div><strong>{ch.title}</strong><span>{ch.scope === 'group' ? `Группа: ${ch.groupName}` : `Лично: ${ch.traineeName}`}</span></div>
                <b>{ch.totalExp} EXP</b>
              </div>
              <p>{ch.description}</p>
              <div className="tiny-list">{ch.items.map(i => <span key={i.id}>{i.title} · {i.exp} EXP</span>)}</div>
              <div className="item-form">
                <input placeholder="Новая задача" value={itemForms[ch.id]?.title || ''} onChange={e => setItemForms({ ...itemForms, [ch.id]: { ...(itemForms[ch.id] || {}), title: e.target.value } })} />
                <input type="number" min="0" max="100" value={itemForms[ch.id]?.exp ?? 10} onChange={e => setItemForms({ ...itemForms, [ch.id]: { ...(itemForms[ch.id] || {}), exp: e.target.value } })} />
                <button className="btn small" onClick={() => addItem(ch.id)} type="button">Добавить</button>
              </div>
            </article>
          ))}
        </div>
      </div>
      <form className="card form-card" onSubmit={createChecklist}>
        <h2>Создать чек-лист</h2>
        <input required placeholder="Название" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} />
        <textarea placeholder="Описание" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
        <GameSelect value={form.scope} onChange={value => setForm({ ...form, scope: value })} options={scopeOptions} />
        {form.scope === 'group' ? (
          <GameSelect value={form.groupId} onChange={value => setForm({ ...form, groupId: value })} options={groupOptions} placeholder="Выберите группу" />
        ) : (
          <GameSelect value={form.traineeId} onChange={value => setForm({ ...form, traineeId: value })} options={traineeOptions} placeholder="Выберите практиканта" />
        )}
        <button className="btn primary"><Plus size={16} /> Создать</button>
      </form>
    </section>
  );
}

function AssessmentTab() {
  const { trainees } = useAdminLists();
  const [selected, setSelected] = useState('');
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  async function load(traineeId = selected) {
    if (!traineeId) return;
    try { setData(await api(`/api/admin/progress/${traineeId}`)); }
    catch (e) { setError(e); }
  }

  useEffect(() => { if (selected) load(selected); }, [selected]);

  async function update(progressId, patch) {
    try {
      await api(`/api/admin/progress/${progressId}`, { method: 'PATCH', body: patch });
      await load();
    } catch (e) { setError(e); }
  }

  const traineeOptions = [{ value: '', label: 'Выберите практиканта' }, ...trainees.map(t => ({ value: t.id, label: t.fullName, meta: `${t.expTotal}/${MAX_EXP} EXP` }))];

  return (
    <section className="card">
      <div className="toolbar">
        <h2>Проверка задач</h2>
        <GameSelect className="toolbar-select" value={selected} onChange={setSelected} options={traineeOptions} placeholder="Выберите практиканта" />
      </div>
      <ErrorBox error={error} />
      {data?.trainee && <div className="assessment-head"><strong>{data.trainee.fullName}</strong><ProgressBar value={data.trainee.expTotal} /></div>}
      <div className="grid-list compact">
        {(data?.checklists || []).map(ch => (
          <article key={ch.id} className="mini-card vertical">
            <strong>{ch.title}</strong>
            {ch.items.map(item => <AssessmentItem key={item.progressId} item={item} onSave={update} />)}
          </article>
        ))}
      </div>
    </section>
  );
}

function AssessmentItem({ item, onSave }) {
  const [status, setStatus] = useState(item.status === 'approved' ? 'approved' : 'in_progress');
  const [awardedExp, setAwardedExp] = useState(item.rewardExp);
  const [comment, setComment] = useState(item.adminComment || '');
  const visualStatus = getVisualStatus({ status, claimedAt: item.claimedAt });

  return (
    <div className="assessment-item">
      <div>
        <strong>{item.title}</strong>
        <span>{item.description}</span>
      </div>
      <div className="assessment-status-stack">
        <span className={cx('badge', statusClass[visualStatus])}>{visualStatusLabels[visualStatus]}</span>
        <small>{item.claimedAt ? 'Практикант уже забрал EXP' : 'После сохранения статус обновится у практиканта'}</small>
      </div>
      <GameSelect value={status} onChange={setStatus} options={assessmentStatusOptions} disabled={Boolean(item.claimedAt)} />
      <input type="number" min="0" max="100" value={awardedExp} onChange={e => setAwardedExp(e.target.value)} />
      <input placeholder="Комментарий" value={comment} onChange={e => setComment(e.target.value)} />
      <button className="btn small primary" onClick={() => onSave(item.progressId, { status, awardedExp: Number(awardedExp), adminComment: comment })}>Сохранить</button>
    </div>
  );
}

export function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api('/api/me').then(data => setUser(data.user)).catch(() => setUser(null)).finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="loader">Загрузка…</div>;
  if (!user) return <LoginPage onLogin={setUser} />;
  return (
    <Layout user={user} setUser={setUser}>
      {user.role === 'admin' ? <AdminPanel user={user} /> : <TraineeDashboard currentUser={user} setUser={setUser} />}
    </Layout>
  );
}
