// 화면 전환 (주소 #/ 뒤를 보고 화면을 그림)
//   #/            입장(학급 코드+번호) 또는 단원 목록
//   #/enter       입장 화면
//   #/units       단원 목록
//   #/unit/7      단원 화면(영역 고르기)
//   #/unit/7/listen, read, speak, write   활동
//   #/unit/7/diagnose                    진단 5문항 → 단계 추천
//   #/notes                              오답 노트(단원·영역별)
//   #/fix/easy/7/write                   보충 학습(한 단계 쉬운 문제+힌트)
//   #/fix/retry/7/write                  오답 노트 다시 풀기
import { loadUnits, findUnit } from './data.js';
import { canSpeak, canRecognize, stopSpeaking } from './speech.js';
import { getStudent, saveStudent, myAttempts, addAttempt, getStage, setStage, unsentRecords } from './store.js';
import { STAGE_INFO, stageName } from './level.js';
import { h, mount, toast, stateBox } from './ui.js';
import * as listen from './activities/listen.js';
import * as read from './activities/read.js';
import * as speakAct from './activities/speak.js';
import * as write from './activities/write.js';
import * as diagnose from './activities/diagnose.js';
import * as remedial from './activities/remedial.js';
import { dbReady, classExists, startAutoSync, sync } from './db.js';
import { beginActivity, track, todayPlan, wrongNotes, groupNotes, itemLabel, skillBars, skillStats, SKILL_NAMES, SKILL_ORDER } from './feedback.js';

const app = document.getElementById('app');
const who = document.getElementById('who');

const SKILLS = [
  { key: 'listen', name: '듣기', desc: '단어와 질문을 듣고 알맞은 것 고르기', module: listen },
  { key: 'read', name: '읽기', desc: '질문과 대답 잇기, 문장 순서 맞추기', module: read },
  { key: 'speak', name: '말하기', desc: '원어민 소리를 듣고 따라 말하기', module: speakAct },
  { key: 'write', name: '쓰기', desc: '철자 빈칸 채우기, 단어 카드로 문장 만들기', module: write },
];

// 화면을 떠날 때 정리할 것(마이크·음성 인식·녹음)
let cleanup = null;
const setCleanup = (fn) => { cleanup = fn; };
function runCleanup() {
  const fn = cleanup;
  cleanup = null;
  try { fn?.(); } catch (err) { console.warn(err); }
}

function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function renderWho() {
  const s = getStudent();
  if (!s) { who.hidden = true; return; }
  who.hidden = false;
  mount(who, 
    h('span', {}, '학급 ', h('strong', { text: s.classCode }), ` · ${s.studentNo}번`),
    h('button', { class: 'link-btn', type: 'button', text: '번호 바꾸기', onclick: () => go('#/enter') }),
  );
}

function setTitle(text) {
  document.title = text ? `${text} · English Review 5` : 'English Review 5 · 5학년 영어 복습';
}

