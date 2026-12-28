'use strict';

const crypto = require('crypto');
const mysql = require('mysql2/promise');

const DEFAULT_SETTINGS = {
  blog_title: 'i_gise의 기록장',
  blog_subtitle: '수학, 인공지능, 그리고 직접 만들고 운영하는 도구들에 대한 긴 호흡의 노트',
  author_name: 'i_gise',
  author_bio: '호기심을 코드와 글로 옮겨 적는 개발자. igise.kro.kr에서 개인 작업실과 여러 작은 웹 서비스를 운영합니다.',
  home_url: 'https://igise.kro.kr',
  site_url: 'https://blog.igise.kro.kr',
  comments_enabled: 1,
  show_rss_link: 1,
};

const WELCOME_POST_MD = `> [!NOTE] 환영합니다
> 이곳은 **blog.igise.kro.kr**의 첫 글이자, 이 블로그가 지원하는 모든 서식을 한눈에 확인할 수 있는 인터랙티브 가이드입니다. 오른쪽(또는 상단) 목차에서 원하는 서식으로 바로 이동해 보세요.

## 1. 인라인 서식과 타이포그래피

기본적인 **굵은 글씨**, *기울임*, ~~취소선~~, \`인라인 코드\`는 물론이고, 수채화 햇살 느낌의 ==형광펜 강조==와 단축키 표기 [[Ctrl]] + [[K]] (또는 [[⌘]] + [[K]]로 빠른 검색!), 위첨자 2^10^ = 1024 및 아래첨자 H~2~O까지 자연스럽게 표현됩니다.[^1]

> "좋은 도구는 쓰는 사람의 생각을 방해하지 않고, 오히려 정리된 호흡을 만들어 줍니다."

---

## 2. 수학 수식 (KaTeX) 및 정리 · 증명 블록

인라인 수식 $e^{i\\pi} + 1 = 0$ 이나 정규분포 밀도함수 $f(x) = \\frac{1}{\\sqrt{2\\pi\\sigma^2}} e^{-\\frac{(x-\\mu)^2}{2\\sigma^2}}$ 를 본문에 자연스럽게 섞어 쓸 수 있습니다.

블록 수식은 별도 행에 깔끔하게 조판됩니다:

$$
\\int_{-\\infty}^{\\infty} e^{-x^2}\\,dx = \\sqrt{\\pi}, \\qquad \\sum_{n=1}^{\\infty} \\frac{1}{n^2} = \\frac{\\pi^2}{6}
$$

:::theorem 가우스 적분 보조정리 (Gaussian Integral)
임의의 실수 $a > 0$ 에 대하여 다음 등식이 성립한다.
$$
\\int_{-\\infty}^{\\infty} e^{-a x^2}\\,dx = \\sqrt{\\frac{\\pi}{a}}
$$
:::

:::proof
$I = \\int_{-\\infty}^{\\infty} e^{-a x^2}\\,dx$ 라 두고 극좌표 $(r, \\theta)$ 로 치환하면
$$
I^2 = \\int_0^{2\\pi} \\int_0^{\\infty} e^{-a r^2}\\, r\\,dr\\,d\\theta = 2\\pi \\cdot \\frac{1}{2a} = \\frac{\\pi}{a}
$$
이므로 $I > 0$ 에서 $I = \\sqrt{\\pi / a}$ 를 얻는다. $\\blacksquare$
:::

---

## 3. 코드 블록과 멀티 언어 탭

코드 블록은 파일명 헤더, 언어 배지, 줄 번호, 원클릭 복사 버튼을 자동으로 제공합니다.

\`\`\`python title="mcts_rollout.py"
import math

def ucb_score(parent_visits: int, child_visits: int, value_sum: float, c_puct: float = 1.41) -> float:
    if child_visits == 0:
        return float("inf")
    q_value = value_sum / child_visits
    exploration = c_puct * math.sqrt(math.log(parent_visits) / child_visits)
    return q_value + exploration
\`\`\`

여러 언어 구현이나 OS별 안내를 한 곳에 깔끔하게 묶을 때는 **탭 블록**을 사용합니다:

:::tabs
@tab Python
\`\`\`python
def greet(name: str = "i_gise") -> str:
    return f"맑은 바람이 부는 {name}의 블로그입니다."
\`\`\`
@tab TypeScript
\`\`\`typescript
export function greet(name = "i_gise"): string {
  return \`맑은 바람이 부는 \${name}의 블로그입니다.\`;
}
\`\`\`
@tab Bash
\`\`\`bash
curl -fsS https://blog.igise.kro.kr/api/health
\`\`\`
:::

---

## 4. 다이어그램 (Mermaid)

\`\`\`mermaid
flowchart LR
    A["브라우저 요청"] --> B["Caddy HTTPS"]
    B --> C["igise.kro.kr (3005)"]
    B --> D["blog.igise.kro.kr (3006)"]
    C --> E[("Oracle MySQL 8.0")]
    D --> E
    D --> F[("/mnt/data/blog-uploads")]
\`\`\`

---

## 5. 콜아웃 · 접기 블록 · 표 · 체크리스트

> [!TIP] 편집기 이미지 붙여넣기
> \`/admin\` 스튜디오에서 스크린샷을 복사한 뒤 에디터에 바로 [[Ctrl]] + [[V]] 하거나 파일을 드래그 앤 드롭하면 서버 스토리지(\`/mnt/data/blog-uploads\`)로 자동 업로드됩니다.

> [!WARNING] 비공개 초안 관리
> 글 상태를 **초안(Draft)** 으로 저장하면 공개 목록과 RSS에 노출되지 않으며, **일부 공개(Unlisted)** 로 두면 링크를 아는 사람에게만 공유할 수 있습니다.

:::details 펼쳐서 이 블로그의 전체 서식 문법 요약 보기
- **콜아웃**: \`> [!NOTE]\`, \`> [!TIP]\`, \`> [!IMPORTANT]\`, \`> [!WARNING]\`, \`> [!CAUTION]\`
- **수식**: 인라인 \`$...$\`, 블록 \`$$...$$\`
- **정리/증명**: \`:::theorem 제목 ... :::\`, \`:::proof ... :::\`
- **멀티 탭**: \`:::tabs\` 안에 \`@tab 탭이름\` 으로 구분
- **접기/펼치기**: \`:::details 제목 ... :::\`
- **링크 카드**: \`:::card URL | 제목 | 설명\`
- **YouTube 임베드**: \`:::youtube 영상ID\`
- **각주**: 본문에 \`[^1]\`, 하단에 \`[^1]: 설명\`
:::

| 항목 | 지원 기능 | 비고 |
| :--- | :--- | :--- |
| 수식 & 정리 | KaTeX, Theorem/Proof 블록 | Lean·수학 노트에 최적화 |
| 코드 & 다이어그램 | Highlight.js + 복사 + Mermaid | 파일명 헤더 · 멀티 탭 지원 |
| 읽기 경험 | 자동 목차, 진행 바, 3가지 테마 | 순백 / 미색 종이 / 야간 독서 |
| 검색 & 배포 | \`⌘K\` 전체 검색, 시리즈, RSS | OpenGraph 동적 메타 주입 |

- [x] 미유사 수채화 톤앤매너와 통일된 타이포그래피
- [x] KaTeX, Mermaid, 콜아웃, 탭, 각주, 이미지 라이트박스 지원
- [x] 분할 화면 실시간 프리뷰 스튜디오 (\`/admin\`)

---

## 6. 작동하는 HTML 위젯 & 글자 크기·색상

본문 중간에 <span class="fs-lg tc-sky">크기를 키우거나 하늘빛으로 강조한 문장</span>, <u>밑줄 강조</u>, <span class="tc-meadow">풀빛 메모</span>를 간편 작성 모드에서 바로 넣을 수 있고, 실제 JavaScript가 동작하는 안전한 샌드박스 HTML 블록도 삽입할 수 있습니다:

:::html title="인터랙티브 카운터 데모 (실제 작동)"
<style>
  .demo { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
  .demo-btn { background: #2591e6; color: #fff; border: 0; border-radius: 8px; padding: 8px 14px; font-weight: 600; cursor: pointer; font-family: inherit; }
  .demo-btn:hover { background: #1672bf; }
  .demo-out { font-size: 15px; font-weight: 600; color: #16263e; }
</style>
<div class="demo">
  <span class="demo-out" id="msg">버튼을 눌러 본문 안의 HTML/JS 작동을 확인해 보세요: 0회</span>
  <button class="demo-btn" id="btn" type="button">바람 불어넣기 +1</button>
</div>
<script>
  let n = 0;
  document.getElementById('btn').addEventListener('click', () => {
    n += 1;
    document.getElementById('msg').textContent = '실제 HTML/JS 위젯이 본문 안에서 정상 작동합니다! (' + n + '회 클릭)';
  });
</script>
:::

---

## 7. 링크 카드 & 각주

:::card https://igise.kro.kr | i_gise — 개인 홈페이지 | 미유사 수채화 감성과 파도 진입 연출이 담긴 igise.kro.kr 메인 작업실

[^1]: 상단 우측의 독서 도구(글자 크기 · 명조/고딕 전환 · 종이/야간 테마)는 브라우저에 저장되어 다음 방문 때도 유지됩니다.
`;

