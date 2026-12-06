# 과정 영상 (Remotion)

`English Review 5`를 만든 과정을 소개하는 2분 41초 영상(1920×1080, 30fps, 한국어 자막, 소리 없음).

장면: 앱 소개 → AI가 처음 준 화면 → 고치기 전/후 비교 5번(바꾼 것·바꾼 이유·AI에게 한 말) → 지도서 PDF 검수(528/528) → 학생 스스로 피드백·교사 대시보드 → 마무리

```
npm ci
npm run render     # out/process.mp4 (out/은 커밋하지 않음)
npm run studio     # 미리 보기
```

- 버전 고정: remotion·@remotion/cli·@remotion/fonts 4.0.545, react 19.2.0, pretendard 1.3.9
- 화면 캡처는 저장소의 `screenshots/`를, 글꼴은 `node_modules/pretendard`를 `npm run assets`가 `public/`으로 복사함(`public/`은 커밋하지 않음)
- 자막 내용: `src/data.js`(전/후 비교, CHECKLIST.md와 docs/ai-prompts.md에서 옮김), 장면은 `src/scenes.jsx`
