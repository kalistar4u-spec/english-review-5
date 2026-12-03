// 서버(Supabase) 연결
// - 학생 기록은 먼저 기기(localStorage)에 쌓고(sent:false), 여기서 모아 attempts 표에 추가(insert)
// - 보내지 못하면 sent:false 그대로 두었다가 다음 접속·인터넷 연결 때 다시 보냄(재전송 큐)
// - 학생 화면은 로그인 없이(anon) 보내기만 함. 읽기는 RLS로 막혀 있음
// - 교사 화면(teacher.html)은 로그인 세션을 기억하는 클라이언트를 따로 씀
import { SUPABASE_URL, SUPABASE_KEY } from './config.js';
import { unsentRecords, markSent, recKey } from './store.js';
import { toast } from './ui.js';

// 버전을 고정한 CDN (바꿀 때는 2주 넘게 지난 버전으로)
const LIB_URL = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm';

export const dbReady = () => Boolean(SUPABASE_URL && SUPABASE_KEY);

let libPromise = null;
function loadLib() {
  if (!libPromise) libPromise = import(LIB_URL).catch((err) => { libPromise = null; throw err; });
  return libPromise;
}

const clients = {};
// role: 'student'(세션 저장 안 함, 늘 anon) | 'teacher'(로그인 기억, 메일 링크의 토큰 읽기)
export async function getClient(role = 'student') {
  if (!dbReady()) throw new Error('DB not configured');
  if (!clients[role]) {
    const { createClient } = await loadLib();
    clients[role] = createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: role === 'teacher'
        ? { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'er5.teacher.auth' }
        : { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    });
  }
  return clients[role];
}

const withTimeout = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), ms))]);

// 학생 입장: 학급 코드가 있는지 확인. true/false, 서버에 못 닿으면 null
export async function classExists(code) {
  if (!dbReady()) return null;
  try {
    const db = await getClient('student');
    const { data, error } = await withTimeout(db.rpc('class_exists', { p_code: code }), 6000);
    if (error) throw error;
    return data === true;
  } catch (err) {
    console.warn('학급 코드 확인 실패', err);
    return null;
  }
}

/* ---------- 기기 기록 → 서버 표 한 줄 ---------- */
// 서버 표의 값 규칙(schema.sql check)에 맞게 바꿈
//   level : basic/core/challenge 만. 진단은 skill='diagnose', 보충 학습·다시 풀기는 item_id 앞에 fix:/retry:
//   self_rating : know/some/hard. 말하기의 good/soso/again 은 같은 뜻으로 바꿈
//   활동이 끝날 때의 스스로 평가는 item_id 'self:u7-listen', answer '맞힌 수/문제 수'
const LEVELS = new Set(['basic', 'core', 'challenge']);
const RATE = { know: 'know', some: 'some', hard: 'hard', good: 'know', soso: 'some', again: 'hard' };
const PREFIX = { remedial: 'fix:', retry: 'retry:' };
const clip = (v, n) => (v == null || v === '' ? null : String(v).slice(0, n));

export function toRow(kind, r) {
  const base = { class_code: r.classCode, student_no: r.studentNo, unit: r.unit, skill: r.skill, created_at: r.at };
  if (kind === 'reflection') {
    return { ...base, level: LEVELS.has(r.stage) ? r.stage : null, item_id: `self:u${r.unit}-${r.skill}`, correct: null,
      answer: r.total ? `${r.score}/${r.total}` : null, self_rating: RATE[r.rating] || null };
  }
  return { ...base, level: LEVELS.has(r.level) ? r.level : null,
    item_id: clip(`${PREFIX[r.level] || ''}${r.itemId || 'unknown'}`, 80),
    correct: typeof r.correct === 'boolean' ? r.correct : null,
    answer: clip(r.answer, 300), self_rating: RATE[r.selfRating] || null };
}

