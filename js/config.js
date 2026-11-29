// Supabase 접속 정보 — 공개용 값만 둠
//   SUPABASE_URL : 프로젝트 주소
//   SUPABASE_KEY : Publishable(anon) key. 브라우저에 넣어도 되는 공개 키이고, 표마다 RLS로 보호함
//                  (학생은 기록 추가만, 교사는 자기 학급 기록만 읽기 → supabase/schema.sql)
// service_role / Secret key 는 절대 여기에 넣지 않음
// 두 값을 비워 두면 앱은 기기 저장(localStorage)만으로 동작하고, 교사 화면은 "DB 연결 전" 안내를 보여 줌
export const SUPABASE_URL = 'https://unrwqxrgnytqbsllztnj.supabase.co';
export const SUPABASE_KEY = 'sb_publishable_6pYzsLvqpAJ_Aw2mJXmWbg_tWUQ1oOy';
