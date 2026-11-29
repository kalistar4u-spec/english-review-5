// 교사 화면 점검용 가짜 서버 (headless Edge 캡처에서 페이지 코드보다 먼저 실행)
// - 실제 Supabase 대신 fetch 를 가로채 가짜 학급 1개와 시험 학생 12명의 기록을 돌려줌
// - 실제 계정·실제 학생 기록은 쓰지 않음. 화면 모양과 계산(정답률·자주 틀린 문항·CSV)을 확인하는 용도
// 사용: tools/shots-08-db.json 의 init 에 이 파일 내용이 들어감. window.__mockEmpty = true 면 기록 없는 학급
(() => {
  const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];

  const xhr = new XMLHttpRequest();
  xhr.open('GET', 'data/units.json', false);
  xhr.send();
  const raw = JSON.parse(xhr.responseText);
  const units = Array.isArray(raw) ? raw : raw.units;

  const rows = [];
  const base = Date.parse('2026-11-24T09:10:00+09:00');
  const add = (r) => rows.push({ self_rating: null, answer: null, level: 'core', ...r });
  for (let no = 1; no <= 12; no++) {
    const skill = 0.35 + (no % 5) * 0.15; // 학생마다 다른 수준
    const level = skill < 0.5 ? 'basic' : skill > 0.8 ? 'challenge' : 'core';
    for (const u of units.filter((x) => x.unit <= (no % 3 === 0 ? 8 : 9))) {
      const words = (u.words || []).filter((w) => w.en && w.ko).slice(0, 6);
      const qa = [];
      for (const f of u.functions || []) for (const a of f.a || []) if (f.q) qa.push({ q: f.q, a });
      const day = base + (u.unit - 7) * 86400000 + no * 300000;
      let t = 0;
      const at = () => new Date(day + (t += 40000)).toISOString();
      const p = skill - (u.unit === 9 ? 0.2 : 0);
      add({ student_no: no, unit: u.unit, skill: 'diagnose', level: null, item_id: `u${u.unit}-diag-listen-${slug(words[0].en)}`, correct: rnd() < p, created_at: at() });
      for (const w of words.slice(0, 3)) {
        const ok = rnd() < p + 0.1;
        add({ student_no: no, unit: u.unit, skill: 'listen', level, item_id: `u${u.unit}-listen-meaning-${slug(w.en)}`, correct: ok, answer: ok ? w.ko : pick(words).ko, created_at: at() });
      }
      add({ student_no: no, unit: u.unit, skill: 'listen', level: null, item_id: `self:u${u.unit}-listen`, correct: null, answer: '2/3', self_rating: p > 0.7 ? 'know' : p > 0.45 ? 'some' : 'hard', created_at: at() });
      for (const x of qa.slice(0, 3)) {
        const ok = rnd() < p + 0.05;
        add({ student_no: no, unit: u.unit, skill: 'read', level, item_id: `u${u.unit}-read-qa-${slug(x.q)}-${slug(x.a)}`, correct: ok, answer: ok ? x.a : pick(qa).a, created_at: at() });
      }
      if (no % 4 !== 1) for (const w of words.slice(0, 2)) {
        const ok = rnd() < p;
        add({ student_no: no, unit: u.unit, skill: 'speak', level, item_id: `u${u.unit}-speak-${slug(w.en)}`, correct: ok, self_rating: ok ? 'know' : 'some', created_at: at() });
      }
      for (const w of words.slice(2, 6)) {
        const ok = rnd() < p - 0.1;
        add({ student_no: no, unit: u.unit, skill: 'write', level, item_id: `u${u.unit}-write-spell-${slug(w.en)}`, correct: ok, answer: ok ? w.en : w.en.replace(/[aeiou]/, ''), created_at: at() });
        if (!ok) add({ student_no: no, unit: u.unit, skill: 'write', level: null, item_id: `fix:u${u.unit}-write-spell-${slug(w.en)}`, correct: true, answer: w.en, created_at: at() });
      }
    }
  }
  rows.sort((a, b) => a.created_at.localeCompare(b.created_at));

  const b64 = (o) => btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  const exp = Math.floor(Date.now() / 1000) + 86400 * 30;
  const user = { id: '00000000-0000-4000-8000-000000000001', aud: 'authenticated', role: 'authenticated', email: 'teacher@example.test' };
  const token = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: user.id, role: 'authenticated', exp, email: user.email })}.c2ln`;
  if (!window.__mockLoggedOut) {
    localStorage.setItem('er5.teacher.auth', JSON.stringify({ access_token: token, refresh_token: 'mock', token_type: 'bearer', expires_in: 2592000, expires_at: exp, user }));
  }

  const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
  const real = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (!url.hostname.endsWith('.supabase.co')) return real(input, init);
    const method = (init.method || 'GET').toUpperCase();
    if (url.pathname.startsWith('/auth/v1/user')) return json(user);
    if (url.pathname.startsWith('/auth/v1/logout')) return new Response(null, { status: 204 });
    if (url.pathname === '/rest/v1/classes') {
      if (method === 'POST') return new Response(null, { status: 201 });
      return json([{ code: '5K3RM', name: '5학년 3반', created_at: '2026-11-23T08:00:00Z' }]);
    }
    if (url.pathname === '/rest/v1/attempts') {
      const offset = Number(url.searchParams.get('offset') || 0);
      return json(window.__mockEmpty || offset > 0 ? [] : rows);
    }
    return json({ message: 'mock: not found' }, 404);
  };
})();