/* 입장 화면 */
function viewEnter() {
  setTitle('들어가기');
  const last = getStudent();
  const codeInput = h('input', {
    id: 'classCode', name: 'classCode', type: 'text', inputmode: 'text', autocomplete: 'off',
    autocapitalize: 'characters', spellcheck: 'false', maxlength: '12', value: last?.classCode || '',
    'aria-describedby': 'classCodeHint classCodeError',
  });
  const noInput = h('input', {
    id: 'studentNo', name: 'studentNo', type: 'number', inputmode: 'numeric', min: '1', max: '40',
    value: last?.studentNo || '', 'aria-describedby': 'studentNoError',
  });
  const codeErr = h('p', { class: 'error', id: 'classCodeError', hidden: true });
  const noErr = h('p', { class: 'error', id: 'studentNoError', hidden: true });

  const showErr = (input, el, msg) => {
    el.textContent = msg || '';
    el.hidden = !msg;
    input.setAttribute('aria-invalid', msg ? 'true' : 'false');
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submitBtn.disabled) return;
    const code = codeInput.value.trim().toUpperCase();
    const no = Number(noInput.value);
    let ok = true;
    if (!code) { showErr(codeInput, codeErr, '학급 코드를 적어 주세요.'); ok = false; }
    else if (!/^[A-Z0-9]{2,12}$/.test(code)) { showErr(codeInput, codeErr, '학급 코드는 영어 대문자와 숫자로만 적어요. (2~12자)'); ok = false; }
    else showErr(codeInput, codeErr, '');
    if (!noInput.value) { showErr(noInput, noErr, '내 번호를 적어 주세요.'); ok = false; }
    else if (!Number.isInteger(no) || no < 1 || no > 40) { showErr(noInput, noErr, '번호는 1부터 40 사이의 숫자예요.'); ok = false; }
    else showErr(noInput, noErr, '');
    if (!ok) { (codeErr.hidden ? noInput : codeInput).focus(); return; }
    // DB가 연결되어 있으면 선생님이 만든 학급 코드인지 확인(서버에 못 닿으면 그냥 들어가고 기록은 기기에 보관)
    if (dbReady()) {
      submitBtn.disabled = true;
      submitBtn.textContent = '학급 코드 확인 중…';
      const exists = await classExists(code);
      submitBtn.disabled = false;
      submitBtn.textContent = '들어가기';
      if (exists === false) {
        showErr(codeInput, codeErr, '이 학급 코드는 없어요. 선생님이 알려 준 코드를 다시 확인해 주세요.');
        codeInput.focus();
        return;
      }
      if (exists === null) toast('지금은 학급 코드를 확인할 수 없어요. 기록은 기기에 보관했다가 나중에 보낼게요.', 5000);
    }
    if (!saveStudent(code, no)) toast('이 기기에 번호를 기억하지 못했어요. 다음에 다시 적어야 해요.');
    renderWho();
    go('#/units');
  };
  const submitBtn = h('button', { class: 'btn', type: 'submit', text: '들어가기' });

  mount(app, 
    h('h1', { text: '학급 코드와 번호를 적어 주세요' }),
    h('p', { class: 'lead', text: '이름은 적지 않아요. 선생님이 알려 준 학급 코드와 내 번호만 있으면 돼요.' }),
    last
      ? h('div', { class: 'resume' },
          h('span', {}, '지난번에 쓴 번호: ', h('strong', { text: `${last.classCode} · ${last.studentNo}번` })),
          h('button', { class: 'btn btn-line', type: 'button', text: '이 번호로 들어가기', onclick: () => go('#/units') }))
      : null,
    h('form', { class: 'form', novalidate: true, onsubmit: submit },
      h('div', { class: 'field' },
        h('label', { for: 'classCode', text: '학급 코드' }),
        h('span', { class: 'hint', id: 'classCodeHint', text: '예: 5A3K' }),
        codeInput, codeErr),
      h('div', { class: 'field' },
        h('label', { for: 'studentNo', text: '번호' }),
        noInput, noErr),
      h('div', {}, submitBtn),
    ),
  );
}

/* 단원 목록 (12/3): 단원마다 네 영역을 했는지·정답률을 한 줄에 보여 줌 */
// 영역 한 칸: 안 함(점선, —) / 함(○ 정답률) / 50% 미만(△ 정답률, 황토)
function skillSeg(k, s) {
  const none = !s.total;
  const low = !none && s.pct < 50;
  return h('span', { class: 'seg' + (none ? ' none' : low ? ' low' : ' done') },
    h('span', { class: 'seg-name', text: SKILL_NAMES[k] }),
    none
      ? h('span', { class: 'seg-val' }, h('span', { 'aria-hidden': 'true', text: '—' }), h('span', { class: 'sr-only', text: '안 함' }))
      : h('span', { class: 'seg-val', text: `${low ? '△' : '○'} ${s.pct}%` }));
}

function viewUnits(units) {
  setTitle('단원 고르기');
  const mine = myAttempts();
  mount(app,
    todayBox(mine, units),
    h('h2', { class: 'units-h', text: '복습할 단원을 고르세요' }),
    h('p', { class: 'units-key muted small' },
      '영역 칸: ', h('strong', { text: '○' }), ' 했어요 · ', h('strong', { class: 'again-ink', text: '△' }), ' 50%보다 낮아요 · ', h('strong', { text: '—' }), ' 아직 안 했어요'),
    h('ul', { class: 'rows' },
      units.map((u) => {
        const st = skillStats(mine.filter((a) => a.unit === u.unit));
        const done = SKILL_ORDER.filter((k) => st[k].total).length;
        return h('li', { 'data-unit': String(u.unit) },
          h('a', { class: 'row-link', href: `#/unit/${u.unit}` },
            h('span', { class: 'row-num', text: String(u.unit) }),
            h('span', { class: 'row-main' },
              h('span', { class: 'row-title en', lang: 'en', text: u.title }),
              h('span', { class: 'row-topic', text: `${u.unit}단원 · ${u.topic}` })),
            h('span', { class: 'row-count' + (done ? '' : ' empty') },
              done === 4 ? h('strong', { text: '4영역 모두 했어요' }) : done ? `4영역 중 ${done}영역 했어요` : '아직 시작 전'),
            h('span', { class: 'segs' }, SKILL_ORDER.map((k) => skillSeg(k, st[k]))),
          ));
      })),
  );
}

