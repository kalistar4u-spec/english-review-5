// 교사 화면 (요구사항 3: 교사가 학생별 학습 과정과 결과를 확인)
//   1) 교사 이메일 로그인(Supabase Auth, 교사가 직접 입력·가입)
//   2) 학급 코드 만들기 / 고르기
//   3) 대시보드: 번호×단원×영역 정답률 표(색 농도), 자주 틀린 문항, 번호를 누르면 그 학생 학습 기록, CSV 내려받기
// 읽기는 RLS로 "내가 만든 학급의 기록"만 됨(supabase/schema.sql)
import { dbReady, getClient } from './db.js';
import { loadUnits } from './data.js';
import { resolveItem, itemLabel, SKILL_ORDER, SKILL_NAMES } from './feedback.js';
import { h, mount, toast, stateBox } from './ui.js';

const app = document.getElementById('app');
const who = document.getElementById('who');
const UNITS = [7, 8, 9, 10, 11];
const LEVEL_NAMES = { basic: '기초', core: '기본', challenge: '도전' };
const RATE_NAMES = { know: '알아요', some: '조금 알아요', hard: '어려워요' };
const LAST_CLASS = 'er5.teacher.class';
const STUDENT_URL = new URL('./', location.href).href;

let db = null;
let user = null;
let units = [];
const state = { classes: [], code: null, rows: [], student: null, loadedAt: null, sort: 'no' }; // sort: 'no'(번호순) | 'low'(전체 정답률 낮은 순)

const remember = (code) => { try { code ? localStorage.setItem(LAST_CLASS, code) : localStorage.removeItem(LAST_CLASS); } catch {} };
const recalled = () => { try { return localStorage.getItem(LAST_CLASS); } catch { return null; } };

/* ---------- 기록 한 줄 풀어 읽기 ---------- */
// item_id 앞의 fix:(보충 학습) / retry:(다시 풀기) / self:(활동 끝 스스로 평가) — js/db.js toRow 참고
function kindOf(r) {
  const id = r.item_id || '';
  if (id.startsWith('self:')) return 'self';
  if (id.startsWith('fix:')) return 'fix';
  if (id.startsWith('retry:')) return 'retry';
  if (r.skill === 'diagnose') return 'diagnose';
  return 'main';
}
const baseId = (id) => String(id || '').replace(/^(fix|retry):/, '');
// 학생 화면과 같은 규칙: 진단·보충 학습·스스로 평가는 정답률에 넣지 않고 다시 풀기는 넣음
const counts = (r) => r.skill in SKILL_NAMES && typeof r.correct === 'boolean' && ['main', 'retry'].includes(kindOf(r));

