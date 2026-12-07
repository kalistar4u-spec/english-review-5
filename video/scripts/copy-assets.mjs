// 영상에 쓰는 화면 캡처(../screenshots)와 Pretendard 글꼴을 public/로 복사한다.
// public/은 만들어지는 폴더라 커밋하지 않는다(.gitignore). 원본은 저장소의 screenshots/에 있음.
import { cpSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SHOTS } from '../src/shots.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
mkdirSync(join(pub, 'shots'), { recursive: true });
mkdirSync(join(pub, 'fonts'), { recursive: true });
mkdirSync(join(pub, 'voice'), { recursive: true });

for (const name of SHOTS) {
  cpSync(join(root, '..', 'screenshots', name), join(pub, 'shots', name));
}
for (const w of ['Regular', 'SemiBold', 'Bold', 'ExtraBold']) {
  cpSync(
    join(root, 'node_modules', 'pretendard', 'dist', 'web', 'static', 'woff2', `Pretendard-${w}.woff2`),
    join(pub, 'fonts', `Pretendard-${w}.woff2`),
  );
}
// 한국어 내레이션(tools/make_voice.py가 만든 voice/*.mp3)
const voices = readdirSync(join(root, 'voice')).filter((f) => f.endsWith('.mp3'));
for (const f of voices) cpSync(join(root, 'voice', f), join(pub, 'voice', f));
console.log(`copied ${SHOTS.length} screenshots, 4 fonts and ${voices.length} voice clips to public/`);
