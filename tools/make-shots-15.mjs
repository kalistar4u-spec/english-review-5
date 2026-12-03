// 12/3 디자인 깎기 2차 캡처 시나리오
// 사용: node tools/make-shots-15.mjs <앞부분 예: 15-progress-before> <화면,...> [pc,whale,mobile] > tools/shots-tmp.json
//       node tools/capture.mjs tools/shots-tmp.json
// 화면: units unit empty notes-empty speak-nomic error offline teacher teacher-student teacher-empty result
// 크기: pc 1280×800, whale(웨일북) 1366×768, mobile 390×844 — 안 주면 셋 다
// 실제 Supabase로 시험 기록이 가지 않게, 학생 화면은 모두 서버 요청을 끊은 상태(=네트워크 끊김)로 찍음
import { readFileSync } from 'node:fs';
const [prefix, only, sizes] = process.argv.slice(2);
const mock = readFileSync('tools/mock-teacher.js', 'utf8');
const seed = "fetch('tools/seed-feedback.json').then(r=>r.json()).then(j=>{localStorage.clear();localStorage.setItem('er5.student',JSON.stringify(j.student));localStorage.setItem('er5.attempts',JSON.stringify(j.attempts.map(a=>({...a,sent:true}))));localStorage.setItem('er5.stages',JSON.stringify(j.stages));})";
const fresh = "localStorage.clear(); localStorage.setItem('er5.student', JSON.stringify({classCode:'5A3K',studentNo:1}))";
// 서버 요청 끊기(오프라인처럼): supabase 주소로 가는 fetch 는 실패
const offline = "(()=>{const f=window.fetch;window.fetch=(u,...r)=>/supabase\\.co/.test(String(u&&u.url||u))?Promise.reject(new TypeError('Failed to fetch')):f(u,...r);})();";
const W = "const w=(t=200)=>new Promise(r=>setTimeout(r,t));";
const next = "[...document.querySelectorAll('.btn')].find(b=>!b.hidden&&/다음 문제|결과 보기/.test(b.textContent))";
const screens = {
  units: { hash: '#/units', setup: [seed], init: offline },
  unit: { hash: '#/unit/9', setup: [seed], init: offline },
  unit8: { hash: '#/unit/8', setup: [seed], init: offline },
  empty: { hash: '#/units', setup: [fresh], init: offline },
  'notes-empty': { hash: '#/notes', setup: [fresh], init: offline },
  // 음성 인식·녹음 모두 없는 브라우저
  'speak-nomic': { hash: '#/unit/10/speak', setup: [fresh], init: offline + "delete window.SpeechRecognition;delete window.webkitSpeechRecognition;delete window.MediaRecorder;try{Object.defineProperty(navigator,'mediaDevices',{value:undefined})}catch{}" },
  // 학습 내용(units.json)을 못 불러옴
  error: { hash: '#/units', setup: [fresh], init: "(()=>{const f=window.fetch;window.fetch=(u,...r)=>/units\\.json/.test(String(u&&u.url||u))?Promise.reject(new TypeError('Failed to fetch')):f(u,...r);})();" },
  // 인터넷이 끊긴 채 한 문제 풀기 → 저장 실패 알림
  offline: { hash: '#/unit/8/listen', setup: [fresh], init: offline, steps: [`(async()=>{${W}await w(1200);window.dispatchEvent(new Event('offline'));document.querySelectorAll('.choice')[0].click();await w(3000);return document.getElementById('toast').hidden?'(알림 없음)':document.getElementById('toast').textContent})()`] },
  result: { hash: '#/unit/8/listen', setup: [fresh], init: offline, steps: [`(async()=>{${W}await w(1500);for(let i=0;i<8;i++){document.querySelectorAll('.choice')[i%2].click();await w();${next}?.click();await w();}return document.querySelector('h1')?.textContent})()`] },
  teacher: { page: 'teacher.html', setup: ['localStorage.clear()'], init: mock, steps: ["new Promise(r=>setTimeout(r,1500))"] },
  'teacher-student': { page: 'teacher.html', init: mock, steps: ["(async()=>{await new Promise(r=>setTimeout(r,1500));[...document.querySelectorAll('.hm-no-btn')].find(b=>/^3번/.test(b.textContent)).click();await new Promise(r=>setTimeout(r,300));return document.querySelectorAll('.tbl-log tbody tr').length+'줄'})()"] },
  // 표 안을 아래로 넘긴 상태(머리글 고정 확인) + 전체 정답률 낮은 순
  'teacher-scroll': { page: 'teacher.html', init: mock, fullPage: false, steps: ["(async()=>{await new Promise(r=>setTimeout(r,1500));document.querySelector('.sort-btn[data-k=low]').click();await new Promise(r=>setTimeout(r,200));const w=document.querySelector('.hm-wrap');w.scrollIntoView();window.scrollBy(0,-170);w.scrollTop=230;return [...document.querySelectorAll('.hm-no-btn')].map(b=>b.textContent).join(' ')})()"] },
  'teacher-empty': { page: 'teacher.html', setup: ['localStorage.clear()'], init: 'window.__mockEmpty=true;' + mock, steps: ["new Promise(r=>setTimeout(r,1500))"] },
};
const SIZES = { pc: [1280, 800, ''], whale: [1366, 768, '-whale'], mobile: [390, 844, '-mobile'] };
const names = only ? only.split(',') : Object.keys(screens);
const sz = (sizes || 'pc,whale,mobile').split(',');
const shots = [];
for (const n of names) {
  if (!screens[n]) throw new Error(`없는 화면: ${n}`);
  for (const s of sz) {
    const [w, h, suf] = SIZES[s];
    shots.push({ name: `${prefix}-${n}${suf}`, width: w, height: h, fullPage: true, ...screens[n] }); // 화면에 fullPage:false 가 있으면 그것이 이김
  }
}
console.log(JSON.stringify({ base: 'http://127.0.0.1:5173/', out: 'screenshots', shots }, null, 1));
