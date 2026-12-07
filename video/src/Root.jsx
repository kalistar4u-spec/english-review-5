import React from 'react';
import { Composition, Sequence, AbsoluteFill, continueRender, delayRender } from 'remotion';
import { C, FPS, fontsReady } from './theme.js';
import { COMPARES } from './data.js';
import { AiDefault, Compare, Feedback, Intro, LEN, Outro, Verify } from './scenes.jsx';
import { Trailer, TRAILER_TOTAL } from './trailer.jsx';
import { Voice } from './voice.jsx';

// 장면 순서: 앱 소개 → AI 기본값 → 전/후 비교 5번 → PDF 검수 → 피드백 기능 → 마무리
const PLAN = [
  { key: 'intro', len: LEN.intro, el: <Intro /> },
  { key: 'ai', len: LEN.aiDefault, el: <AiDefault /> },
  ...COMPARES.map((c) => ({ key: `cmp${c.no}`, len: LEN.compare, el: <Compare item={c} total={COMPARES.length} /> })),
  { key: 'verify', len: LEN.verify, el: <Verify /> },
  { key: 'feedback', len: LEN.feedback, el: <Feedback /> },
  { key: 'outro', len: LEN.outro, el: <Outro /> },
];
export const TOTAL = PLAN.reduce((a, p) => a + p.len, 0);

const handle = delayRender('Pretendard 글꼴 불러오기');
fontsReady.then(() => continueRender(handle));

const Process = () => {
  let from = 0;
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {PLAN.map((p) => {
        const s = (
          <Sequence key={p.key} from={from} durationInFrames={p.len} name={p.key}>
            {p.el}
            <Voice video="process" scene={p.key} />
          </Sequence>
        );
        from += p.len;
        return s;
      })}
    </AbsoluteFill>
  );
};

export const RemotionRoot = () => (
  <>
    <Composition id="Process" component={Process} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
    <Composition id="Trailer" component={Trailer} durationInFrames={TRAILER_TOTAL} fps={FPS} width={1920} height={1080} />
  </>
);
