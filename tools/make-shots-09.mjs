// 12/1 디자인 깎기용 캡처 시나리오 만들기
// 사용: node tools/make-shots-09.mjs <파일 앞부분 예: 09-color-before> [화면 이름,...] > tools/shots-tmp.json
//       node tools/capture.mjs tools/shots-tmp.json
// 화면 이름: enter units empty unit listen read speak write result (안 주면 전부). 모두 PC(1280×800)와 휴대폰(390×844)
const [prefix, only] = process.argv.slice(2);
const seed = "fetch('tools/seed-feedback.json').then(r=>r.json()).then(j=>{localStorage.clear();localStorage.setItem('er5.student',JSON.stringify(j.student));localStorage.setItem('er5.attempts',JSON.stringify(j.attempts));localStorage.setItem('er5.stages',JSON.stringify(j.stages));})";
const fresh = "localStorage.clear(); localStorage.setItem('er5.student', JSON.stringify({classCode:'5A3K',studentNo:1}))";
const W = "const w=(t=200)=>new Promise(r=>setTimeout(r,t));";
const next = "[...document.querySelectorAll('.btn')].find(b=>!b.hidden&&/다음 문제|결과 보기/.test(b.textContent))";
const check = "[...document.querySelectorAll('.btn')].find(b=>!b.hidden&&/확인하기/.test(b.textContent))";
const screens = {
  enter: { hash: '#/', setup: ['localStorage.clear()'] },
  units: { hash: '#/units', setup: [seed] },
  empty: { hash: '#/units', setup: [fresh] },
  unit: { hash: '#/unit/7', setup: [seed] },
  // 듣기: 첫 문제에서 일부러 틀린 보기를 고른 상태(피드백 보기)
  listen: { hash: '#/unit/8/listen', setup: [fresh], steps: [`(async()=>{${W}await w(1500);const c=[...document.querySelectorAll('.choice')];const bad=c.find(b=>b.dataset.value&&b.dataset.value!==undefined)||c[0];(c[1]||c[0]).click();await w();return document.querySelector('.feedback')?.textContent})()`] },
  read: { hash: '#/unit/9/read', setup: [fresh], steps: [`(async()=>{${W}await w(800);const ch=[...document.querySelectorAll('.chip')];if(ch.length){ch[0].click();await w(100);ch[ch.length-1].click();await w(100);}return document.querySelector('.ask')?.textContent})()`] },
  speak: { hash: '#/unit/10/speak', setup: [fresh] },
  write: { hash: '#/unit/11/write', setup: [fresh], steps: [`(async()=>{${W}await w(800);for(let k=0;k<3;k++){const t=document.querySelector('.tile, .card-pool .wcard');if(!t)break;t.click();await w(60);}return document.querySelector('.ask')?.textContent})()`] },
  result: { hash: '#/unit/8/listen', setup: [fresh], steps: [`(async()=>{${W}await w(1500);for(let i=0;i<8;i++){document.querySelectorAll('.choice')[i%2].click();await w();${next}?.click();await w();}return document.querySelector('h1')?.textContent})()`] },
};
const names = only ? only.split(',') : Object.keys(screens);
const shots = [];
for (const n of names) {
  for (const [w, h, suf] of [[1280, 800, ''], [390, 844, '-mobile']]) {
    shots.push({ name: `${prefix}-${n}${suf}`, width: w, height: h, fullPage: true, ...screens[n] });
  }
}
console.log(JSON.stringify({ base: 'http://127.0.0.1:5173/', out: 'screenshots', shots }, null, 1));
