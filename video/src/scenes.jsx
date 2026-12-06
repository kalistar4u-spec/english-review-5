import React from 'react';
import { interpolate, useCurrentFrame } from 'remotion';
import { C, sec } from './theme.js';
import { Appear, Captions, FadeOut, Heading, Page, Shot, Steps, Tag } from './parts.jsx';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

// 길이(프레임). Root.jsx에서 차례로 이어 붙임
export const LEN = {
  intro: sec(11),
  aiDefault: sec(14),
  compare: sec(18),
  verify: sec(16),
  feedback: sec(20),
  outro: sec(10),
};

const Bullet = ({ at, children, color = C.teal }) => (
  <Appear at={at}>
    <div style={{ display: 'flex', gap: 18, alignItems: 'baseline', fontSize: 36, fontWeight: 600, marginBottom: 22, lineHeight: 1.35 }}>
      <span style={{ width: 16, height: 16, background: color, flex: '0 0 auto', transform: 'translateY(-6px)' }} />
      <span>{children}</span>
    </div>
  </Appear>
);

// 1. 앱 소개
export const Intro = () => (
  <FadeOut total={LEN.intro}>
    <Page>
      <Steps current={0} />
      <div style={{ position: 'absolute', left: 96, top: 150, width: 880 }}>
        <Appear at={0}>
          <div style={{ fontSize: 32, fontWeight: 700, color: C.teal }}>바이브코딩 기말과제 · 만든 과정 소개</div>
        </Appear>
        <Appear at={6}>
          <div style={{ fontSize: 92, fontWeight: 800, marginTop: 10, lineHeight: 1.1 }}>English Review 5</div>
        </Appear>
        <Appear at={12}>
          <div style={{ fontSize: 40, fontWeight: 600, color: C.sub, marginTop: 14, marginBottom: 56 }}>
            초등 5학년 영어 7~11단원 복습 웹앱
          </div>
        </Appear>
        <Bullet at={30}>영어 수준 차가 큰 5학년 학생이 대상</Bullet>
        <Bullet at={50}>핵심 단어·표현을 듣기·말하기·읽기·쓰기로 복습</Bullet>
        <Bullet at={70}>학생은 스스로 피드백을 받고 보충 학습</Bullet>
        <Bullet at={90}>교사는 학생별 학습 과정과 결과를 확인</Bullet>
        <Appear at={120}>
          <div style={{ marginTop: 40, fontSize: 28, color: C.sub }}>
            네이버 웨일북(1366×768 터치)·교실 TV·휴대폰에서 쓰도록 만들었어요
          </div>
          <div style={{ marginTop: 10, fontSize: 28, fontWeight: 700, color: C.teal }}>
            kalistar4u-spec.github.io/english-review-5
          </div>
        </Appear>
      </div>
      <div style={{ position: 'absolute', left: 1060, top: 150 }}>
        <Appear at={20}>
          <Shot src="15-progress-after-units.png" w={1280} h={1725} frameW={764} frameH={820} panFrom={sec(3)} panTo={sec(10)} />
        </Appear>
      </div>
    </Page>
  </FadeOut>
);

