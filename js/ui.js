// 화면 조각 만들기 도우미

export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// 화면 바꾸기: 배열은 펼치고 null/false는 빼고 넣음
export function mount(root, ...children) {
  root.replaceChildren(...children.flat(Infinity).filter((c) => c != null && c !== false));
}

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function sample(list, n) {
  return shuffle(list).slice(0, n);
}

let toastTimer = null;
export function toast(message, ms = 4000) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, ms);
}

// 진행 표시 (12/5): 한 줄 막대 대신 문제마다 칸 하나. 푼 칸은 맞으면 청록 ○, 틀리면 황토 △,
//   지금 문제는 굵은 테두리, 남은 칸은 회색. marks = 지금까지 푼 문제의 맞음/틀림(true/false, 건너뜀 null) 목록
//   문제가 14개보다 많으면 칸이 너무 좁아져서 예전처럼 한 줄 막대로 보여 줌
export function progress(current, total, label, marks = null) {
  const doneN = marks ? marks.length : current - 1;
  const text = h('span', { class: 'progress-text', text: `${label} ${current} / ${total}` });
  const aria = { role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(doneN),
    'aria-valuetext': `${total}문제 중 ${doneN}문제 풀었어요` };
  if (!marks || total > 14) {
    const pct = total ? Math.round((current / total) * 100) : 0;
    return [text, h('div', { class: 'bar', ...aria }, h('span', { style: `width:${pct}%` }))];
  }
  const cells = Array.from({ length: total }, (_, i) => {
    const state = i < marks.length ? (marks[i] == null ? 'skip' : marks[i] ? 'ok' : 'no') : i === current - 1 ? 'now' : 'todo';
    return h('span', { class: `step-cell is-${state}`, text: { ok: '○', no: '△', skip: '—' }[state] || '' });
  });
  return [text, h('div', { class: 'steps-bar', ...aria }, cells)];
}

// 빈 화면·오류 안내 상자 (12/3): "무슨 일인지" 한 줄보다 "지금 할 일"이 먼저 보이게
//   title: 굵은 제목(할 일 중심), text: 한 줄 이유, steps: 차례대로 할 일, actions: 버튼들
//   tone: 'info'(청록 띠) | 'warn'(황토 띠)
export function stateBox({ tone = 'info', title, text, steps, actions, role } = {}) {
  return h('div', { class: 'notice state-box' + (tone === 'warn' ? ' notice-warn' : ''), role: role || null },
    title ? h('p', { class: 'state-title' }, h('strong', { text: title })) : null,
    text ? h('p', { text }) : null,
    steps?.length ? h('ol', { class: 'state-steps' }, steps.map((s) => h('li', {}, s))) : null,
    actions?.length ? h('div', { class: 'btn-row state-actions' }, actions) : null);
}

// 답을 확인하자마자 지금 칸을 ○/△ 로 바꿈 (다음 문제로 넘어가기 전에도 보이게)
export function markProgress(root, ok) {
  const cell = root.querySelector('.steps-bar .step-cell.is-now');
  if (!cell) return;
  cell.className = `step-cell is-${ok ? 'ok' : 'no'}`;
  cell.textContent = ok ? '○' : '△';
}