const INFRA_POST_MD = `> [!IMPORTANT] 시리즈 첫 번째 노트
> Oracle Cloud ARM64 단일 인스턴스(\`4 vCPU / 23 GiB RAM\`) 위에서 여러 개인 서비스와 블로그를 가볍고 안정적으로 함께 운영하는 구조를 정리했습니다.

## 왜 경량 컨테이너 + 공용 MySQL 구조인가

개인 서버에서 프로젝트마다 무거운 DB 컨테이너를 따로 띄우면 메모리가 금방 파편화됩니다. 대신 이미 가동 중인 공용 **MySQL 8.0 (\`mysql-server\`)** 인스턴스를 재사용하되, 프로젝트별로 독립된 데이터베이스와 최소 권한 전용 계정을 분리하는 전략을 선택했습니다.

\`\`\`mermaid
flowchart TD
    Internet(("HTTPS :443")) --> Caddy["Caddy Reverse Proxy (host)"]
    Caddy -->|igise.kro.kr| Home["homepage :3005"]
    Caddy -->|blog.igise.kro.kr| Blog["blog :3006"]
    Caddy -->|route / share / dapchek| Others["Other Apps"]
    Home --> MySQL[("mysql-server :3306")]
    Blog --> MySQL
    Blog --> Disk[("/mnt/data/blog-uploads (147GB)")]
\`\`\`

## 무중단 배포 체크리스트

1. \`Caddyfile\` 수정 전 반드시 타임스탬프 백업을 남기고 \`caddy validate\` 통과 후 \`caddy reload\` 로 무중단 반영합니다.
2. 이미지 업로드는 루트 디스크가 아닌 147 GB 블록 볼륨(\`/mnt/data/blog-uploads\`)에 마운트해 컨테이너를 재빌드해도 영구 보존됩니다.
3. 블로그 글 주소(\`/post/:slug\`)로 접근할 때 Express가 HTML에 OpenGraph 메타 태그를 동적으로 주입하므로 메신저 공유 시 제목과 요약이 깔끔하게 표시됩니다.

:::details Caddy 리버스 프록시 설정 예시
\`\`\`caddy
blog.igise.kro.kr {
    reverse_proxy 127.0.0.1:3006
}
\`\`\`
:::
`;