/* 오늘 할 일: 이어서 하기, 가장 약한 영역·단원, 오답 노트 */
function todayBox(mine, units) {
  const plan = todayPlan(mine, units);
  if (plan.empty) {
    const u = plan.first;
    return h('section', { class: 'today' },
      h('h1', { text: '오늘 할 일' }),
      stateBox({
        title: '처음이네요. 7단원부터 시작해요',
        text: '아직 푼 문제가 없어요. 문제를 풀면 여기에 영역별 정답률과 다시 풀 문제가 나타나요.',
        steps: [`${u.unit}단원에 들어가요.`, '진단 5문제로 내 단계(기초·기본·도전)를 정해요.', '듣기부터 차례로 풀어요.'],
        actions: [h('a', { class: 'btn', href: `#/unit/${u.unit}` }, `${u.unit}단원부터 시작하기`)],
      }));
  }
  const { notes } = wrongNotes(mine, units);
  const todo = [];
  if (plan.next) {
    const { unit: u, skill } = plan.next;
    todo.push({
      label: '이어서 하기',
      text: skill
        ? `지난번에 ${plan.last.unit.unit}단원 ${SKILL_NAMES[plan.last.skill]}를 했어요. 이어서 ${u.unit}단원 ${SKILL_NAMES[skill]}를 해 보세요.`
        : `${plan.last.unit.unit}단원 네 영역을 모두 했어요. 다음은 ${u.unit}단원이에요.`,
      href: skill ? `#/unit/${u.unit}/${skill}` : `#/unit/${u.unit}`,
      btn: skill ? `${u.unit}단원 ${SKILL_NAMES[skill]} 하기` : `${u.unit}단원 열기`,
    });
  }
  if (plan.weakSkill && plan.weakUnit) {
    const s = plan.overall[plan.weakSkill];
    const wu = plan.weakUnit;
    const has = notes.some((n) => n.unit === wu.unit.unit && n.skill === plan.weakSkill);
    todo.push({
      label: '가장 약한 곳',
      text: `가장 약한 영역은 ${SKILL_NAMES[plan.weakSkill]}(${s.pct}%)예요. 그중 ${wu.unit.unit}단원이 ${wu.pct}%로 가장 낮아요.`,
      href: has ? `#/fix/easy/${wu.unit.unit}/${plan.weakSkill}` : `#/unit/${wu.unit.unit}/${plan.weakSkill}`,
      btn: has ? `${wu.unit.unit}단원 ${SKILL_NAMES[plan.weakSkill]} 보충 학습` : `${wu.unit.unit}단원 ${SKILL_NAMES[plan.weakSkill]} 다시 하기`,
      warn: true,
    });
  } else {
    todo.push({ label: '가장 약한 곳', text: '80%보다 낮은 영역이 없어요. 아직 안 한 단원이나 도전 단계를 해 보세요.' });
  }
  todo.push(notes.length
    ? { label: '오답 노트', text: `다시 풀 문제가 ${notes.length}개 있어요.`, href: '#/notes', btn: '오답 노트 보기' }
    : { label: '오답 노트', text: '지금은 다시 풀 문제가 없어요.', href: '#/notes', btn: '오답 노트 보기', line: true });

  return h('section', { class: 'today' },
    h('h1', { text: '오늘 할 일' }),
    h('p', { class: 'today-lead', text: '1번부터 차례로 해 보세요. 버튼을 누르면 바로 시작해요.' }),
    h('ol', { class: 'todo' }, todo.map((t, i) => h('li', { class: t.warn ? 'warn' : '' },
      h('span', { class: 'todo-n', text: String(i + 1) }),
      h('div', { class: 'todo-body' },
        h('span', { class: 'todo-label', text: t.label }),
        h('p', { text: t.text })),
      t.href ? h('a', { class: 'btn' + (i === 0 ? '' : ' btn-line'), href: t.href, text: t.btn }) : null))),
    h('h2', { text: '영역별 정답률 (모든 단원)' }),
    skillBars(plan.overall, { caption: '모든 단원 영역별 정답률' }),
    h('p', { class: 'muted small', text: `지금까지 ${mine.filter((a) => a.skill in SKILL_NAMES && a.level !== 'remedial').length}문제를 풀었어요. 진단과 보충 학습 문제는 정답률에 넣지 않아요.` }));
}