// 2. AI가 처음 준 화면(기본값)
export const AiDefault = () => {
  const frame = useCurrentFrame();
  const marks = [
    { at: 60, text: '보라·파랑 그라데이션 배경' },
    { at: 90, text: '가운데 큰 제목과 "시작하기" 버튼' },
    { at: 120, text: '이모지 카드 4장' },
    { at: 150, text: '둥근 모서리 + 그림자 카드, 기본 글꼴' },
  ];
  const strike = interpolate(frame, [sec(8.5), sec(9.5)], [0, 1], clamp);
  return (
    <FadeOut total={LEN.aiDefault}>
      <Page>
        <Steps current={1} />
        <Heading kicker="11/23 · 출발점" title="AI가 처음 만들어 준 첫 화면" />
        <div style={{ position: 'absolute', left: 96, top: 230 }}>
          <Appear at={10}>
            <Shot src="01-default.png" w={1280} h={800} frameW={928} frameH={580} border={C.ochre} />
          </Appear>
        </div>
        <div style={{ position: 'absolute', left: 1060, top: 230, width: 770 }}>
          <Appear at={30}>
            <div style={{ fontSize: 30, fontWeight: 800, color: C.ochreInk, marginBottom: 24 }}>
              △ 흔히 보는 AI 기본 디자인
            </div>
          </Appear>
          {marks.map((m) => (
            <Appear key={m.text} at={m.at}>
              <div
                style={{
                  fontSize: 36,
                  fontWeight: 600,
                  padding: '14px 0',
                  borderBottom: `2px solid ${C.line}`,
                }}
              >
                <span style={{ position: 'relative' }}>
                  {m.text}
                  <span
                    style={{
                      position: 'absolute',
                      left: 0,
                      top: '50%',
                      height: 4,
                      width: `${strike * 100}%`,
                      background: C.ochre,
                    }}
                  />
                </span>
              </div>
            </Appear>
          ))}
          <Appear at={sec(9.8)}>
            <div style={{ marginTop: 30, fontSize: 36, fontWeight: 800, color: C.teal, lineHeight: 1.35 }}>
              여기서부터 하나씩 깎아 나갔어요.
              <br />
              CHECKLIST에 디자인 22줄 · 기능 15줄
            </div>
          </Appear>
        </div>
        <Captions
          top={860}
          lines={[
            {
              at: 20,
              quote: true,
              label: 'AI에게 한 말',
              text: '초등학교 5학년 영어 7~11단원을 듣기, 말하기, 읽기, 쓰기로 복습하는 학습 앱의 첫 화면을 만들어 줘.',
            },
          ]}
        />
      </Page>
    </FadeOut>
  );
};

// 3. 전/후 비교(한 장면에 하나)
export const Compare = ({ item, total }) => {
  const frameW = 838;
  const frameH = 470;
  return (
    <FadeOut total={LEN.compare}>
      <Page>
        <Steps current={2} />
        <Heading kicker={`고치기 전/후 ${item.no} / ${total} · ${item.date}`} title={item.title} />
        <div style={{ position: 'absolute', left: 96, top: 214, display: 'flex', gap: 52 }}>
          <Appear at={8}>
            <div style={{ marginBottom: 12 }}>
              <Tag kind="before">전 · AI가 처음 준 것</Tag>
            </div>
            <Shot {...item.before} frameW={frameW} frameH={frameH} border={C.ochre} panFrom={sec(4)} panTo={sec(15)} />
          </Appear>
          <Appear at={20}>
            <div style={{ marginBottom: 12 }}>
              <Tag kind="after">후 · 내가 바꾼 것</Tag>
            </div>
            <Shot {...item.after} frameW={frameW} frameH={frameH} border={C.teal} panFrom={sec(4)} panTo={sec(15)} />
          </Appear>
        </div>
        <Captions
          top={758}
          lines={[
            { at: 30, label: '바꾼 것', text: item.what, size: 30 },
            { at: sec(3.5), label: '바꾼 이유', text: item.why, size: 30 },
            { at: sec(7.5), quote: true, label: 'AI에게 한 말', text: item.prompt, size: 30 },
          ]}
        />
      </Page>
    </FadeOut>
  );
};

