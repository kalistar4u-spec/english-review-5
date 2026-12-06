import { loadFont } from '@remotion/fonts';
import { staticFile } from 'remotion';

// 앱과 같은 색 약속: 청록=할 일·정답, 황토=다시 볼 것, 연회색 바탕
export const C = {
  bg: '#f3f3ef',
  paper: '#ffffff',
  ink: '#1f2426',
  sub: '#5f676a',
  line: '#c9cdcb',
  teal: '#1d5c63',
  tealSoft: '#e1eeee',
  ochre: '#9a5a14',
  ochreInk: '#7a4310',
  ochreSoft: '#f5e9d8',
  caption: '#1f2426',
};

export const FONT = 'Pretendard';

const weights = { Regular: '400', SemiBold: '600', Bold: '700', ExtraBold: '800' };
export const fontsReady = Promise.all(
  Object.entries(weights).map(([name, weight]) =>
    loadFont({
      family: FONT,
      url: staticFile(`fonts/Pretendard-${name}.woff2`),
      weight,
      format: 'woff2',
    }),
  ),
);

export const FPS = 30;
export const sec = (s) => Math.round(s * FPS);
