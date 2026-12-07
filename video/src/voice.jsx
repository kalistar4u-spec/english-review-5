import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { FPS } from './theme.js';
import NARRATION from './narration.json';

// 장면(Sequence) 안에 넣으면 그 장면의 한국어 내레이션을 장면 시작 기준 at초에 튼다.
// mp3는 tools/make_voice.py가 voice/에 만들고, npm run assets가 public/voice/로 복사한다.
export const Voice = ({ video, scene }) =>
  NARRATION[video]
    .filter((n) => n.scene === scene)
    .map((n) => (
      <Sequence key={n.id} from={Math.round(n.at * FPS)} layout="none" name={`voice ${n.id}`}>
        <Audio src={staticFile(`voice/${n.id}.mp3`)} />
      </Sequence>
    ));