/* 오답 노트 */
function viewNotes(units) {
  setTitle('오답 노트');
  const mine = myAttempts();
  const { notes, fixed } = wrongNotes(mine, units);
  const head = [
    h('a', { class: 'back', href: '#/units' }, h('span', { class: 'arrow', 'aria-hidden': 'true', text: '←' }), '단원 목록으로'),
    h('h1', { text: '오답 노트' }),
    h('p', { class: 'lead', text: '틀린 문제를 단원·영역별로 모았어요. "다시 풀기"로 맞히면 노트에서 빠져요. 어려우면 "보충 학습"으로 쉬운 문제와 힌트부터 풀어요.' }),
  ];
  if (!mine.some((a) => a.skill in SKILL_NAMES)) {
    mount(app, head, stateBox({
      title: '먼저 문제를 풀어 보세요',
      text: '아직 푼 문제가 없어서 오답 노트가 비어 있어요. 문제를 풀다 틀리면 여기에 저절로 모여요.',
      actions: [h('a', { class: 'btn', href: '#/unit/7/listen', text: '7단원 듣기부터 풀기' }), h('a', { class: 'btn btn-line', href: '#/units', text: '단원 고르기' })],
    }));
    return;
  }
  if (!notes.length) {
    mount(app, head, stateBox({
      title: '다시 풀 문제가 없어요. 다음 단원으로 가요',
      text: fixed ? `틀렸던 문제 ${fixed}개를 다시 풀어서 모두 고쳤어요. 잘했어요.` : '푼 문제를 모두 맞혔어요.',
      actions: [h('a', { class: 'btn', href: '#/units', text: '안 한 영역 고르기' })],
    }));
    return;
  }
  const groups = groupNotes(notes);
  const byUnit = new Map();
  for (const g of groups) {
    if (!byUnit.has(g.unit)) byUnit.set(g.unit, []);
    byUnit.get(g.unit).push(g);
  }
  mount(app, head,
    h('p', { class: 'note-sum' }, h('strong', { text: `다시 풀 문제 ${notes.length}개` }), fixed ? ` · 고친 문제 ${fixed}개` : ''),
    [...byUnit].map(([unitNo, gs]) => {
      const u = findUnit(units, unitNo);
      return h('section', { class: 'note-unit', 'data-unit': String(unitNo) },
        h('h2', {}, `${unitNo}단원 `, h('span', { class: 'en muted', lang: 'en', text: u?.title || '' })),
        gs.map((g) => h('div', { class: 'note-group' },
          h('div', { class: 'note-head' },
            h('h3', { text: `${SKILL_NAMES[g.skill]} · ${g.items.length}문제` }),
            h('div', { class: 'note-btns' },
              h('a', { class: 'btn', href: `#/fix/easy/${g.unit}/${g.skill}`, text: '보충 학습' }),
              h('a', { class: 'btn btn-line', href: `#/fix/retry/${g.unit}/${g.skill}`, text: '다시 풀기' }))),
          h('ul', { class: 'review' }, g.items.map((n) => {
            const l = itemLabel(n);
            return h('li', {},
              h('span', { class: 'en', lang: 'en', text: l.main }),
              l.sub ? h('span', { text: ` ${l.sub}` }) : null,
              n.mine ? h('span', { class: 'mine', text: `내 답: ${n.mine}` }) : null,
              n.wrongTimes > 1 || n.easyDone
                ? h('span', { class: 'note-tags' },
                    n.wrongTimes > 1 ? h('span', { class: 'tag-mini', text: `${n.wrongTimes}번 틀림` }) : null,
                    n.easyDone ? h('span', { class: 'tag-mini ok', text: '보충 학습 맞힘 · 다시 풀기로 확인' }) : null)
                : null);
          })))));
    }));
}

