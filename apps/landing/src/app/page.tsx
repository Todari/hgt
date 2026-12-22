import { BrandMark, SUPPORT_EMAIL } from "@hgt-client/ui/brand";

const APP_URL =
  process.env.NEXT_PUBLIC_APP_URL ||
  (process.env.NODE_ENV === "production"
    ? "https://app.hgt.todari.dev/signin"
    : "http://localhost:3000/signin");

const appOrigin = new URL(APP_URL, "https://app.hgt.todari.dev").origin;

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "HGT",
  alternateName: "홍익대 인증 키워드 매칭",
  url: "https://hgt.todari.dev",
  description:
    "홍익대 구성원을 위한 사진 없는 1:1 소개팅. 매주 월요일 저녁 7시, 서로의 취향과 키워드로 만나요.",
  applicationCategory: "LifestyleApplication",
  operatingSystem: "Web",
  inLanguage: "ko-KR",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "KRW",
  },
  creator: {
    "@type": "Organization",
    name: "Todari",
    url: "https://todari.dev",
  },
  featureList: [
    "홍익대학교 구성원 인증",
    "키워드 기반 프로필",
    "매주 한 사람 1:1 매칭",
    "실시간 채팅",
  ],
};

const shield =
  "M12 3 4 6v6c0 4.5 3.6 7.5 8 9 4.4-1.5 8-4.5 8-9V6L12 3Zm-3.5 9 2.5 2.5 5-5";
const arrow = "M4 12h16m-7-7 7 7-7 7";

const highlights = [
  {
    icon: shield,
    title: "같은 학교에서 시작해요",
    text: "홍익대 포털로 인증한 만 19세 이상 재학생, 휴학생, 졸업생만 만날 수 있어요. 학번은 상대에게 공개하지 않아요.",
  },
  {
    icon: "M3 4a1 1 0 0 1 1-1h7l9.5 9.5a1.5 1.5 0 0 1 0 2.1l-5.9 5.9a1.5 1.5 0 0 1-2.1 0L3 11V4ZM7.5 7.5h.1",
    title: "사진 없이 취향을 먼저 봐요",
    text: "내가 고른 키워드가 프로필이 돼요. 주말에 뭘 하는지, 어떤 대화를 좋아하는지 소개해 보세요.",
  },
  {
    icon: "M7 3v4m10-4v4M3 10h18M6 5h12a3 3 0 0 1 3 3v10a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Zm2 10 2.5 2.5 5-5",
    title: "한 번에 한 사람씩 알아가요",
    text: "매주 월요일 저녁 7시, 서로의 조건과 키워드가 맞는 한 사람을 소개해요. 맞는 상대가 없는 주도 있어요.",
  },
];

const steps = [
  [
    "학교 인증하기",
    "만 19세 이상이면 지금 홍익대 포털 계정으로 사전 등록할 수 있어요. 포털 비밀번호와 생년월일은 저장하지 않아요.",
  ],
  [
    "앱에서 프로필 완성하기",
    "앱 출시 후 나를 표현하는 키워드와 원하는 상대의 키워드를 고르면 매칭에 참여할 수 있어요.",
  ],
  [
    "월요일에 소개 확인하기",
    "매칭이 성사되면 두 사람만의 대화방이 열려요. 프로필에서 하트가 붙은 공통 키워드로 첫인사를 건네보세요.",
  ],
];

function Icon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.9"
    >
      <path d={path} />
    </svg>
  );
}

function RegistrationLink() {
  return (
    <a className="primary" href={APP_URL}>
      홍익대 인증하고 사전 등록
      <Icon path={arrow} />
    </a>
  );
}

