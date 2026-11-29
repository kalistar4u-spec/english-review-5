// 기기 안 저장(localStorage). 이름 등 개인정보는 저장하지 않고 학급 코드와 번호만 둠
// er5.student  : { classCode, studentNo }
// er5.attempts : [{ unit, skill, level, itemId, correct, answer, selfRating, at, classCode, studentNo, sent }]
//   level 은 그때 학생이 고른 단계(basic 기초 / core 기본 / challenge 도전)
// er5.stages   : { "학급코드-번호": { 단원: { stage, from: 'diagnose'|'self', score, at } } }
//   sent=false 는 아직 서버(Supabase)로 보내지 않은 기록. js/db.js 가 보내고 true 로 바꿈(이 목록이 곧 재전송 큐)
//   sent='bad' 는 서버가 형식 오류로 거절한 기록(다시 보내지 않음)
//   lid 는 기기 안에서만 쓰는 기록 번호(보낸 기록 표시용)

const STUDENT_KEY = 'er5.student';
const ATTEMPTS_KEY = 'er5.attempts';
const STAGES_KEY = 'er5.stages';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const newId = () => (globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`);
// 새 기록을 쌓았음을 알림(js/db.js 가 듣고 잠시 뒤 서버로 보냄)
const notifySaved = () => { try { window.dispatchEvent(new Event('er5:saved')); } catch {} };

export function getStudent() {
  const s = read(STUDENT_KEY, null);
  return s && s.classCode && s.studentNo ? s : null;
}

export function saveStudent(classCode, studentNo) {
  return write(STUDENT_KEY, { classCode, studentNo });
}

export function getAttempts() {
  const list = read(ATTEMPTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

// 이 학생(학급 코드+번호)의 기록만
export function myAttempts(student = getStudent()) {
  if (!student) return [];
  return getAttempts().filter((a) => a.classCode === student.classCode && a.studentNo === student.studentNo);
}

// 한 문항 결과 쌓기. 저장 실패면 false
export function addAttempt({ unit, skill, level, itemId, correct, answer, selfRating }) {
  const student = getStudent();
  const list = getAttempts();
  list.push({
    lid: newId(),
    unit,
    skill,
    level,
    itemId,
    correct: !!correct,
    answer: String(answer ?? ''),
    selfRating: selfRating || null,
    at: new Date().toISOString(),
    classCode: student ? student.classCode : null,
    studentNo: student ? student.studentNo : null,
    sent: false,
  });
  const ok = write(ATTEMPTS_KEY, list);
  if (ok) notifySaved();
  return ok;
}

export function summarize(list) {
  const total = list.length;
  const right = list.filter((a) => a.correct).length;
  return { total, right };
}

// 단원별 단계(기초/기본/도전). 진단 퀴즈로 추천받거나 학생이 직접 바꿈
export const STAGES = ['basic', 'core', 'challenge'];

function stageKey(student) {
  return student ? `${student.classCode}-${student.studentNo}` : null;
}

export function getStage(unit, student = getStudent()) {
  const key = stageKey(student);
  if (!key) return null;
  const all = read(STAGES_KEY, {});
  const s = all?.[key]?.[unit];
  return s && STAGES.includes(s.stage) ? s : null;
}

export function setStage(unit, stage, { from = 'self', score = null } = {}, student = getStudent()) {
  const key = stageKey(student);
  if (!key || !STAGES.includes(stage)) return false;
  const all = read(STAGES_KEY, {}) || {};
  all[key] = all[key] || {};
  all[key][unit] = { stage, from, score, at: new Date().toISOString() };
  return write(STAGES_KEY, all);
}

// 스스로 평가(활동이 끝날 때 알아요/조금/어려워요)
// er5.reflections : [{ classCode, studentNo, unit, skill, rating: 'know'|'some'|'hard', score, total, at, sent }]
const REFLECT_KEY = 'er5.reflections';

export function getReflections(student = getStudent()) {
  const list = read(REFLECT_KEY, []);
  if (!Array.isArray(list) || !student) return [];
  return list.filter((r) => r.classCode === student.classCode && r.studentNo === student.studentNo);
}

export function saveReflection({ unit, skill, stage, rating, score, total }) {
  const student = getStudent();
  if (!student) return false;
  const list = read(REFLECT_KEY, []);
  const all = Array.isArray(list) ? list : [];
  all.push({ lid: newId(), classCode: student.classCode, studentNo: student.studentNo, unit, skill, stage: stage || null, rating, score, total, at: new Date().toISOString(), sent: false });
  const ok = write(REFLECT_KEY, all);
  if (ok) notifySaved();
  return ok;
}

/* ---------- 서버로 보낼 기록(재전송 큐) ---------- */
// 예전 기록에는 lid 가 없어서 시각·문항으로 구분
export const recKey = (kind, r) => r.lid || `${kind}|${r.at}|${r.itemId || ''}|${r.unit}|${r.skill}`;

// 아직 안 보낸 기록 전부(이 기기의 모든 번호). [{ kind: 'attempt'|'reflection', rec }]
export function unsentRecords() {
  const out = [];
  for (const a of getAttempts()) if (a && a.sent === false) out.push({ kind: 'attempt', rec: a });
  const refl = read(REFLECT_KEY, []);
  if (Array.isArray(refl)) for (const r of refl) if (r && r.sent === false) out.push({ kind: 'reflection', rec: r });
  return out;
}

// keys(Set of recKey) 에 든 기록의 sent 를 status(true 또는 'bad')로 바꿈
export function markSent(keys, status = true) {
  if (!keys.size) return true;
  let ok = true;
  for (const [storeKey, kind] of [[ATTEMPTS_KEY, 'attempt'], [REFLECT_KEY, 'reflection']]) {
    const list = read(storeKey, []);
    if (!Array.isArray(list)) continue;
    let changed = false;
    for (const r of list) {
      if (r && r.sent === false && keys.has(recKey(kind, r))) { r.sent = status; changed = true; }
    }
    if (changed) ok = write(storeKey, list) && ok;
  }
  return ok;
}