/* ---------- 보내기 ---------- */
// 다시 보내도 소용없는 거절(형식 오류). 학급 코드가 없는 것(23503)은 선생님이 나중에 만들 수 있어 남겨 둠
const BAD_CODES = new Set(['23514', '22P02', '22001', '23502', '22003', '22007', '22008']);
const FAIL_TEXT = '저장에 실패했어요. 기기에 보관했다가 다시 보낼게요.';

let running = null;
let again = false;
let timer = null;
let warned = false;

export function syncSoon(ms = 1500) {
  if (!dbReady()) return;
  clearTimeout(timer);
  timer = setTimeout(() => { sync(); }, ms);
}

export async function sync({ quiet = false } = {}) {
  if (!dbReady()) return { skipped: true };
  if (running) { again = true; return running; }
  running = doSync().then((res) => {
    // 12/3: 알림 띠(toast) 대신 화면 위 "저장 상태" 줄이 이 소식을 받아 할 일을 보여 줌(js/app.js netBar)
    const left = unsentRecords().filter(({ rec }) => rec.classCode && rec.studentNo).length;
    window.dispatchEvent(new CustomEvent('er5:sync', { detail: { ...res, left, quiet } }));
    if (res.failed && !quiet && !warned) { warned = true; if (!document.getElementById('net')) toast(FAIL_TEXT, 5000); }
    if (!res.failed) warned = false;
    return res;
  }).finally(() => {
    running = null;
    if (again) { again = false; syncSoon(500); }
  });
  return running;
}

async function doSync() {
  const res = { sent: 0, failed: 0, bad: 0, missingClass: false };
  const pending = unsentRecords().filter(({ rec }) => rec.classCode && rec.studentNo);
  if (!pending.length) return res;
  let db;
  try {
    db = await getClient('student');
  } catch (err) {
    console.warn('DB 도구를 불러오지 못함', err);
    res.failed = pending.length;
    return res;
  }
  // 학급 코드마다 따로(없는 학급 하나 때문에 다른 학급 기록이 막히지 않게), 200줄씩
  const groups = new Map();
  for (const p of pending) {
    if (!groups.has(p.rec.classCode)) groups.set(p.rec.classCode, []);
    groups.get(p.rec.classCode).push(p);
  }
  for (const list of groups.values()) {
    for (let i = 0; i < list.length; i += 200) {
      const chunk = list.slice(i, i + 200);
      const err = await insert(db, chunk);
      if (!err) { done(chunk, true, res); continue; }
      if (err.code === '23503') { res.failed += chunk.length; res.missingClass = true; continue; }
      if (!BAD_CODES.has(err.code)) { res.failed += chunk.length; continue; }
      // 형식 오류가 섞임 → 하나씩 보내서 잘못된 것만 빼 둠
      for (const one of chunk) {
        const e = await insert(db, [one]);
        if (!e) done([one], true, res);
        else if (BAD_CODES.has(e.code)) { console.warn('서버가 거절한 기록', e.message, one.rec); done([one], 'bad', res); }
        else res.failed += 1;
      }
    }
  }
  return res;
}

async function insert(db, chunk) {
  try {
    // returning 없이 추가만(학생은 읽기 권한이 없음)
    const { error } = await withTimeout(db.from('attempts').insert(chunk.map(({ kind, rec }) => toRow(kind, rec))), 10000);
    return error || null;
  } catch (err) {
    return { code: 'network', message: String(err?.message || err) };
  }
}

function done(chunk, status, res) {
  markSent(new Set(chunk.map(({ kind, rec }) => recKey(kind, rec))), status);
  if (status === true) res.sent += chunk.length;
  else res.bad += chunk.length;
}

// 학생 화면에서 한 번 부르면: 새 기록이 쌓이면 잠시 뒤 보내고, 인터넷이 다시 연결되면 남은 것을 보냄
export function startAutoSync() {
  if (!dbReady()) return;
  window.addEventListener('er5:saved', () => syncSoon());
  window.addEventListener('online', () => syncSoon(300));
  syncSoon(800);
}
