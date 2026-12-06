import React from 'react';
import { Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { C, FONT, sec } from './theme.js';

const clamp = { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' };

// 장면 바탕: 앱처럼 연회색 바탕 + 위쪽 청록 선
export const Page = ({ children, bg = C.bg }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      background: bg,
      fontFamily: FONT,
      color: C.ink,
      borderTop: `10px solid ${C.teal}`,
      overflow: 'hidden',
    }}
  >
    {children}
  </div>
);

// 들어올 때 살짝 올라오며 나타나기
export const Appear = ({ at = 0, children, style, dy = 24 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = spring({ frame: frame - at, fps, config: { damping: 200 }, durationInFrames: 18 });
  return (
    <div style={{ opacity: p, transform: `translateY(${(1 - p) * dy}px)`, ...style }}>{children}</div>
  );
};

// 장면 끝에서 어둡게 사라지기(다음 장면과 겹치지 않게 자기 장면 안에서)
export const FadeOut = ({ total, children }) => {
  const frame = useCurrentFrame();
  const o = interpolate(frame, [total - 10, total], [1, 0], clamp);
  const i = interpolate(frame, [0, 8], [0, 1], clamp);
  return <div style={{ position: 'absolute', inset: 0, opacity: Math.min(o, i) }}>{children}</div>;
};

// 왼쪽 위 장면 제목(앱처럼 왼쪽 정렬)
export const Heading = ({ kicker, title, at = 0 }) => (
  <div style={{ position: 'absolute', left: 96, top: 54, right: 96 }}>
    <Appear at={at}>
      <div style={{ fontSize: 30, fontWeight: 700, color: C.teal, letterSpacing: 0.5 }}>{kicker}</div>
    </Appear>
    <Appear at={at + 4}>
      <div style={{ fontSize: 56, fontWeight: 800, marginTop: 6, lineHeight: 1.2 }}>{title}</div>
    </Appear>
  </div>
);

// 꼬리표(전/후 표시)
export const Tag = ({ kind, children }) => {
  const before = kind === 'before';
  return (
    <span
      style={{
        display: 'inline-block',
        fontSize: 28,
        fontWeight: 800,
        padding: '6px 16px',
        borderRadius: 4,
        color: before ? C.ochreInk : '#fff',
        background: before ? C.ochreSoft : C.teal,
        border: `2px solid ${before ? C.ochre : C.teal}`,
      }}
    >
      {children}
    </span>
  );
};

// 화면 캡처 틀: 세로로 긴 캡처는 장면 동안 천천히 아래로 내려 보여 줌
export const Shot = ({ src, w, h, frameW, frameH, panFrom = sec(3), panTo = sec(14), panMax = Infinity, border = C.line }) => {
  const frame = useCurrentFrame();
  const scaledH = (h * frameW) / w;
  const max = Math.min(panMax, Math.max(0, scaledH - frameH));
  const y = interpolate(frame, [panFrom, panTo], [0, -max], {
    ...clamp,
    easing: Easing.inOut(Easing.cubic),
  });
  return (
    <div
      style={{
        width: frameW,
        height: frameH,
        overflow: 'hidden',
        background: '#fff',
        border: `3px solid ${border}`,
        borderRadius: 6,
        position: 'relative',
      }}
    >
      <Img
        src={staticFile(`shots/${src}`)}
        style={{ width: frameW, height: scaledH, transform: `translateY(${y}px)`, display: 'block' }}
      />
      {max > 0 ? (
        <div
          style={{
            position: 'absolute',
            right: 8,
            top: 8 + (-y / Math.max(0, scaledH - frameH)) * (frameH - 16 - frameH * (frameH / scaledH)),
            width: 8,
            height: frameH * (frameH / scaledH),
            background: 'rgba(31,36,38,0.35)',
            borderRadius: 4,
          }}
        />
      ) : null}
    </div>
  );
};

// 아래 자막 상자: 한 줄씩 차례로 나타남
export const Captions = ({ lines, top = 820 }) => (
  <div style={{ position: 'absolute', left: 96, right: 96, top }}>
    {lines.map((l, i) => (
      <Appear key={i} at={l.at} dy={14}>
        <div
          style={{
            display: 'flex',
            gap: 20,
            alignItems: 'baseline',
            background: l.quote ? C.caption : 'rgba(255,255,255,0.96)',
            color: l.quote ? '#fff' : C.ink,
            borderLeft: `10px solid ${l.quote ? C.ochre : C.teal}`,
            padding: '14px 26px',
            marginBottom: 14,
            borderRadius: 4,
          }}
        >
          <span
            style={{
              flex: '0 0 auto',
              fontSize: 26,
              fontWeight: 800,
              color: l.quote ? '#f0c98f' : C.teal,
              minWidth: 150,
            }}
          >
            {l.label}
          </span>
          <span style={{ fontSize: l.size ?? 33, fontWeight: l.quote ? 600 : 600, lineHeight: 1.38 }}>
            {l.quote ? `“${l.text}”` : l.text}
          </span>
        </div>
      </Appear>
    ))}
  </div>
);

// 장면 진행 순서 표시(오른쪽 위)
export const Steps = ({ current }) => {
  const names = ['앱 소개', 'AI 기본값', '전/후 비교', 'PDF 검수', '피드백', '마무리'];
  return (
    <div style={{ position: 'absolute', right: 96, top: 40, display: 'flex', gap: 8 }}>
      {names.map((n, i) => (
        <div
          key={n}
          style={{
            fontSize: 20,
            fontWeight: 700,
            padding: '6px 12px',
            borderRadius: 4,
            color: i === current ? '#fff' : C.sub,
            background: i === current ? C.teal : 'transparent',
            border: `2px solid ${i === current ? C.teal : C.line}`,
          }}
        >
          {n}
        </div>
      ))}
    </div>
  );
};
