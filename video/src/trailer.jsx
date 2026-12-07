import React from 'react';
import { AbsoluteFill, Img, Sequence, interpolate, staticFile, useCurrentFrame } from 'remotion';
import { C, sec } from './theme.js';
import { Appear, FadeOut, Page, Shot } from './parts.jsx';
import { Voice } from './voice.jsx';

// 1분 이내 트레일러: 누가 쓰는 앱인지·무엇이 좋은지를 앞 5초 안에 보여 주고
// → 네 영역 → 수준별 단계 → 오답 노트·보충 학습 → 교사 대시보드 → 배포 주소로 끝냄
const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };
const URL = 'kalistar4u-spec.github.io/english-review-5';

// 화면 틀 크기(1280×800 캡처를 같은 비율로 줄임)
const SW = 1064;
const SH = 665;
const SX = 760;
const SY = 190;

// ── 1. 첫 5초: 누구를 위한 앱인가 ──
const Hook = ({ total }) => {
  const frame = useCurrentFrame();
  // 오른쪽: 수준이 다른 학생 세 명의 막대(기초·기본·도전)
  const rows = [
    { name: '기초', w: 0.34, at: 18 },
    { name: '기본', w: 0.62, at: 26 },
    { name: '도전', w: 0.92, at: 34 },
  ];
  return (
    <FadeOut total={total}>
      <Page>
        <div style={{ position: 'absolute', left: 96, top: 170, width: 980 }}>
          <Appear at={0}>
            <div style={{ fontSize: 34, fontWeight: 800, color: C.teal }}>English Review 5</div>
          </Appear>
          <Appear at={4}>
            <div style={{ fontSize: 104, fontWeight: 800, lineHeight: 1.12, marginTop: 18 }}>
              영어 수준 차가 큰
              <br />
              5학년 교실
            </div>
          </Appear>
          <Appear at={30}>
            <div
              style={{
                display: 'inline-block',
                marginTop: 44,
                fontSize: 60,
                fontWeight: 800,
                color: '#fff',
                background: C.ochre,
                padding: '14px 30px',
                borderRadius: 4,
              }}
            >
              기말평가 7~11단원 복습
            </div>
          </Appear>
          <Appear at={58}>
            <div style={{ marginTop: 34, fontSize: 36, fontWeight: 600, color: C.sub }}>
              같은 단원을, 각자 맞는 단계로, 끝까지.
            </div>
          </Appear>
        </div>
        <div style={{ position: 'absolute', left: 1180, top: 330, width: 640 }}>
          {rows.map((r) => {
            const p = interpolate(frame, [r.at, r.at + 22], [0, r.w], clamp);
            return (
              <div key={r.name} style={{ marginBottom: 40, opacity: interpolate(frame, [r.at - 6, r.at], [0, 1], clamp) }}>
                <div style={{ fontSize: 30, fontWeight: 700, color: C.sub, marginBottom: 10 }}>{r.name} 단계 학생</div>
                <div style={{ height: 44, background: '#e2e4e1', borderRadius: 4 }}>
                  <div style={{ width: `${p * 100}%`, height: '100%', background: C.teal, borderRadius: 4 }} />
                </div>
              </div>
            );
          })}
        </div>
      </Page>
    </FadeOut>
  );
};

// ── 2. 무엇이 좋은가 ──
const Good = ({ total }) => {
  const points = [
    ['네 영역', '듣기·말하기·읽기·쓰기를 한 앱에서, 원어민 음성으로'],
    ['수준별 단계', '진단 5문제로 기초·기본·도전 단계 추천'],
    ['스스로 보충', '틀린 문제는 오답 노트와 힌트 있는 보충 학습으로'],
    ['교사 대시보드', '학생별·단원별·영역별 정답률을 한눈에'],
  ];
  return (
    <FadeOut total={total}>
      <Page>
        <div style={{ position: 'absolute', left: 96, top: 120, right: 96 }}>
          <Appear at={0}>
            <div style={{ fontSize: 34, fontWeight: 800, color: C.teal }}>무엇이 좋은가요?</div>
          </Appear>
          {points.map(([k, v], i) => (
            <Appear key={k} at={8 + i * 12}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  gap: 36,
                  marginTop: i === 0 ? 40 : 26,
                  padding: '26px 36px',
                  background: C.paper,
                  borderLeft: `12px solid ${i % 2 ? C.ochre : C.teal}`,
                  borderRadius: 4,
                }}
              >
                <span style={{ fontSize: 50, fontWeight: 800, minWidth: 360, color: i % 2 ? C.ochreInk : C.teal }}>{k}</span>
                <span style={{ fontSize: 40, fontWeight: 600 }}>{v}</span>
              </div>
            </Appear>
          ))}
        </div>
      </Page>
    </FadeOut>
  );
};

