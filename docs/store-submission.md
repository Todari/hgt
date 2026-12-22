# HGT 스토어 제출 초안

2026-12-21 기준 로컬 빌드의 화면과 기능을 설명한다. 실제 제출 전에는
[출시 체크리스트](launch-checklist.md)의 미결 항목을 확인한다.

## 스토어 소개

**HGT · 홍익대 키워드 소개팅**

이번 주, 나와 통하는 한 사람을 만나보세요.

HGT는 프로필 사진을 받지 않아요. 어떤 영화를 좋아하는지, 쉬는 날을 어떻게 보내는지,
어떤 가치관을 소중히 여기는지 키워드로 먼저 알아가요.

1. **홍익대 인증** — 만 19세 이상인 홍익대학교 재학생·휴학생·졸업생이 학교 포털로 인증해요.
   생년월일을 확인할 수 없으면 가입을 보류해요.
2. **두 가지 키워드** — 나를 표현하는 단어와 원하는 상대의 단어를 골라요.
   원하는 상대 키워드는 나만 볼 수 있어요.
3. **월요일 저녁 7시** — 매주 한국 시간으로 월요일 저녁 7시에 서로의 취향을 비교해요.
   한 주에 최대 한 사람을 소개하고, 맞는 상대가 없는 주도 있어요.
4. **우리 둘만의 대화** — 공통 키워드로 대화를 시작해 보세요.
   불편한 일이 있다면 대화방 오른쪽 위의 더보기에서 신고하거나 차단할 수 있어요.

설정에서 매칭을 쉬거나 언제든지 탈퇴할 수 있어요. 종교 정보와 알림은 선택 사항이에요.

문의는 [hello@todari.dev](mailto:hello@todari.dev)로 보내주세요.
[개인정보처리방침](https://app.hgt.todari.dev/privacy)과
[이용약관](https://app.hgt.todari.dev/terms)을 확인할 수 있어요.

## 심사자 안내

전용 심사 계정은 아래 절차로 준비하고 로그인 정보는 심사 콘솔의 비공개 입력란에만 기재한다.

> 심사 전용 학번과 비밀번호를 학교 포털 로그인 화면에 입력해주세요. 실제 학교 계정 없이 확인할 수 있도록 가상의 프로필과 이번 주의 대화 한 건을 준비했습니다. 실사용자와는 매칭되지 않습니다.
>
> HGT는 의도적으로 프로필 사진을 받지 않습니다. 홈에서 상대의 소개와 공통 키워드를 확인하고 ‘대화 이어가기’를 눌러주세요. 대화방 오른쪽 위 ‘…’에서 신고하기와 차단하기를 확인할 수 있습니다. 설정에서 프로필 수정, 매칭 참여, 차단한 사용자 관리, 안전 가이드와 회원 탈퇴를 확인할 수 있습니다. 계정을 탈퇴하면 재접속 시 준비된 프로필과 대화는 사라집니다.

### App Review notes

Use the private review ID and password in the school sign-in form. This account
uses a synthetic profile, a weekly match and a conversation. It does not require
university credentials or enter the live matching pool.

HGT intentionally has no profile photos. Members choose keywords about
themselves and their preferences. Matching runs on Mondays at 7 pm Korea
time, with at most one new introduction each week.

Open Home → 대화 이어가기 to view the sample conversation. Tap the top-right
ellipsis to report (신고하기) or block (차단하기). Settings (설정) includes
profile editing, pause matching, the safety guide and account deletion
(회원 탈퇴). To confirm deletion, accept the dialog and type 탈퇴. Deletion
removes the sample profile and conversation. Please test this last.

## 제출 직전 확인

- 운영 DB에 0004가 적용된 뒤 심사 주간에만 `DEMO_ACCOUNTS`를 설정하고
  `pnpm --filter api exec tsx scripts/demo-seed.ts`로 심사 계정을 준비한다.
  학번과 겹치지 않는 식별자를 사용한다. 심사용 상대를 다시 만들면 기존 샘플 대화가 초기화된다.
- 제출 빌드에서 전용 계정 로그인, 홈의 매칭 카드, 대화 2건, 신고와 차단 메뉴를 확인한다.
  심사 중 주가 바뀌거나 계정이 삭제되면 다시 준비한다. 실제 주간 매칭을 수동 실행할 필요는 없다.
- 심사 종료 후에는 해당 계정의 세션과 기기 등록을 정리하고, 심사 환경 설정을 해제해 API를 재시작한다.
  환경 설정 삭제만으로 이미 발급된 세션이 끝나지는 않는다.
- 연령 등급 및 사용자 생성 콘텐츠 설문에서 19세 가입 기준, 1:1 채팅, 콘텐츠 필터,
  신고·차단과 계정 제한 절차를 실제 제공 기능에 맞춰 답한다. 콘솔 등급과 서비스의 가입
  기준을 별도로 확인한다. 개인정보 공개 항목, 보관 기간, 지원 연락처, 문서 시행일도 대조한다.
- 스크린샷 후보는 첫 화면 → 나의 키워드 → 원하는 상대 → 이번 주의 인연 → 대화 → 신고·차단 순서다.
  샘플 데이터만 쓰고, 실사용자나 학교 계정 정보가 노출되지 않았는지 확인한다.
