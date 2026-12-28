# igise.kro.kr — Personal Homepage & Admin Portal

미유사(米游社) 수채화·하늘 감성을 바탕으로 안티-AI-슬롭 에디토리얼 디자인과 파도 진입 연출을 적용한 개인 홈페이지입니다.

## 주요 기능
- **공개 홈페이지 (`/`)**: 순백 수채화 종이 캔버스, 파도 진입 애니메이션(스킵 및 다시보기 지원), 은은한 패럴랙스, 오픈소스/웹 서비스 아카이브 인덱스, 연락처 링크
- **관리 패널 (`/admin`)**:
  - 최초 접속 시 관리자 비밀번호 설정 (`scrypt` 해시 + `HttpOnly` 서명 쿠키 + 로그인 실패 레이트 리밋)
  - 프로젝트 및 운영 중인 `*.igise.kro.kr` 서비스 원클릭 공개/비공개 토글 · CRUD · 순서 정렬
  - 연락처 / 외부 링크 템플릿 선택기 (GitHub, Email, Discord, X, Instagram, Blog, YouTube, LinkedIn, Telegram, Custom)
  - 프로필 문구 및 파도 오프닝·패럴랙스 ON/OFF 토글

## 로컬 실행 (메모리 프리뷰 모드)
```bash
npm install
npm run dev
# http://localhost:3000 / http://localhost:3000/admin
```

## Docker + MySQL 프로덕션 배포 (Oracle Cloud ARM64)
1. `.env.example`을 `.env`로 복사해 MySQL 접속 정보를 설정합니다.
2. `docker-compose up -d --build`로 컨테이너를 기동합니다 (`127.0.0.1:3005->3000`).
3. 공용 `mysql-server` 컨테이너를 프로젝트 네트워크(`homepages_default`)에 연결합니다.
4. Caddy 리버스 프록시에 `igise.kro.kr -> 127.0.0.1:3005`를 추가 후 무중단 리로드합니다.