function stageText(r) {
  const k = kindOf(r);
  if (k === 'diagnose') return '진단';
  if (k === 'fix') return '보충 학습';
  if (k === 'retry') return '다시 풀기';
  return LEVEL_NAMES[r.level] || '—';
}
function skillText(r) {
  if (r.skill === 'diagnose') return '진단';
  return SKILL_NAMES[r.skill] || r.skill;
}
function itemText(r) {
  if (kindOf(r) === 'self') return '활동을 마치고 스스로 평가';
  const it = resolveItem(baseId(r.item_id), units);
  if (!it) return baseId(r.item_id);
  const l = itemLabel(it);
  return l.sub ? `${l.main} ${l.sub}` : l.main;
}
function resultText(r) {
  if (kindOf(r) === 'self') return r.answer ? `${r.answer} 맞힘` : '—';
  if (r.correct === true) return '맞음';
  if (r.correct === false) return '틀림';
  return '—';
}
const pad = (n) => String(n).padStart(2, '0');
function dateParts(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: '', time: '' };
  return { date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`, time: `${pad(d.getHours())}:${pad(d.getMinutes())}` };
}

/* ---------- 오류 문구 ---------- */
function authMessage(err) {
  const m = String(err?.message || err || '');
  if (/invalid login credentials/i.test(m)) return '이메일이나 비밀번호가 맞지 않아요.';
  if (/email not confirmed/i.test(m)) return '가입 확인 메일의 링크를 먼저 눌러 주세요. 메일이 없으면 스팸함도 확인해 주세요.';
  if (/already registered|already been registered/i.test(m)) return '이미 가입한 이메일이에요. "로그인"을 눌러 주세요.';
  if (/password.*(6|least)/i.test(m)) return '비밀번호는 6자 이상으로 적어 주세요.';
  if (/rate limit|too many/i.test(m)) return '잠시 뒤에 다시 시도해 주세요. 짧은 시간에 너무 여러 번 요청했어요.';
  if (/valid email|invalid.*email/i.test(m)) return '이메일 주소를 다시 확인해 주세요.';
  if (/fetch|network|timeout/i.test(m)) return '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.';
  return `로그인하지 못했어요. (${m})`;
}
function loadMessage(err) {
  const m = String(err?.message || err || '');
  if (/fetch|network|timeout/i.test(m)) return '서버에 연결하지 못했어요. 인터넷 연결을 확인하고 "다시 불러오기"를 눌러 주세요.';
  if (/JWT|expired|401/i.test(m)) return '로그인이 끝났어요. 로그아웃한 뒤 다시 로그인해 주세요.';
  return `기록을 불러오지 못했어요. (${m})`;
}

/* ---------- 머리띠 ---------- */
function renderWho() {
  if (!user) { who.hidden = true; return; }
  who.hidden = false;
  mount(who,
    h('span', { text: user.email || '교사' }),
    h('button', { class: 'link-btn', type: 'button', text: '로그아웃', onclick: logout }));
}
async function logout() {
  user = null;
  try { await db.auth.signOut(); } catch (err) { console.warn(err); }
  state.code = null;
  remember(null);
  render();
}

/* ---------- DB 연결 전 / 도구 오류 ---------- */
function viewNoDb() {
  mount(app,
    h('h1', { text: '교사 화면' }),
    h('div', { class: 'notice notice-warn' },
      h('p', {}, h('strong', { text: 'DB 연결 전이에요.' })),
      h('p', { text: '아직 서버(Supabase)가 연결되지 않아 학생 기록을 모아 볼 수 없어요. 학생 화면은 지금도 쓸 수 있고, 기록은 학생 기기에 저장돼요.' }),
      h('p', { text: '연결하려면 Supabase 프로젝트의 URL과 공개용(anon/Publishable) key를 js/config.js에 넣고, supabase/schema.sql을 SQL Editor에서 실행해 주세요.' })),
    h('a', { class: 'btn btn-line', href: STUDENT_URL, text: '학생 화면 열기' }));
}
function viewFatal(text) {
  mount(app,
    h('h1', { text: '교사 화면을 열지 못했어요' }),
    h('div', { class: 'notice notice-error' }, h('p', { text })),
    h('button', { class: 'btn', type: 'button', text: '다시 시도', onclick: () => location.reload() }));
}

/* ---------- 로그인 ---------- */
function viewLogin(message) {
  const email = h('input', { id: 'tEmail', type: 'email', autocomplete: 'username', inputmode: 'email', spellcheck: 'false', 'aria-describedby': 'tErr' });
  const pw = h('input', { id: 'tPw', type: 'password', autocomplete: 'current-password', minlength: '6', 'aria-describedby': 'tErr' });
  const err = h('p', { class: 'error', id: 'tErr', hidden: true, role: 'alert' });
  const info = h('div', { 'aria-live': 'polite' });
  const loginBtn = h('button', { class: 'btn', type: 'submit', text: '로그인' });
  const signBtn = h('button', { class: 'btn btn-line', type: 'button', text: '처음이면 가입하기' });
  const showErr = (t) => { err.textContent = t || ''; err.hidden = !t; };
  const busy = (on) => { loginBtn.disabled = on; signBtn.disabled = on; };
  const check = () => {
    const e = email.value.trim();
    if (!e || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)) { showErr('이메일 주소를 적어 주세요.'); email.focus(); return null; }
    if (pw.value.length < 6) { showErr('비밀번호는 6자 이상으로 적어 주세요.'); pw.focus(); return null; }
    showErr('');
    return { email: e, password: pw.value };
  };
  const login = async (ev) => {
    ev.preventDefault();
    const c = check();
    if (!c) return;
    busy(true);
    try {
      const { data, error } = await db.auth.signInWithPassword(c);
      if (error) throw error;
      user = data.user;
      render();
    } catch (e) {
      showErr(authMessage(e));
    } finally { busy(false); }
  };
  signBtn.addEventListener('click', async () => {
    const c = check();
    if (!c) return;
    busy(true);
    try {
      const { data, error } = await db.auth.signUp({ ...c, options: { emailRedirectTo: new URL('teacher.html', location.href).href } });
      if (error) throw error;
      if (data.session) { user = data.user; render(); return; }
      mount(info, h('div', { class: 'notice' },
        h('p', {}, h('strong', { text: '확인 메일을 보냈어요.' })),
        h('p', { text: `${c.email} 메일함에서 가입 확인 링크를 누른 뒤, 이 화면에서 로그인해 주세요. 메일이 안 보이면 스팸함도 확인해 주세요.` })));
    } catch (e) {
      showErr(authMessage(e));
    } finally { busy(false); }
  });

  mount(app,
    h('h1', { text: '교사 로그인' }),
    h('p', { class: 'lead', text: '선생님 이메일과 비밀번호로 들어가요. 학생은 로그인하지 않고 학급 코드와 번호만 적어요. 학생 이름은 저장하지 않아요.' }),
    message ? h('div', { class: 'notice notice-warn' }, h('p', { text: message })) : null,
    h('form', { class: 'form', novalidate: true, onsubmit: login },
      h('div', { class: 'field' }, h('label', { for: 'tEmail', text: '이메일' }), email),
      h('div', { class: 'field' }, h('label', { for: 'tPw', text: '비밀번호' }), h('span', { class: 'hint', text: '6자 이상' }), pw, err),
      h('div', { class: 'btn-row tight' }, loginBtn, signBtn)),
    info,
    h('p', { class: 'muted small' }, '학생 화면: ', h('a', { href: STUDENT_URL, text: STUDENT_URL })));
}

/* ---------- 학급 ---------- */
async function loadClasses() {
  const { data, error } = await db.from('classes').select('code,name,created_at').order('created_at', { ascending: true });
  if (error) throw error;
  state.classes = data || [];
}

// 헷갈리는 글자(0/O, 1/I/L)를 뺀 5자 코드
function newCode() {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const buf = new Uint32Array(5);
  crypto.getRandomValues(buf);
  return [...buf].map((n) => chars[n % chars.length]).join('');
}

async function createClass(name) {
  for (let i = 0; i < 5; i++) {
    const code = newCode();
    const { error } = await db.from('classes').insert({ code, name: name || null, teacher_id: user.id });
    if (!error) return code;
    if (error.code !== '23505') throw error; // 같은 코드가 이미 있으면 새 코드로 다시
  }
  throw new Error('학급 코드를 만들지 못했어요. 다시 눌러 주세요.');
}

function classForm(onDone) {
  const name = h('input', { id: 'cName', type: 'text', maxlength: '40', placeholder: '예: 5학년 3반', autocomplete: 'off' });
  const err = h('p', { class: 'error', hidden: true, role: 'alert' });
  const btn = h('button', { class: 'btn', type: 'submit', text: '학급 코드 만들기' });
  return h('form', { class: 'class-form', novalidate: true, onsubmit: async (e) => {
    e.preventDefault();
    btn.disabled = true;
    err.hidden = true;
    try {
      const code = await createClass(name.value.trim());
      toast(`학급 코드 ${code}를 만들었어요.`, 3000);
      onDone(code);
    } catch (ex) {
      err.textContent = /fetch|network/i.test(String(ex?.message)) ? '서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.' : `학급을 만들지 못했어요. (${ex?.message || ex})`;
      err.hidden = false;
    } finally { btn.disabled = false; }
  } },
  h('div', { class: 'field' }, h('label', { for: 'cName', text: '학급 이름 (선택)' }), h('span', { class: 'hint', text: '선생님만 보는 이름이에요. 비워 두어도 돼요.' }), name, err),
  h('div', {}, btn));
}

function viewNoClass() {
  mount(app,
    h('h1', { text: '학급 코드 만들기' }),
    h('div', { class: 'notice' },
      h('p', {}, h('strong', { text: '아직 만든 학급이 없어요.' })),
      h('p', { text: '학급 코드를 만들어 학생에게 알려 주세요. 학생이 그 코드와 번호로 들어와 문제를 풀면 기록이 여기에 모여요.' })),
    classForm((code) => { state.code = code; remember(code); render(); }));
}

/* ---------- 대시보드 ---------- */
async function loadRows(code) {
  const all = [];
  const cols = 'student_no,unit,skill,level,item_id,correct,answer,self_rating,created_at';
  for (let from = 0; from < 50000; from += 1000) {
    const { data, error } = await db.from('attempts').select(cols).eq('class_code', code)
      .order('created_at', { ascending: true }).range(from, from + 999);
    if (error) throw error;
    all.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  state.rows = all;
  state.loadedAt = new Date();
}

function stat(list) {
  const c = list.filter(counts);
  const right = c.filter((r) => r.correct).length;
  return { total: c.length, right, pct: c.length ? Math.round((right / c.length) * 100) : null };
}

// 정답률 → 청록 농도(진할수록 높음). 글자는 진한 칸에서 흰색
function cell(s, label) {
  if (!s.total) return h('td', { class: 'hm-cell hm-empty', title: `${label}: 기록 없음` }, h('span', { 'aria-label': '기록 없음', text: '·' }));
  // 12/3: 50% 미만은 청록 농도 대신 황토 바탕 + △ 표시로 따로 눈에 띄게(색만으로 구분하지 않게 글자도 붙임)
  if (s.pct < 50) {
    return h('td', { class: 'hm-cell hm-low', title: `${label}: ${s.total}문제 중 ${s.right}개 맞힘 (${s.pct}%, 50% 미만)` },
      h('span', { class: 'hm-pct' }, h('span', { class: 'hm-tri', 'aria-hidden': 'true', text: '△' }), h('span', { class: 'sr-only', text: '50% 미만 ' }), `${s.pct}`),
      h('span', { class: 'hm-n', text: `${s.right}/${s.total}` }));
  }
  const a = 0.1 + 0.85 * (s.pct / 100);
  return h('td', {
    class: 'hm-cell' + (a > 0.55 ? ' hm-dark' : ''),
    style: `background: rgba(29, 92, 99, ${a.toFixed(2)})`,
    title: `${label}: ${s.total}문제 중 ${s.right}개 맞힘 (${s.pct}%)`,
  }, h('span', { class: 'hm-pct', text: `${s.pct}` }), h('span', { class: 'hm-n', text: `${s.right}/${s.total}` }));
}

// 학생 번호 정렬: 기본은 번호순(1, 2, … 10 — 글자 순 1, 10, 2가 아님). '낮은 순'이면 전체 정답률이 낮은 학생부터, 같으면 번호순
function sortedStudents(rows) {
  const nos = [...new Set(rows.map((r) => Number(r.student_no)))].sort((a, b) => a - b);
  if (state.sort !== 'low') return nos;
  const pct = new Map(nos.map((no) => [no, stat(rows.filter((r) => r.student_no === no)).pct]));
  return [...nos].sort((a, b) => (pct.get(a) ?? 101) - (pct.get(b) ?? 101) || a - b);
}

// 줄 순서 버튼 아래 한 줄: 지금 어떤 순서인지 글로 보여 줌(학생이 적거나 순서가 같아 표가 안 바뀌어도 눌린 것을 알게)
function sortNote(rows) {
  const nos = sortedStudents(rows);
  if (nos.length <= 1) return `학생이 ${nos.length}명이라 순서를 바꿀 수 없어요. 학생이 2명 이상이면 순서가 바뀌어요.`;
  if (state.sort !== 'low') return `번호순으로 보여요: ${nos.slice(0, 6).map((n) => `${n}번`).join(' → ')}${nos.length > 6 ? ' …' : ''}`;
  const pct = (no) => stat(rows.filter((r) => r.student_no === no)).pct;
  const list = nos.slice(0, 6).map((n) => `${n}번 ${pct(n) == null ? '기록 없음' : pct(n) + '%'}`).join(' → ');
  const same = nos.every((n, i, a) => i === 0 || a[i - 1] < n);
  return `전체 정답률이 낮은 학생부터 보여요: ${list}${nos.length > 6 ? ' …' : ''}${same ? ' (번호순과 같은 순서예요)' : ''}`;
}

function sortTools(rows) {
  const b = (key, text) => h('button', { class: 'btn btn-line sort-btn', type: 'button', 'aria-pressed': String(state.sort === key),
    onclick: () => { state.sort = key; renderDashboard(); document.querySelector(`.sort-btn[data-k="${key}"]`)?.focus(); }, 'data-k': key, text });
  return [
    h('div', { class: 'sort-row', role: 'group', 'aria-label': '학생 줄 순서' },
      h('span', { class: 'sort-label', text: '줄 순서' }), b('no', '번호순'), b('low', '전체 정답률 낮은 순')),
    h('p', { class: 'sort-note', role: 'status', text: sortNote(rows) }),
  ];
}

// 전체 정답률 50% 미만 학생을 한 줄로(번호순)
function needHelp(rows) {
  const nos = [...new Set(rows.map((r) => Number(r.student_no)))].sort((a, b) => a - b);
  const low = nos.map((no) => ({ no, s: stat(rows.filter((r) => r.student_no === no)) })).filter((x) => x.s.pct != null && x.s.pct < 50);
  if (!low.length) return h('p', { class: 'need-help ok', text: '전체 정답률이 50%보다 낮은 학생이 없어요.' });
  return h('p', { class: 'need-help' },
    h('span', { class: 'hm-tri', 'aria-hidden': 'true', text: '△' }),
    h('strong', { text: '먼저 살펴볼 학생(전체 50% 미만): ' }),
    low.flatMap((x, i) => [i ? ', ' : '', h('button', { class: 'link-btn need-btn', type: 'button', onclick: () => pickStudent(x.no), text: `${x.no}번 ${x.s.pct}%` })]));
}

function heatmap(rows) {
  const students = sortedStudents(rows);
  const unitsSeen = UNITS;
  const by = new Map();
  for (const r of rows) {
    const k = `${r.student_no}|${r.unit}|${r.skill}`;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(r);
  }
  const head1 = h('tr', {},
    h('th', { rowspan: '2', scope: 'col', class: 'hm-no-h', 'aria-sort': state.sort === 'no' ? 'ascending' : 'none', text: state.sort === 'no' ? '번호 ▲' : '번호' }),
    unitsSeen.map((u) => h('th', { colspan: String(SKILL_ORDER.length), scope: 'colgroup', class: 'hm-unit', text: `${u}단원` })),
    h('th', { rowspan: '2', scope: 'col', class: 'hm-unit hm-all-h', 'aria-sort': state.sort === 'low' ? 'ascending' : 'none', text: state.sort === 'low' ? '전체 ▲' : '전체' }));
  const head2 = h('tr', {}, unitsSeen.flatMap((u) => SKILL_ORDER.map((k, i) => h('th', { scope: 'col', class: 'hm-skill' + (i === 0 ? ' hm-first' : ''), text: SKILL_NAMES[k] }))));
  const body = students.map((no) => {
    const mine = rows.filter((r) => r.student_no === no);
    return h('tr', { class: state.student === no ? 'hm-picked' : '' },
      h('th', { scope: 'row', class: 'hm-no' },
        h('button', { class: 'hm-no-btn', type: 'button', 'aria-pressed': String(state.student === no), onclick: () => pickStudent(no), text: `${no}번` })),
      unitsSeen.flatMap((u) => SKILL_ORDER.map((k, i) => {
        const td = cell(stat(by.get(`${no}|${u}|${k}`) || []), `${no}번 ${u}단원 ${SKILL_NAMES[k]}`);
        if (i === 0) td.classList.add('hm-first');
        return td;
      })),
      (() => { const td = cell(stat(mine), `${no}번 전체`); td.classList.add('hm-all'); return td; })());
  });
  return h('div', { class: 'hm-wrap', tabindex: '0', role: 'region', 'aria-label': '학생 번호별 단원·영역 정답률 표' },
    h('table', { class: 'hm' },
      h('caption', { class: 'sr-only', text: '학생 번호 × 단원 × 영역 정답률(%)과 맞힌 수/푼 수' }),
      h('thead', {}, head1, head2), h('tbody', {}, body)));
}

// 휴대폰(좁은 화면) 전용: 표 대신 학생마다 한 줄씩 세로로. 영역별 전체 정답률 + 전체
function studentList(rows, students) {
  return h('ul', { class: 'hm-list', 'aria-label': '학생 번호별 영역 정답률 (모든 단원)' }, students.map((no) => {
    const mine = rows.filter((r) => r.student_no === no);
    const all = stat(mine);
    return h('li', { class: state.student === no ? 'hm-picked' : '' },
      h('button', { class: 'hm-list-btn', type: 'button', 'aria-pressed': String(state.student === no), onclick: () => pickStudent(no) },
        h('span', { class: 'hm-list-no', text: `${no}번` }),
        h('span', { class: 'hm-list-all' + (all.pct != null && all.pct < 50 ? ' low' : ''), text: all.total ? `전체 ${all.pct}%` : '기록 없음' })),
      h('span', { class: 'hm-list-skills' }, SKILL_ORDER.map((k) => {
        const st = stat(mine.filter((r) => r.skill === k));
        const low = st.pct != null && st.pct < 50;
        return h('span', { class: 'hm-list-s' + (st.total ? (low ? ' low' : '') : ' none') },
          h('span', { class: 'n', text: SKILL_NAMES[k] }),
          h('span', { class: 'v', text: st.total ? `${low ? '△ ' : ''}${st.pct}%` : '—' }));
      })));
  }));
}

function legend() {
  return h('div', { class: 'hm-legend', 'aria-hidden': 'true' },
    h('span', { text: '정답률' }),
    [0, 25, 50, 75, 100].map((p) => {
      const a = 0.1 + 0.85 * (p / 100);
      return h('span', { class: 'hm-key' + (a > 0.55 ? ' hm-dark' : ''), style: `background: rgba(29, 92, 99, ${a.toFixed(2)})`, text: `${p}%` });
    }).slice(2),
    h('span', { class: 'hm-key hm-key-low', text: '△ 50% 미만은 황토' }),
    h('span', { class: 'hm-key hm-empty', text: '· 기록 없음' }));
}

function wrongRanking(rows) {
  const by = new Map();
  for (const r of rows) {
    if (!(r.skill in SKILL_NAMES) || typeof r.correct !== 'boolean' || kindOf(r) === 'self') continue;
    const id = baseId(r.item_id);
    if (!by.has(id)) by.set(id, { id, unit: r.unit, skill: r.skill, total: 0, wrong: 0, students: new Set(), answers: new Map(), sample: r });
    const g = by.get(id);
    g.total += 1;
    if (!r.correct) {
      g.wrong += 1;
      g.students.add(r.student_no);
      const ans = (r.answer || '').trim();
      if (ans) g.answers.set(ans, (g.answers.get(ans) || 0) + 1);
    }
  }
  const list = [...by.values()].filter((g) => g.wrong > 0)
    .sort((a, b) => b.wrong - a.wrong || b.wrong / b.total - a.wrong / a.total || b.students.size - a.students.size)
    .slice(0, 10);
  if (!list.length) {
    return h('div', { class: 'notice' }, h('p', { text: '아직 틀린 문항이 없어요.' }));
  }
  return h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl tbl-stack' },
    h('thead', {}, h('tr', {},
      ['순위', '문항', '단원·영역', '틀림/푼 횟수', '틀린 학생', '자주 나온 오답'].map((t) => h('th', { scope: 'col', text: t })))),
    h('tbody', {}, list.map((g, i) => {
      const top = [...g.answers].sort((a, b) => b[1] - a[1])[0];
      return h('tr', {},
        h('td', { class: 'num', 'data-label': '순위', text: String(i + 1) }),
        h('td', { class: 'en', lang: 'en', 'data-label': '문항', text: itemText(g.sample) }),
        h('td', { 'data-label': '단원·영역', text: `${g.unit}단원 ${SKILL_NAMES[g.skill]}` }),
        h('td', { class: 'num', 'data-label': '틀림/푼 횟수' }, h('strong', { text: String(g.wrong) }), ` / ${g.total}`),
        h('td', { 'data-label': '틀린 학생', text: [...g.students].sort((a, b) => a - b).map((n) => `${n}번`).join(', ') }),
        h('td', { class: 'en', lang: 'en', 'data-label': '자주 나온 오답', text: top ? `${top[0]}${top[1] > 1 ? ` (${top[1]}번)` : ''}` : '—' }));
    }))));
}

function studentPanel(no) {
  const mine = state.rows.filter((r) => r.student_no === no).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const bySkill = SKILL_ORDER.map((k) => ({ k, s: stat(mine.filter((r) => r.skill === k)) }));
  const selfs = mine.filter((r) => kindOf(r) === 'self');
  const days = new Set(mine.map((r) => dateParts(r.created_at).date));
  const LIMIT = 300;
  return h('section', { class: 'student-panel', id: 'studentPanel', tabindex: '-1' },
    h('div', { class: 'sp-head' },
      h('h2', { text: `${no}번 학습 기록` }),
      h('button', { class: 'btn btn-line', type: 'button', text: '닫기', onclick: () => pickStudent(null) })),
    h('p', { class: 'muted', text: `${days.size}일 동안 ${mine.length}개 기록 · 스스로 평가 ${selfs.length}번` }),
    h('ul', { class: 'sp-skills' }, bySkill.map(({ k, s }) => h('li', {},
      h('span', { class: 'sp-name', text: SKILL_NAMES[k] }),
      h('span', { class: 'sp-val' + (s.pct != null && s.pct < 50 ? ' low' : ''), text: s.total ? `${s.pct}% (${s.right}/${s.total})` : '기록 없음' })))),
    h('div', { class: 'tbl-wrap' }, h('table', { class: 'tbl tbl-log tbl-stack' },
      h('thead', {}, h('tr', {}, ['날짜', '시간', '단원', '영역', '단계', '문항', '결과', '학생 답', '스스로 평가'].map((t) => h('th', { scope: 'col', text: t })))),
      h('tbody', {}, mine.slice(0, LIMIT).map((r) => {
        const d = dateParts(r.created_at);
        const self = kindOf(r) === 'self';
        return h('tr', { class: self ? 'row-self' : '' },
          h('td', { class: 'num', 'data-label': '날짜', text: d.date }),
          h('td', { class: 'num', 'data-label': '시간', text: d.time }),
          h('td', { class: 'num', 'data-label': '단원', text: `${r.unit}` }),
          h('td', { 'data-label': '영역', text: skillText(r) }),
          h('td', { 'data-label': '단계', text: stageText(r) }),
          h('td', { class: self ? '' : 'en', lang: self ? null : 'en', 'data-label': '문항', text: itemText(r) }),
          h('td', { class: r.correct === false ? 'bad' : r.correct === true ? 'good' : '', 'data-label': '결과', text: (r.correct === false ? '△ ' : r.correct === true ? '○ ' : '') + resultText(r) }),
          h('td', { class: 'en' + (self || !r.answer ? ' blank-cell' : ''), lang: 'en', 'data-label': '학생 답', text: self ? '' : (r.answer || '') }),
          h('td', { class: r.self_rating ? '' : 'blank-cell', 'data-label': '스스로 평가', text: RATE_NAMES[r.self_rating] || '' }));
      })))),
    mine.length > LIMIT ? h('p', { class: 'muted small', text: `최근 ${LIMIT}개만 보여요. 전체는 CSV로 내려받아 보세요.` }) : null);
}

function pickStudent(no) {
  state.student = no;
  renderDashboard();
  if (no != null) document.getElementById('studentPanel')?.focus();
}

/* CSV: 엑셀에서 한글이 깨지지 않게 BOM, 수식으로 읽히지 않게 = + - @ 앞에 ' */
function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
function downloadCsv() {
  const head = ['날짜', '시간', '번호', '단원', '영역', '단계', '문항', '문항 번호', '결과', '학생 답', '스스로 평가'];
  const lines = [head.map(csvCell).join(',')];
  const sorted = [...state.rows].sort((a, b) => a.student_no - b.student_no || String(a.created_at).localeCompare(String(b.created_at)));
  for (const r of sorted) {
    const d = dateParts(r.created_at);
    const self = kindOf(r) === 'self';
    lines.push([d.date, d.time, r.student_no, r.unit, skillText(r), stageText(r), itemText(r), r.item_id, resultText(r), self ? '' : (r.answer || ''), RATE_NAMES[r.self_rating] || ''].map(csvCell).join(','));
  }
  const blob = new Blob(['﻿' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `english-review-5_${state.code}_${dateParts(new Date().toISOString()).date}.csv` });
  document.body.append(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

function classBar() {
  const cur = state.classes.find((c) => c.code === state.code);
  const adding = h('div', { class: 'class-add', hidden: true }, classForm((code) => { state.code = code; remember(code); render(); }));
  return [
    h('div', { class: 'class-bar' },
      h('div', { class: 'class-now' },
        h('span', { class: 'class-label', text: '학급 코드' }),
        h('strong', { class: 'class-code', text: state.code }),
        cur?.name ? h('span', { class: 'class-name', text: cur.name }) : null),
      h('div', { class: 'class-tools' },
        state.classes.length > 1
          ? h('label', { class: 'class-pick' }, h('span', { text: '다른 학급' }),
              h('select', { onchange: (e) => { state.code = e.target.value; state.student = null; remember(state.code); render(); } },
                state.classes.map((c) => h('option', { value: c.code, selected: c.code === state.code, text: c.name ? `${c.code} · ${c.name}` : c.code }))))
          : null,
        h('button', { class: 'btn btn-line', type: 'button', text: '새 학급 만들기', onclick: () => { adding.hidden = !adding.hidden; } }))),
    adding,
  ];
}

function renderDashboard() {
  const rows = state.rows;
  const students = new Set(rows.map((r) => r.student_no));
  const last = rows.length ? rows[rows.length - 1].created_at : null;
  const head = [
    h('h1', { text: '학생별 학습 결과' }),
    classBar(),
  ];
  const tools = h('div', { class: 'btn-row tight dash-tools' },
    h('button', { class: 'btn btn-line', type: 'button', text: '다시 불러오기', onclick: () => openClass(state.code) }),
    h('button', { class: 'btn btn-line', type: 'button', text: 'CSV 내려받기', disabled: !rows.length, onclick: downloadCsv }));
  if (!rows.length) {
    mount(app, head,
      stateBox({
        title: '학생에게 주소와 학급 코드를 알려 주세요',
        text: '아직 이 학급의 학생 기록이 없어요. 학생이 문제를 풀면 1~2초 뒤 서버에 저장되고, "다시 불러오기"를 누르면 여기에 나타나요.',
        steps: [
          h('span', {}, '학생 화면 주소: ', h('a', { href: STUDENT_URL, text: STUDENT_URL })),
          h('span', {}, '학급 코드 ', h('strong', { class: 'en', text: state.code }), '와 자기 번호(1~40)를 적고 들어가요.'),
          '학생이 몇 문제 푼 뒤 아래 "다시 불러오기"를 눌러요.',
        ],
        actions: [h('button', { class: 'btn btn-line', type: 'button', text: '주소와 학급 코드 복사',
          onclick: async () => { try { await navigator.clipboard.writeText(`${STUDENT_URL}
학급 코드: ${state.code}`); toast('복사했어요. 학급 게시판이나 칠판에 붙여 넣으세요.', 3000); } catch { toast('복사하지 못했어요. 주소를 직접 적어 주세요.'); } } })],
      }),
      tools);
    return;
  }
  const d = dateParts(last);
  mount(app, head,
    h('p', { class: 'dash-sum' },
      h('strong', { text: `학생 ${students.size}명` }), ` · 기록 ${rows.length}개 · 마지막 기록 ${d.date} ${d.time}`),
    tools,
    h('h2', { text: '번호 × 단원 × 영역 정답률' }),
    h('p', { class: 'muted small', text: '칸의 큰 숫자는 정답률(%), 작은 숫자는 맞힌 수/푼 수예요. 진단·보충 학습 문제는 넣지 않았어요(학생 화면과 같은 기준). 번호를 누르면 그 학생의 학습 기록이 아래에 열려요. 표를 내려도 머리글(단원·영역)과 번호 칸은 그대로 보여요.' }),
    legend(),
    needHelp(rows),
    sortTools(rows),
    studentList(rows, sortedStudents(rows)),
    h('p', { class: 'muted small hm-mobile-note', text: '단원별 자세한 표는 아래에서 옆으로 밀어 보세요.' }),
    heatmap(rows),
    state.student != null ? studentPanel(state.student) : null,
    h('h2', { text: '자주 틀린 문항 (상위 10개)' }),
    wrongRanking(rows));
}

async function openClass(code) {
  state.code = code;
  remember(code);
  mount(app, h('h1', { text: '학생별 학습 결과' }), classBar(), h('p', { class: 'muted', text: '학생 기록을 불러오는 중…' }));
  try {
    await loadRows(code);
    if (state.student != null && !state.rows.some((r) => r.student_no === state.student)) state.student = null;
    renderDashboard();
  } catch (err) {
    console.warn(err);
    mount(app, h('h1', { text: '학생별 학습 결과' }), classBar(),
      stateBox({ tone: 'warn', role: 'alert', title: '기록을 다시 불러와 주세요', text: loadMessage(err),
        steps: ['인터넷 연결을 확인해요.', '"다시 불러오기"를 눌러요. 학생 기록은 학생 기기와 서버에 그대로 있어요.'],
        actions: [h('button', { class: 'btn', type: 'button', text: '다시 불러오기', onclick: () => openClass(code) })] }));
  }
}

/* ---------- 시작 ---------- */
async function render() {
  renderWho();
  if (!user) { viewLogin(); return; }
  try {
    await loadClasses();
  } catch (err) {
    console.warn(err);
    mount(app, h('h1', { text: '교사 화면' }),
      h('div', { class: 'notice notice-error' }, h('p', { text: loadMessage(err) })),
      h('button', { class: 'btn', type: 'button', text: '다시 불러오기', onclick: () => render() }));
    return;
  }
  if (!state.classes.length) { viewNoClass(); return; }
  const want = state.code || recalled();
  const code = state.classes.some((c) => c.code === want) ? want : state.classes[0].code;
  await openClass(code);
}

async function start() {
  if (!dbReady()) { viewNoDb(); return; }
  try {
    [db, units] = await Promise.all([getClient('teacher'), loadUnits().catch(() => [])]);
  } catch (err) {
    console.warn(err);
    viewFatal('로그인 도구를 불러오지 못했어요. 인터넷 연결을 확인하고 다시 시도해 주세요.');
    return;
  }
  // 메일 링크로 돌아왔을 때 주소 뒤 오류(만료된 링크 등)
  const hash = new URLSearchParams(location.hash.replace(/^#/, ''));
  const linkError = hash.get('error_description');
  if (linkError) history.replaceState(null, '', location.pathname);
  const { data } = await db.auth.getSession();
  user = data.session?.user || null;
  if (location.hash.includes('access_token')) history.replaceState(null, '', location.pathname);
  // 로그인은 로그인 버튼에서 직접 처리하고, 여기서는 다른 탭에서 로그아웃했거나 세션이 끝난 것만 받음
  db.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT' && user) { user = null; state.code = null; render(); }
  });
  if (!user && linkError) { renderWho(); viewLogin(`메일 링크로 들어오지 못했어요. 링크가 오래되었을 수 있어요. 아래에서 로그인해 주세요. (${linkError})`); return; }
  render();
}

start();