function IntroductionPreview() {
  return (
    <figure className="preview">
      <div className="preview-title">이번 주의 인연</div>
      <div className="profile">
        <div className="identity">
          <strong>이서연</strong>
          <span className="verified">
            <Icon path={shield} /> 학교 인증
          </span>
        </div>
        <p className="profile-detail">시각디자인과 · 23세</p>
        <p className="quote">
          주말엔 전시를 보거나 작은 영화관에 가요. 영화를 보고 한참 이야기
          나누는 걸 좋아해요.
        </p>
        <div className="interests">
          <strong>서연님의 키워드</strong>
          <div className="tags">
            <span>감성적인</span>
            <span className="shared">
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="currentColor"
                aria-label="공통 관심사"
                role="img"
              >
                <path d="M12 21C7 17 2 13 2 8a5.5 5.5 0 0110-3 5.5 5.5 0 0110 3c0 5-5 9-10 13Z" />
              </svg>
              영화감상
            </span>
            <span>그림</span>
          </div>
        </div>
      </div>
      <div className="messages">
        <p>저도 영화 좋아해요! 요즘 어떤 영화 보세요?</p>
        <p>저는 요즘 독립 영화를 자주 봐요.</p>
      </div>
      <figcaption>프로필과 대화 예시</figcaption>
    </figure>
  );
}

export default function HomePage() {
  return (
    <div id="top">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <header className="topbar">
        <a className="brand" href="#top" aria-label="HGT 홈">
          <BrandMark width={48} />
          HGT
        </a>
        <nav aria-label="서비스 소개">
          <a href="#why">HGT 소개</a>
          <a href="#how">이용 방법</a>
          <a href={appOrigin + "/safety"}>안전 가이드</a>
        </nav>
        <a className="small-action" href={APP_URL}>
          사전 등록 <Icon path={arrow} />
        </a>
      </header>
      <main>
        <section className="hero" aria-labelledby="intro">
          <div className="hero-copy">
            <p className="eyebrow">
              <Icon path={shield} /> 홍익대 키워드 소개팅
            </p>
            <h1 id="intro">
              이번 주, 나와
              <br />
              통하는 <span>한 사람</span>
            </h1>
            <p className="description">
              프로필 사진 없이, 서로의 취향을 담은 키워드로 만나요. 매주 월요일
              저녁 7시, 홍익대에서 새로운 대화가 시작돼요.
            </p>
            <div className="actions">
              <RegistrationLink />
              <a className="how-link" href="#how">
                이용 방법 <Icon path="m6 9 6 6 6-6" />
              </a>
            </div>
            <p className="note">
              만 19세부터 사전 등록할 수 있어요. 매칭은 앱 출시 후 시작해요.
            </p>
          </div>
          <IntroductionPreview />
        </section>
        <section id="why" aria-labelledby="why-title">
          <h2 id="why-title">HGT에서는 이렇게 만나요</h2>
          <div className="benefits">
            {highlights.map(({ icon, title, text }) => (
              <article key={title}>
                <span className="badge">
                  <Icon path={icon} />
                </span>
                <h3>{title}</h3>
                <p>{text}</p>
              </article>
            ))}
          </div>
        </section>
        <section id="how" aria-labelledby="how-title">
          <div>
            <h2 id="how-title">인증부터 첫 대화까지</h2>
            <p>
              대화 중 불편한 일이 생기면 대화방의 더보기(···)에서 신고하거나
              차단할 수 있어요.
            </p>
            <a className="safety-link" href={appOrigin + "/safety"}>
              안전 가이드 보기 <Icon path={arrow} />
            </a>
          </div>
          <ol>
            {steps.map(([title, text], i) => (
              <li key={title}>
                <span aria-hidden>{i + 1}</span>
                <div>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section className="register" aria-labelledby="register-title">
          <BrandMark width={88} />
          <h2 id="register-title">나와 통하는 사람을 만날 준비가 됐나요?</h2>
          <RegistrationLink />
        </section>
      </main>
      <footer>
        <a className="brand" href="#top">
          HGT
        </a>
        <div>
          <a href={appOrigin + "/terms"}>이용약관</a>
          <a href={appOrigin + "/privacy"}>개인정보처리방침</a>
          <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>
        </div>
      </footer>
    </div>
  );
}