/* 보충 학습 / 다시 풀기 */
function viewFix(units, mode, unit, skill) {
  if (!['easy', 'retry'].includes(mode) || !(skill in SKILL_NAMES)) { go('#/notes'); return; }
  setTitle(`${unit.unit}단원 ${SKILL_NAMES[skill]} ${mode === 'easy' ? '보충 학습' : '다시 풀기'}`);
  const { notes } = wrongNotes(myAttempts(), units);
  let warned = false;
  const record = (attempt) => {
    const ok = addAttempt(attempt);
    if (!ok && !warned) { warned = true; toast('기록을 저장하지 못했어요. 계속 풀 수는 있어요.'); }
    return ok;
  };
  remedial.run(app, {
    mode, unit, skill, units, notes, record,
    onBack: () => go(`#/unit/${unit.unit}`),
    onAgain: (m) => go(`#/fix/${m}/${unit.unit}/${skill}`),
    onChallenge: () => go(`#/unit/${unit.unit}/${skill}`),
  });
}

/* 단원 화면: 영역 고르기 */
function viewUnit(unit) {
  setTitle(`${unit.unit}단원`);
  const mine = myAttempts().filter((a) => a.unit === unit.unit);
  const keys = (unit.functions || []).filter((f) => f.q || (f.a && f.a.length));
  mount(app, 
    h('a', { class: 'back', href: '#/units' }, h('span', { class: 'arrow', 'aria-hidden': 'true', text: '←' }), '단원 목록으로'),
    h('h1', {}, h('span', { class: 'unit-badge', text: `${unit.unit}단원` }), h('span', { class: 'en', lang: 'en', text: unit.title })),
    h('p', { class: 'lead', text: unit.topic }),
    keys.length
      ? [
          h('h2', { text: '핵심 표현' }),
          h('ul', { class: 'keys' }, keys.map((f) =>
            h('li', {},
              h('span', { class: 'label', text: f.label }),
              h('span', { class: 'en', lang: 'en', text: [f.q, ...(f.a || [])].filter(Boolean).join('  /  ') })))),
        ]
      : null,
    stageSection(unit),
    h('h2', { text: '무엇을 할까요?' }),
    h('p', { class: 'muted skills-sum', text: skillSum(mine) }),
    h('ul', { class: 'skills' },
      SKILL_ORDER.map((key) => {
        const sk = SKILLS.find((x) => x.key === key);
        const s = skillStats(mine.filter((a) => a.skill === key))[key];
        const none = !s.total;
        const low = !none && s.pct < 50;
        let note = null;
        if (key === 'listen' && !canSpeak()) note = '이 브라우저는 소리가 나오지 않아 글자로 풀어요';
        else if (key === 'speak' && !canRecognize()) note = '녹음해서 스스로 평가해요';
        return h('li', {},
          h('button', {
            class: 'skill' + (none ? ' none' : low ? ' low' : ' done'), type: 'button', disabled: !sk.module,
            onclick: () => go(`#/unit/${unit.unit}/${key}`),
          },
            h('span', { class: 'skill-main' },
              h('span', { class: 'name', text: sk.name }),
              h('span', { class: 'desc', text: sk.desc }),
              note ? h('span', { class: 'stat', text: note }) : null),
            h('span', { class: 'skill-prog' },
              h('span', { class: 'skill-pct', text: none ? '아직 안 했어요' : `${low ? '△' : '○'} ${s.pct}%` }),
              h('span', { class: 'sb-track', 'aria-hidden': 'true' },
                none ? null : h('span', { class: 'sb-fill' + (low ? ' low' : ''), style: `width:${Math.max(s.pct, 3)}%` })),
              none ? null : h('span', { class: 'skill-n', text: `${s.total}문제 중 ${s.right}개 맞힘` }))));
      })),
    unitNotes(unit),
    canRecognize() ? null : h('p', { class: 'muted', text: '이 브라우저는 음성 인식이 되지 않아요. 말하기는 녹음한 내 목소리와 원어민 소리를 번갈아 듣고 스스로 평가해요.' }),
  );
}

// 단원 화면: 네 영역 중 몇 영역을 했는지 한 줄
function skillSum(mine) {
  const st = skillStats(mine);
  const done = SKILL_ORDER.filter((k) => st[k].total);
  if (!done.length) return '듣기 → 말하기 → 읽기 → 쓰기 차례로 해 보세요. 아직 한 영역이 없어요.';
  if (done.length === 4) return '네 영역을 모두 했어요. △ 표시가 있는 영역을 한 번 더 해 보세요.';
  const left = SKILL_ORDER.filter((k) => !st[k].total).map((k) => SKILL_NAMES[k]).join(', ');
  return `4영역 중 ${done.length}영역 했어요. 남은 영역: ${left}`;
}