function estimateReadingMinutes(md) {
  const plain = String(md || '')
    .replace(/```[\s\S]*?```/g, ' code ')
    .replace(/[#>*_`~[\]()]/g, ' ');
  // Count Korean chars + Latin words
  const koreanChars = (plain.match(/[가-힣]/g) || []).length;
  const latinWords = (plain.match(/[a-zA-Z0-9]+/g) || []).length;
  const minutes = Math.ceil(koreanChars / 420 + latinWords / 200);
  return Math.max(1, minutes);
}

const SEED_POSTS = [
  {
    slug: 'welcome-format-guide',
    title: 'blog.igise.kro.kr에 오신 것을 환영합니다 — 지원 서식 가이드',
    subtitle: 'KaTeX 수식, Mermaid 다이어그램, 멀티 탭, 콜아웃, 정리·증명 블록까지 한 번에 둘러보기',
    excerpt:
      'blog.igise.kro.kr이 지원하는 수식, 코드 블록, 멀티 언어 탭, 다이어그램, 콜아웃, 접기 블록, 각주와 독서 도구를 직접 체험해 볼 수 있는 가이드 글입니다.',
    content_md: WELCOME_POST_MD,
    cover_url: '',
    category: '가이드',
    tags: '블로그, 서식, Markdown, KaTeX, Mermaid',
    series_name: '블로그 만들기',
    series_order: 1,
    status: 'published',
    is_pinned: 1,
    reading_minutes: estimateReadingMinutes(WELCOME_POST_MD),
    views: 1,
    likes: 1,
  },
  {
    slug: 'oracle-arm64-self-hosting',
    title: 'Oracle ARM64 서버에 개인 홈페이지와 블로그 구축하기',
    subtitle: 'Caddy 무중단 리로드, 공용 MySQL 8.0 분리 운영, 그리고 블록 볼륨 스토리지 설계',
    excerpt:
      '단일 Oracle ARM64 서버에서 igise.kro.kr과 blog.igise.kro.kr을 Docker 컨테이너로 격리 운영하면서 공용 MySQL과 147GB 볼륨을 깔끔하게 활용하는 아키텍처 노트.',
    content_md: INFRA_POST_MD,
    cover_url: '',
    category: '인프라',
    tags: 'Oracle, Docker, Caddy, MySQL, Self-Hosting',
    series_name: '블로그 만들기',
    series_order: 2,
    status: 'published',
    is_pinned: 0,
    reading_minutes: estimateReadingMinutes(INFRA_POST_MD),
    views: 1,
    likes: 0,
  },
];

function createMemoryStore() {
  let nextPostId = 1;
  let nextCommentId = 1;
  const nowIso = new Date().toISOString();

  const state = {
    settings: { id: 1, ...DEFAULT_SETTINGS },
    posts: SEED_POSTS.map((p, idx) => ({
      id: nextPostId++,
      ...p,
      published_at: new Date(Date.now() - (SEED_POSTS.length - idx) * 3600 * 1000).toISOString(),
      created_at: nowIso,
      updated_at: nowIso,
    })),
    comments: [],
    likedBy: new Set(),
    auth: {
      password_hash: '',
      session_secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
      token_version: 1,
    },
  };

  return {
    mode: 'memory',
    async init() {},
    async close() {},
    async ping() {
      return true;
    },
    async getSettings() {
      return { ...state.settings };
    },
    async updateSettings(data) {
      state.settings = { ...state.settings, ...data };
      return { ...state.settings };
    },
    async listPosts({ includeAll = false, q = '', category = '', tag = '', series = '' } = {}) {
      let rows = state.posts.filter((p) => includeAll || p.status === 'published');
      if (category) rows = rows.filter((p) => p.category === category);
      if (series) rows = rows.filter((p) => p.series_name === series);
      if (tag) {
        const tLow = tag.toLowerCase();
        rows = rows.filter((p) =>
          String(p.tags || '')
            .split(',')
            .map((x) => x.trim().toLowerCase())
            .includes(tLow)
        );
      }
      if (q) {
        const needle = q.toLowerCase();
        rows = rows.filter(
          (p) =>
            p.title.toLowerCase().includes(needle) ||
            p.subtitle.toLowerCase().includes(needle) ||
            p.excerpt.toLowerCase().includes(needle) ||
            p.tags.toLowerCase().includes(needle) ||
            p.content_md.toLowerCase().includes(needle)
        );
      }
      return rows
        .sort((a, b) => {
          if (series) return (a.series_order || 0) - (b.series_order || 0) || a.id - b.id;
          if (b.is_pinned !== a.is_pinned) return b.is_pinned - a.is_pinned;
          return new Date(b.published_at) - new Date(a.published_at) || b.id - a.id;
        })
        .map((p) => ({ ...p }));
    },
    async getPostBySlug(slug, { allowDraft = false } = {}) {
      const found = state.posts.find((p) => p.slug === slug);
      if (!found) return null;
      if (!allowDraft && found.status === 'draft') return null;
      return { ...found };
    },
    async getPostById(id) {
      const found = state.posts.find((p) => p.id === Number(id));
      return found ? { ...found } : null;
    },
    async createPost(data) {
      const now = new Date().toISOString();
      const post = {
        id: nextPostId++,
        ...data,
        views: 0,
        likes: 0,
        published_at: data.published_at || now,
        created_at: now,
        updated_at: now,
      };
      state.posts.push(post);
      return { ...post };
    },
    async updatePost(id, data) {
      const idx = state.posts.findIndex((p) => p.id === Number(id));
      if (idx === -1) return null;
      state.posts[idx] = { ...state.posts[idx], ...data, updated_at: new Date().toISOString() };
      return { ...state.posts[idx] };
    },
    async deletePost(id) {
      const before = state.posts.length;
      state.posts = state.posts.filter((p) => p.id !== Number(id));
      state.comments = state.comments.filter((c) => c.post_id !== Number(id));
      return state.posts.length < before;
    },
    async incrementViews(id) {
      const found = state.posts.find((p) => p.id === Number(id));
      if (found) found.views += 1;
    },
    async hasLiked(postId, voterHash) {
      if (!voterHash) return false;
      return state.likedBy.has(`${Number(postId)}:${voterHash}`);
    },
    async toggleLike(postId, voterHash) {
      const found = state.posts.find((p) => p.id === Number(postId));
      if (!found) return null;
      const key = `${Number(postId)}:${voterHash}`;
      let liked;
      if (state.likedBy.has(key)) {
        state.likedBy.delete(key);
        found.likes = Math.max(0, (found.likes || 0) - 1);
        liked = false;
      } else {
        state.likedBy.add(key);
        found.likes = (found.likes || 0) + 1;
        liked = true;
      }
      return { liked, likes: found.likes };
    },
    async listComments(postId, { includeHidden = false } = {}) {
      return state.comments
        .filter((c) => c.post_id === Number(postId) && (includeHidden || !c.is_hidden))
        .sort((a, b) => a.id - b.id)
        .map((c) => ({ ...c }));
    },
    async listAllComments() {
      return state.comments
        .slice()
        .sort((a, b) => b.id - a.id)
        .map((c) => {
          const post = state.posts.find((p) => p.id === c.post_id);
          return { ...c, post_title: post ? post.title : '(삭제됨)', post_slug: post ? post.slug : '' };
        });
    },
    async getCommentById(id) {
      const found = state.comments.find((c) => c.id === Number(id));
      return found ? { ...found } : null;
    },
    async createComment(data) {
      const item = {
        id: nextCommentId++,
        ...data,
        is_hidden: 0,
        created_at: new Date().toISOString(),
      };
      state.comments.push(item);
      return { ...item };
    },
    async setCommentHidden(id, isHidden) {
      const found = state.comments.find((c) => c.id === Number(id));
      if (!found) return false;
      found.is_hidden = isHidden ? 1 : 0;
      return true;
    },
    async deleteComment(id) {
      const before = state.comments.length;
      state.comments = state.comments.filter((c) => c.id !== Number(id));
      return state.comments.length < before;
    },
    async getAuth() {
      return { ...state.auth };
    },
    async setPassword(hash, bumpVersion = false) {
      state.auth.password_hash = hash;
      if (bumpVersion) state.auth.token_version += 1;
      return { ...state.auth };
    },
  };
}

function createMysqlStore() {
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || 'mysql-server',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'blog_user',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'blog',
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  async function waitForConnection(retries = 25, delayMs = 1500) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await pool.query('SELECT 1');
        return;
      } catch (err) {
        if (attempt === retries) throw err;
        console.log(`[blog-db] waiting for MySQL (${attempt}/${retries}): ${err.message}`);
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  return {
    mode: 'mysql',
    async init() {
      await waitForConnection();

      await pool.query(`
        CREATE TABLE IF NOT EXISTS blog_settings (
          id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
          blog_title VARCHAR(120) NOT NULL,
          blog_subtitle VARCHAR(300) NOT NULL DEFAULT '',
          author_name VARCHAR(80) NOT NULL DEFAULT 'i_gise',
          author_bio VARCHAR(320) NOT NULL DEFAULT '',
          home_url VARCHAR(200) NOT NULL DEFAULT 'https://igise.kro.kr',
          site_url VARCHAR(200) NOT NULL DEFAULT 'https://blog.igise.kro.kr',
          comments_enabled TINYINT(1) NOT NULL DEFAULT 1,
          show_rss_link TINYINT(1) NOT NULL DEFAULT 1,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      // Idempotent column migration for existing databases
      const [rssCol] = await pool.query(
        "SELECT COUNT(*) AS cnt FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'blog_settings' AND COLUMN_NAME = 'show_rss_link'"
      );
      if (rssCol[0].cnt === 0) {
        await pool.query('ALTER TABLE blog_settings ADD COLUMN show_rss_link TINYINT(1) NOT NULL DEFAULT 1');
      }

      await pool.query(`
        CREATE TABLE IF NOT EXISTS blog_posts (
          id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          slug VARCHAR(140) NOT NULL UNIQUE,
          title VARCHAR(220) NOT NULL,
          subtitle VARCHAR(320) NOT NULL DEFAULT '',
          excerpt VARCHAR(500) NOT NULL DEFAULT '',
          content_md MEDIUMTEXT NOT NULL,
          cover_url VARCHAR(320) NOT NULL DEFAULT '',
          category VARCHAR(60) NOT NULL DEFAULT '노트',
          tags VARCHAR(320) NOT NULL DEFAULT '',
          series_name VARCHAR(120) NOT NULL DEFAULT '',
          series_order INT NOT NULL DEFAULT 0,
          status ENUM('draft', 'published', 'unlisted') NOT NULL DEFAULT 'published',
          is_pinned TINYINT(1) NOT NULL DEFAULT 0,
          reading_minutes INT UNSIGNED NOT NULL DEFAULT 1,
          views INT UNSIGNED NOT NULL DEFAULT 0,
          likes INT UNSIGNED NOT NULL DEFAULT 0,
          published_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
          INDEX idx_status_pub (status, is_pinned, published_at),
          INDEX idx_category (category),
          INDEX idx_series (series_name, series_order)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS blog_post_likes (
          post_id INT UNSIGNED NOT NULL,
          voter_hash CHAR(64) NOT NULL,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          PRIMARY KEY (post_id, voter_hash),
          CONSTRAINT fk_blog_likes_post FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS blog_comments (
          id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          post_id INT UNSIGNED NOT NULL,
          author_name VARCHAR(60) NOT NULL,
          content TEXT NOT NULL,
          delete_hash VARCHAR(255) NOT NULL DEFAULT '',
          is_admin TINYINT(1) NOT NULL DEFAULT 0,
          is_hidden TINYINT(1) NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          INDEX idx_post_id (post_id),
          CONSTRAINT fk_blog_comments_post FOREIGN KEY (post_id) REFERENCES blog_posts(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS blog_auth (
          id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
          password_hash VARCHAR(255) NOT NULL DEFAULT '',
          session_secret VARCHAR(128) NOT NULL,
          token_version INT UNSIGNED NOT NULL DEFAULT 1,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      const [settingsRows] = await pool.query('SELECT id FROM blog_settings WHERE id = 1');
      if (settingsRows.length === 0) {
        await pool.query(
          `INSERT INTO blog_settings
            (id, blog_title, blog_subtitle, author_name, author_bio, home_url, site_url, comments_enabled)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?)`,
          [
            DEFAULT_SETTINGS.blog_title,
            DEFAULT_SETTINGS.blog_subtitle,
            DEFAULT_SETTINGS.author_name,
            DEFAULT_SETTINGS.author_bio,
            DEFAULT_SETTINGS.home_url,
            DEFAULT_SETTINGS.site_url,
            DEFAULT_SETTINGS.comments_enabled,
          ]
        );
      }

      const [postCount] = await pool.query('SELECT COUNT(*) AS cnt FROM blog_posts');
      if (postCount[0].cnt === 0) {
        for (const p of SEED_POSTS) {
          await pool.query(
            `INSERT INTO blog_posts
              (slug, title, subtitle, excerpt, content_md, cover_url, category, tags,
               series_name, series_order, status, is_pinned, reading_minutes, views, likes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              p.slug,
              p.title,
              p.subtitle,
              p.excerpt,
              p.content_md,
              p.cover_url,
              p.category,
              p.tags,
              p.series_name,
              p.series_order,
              p.status,
              p.is_pinned,
              p.reading_minutes,
              p.views,
              p.likes,
            ]
          );
        }
      }

      const [authRows] = await pool.query('SELECT id FROM blog_auth WHERE id = 1');
      if (authRows.length === 0) {
        const secret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
        await pool.query(
          'INSERT INTO blog_auth (id, password_hash, session_secret, token_version) VALUES (1, ?, ?, 1)',
          ['', secret]
        );
      }
    },

    async close() {
      await pool.end();
    },

    async ping() {
      await pool.query('SELECT 1');
      return true;
    },

    async getSettings() {
      const [rows] = await pool.query('SELECT * FROM blog_settings WHERE id = 1');
      return rows[0] || { id: 1, ...DEFAULT_SETTINGS };
    },

    async updateSettings(data) {
      const fields = [
        'blog_title',
        'blog_subtitle',
        'author_name',
        'author_bio',
        'home_url',
        'site_url',
        'comments_enabled',
        'show_rss_link',
      ];
      const sets = [];
      const params = [];
      for (const f of fields) {
        if (Object.prototype.hasOwnProperty.call(data, f)) {
          sets.push(`${f} = ?`);
          params.push(data[f]);
        }
      }
      if (sets.length > 0) {
        await pool.query(`UPDATE blog_settings SET ${sets.join(', ')} WHERE id = 1`, params);
      }
      return this.getSettings();
    },

    async listPosts({ includeAll = false, q = '', category = '', tag = '', series = '' } = {}) {
      const where = [];
      const params = [];

      if (!includeAll) {
        where.push("status = 'published'");
      }
      if (category) {
        where.push('category = ?');
        params.push(category);
      }
      if (series) {
        where.push('series_name = ?');
        params.push(series);
      }
      if (tag) {
        where.push('LOWER(tags) LIKE ?');
        params.push(`%${tag.toLowerCase()}%`);
      }
      if (q) {
        const like = `%${q}%`;
        where.push('(title LIKE ? OR subtitle LIKE ? OR excerpt LIKE ? OR tags LIKE ? OR content_md LIKE ?)');
        params.push(like, like, like, like, like);
      }

      const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
      const orderSql = series
        ? 'ORDER BY series_order ASC, published_at ASC, id ASC'
        : 'ORDER BY is_pinned DESC, published_at DESC, id DESC';

      const [rows] = await pool.query(
        `SELECT id, slug, title, subtitle, excerpt, cover_url, category, tags, series_name,
                series_order, status, is_pinned, reading_minutes, views, likes, published_at,
                created_at, updated_at
         FROM blog_posts ${whereSql} ${orderSql}`,
        params
      );

      // Post-filter exact tag match to avoid partial substring false positives
      if (tag) {
        const tLow = tag.toLowerCase();
        return rows.filter((p) =>
          String(p.tags || '')
            .split(',')
            .map((x) => x.trim().toLowerCase())
            .includes(tLow)
        );
      }
      return rows;
    },

    async getPostBySlug(slug, { allowDraft = false } = {}) {
      const sql = allowDraft
        ? 'SELECT * FROM blog_posts WHERE slug = ? LIMIT 1'
        : "SELECT * FROM blog_posts WHERE slug = ? AND status IN ('published', 'unlisted') LIMIT 1";
      const [rows] = await pool.query(sql, [slug]);
      return rows[0] || null;
    },

    async getPostById(id) {
      const [rows] = await pool.query('SELECT * FROM blog_posts WHERE id = ? LIMIT 1', [Number(id)]);
      return rows[0] || null;
    },

    async createPost(data) {
      const [result] = await pool.query(
        `INSERT INTO blog_posts
          (slug, title, subtitle, excerpt, content_md, cover_url, category, tags,
           series_name, series_order, status, is_pinned, reading_minutes, published_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.slug,
          data.title,
          data.subtitle,
          data.excerpt,
          data.content_md,
          data.cover_url,
          data.category,
          data.tags,
          data.series_name,
          data.series_order,
          data.status,
          data.is_pinned,
          data.reading_minutes,
          data.published_at || new Date(),
        ]
      );
      return this.getPostById(result.insertId);
    },

    async updatePost(id, data) {
      const fields = [
        'slug',
        'title',
        'subtitle',
        'excerpt',
        'content_md',
        'cover_url',
        'category',
        'tags',
        'series_name',
        'series_order',
        'status',
        'is_pinned',
        'reading_minutes',
        'published_at',
      ];
      const sets = [];
      const params = [];
      for (const f of fields) {
        if (Object.prototype.hasOwnProperty.call(data, f)) {
          sets.push(`${f} = ?`);
          params.push(data[f]);
        }
      }
      if (sets.length > 0) {
        params.push(Number(id));
        await pool.query(`UPDATE blog_posts SET ${sets.join(', ')} WHERE id = ?`, params);
      }
      return this.getPostById(id);
    },

    async deletePost(id) {
      const [res] = await pool.query('DELETE FROM blog_posts WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },

    async incrementViews(id) {
      await pool.query('UPDATE blog_posts SET views = views + 1 WHERE id = ?', [Number(id)]);
    },

    async hasLiked(postId, voterHash) {
      if (!voterHash) return false;
      const [rows] = await pool.query(
        'SELECT 1 FROM blog_post_likes WHERE post_id = ? AND voter_hash = ? LIMIT 1',
        [Number(postId), voterHash]
      );
      return rows.length > 0;
    },

    async toggleLike(postId, voterHash) {
      const pid = Number(postId);
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        const [existing] = await conn.query(
          'SELECT 1 FROM blog_post_likes WHERE post_id = ? AND voter_hash = ? FOR UPDATE',
          [pid, voterHash]
        );
        let liked;
        if (existing.length > 0) {
          await conn.query('DELETE FROM blog_post_likes WHERE post_id = ? AND voter_hash = ?', [pid, voterHash]);
          await conn.query('UPDATE blog_posts SET likes = GREATEST(0, likes - 1) WHERE id = ?', [pid]);
          liked = false;
        } else {
          await conn.query('INSERT INTO blog_post_likes (post_id, voter_hash) VALUES (?, ?)', [pid, voterHash]);
          await conn.query('UPDATE blog_posts SET likes = likes + 1 WHERE id = ?', [pid]);
          liked = true;
        }
        const [rows] = await conn.query('SELECT likes FROM blog_posts WHERE id = ?', [pid]);
        await conn.commit();
        return rows[0] ? { liked, likes: rows[0].likes } : null;
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },

    async listComments(postId, { includeHidden = false } = {}) {
      const sql = includeHidden
        ? 'SELECT id, post_id, author_name, content, is_admin, is_hidden, created_at FROM blog_comments WHERE post_id = ? ORDER BY id ASC'
        : 'SELECT id, post_id, author_name, content, is_admin, is_hidden, created_at FROM blog_comments WHERE post_id = ? AND is_hidden = 0 ORDER BY id ASC';
      const [rows] = await pool.query(sql, [Number(postId)]);
      return rows;
    },

    async listAllComments() {
      const [rows] = await pool.query(`
        SELECT c.id, c.post_id, c.author_name, c.content, c.is_admin, c.is_hidden, c.created_at,
               p.title AS post_title, p.slug AS post_slug
        FROM blog_comments c
        LEFT JOIN blog_posts p ON p.id = c.post_id
        ORDER BY c.id DESC
        LIMIT 200
      `);
      return rows;
    },

    async getCommentById(id) {
      const [rows] = await pool.query('SELECT * FROM blog_comments WHERE id = ? LIMIT 1', [Number(id)]);
      return rows[0] || null;
    },

    async createComment(data) {
      const [res] = await pool.query(
        'INSERT INTO blog_comments (post_id, author_name, content, delete_hash, is_admin) VALUES (?, ?, ?, ?, ?)',
        [data.post_id, data.author_name, data.content, data.delete_hash || '', data.is_admin ? 1 : 0]
      );
      const [rows] = await pool.query(
        'SELECT id, post_id, author_name, content, is_admin, is_hidden, created_at FROM blog_comments WHERE id = ?',
        [res.insertId]
      );
      return rows[0];
    },

    async setCommentHidden(id, isHidden) {
      const [res] = await pool.query('UPDATE blog_comments SET is_hidden = ? WHERE id = ?', [
        isHidden ? 1 : 0,
        Number(id),
      ]);
      return res.affectedRows > 0;
    },

    async deleteComment(id) {
      const [res] = await pool.query('DELETE FROM blog_comments WHERE id = ?', [Number(id)]);
      return res.affectedRows > 0;
    },

    async getAuth() {
      const [rows] = await pool.query('SELECT * FROM blog_auth WHERE id = 1');
      if (rows[0]) {
        return { ...rows[0], session_secret: process.env.SESSION_SECRET || rows[0].session_secret };
      }
      return {
        password_hash: '',
        session_secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
        token_version: 1,
      };
    },

    async setPassword(hash, bumpVersion = false) {
      if (bumpVersion) {
        await pool.query(
          'UPDATE blog_auth SET password_hash = ?, token_version = token_version + 1 WHERE id = 1',
          [hash]
        );
      } else {
        await pool.query('UPDATE blog_auth SET password_hash = ? WHERE id = 1', [hash]);
      }
      return this.getAuth();
    },
  };
}

function createStore() {
  if (process.env.DEV_MEMORY_DB === '1') {
    console.log('[blog-db] running in DEV_MEMORY_DB mode (local preview only)');
    return createMemoryStore();
  }
  return createMysqlStore();
}

module.exports = { createStore, estimateReadingMinutes };