// 4. PDF 검수 과정
const UNITS = [
  { u: 7, n: 48 },
  { u: 8, n: 41 },
  { u: 9, n: 29 },
  { u: 10, n: 34 },
  { u: 11, n: 37 },
];
export const Verify = () => {
  const frame = useCurrentFrame();
  const count = Math.round(interpolate(frame, [sec(1.5), sec(5)], [0, 528], clamp));
  const flow = [
    { at: sec(2), t: '지도서 PDF 5개(각 48쪽) → 단원별 .md로 변환' },
    { at: sec(3.5), t: '검수 도구로 영어 문장·해석 528개를 PDF 원문과 한 줄씩 대조' },
    { at: sec(5.5), t: '처음 99.6%: 11단원 해석 2줄이 달랐음 → 지도서대로 고쳐 100%', warn: true },
    { at: sec(7.5), t: '일부러 틀린 문장 3개를 넣어 검수 도구가 잡아내는지도 시험' },
    { at: sec(9.5), t: '저작권 때문에 교과서 대화문·읽기 글을 빼고 핵심 표현만 → 다시 189/189' },
  ];
  return (
    <FadeOut total={LEN.verify}>
      <Page>
        <Steps current={3} />
        <Heading kicker="11/23 · 학습 내용 검수" title="지도서 PDF와 한 문장씩 대조했어요" />
        <div style={{ position: 'absolute', left: 96, top: 240, width: 620 }}>
          <Appear at={10}>
            <div style={{ fontSize: 30, fontWeight: 700, color: C.sub }}>PDF 원문과 일치</div>
            <div style={{ fontSize: 150, fontWeight: 800, color: C.teal, lineHeight: 1.05, fontVariantNumeric: 'tabular-nums' }}>
              {count}
              <span style={{ fontSize: 70, color: C.ink }}> / 528</span>
            </div>
            <div style={{ fontSize: 40, fontWeight: 800, marginTop: 6 }}>
              정확도 {count === 528 ? '100%' : `${((count / 528) * 100).toFixed(0)}%`}
              <span style={{ fontSize: 28, fontWeight: 600, color: C.sub }}> (기준 90% 이상)</span>
            </div>
          </Appear>
          <Appear at={sec(10.5)}>
            <div style={{ marginTop: 46, fontSize: 28, fontWeight: 700, color: C.sub, marginBottom: 12 }}>
              핵심 표현만 남긴 뒤 단원별 재검수
            </div>
            {UNITS.map((x) => (
              <div key={x.u} style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 10, fontSize: 28, fontWeight: 700 }}>
                <span style={{ width: 96 }}>{x.u}단원</span>
                <div style={{ width: 300, height: 26, background: C.teal }} />
                <span>○ {x.n}/{x.n}</span>
              </div>
            ))}
          </Appear>
        </div>
        <div style={{ position: 'absolute', left: 800, top: 240, width: 1024 }}>
          {flow.map((f, i) => (
            <Appear key={i} at={f.at}>
              <div
                style={{
                  display: 'flex',
                  gap: 22,
                  alignItems: 'flex-start',
                  padding: '18px 0',
                  borderBottom: `2px solid ${C.line}`,
                  fontSize: 32,
                  fontWeight: 600,
                  lineHeight: 1.38,
                }}
              >
                <span
                  style={{
                    flex: '0 0 auto',
                    width: 46,
                    height: 46,
                    fontSize: 28,
                    fontWeight: 800,
                    color: '#fff',
                    background: f.warn ? C.ochre : C.teal,
                    borderRadius: 4,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  {i + 1}
                </span>
                <span>{f.t}</span>
              </div>
            </Appear>
          ))}
        </div>
        <Captions
          top={870}
          lines={[
            {
              at: sec(1),
              quote: true,
              label: 'AI에게 한 말',
              size: 30,
              text: '5학년 7~11단원의 학습 내용을 PDF파일로 보내면 .md 파일로 변환하여 내용을 파악하고 오류 사항이 없는지 정확도를 90% 확인하고 학습 내용을 반영하기',
            },
          ]}
        />
      </Page>
    </FadeOut>
  );
};