// 단원 화면 아래: 이 단원에서 다시 풀 문제
function unitNotes(unit) {
  const units = [unit];
  const { notes } = wrongNotes(myAttempts().filter((a) => a.unit === unit.unit), units);
  if (!notes.length) return null;
  return h('div', { class: 'notice notice-warn unit-notes' },
    h('p', { text: `이 단원에서 다시 풀 문제가 ${notes.length}개 있어요. 보충 학습으로 쉬운 문제와 힌트부터 풀어 보세요.` }),
    h('a', { class: 'btn btn-line', href: '#/notes', text: '오답 노트 보기' }));
}

/* 단계: 진단 전이면 진단 안내, 정했으면 지금 단계와 바꾸기 버튼 */
function stageSection(unit) {
  const cur = getStage(unit.unit);
  const pick = (s) => {
    if (!setStage(unit.unit, s, { from: 'self' })) toast('단계를 이 기기에 저장하지 못했어요. 이번에만 적용돼요.');
    else toast(`${stageName(s)} 단계로 바꿨어요.`, 2500);
    render();
  };
  if (!cur) {
    return h('section', { class: 'stage-box' },
      h('h2', { text: '내 단계 정하기' }),
      h('p', { text: '처음이면 진단 5문제(듣기·읽기·쓰기)를 풀어 보세요. 맞힌 수로 알맞은 단계를 알려 줘요.' }),
      h('div', { class: 'btn-row' },
        h('a', { class: 'btn', href: `#/unit/${unit.unit}/diagnose`, text: '진단 5문제 풀기' }),
        h('button', { class: 'btn btn-line', type: 'button', text: '건너뛰고 기본 단계로', onclick: () => pick('core') })));
  }
  const how = cur.from === 'diagnose' ? `진단에서 ${cur.score}/5 맞혀 추천받았어요.` : '내가 고른 단계예요.';
  return h('section', { class: 'stage-box' },
    h('h2', {}, '내 단계: ', h('span', { class: 'stage-now', text: STAGE_INFO[cur.stage].name })),
    h('p', { class: 'muted' }, `${STAGE_INFO[cur.stage].desc} ${how} `,
      h('a', { href: `#/unit/${unit.unit}/diagnose`, text: '진단 다시 하기' })),
    diagnose.stageButtons(null, cur.stage, pick));
}

/* 활동 */
function viewActivity(unit, units, key) {
  const isDiag = key === 'diagnose';
  const sk = isDiag ? { name: '진단', module: diagnose } : SKILLS.find((s) => s.key === key && s.module);
  if (!sk) { go(`#/unit/${unit.unit}`); return; }
  setTitle(`${unit.unit}단원 ${sk.name}`);
  const stage = getStage(unit.unit)?.stage || 'core';
  let warned = false;
  if (!isDiag) beginActivity({ unit: unit.unit, skill: key, stage });
  // 기록의 level 은 그때 학생의 단계 (진단은 'diagnose')
  const record = (attempt) => {
    const full = { ...attempt, level: isDiag ? 'diagnose' : stage };
    if (!isDiag) track(full);
    const ok = addAttempt(full);
    if (!ok && !warned) { warned = true; toast('기록을 저장하지 못했어요. 계속 풀 수는 있어요.'); }
    return ok;
  };
  const onStage = (s, info) => {
    if (!setStage(unit.unit, s, info)) toast('단계를 이 기기에 저장하지 못했어요. 이번에만 적용돼요.');
    go(`#/unit/${unit.unit}`);
  };
  sk.module.run(app, { unit, units, record, stage, currentStage: getStage(unit.unit)?.stage, setCleanup, onStage, onBack: () => go(`#/unit/${unit.unit}`) });
}

function viewError(err) {
  setTitle('오류');
  console.warn(err);
  mount(app,
    h('h1', { text: '인터넷 연결을 확인해 주세요' }),
    stateBox({
      tone: 'warn', role: 'alert',
      title: '학습 내용을 불러오지 못했어요',
      text: '지금까지 푼 기록은 이 기기에 그대로 있어요.',
      steps: ['화면 오른쪽 아래 와이파이가 연결되어 있는지 봐요.', '아래 "다시 불러오기"를 눌러요.', '두세 번 해도 안 되면 선생님께 이 화면을 보여 드려요.'],
      actions: [h('button', { class: 'btn', type: 'button', text: '다시 불러오기', onclick: () => render() })],
    }),
  );
}