// ── 3~5. 기능 장면: 왼쪽 목록(지금 것만 진하게) + 오른쪽 앱 화면 ──
const Feature = ({ kicker, title, items, per, total }) => {
  const frame = useCurrentFrame();
  const active = Math.min(items.length - 1, Math.floor(frame / per));
  return (
    <FadeOut total={total}>
      <Page>
        <div style={{ position: 'absolute', left: 96, top: SY - 20, width: 620 }}>
          <Appear at={0}>
            <div style={{ fontSize: 30, fontWeight: 800, color: C.teal }}>{kicker}</div>
          </Appear>
          <Appear at={4}>
            <div style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.2, marginTop: 8, marginBottom: 40 }}>{title}</div>
          </Appear>
          {items.map((it, i) => {
            const on = i === active;
            return (
              <div
                key={it.label}
                style={{
                  opacity: on ? 1 : 0.42,
                  borderLeft: `10px solid ${on ? C.teal : C.line}`,
                  padding: '10px 0 10px 26px',
                  marginBottom: 18,
                }}
              >
                <div style={{ fontSize: 42, fontWeight: 800, color: on ? C.teal : C.ink }}>{it.label}</div>
                <div style={{ fontSize: 28, fontWeight: 600, marginTop: 6, lineHeight: 1.35 }}>{it.desc}</div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: SX, top: SY, width: SW, height: SH }}>
          {items.map((it, i) => {
            const start = i * per;
            const o =
              i === 0
                ? interpolate(frame, [0, 8, start + per, start + per + 8], [0, 1, 1, i === items.length - 1 ? 1 : 0], clamp)
                : interpolate(frame, [start, start + 8, start + per, start + per + 8], [0, 1, 1, i === items.length - 1 ? 1 : 0], clamp);
            const zoom = interpolate(frame, [start, start + per], [1, 1.03], clamp);
            return (
              <div key={it.src} style={{ position: 'absolute', inset: 0, opacity: o }}>
                <div style={{ width: SW, height: SH, overflow: 'hidden', border: `3px solid ${C.line}`, borderRadius: 6, background: '#fff' }}>
                  <Img
                    src={staticFile(`shots/${it.src}`)}
                    style={{ width: SW, height: SH, display: 'block', transform: `scale(${zoom})`, transformOrigin: it.origin ?? '30% 30%' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ position: 'absolute', left: SX, top: SY + SH + 22, fontSize: 24, color: C.sub, fontWeight: 600 }}>
          실제 앱 화면 · 웨일북·휴대폰·교실 TV
        </div>
      </Page>
    </FadeOut>
  );
};

// ── 6. 교사 대시보드 ──
const Teacher = ({ total }) => (
  <FadeOut total={total}>
    <Page>
      <div style={{ position: 'absolute', left: 96, top: SY - 20, width: 620 }}>
        <Appear at={0}>
          <div style={{ fontSize: 30, fontWeight: 800, color: C.teal }}>선생님은</div>
        </Appear>
        <Appear at={4}>
          <div style={{ fontSize: 58, fontWeight: 800, lineHeight: 1.2, marginTop: 8, marginBottom: 40 }}>교사 대시보드</div>
        </Appear>
        {[
          '번호 × 단원 × 영역 정답률 표',
          '50% 미만은 황토 △, 먼저 살펴볼 학생',
          '자주 틀린 문항·학생별 기록·CSV',
        ].map((t, i) => (
          <Appear key={t} at={14 + i * 14}>
            <div style={{ fontSize: 34, fontWeight: 600, lineHeight: 1.35, borderLeft: `10px solid ${C.teal}`, padding: '8px 0 8px 26px', marginBottom: 22 }}>
              {t}
            </div>
          </Appear>
        ))}
        <Appear at={60}>
          <div style={{ fontSize: 24, color: C.sub, marginTop: 10 }}>화면의 학생 기록은 시험용 예시 데이터</div>
        </Appear>
      </div>
      <div style={{ position: 'absolute', left: SX, top: SY }}>
        <Appear at={6}>
          <Shot src="18-teacher-after-teacher.png" w={1280} h={1933} frameW={SW} frameH={SH} panFrom={sec(1.5)} panTo={sec(5.5)} panMax={560} />
        </Appear>
      </div>
    </Page>
  </FadeOut>
);

// ── 7. 배포 주소로 끝 ──
const End = ({ total }) => (
  <FadeOut total={total}>
    <Page>
      <div style={{ position: 'absolute', left: 96, top: 250, right: 96 }}>
        <Appear at={0}>
          <div style={{ fontSize: 40, fontWeight: 700, color: C.sub }}>초등 5학년 영어 7~11단원 복습</div>
        </Appear>
        <Appear at={6}>
          <div style={{ fontSize: 120, fontWeight: 800, marginTop: 10 }}>English Review 5</div>
        </Appear>
        <Appear at={18}>
          <div style={{ marginTop: 50, fontSize: 32, fontWeight: 700, color: C.teal }}>지금 바로 열어 보세요</div>
          <div
            style={{
              display: 'inline-block',
              marginTop: 14,
              fontSize: 62,
              fontWeight: 800,
              color: '#fff',
              background: C.teal,
              padding: '18px 34px',
              borderRadius: 4,
            }}
          >
            {URL}
          </div>
        </Appear>
        <Appear at={34}>
          <div style={{ marginTop: 36, fontSize: 32, fontWeight: 600, color: C.sub }}>
            학생: 학급 코드 + 번호로 입장 · 선생님: teacher.html
          </div>
        </Appear>
      </div>
    </Page>
  </FadeOut>
);

const SKILL_PER = sec(3.2);
const FIX_PER = sec(3.5);

const SKILLS = [
  { label: '듣기', desc: '원어민 음성 듣고 뜻·대답 고르기, 천천히 듣기', src: '23-trailer-listen.png' },
  { label: '말하기', desc: '따라 말하면 잘 들린 단어는 청록, 다시 볼 단어는 황토', src: '23-trailer-speak.png' },
  { label: '읽기', desc: '질문과 대답 잇기, 문답 순서 맞추기', src: '23-trailer-read.png' },
  { label: '쓰기', desc: '글자 조각으로 빈칸 채우기, 단어 카드로 문장 만들기', src: '23-trailer-write.png' },
];
const FIXES = [
  { label: '결과와 스스로 평가', desc: '문제별 ○/△, 잘한 점과 더 연습할 점', src: '23-trailer-result.png' },
  { label: '오답 노트', desc: '틀린 문제를 단원·영역별로 모아 다시 풀기', src: '23-trailer-notes.png' },
  { label: '보충 학습', desc: '한 단계 쉬운 문제와 힌트부터', src: '23-trailer-fix.png' },
];

const PLAN = [
  { key: 'hook', len: sec(5), C: Hook },
  { key: 'good', len: sec(4.5), C: Good },
  {
    key: 'skills',
    len: SKILL_PER * SKILLS.length,
    C: (p) => <Feature {...p} kicker="네 영역 복습" title={'듣기·말하기\n읽기·쓰기'.split('\n').map((l, i) => <div key={i}>{l}</div>)} items={SKILLS} per={SKILL_PER} />,
  },
  {
    key: 'level',
    len: sec(6),
    C: (p) => (
      <Feature
        {...p}
        kicker="수준이 달라도"
        title="수준별 단계"
        per={sec(6)}
        items={[{ label: '진단 5문제 → 단계 추천', desc: '기초는 첫 글자·한국어 뜻·천천히 듣기 힌트, 도전은 힌트 없이 문장 전체. 단원마다 직접 바꿀 수도 있어요.', src: '23-trailer-recommend.png' }]}
      />
    ),
  },
  {
    key: 'fix',
    len: FIX_PER * FIXES.length,
    C: (p) => <Feature {...p} kicker="틀려도 괜찮아요" title="오답 노트·보충 학습" items={FIXES} per={FIX_PER} />,
  },
  { key: 'teacher', len: sec(7.5), C: Teacher },
  { key: 'end', len: sec(6), C: End },
];
export const TRAILER_TOTAL = PLAN.reduce((a, p) => a + p.len, 0);

export const Trailer = () => {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {PLAN.map((p) => {
        const Comp = p.C;
        const s = (
          <Sequence key={p.key} from={from} durationInFrames={p.len} name={p.key}>
            <Comp total={p.len} />
            <Voice video="trailer" scene={p.key} />
          </Sequence>
        );
        from += p.len;
        return s;
      })}
    </AbsoluteFill>
  );
};
