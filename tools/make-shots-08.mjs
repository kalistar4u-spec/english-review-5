// tools/shots-08-db.json 만들기(가짜 서버 스크립트를 init 에 넣음). 사용: node tools/make-shots-08.mjs
import { readFileSync, writeFileSync } from 'node:fs';
const mock = readFileSync('tools/mock-teacher.js', 'utf8');
const wait = (ms) => `new Promise(r=>setTimeout(r,${ms}))`;
const clear = 'localStorage.clear()';
const shots = [
  // 학생: 입장 화면, 없는 학급 코드(실제 서버가 false), 저장 실패 → 기기에 보관(실제 서버가 409 거절)
  { name: '08-db-after', width: 1280, height: 800, hash: '#/enter', setup: [clear] },
  { name: '08-db-after-mobile', width: 390, height: 844, hash: '#/enter', setup: [clear] },
  { name: '08-db-after-badcode', width: 1280, height: 800, hash: '#/enter', setup: [clear], steps: [
    "(async()=>{document.getElementById('classCode').value='ZZZZ9';document.getElementById('studentNo').value='3';document.querySelector('form').requestSubmit();await " + wait(2500) + ";return document.getElementById('classCodeError').textContent})()"] },
  { name: '08-db-after-queue', width: 1280, height: 800, hash: '#/units', setup: [
    "localStorage.clear();localStorage.setItem('er5.student',JSON.stringify({classCode:'ZZZZ9',studentNo:3}));localStorage.setItem('er5.attempts',JSON.stringify([{lid:'t1',unit:7,skill:'listen',level:'core',itemId:'u7-listen-meaning-family',correct:true,answer:'가족',selfRating:null,at:new Date().toISOString(),classCode:'ZZZZ9',studentNo:3,sent:false}]))"],
    steps: ["(async()=>{await " + wait(2500) + ";return {toast:document.getElementById('toast').hidden?'':document.getElementById('toast').textContent, sent:JSON.parse(localStorage.getItem('er5.attempts'))[0].sent}})()"] },
  // 교사: 로그인, 대시보드, 학생 기록, 휴대폰, 빈 학급 (가짜 서버)
  { name: '08-db-after-teacher-login', page: 'teacher.html', width: 1280, height: 800, setup: [clear], init: 'window.__mockLoggedOut=true;' + mock },
  { name: '08-db-after-teacher', page: 'teacher.html', width: 1280, height: 800, fullPage: true, setup: [clear], init: mock,
    steps: ["(async()=>{await " + wait(1500) + ";return document.querySelector('.dash-sum')?.textContent})()"] },
  { name: '08-db-after-teacher-student', page: 'teacher.html', width: 1280, height: 800, fullPage: true, init: mock,
    steps: ["(async()=>{await " + wait(1500) + ";[...document.querySelectorAll('.hm-no-btn')].find(b=>b.textContent==='3번').click();await " + wait(300) + ";return document.querySelector('#studentPanel h2')?.textContent + ' / ' + document.querySelectorAll('.tbl-log tbody tr').length + '줄'})()"] },
  { name: '08-db-after-teacher-mobile', page: 'teacher.html', width: 390, height: 844, fullPage: true, init: mock, steps: [wait(1500)] },
  { name: '08-db-after-teacher-empty', page: 'teacher.html', width: 1280, height: 800, init: 'window.__mockEmpty=true;' + mock, steps: [wait(1500)] },
];
writeFileSync('tools/shots-08-db.json', JSON.stringify({ base: 'http://127.0.0.1:5173/', out: 'screenshots', shots }, null, 1));
console.log('tools/shots-08-db.json', shots.length);