async function render() {
  runCleanup();
  stopSpeaking();
  renderWho();
  renderNet();
  const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  const student = getStudent();

  if (parts[0] === 'enter' || !student) { delete document.body.dataset.unit; viewEnter(); return; }

  let units;
  try {
    units = await loadUnits();
  } catch (err) {
    viewError(err);
    return;
  }

  // 단원 색 (12/1): 단원 화면·활동·보충 학습이면 body에 단원 번호를 달아 그 단원 배경색을 씀
  const unitNo = parts[0] === 'unit' ? parts[1] : parts[0] === 'fix' ? parts[2] : null;
  if (unitNo && findUnit(units, unitNo)) document.body.dataset.unit = String(findUnit(units, unitNo).unit);
  else delete document.body.dataset.unit;

  if (parts[0] === 'notes') {
    viewNotes(units);
  } else if (parts[0] === 'fix') {
    const unit = findUnit(units, parts[2]);
    if (!unit) { go('#/notes'); return; }
    viewFix(units, parts[1], unit, parts[3]);
  } else if (parts[0] === 'unit') {
    const unit = findUnit(units, parts[1]);
    if (!unit) { go('#/units'); return; }
    if (parts[2]) viewActivity(unit, units, parts[2]);
    else viewUnit(unit);
  } else {
    viewUnits(units);
  }
  window.scrollTo(0, 0);
}

/* 저장 상태 줄 (12/3): 인터넷이 끊기거나 기록을 못 보냈을 때 화면 위에 남아 있는 안내.
   알림 띠(4초 뒤 사라짐) 대신 "계속 풀어도 된다"와 "지금 다시 보내기"를 보여 줌 */
const net = document.getElementById('net');
const netState = { offline: !navigator.onLine, left: 0, failed: false, missingClass: false };
function renderNet() {
  const { offline, failed, missingClass } = netState;
  const left = unsentRecords().length;
  if (!getStudent() || (!offline && !failed)) { net.hidden = true; return; }
  net.hidden = false;
  const title = offline ? '인터넷이 끊겼어요. 계속 풀어도 돼요' : missingClass ? '학급 코드를 확인해 주세요' : '기록을 아직 보내지 못했어요. 계속 풀어도 돼요';
  const text = missingClass
    ? `선생님 화면에 이 학급 코드가 없어요. 기록 ${left}개는 이 기기에 있어요. "번호 바꾸기"에서 학급 코드를 다시 적거나 선생님께 여쭤 보세요.`
    : `푼 기록 ${left}개를 이 기기에 모아 두었어요. 인터넷이 연결되면 저절로 선생님께 보내요.`;
  const btn = h('button', { class: 'btn btn-line', type: 'button', text: '지금 다시 보내기',
    onclick: async (e) => { e.currentTarget.disabled = true; e.currentTarget.textContent = '보내는 중…'; await sync({ quiet: true }); } });
  mount(net, h('div', { class: 'net-box' },
    h('span', { class: 'net-mark', 'aria-hidden': 'true', text: '△' }),
    h('div', { class: 'net-body' }, h('strong', { text: title }), h('p', { text })),
    dbReady() && !missingClass && !offline ? btn : null));
}
window.addEventListener('offline', () => { netState.offline = true; renderNet(); });
window.addEventListener('online', () => { netState.offline = false; renderNet(); });
window.addEventListener('er5:sync', (e) => {
  const d = e.detail || {};
  const wasFailed = netState.failed;
  netState.left = d.left || 0;
  netState.failed = d.failed > 0;
  netState.missingClass = !!d.missingClass;
  if (wasFailed && !netState.failed && d.sent) toast(`모아 둔 기록 ${d.sent}개를 선생님께 보냈어요.`, 3500);
  renderNet();
});

// 교사 가입·로그인 메일의 링크가 첫 화면으로 돌아오면(토큰이 주소 뒤에 붙어 옴) 교사 화면으로 넘김
if (/(^|[#&])(access_token|error_description|error_code)=/.test(location.hash)) {
  location.replace('teacher.html' + location.hash);
} else {
  window.addEventListener('hashchange', render);
  render();
  startAutoSync();
}