// 5. 학생 스스로 피드백(앞 10초)과 교사 대시보드(뒤 10초)
export const Feedback = () => {
  const frame = useCurrentFrame();
  const half = sec(10);
  const student = frame < half;
  const local = student ? frame : frame - half;
  const fade = interpolate(local, [0, 8, half - 8, half], [0, 1, 1, 0], clamp);
  const s = student
    ? {
        kicker: '11/27 · 학생 기능',
        title: '스스로 피드백 받고 보충 학습하기',
        a: { src: '07-feedback-after-result.png', w: 1280, h: 1832 },
        b: { src: '07-feedback-after-fix-write.png', w: 1280, h: 800 },
        aLabel: '결과 화면',
        bLabel: '보충 학습(한 단계 쉽게 + 힌트)',
        lines: [
          { at: 20, label: '하는 일', size: 29, text: '영역별 정답률 → 스스로 평가(알아요/조금 알아요/어려워요) → 잘한 점·더 연습할 점 → 보충 학습 → 오답 노트' },
          { at: sec(4), quote: true, label: 'AI에게 한 말', size: 29, text: '학생 스스로 피드백과 보충 학습(필수 요구사항): 결과 화면에 영역별 정답률 막대, "잘한 점 / 더 연습할 점"을 규칙으로 생성 …' },
        ],
      }
    : {
        kicker: '11/29 · 교사 기능 + DB',
        title: '교사는 학생별 과정과 결과를 한 화면에서',
        a: { src: '18-teacher-after-teacher.png', w: 1280, h: 1933, panMax: 720 },
        b: { src: '16-mobile-after-teacher-mobile.png', w: 390, h: 5841, panMax: 1900 },
        aLabel: '교사 대시보드(웨일북·TV)',
        bLabel: '휴대폰',
        lines: [
          { at: 20, label: '하는 일', size: 29, text: '번호×단원×영역 정답률(50% 미만은 황토 △), 먼저 살펴볼 학생, 자주 틀린 문항, 학생별 기록·CSV. 기록은 Supabase에 저장' },
          { at: sec(4), quote: true, label: 'AI에게 한 말', size: 29, text: '교사가 학생별 과정·결과를 보는 기능(요구사항 3)과 DB(가산점) … 실제 배포 사이트에서 확인.' },
        ],
      };
  return (
    <FadeOut total={LEN.feedback}>
      <Page>
        <Steps current={4} />
        <div style={{ position: 'absolute', inset: 0, opacity: fade }}>
          <Heading kicker={s.kicker} title={s.title} />
          <div style={{ position: 'absolute', left: 96, top: 214, display: 'flex', gap: 52 }}>
            <div>
              <div style={{ marginBottom: 12 }}>
                <Tag kind="after">{s.aLabel}</Tag>
              </div>
              <Shot {...s.a} frameW={student ? 838 : 1180} frameH={500} border={C.teal} panFrom={sec(1)} panTo={sec(9)} />
            </div>
            <div>
              <div style={{ marginBottom: 12 }}>
                <Tag kind="after">{s.bLabel}</Tag>
              </div>
              <Shot {...s.b} frameW={student ? 838 : 496} frameH={500} border={C.teal} panFrom={sec(1)} panTo={sec(9)} />
            </div>
          </div>
          <Captions top={800} lines={s.lines} />
        </div>
      </Page>
    </FadeOut>
  );
};

// 6. 마무리
export const Outro = () => {
  const stats = [
    { n: '8일', t: '커밋한 날(11/23~12/6)' },
    { n: '22줄', t: 'CHECKLIST 디자인 고친 줄' },
    { n: '15줄', t: 'CHECKLIST 기능 줄' },
    { n: '528', t: 'PDF와 대조한 문장(100%)' },
  ];
  return (
    <FadeOut total={LEN.outro}>
      <Page>
        <Steps current={5} />
        <Heading kicker="마무리" title="AI 기본값에서 우리 반 교실에 맞게" />
        <div style={{ position: 'absolute', left: 96, top: 270, display: 'flex', gap: 36 }}>
          {stats.map((x, i) => (
            <Appear key={x.t} at={10 + i * 12}>
              <div style={{ width: 400, borderTop: `8px solid ${C.teal}`, paddingTop: 18 }}>
                <div style={{ fontSize: 88, fontWeight: 800, color: C.teal }}>{x.n}</div>
                <div style={{ fontSize: 30, fontWeight: 600, color: C.sub }}>{x.t}</div>
              </div>
            </Appear>
          ))}
        </div>
        <div style={{ position: 'absolute', left: 96, top: 580, right: 96 }}>
          <Appear at={70}>
            <div style={{ fontSize: 38, fontWeight: 600, lineHeight: 1.5 }}>
              웨일북 점검에서 나온 말을 바로 고치고, 고치기 전/후를 모두 캡처로 남겼어요.
              <br />
              색만으로 구분하지 않기, 큰 글씨·큰 버튼, 다시 볼 것은 황토 △.
            </div>
          </Appear>
          <Appear at={120}>
            <div style={{ marginTop: 50, fontSize: 34, fontWeight: 800, color: C.teal }}>
              kalistar4u-spec.github.io/english-review-5
            </div>
            <div style={{ marginTop: 8, fontSize: 28, color: C.sub }}>
              코드·화면 캡처·AI 요청 기록: github.com/kalistar4u-spec/english-review-5
            </div>
          </Appear>
        </div>
      </Page>
    </FadeOut>
  );
};
