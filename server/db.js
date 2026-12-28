'use strict';

const crypto = require('crypto');
const mysql = require('mysql2/promise');

const DEFAULT_PROFILE = {
  display_name: 'i_gise',
  handle: 'Ksungwon09',
  domain_label: 'igise.kro.kr',
  role_label: 'Developer · Builder',
  hero_eyebrow: 'SKYWARD ARCHIVE · IGISE.KRO.KR',
  hero_title: '맑은 바람이 머무는 자리에서\n오래 쓰이는 도구를 만듭니다',
  hero_subtitle:
    '인공지능과 형식 수학, 그리고 일상에서 바로 꺼내 쓸 수 있는 가벼운 웹 서비스를 직접 설계하고 운영합니다.',
  about_heading: '호기심을 코드로 옮겨 적는 개인 작업실',
  about_body:
    '안녕하세요, i_gise입니다. 복잡한 문제를 단정하게 풀어내는 구조와, 쓰는 사람이 부담 없이 오래 머물 수 있는 웹 인터페이스를 좋아합니다.\n\n새로운 모델을 실험하는 연구 프로젝트부터 친구들과 바로 쓰는 작은 셀프호스팅 서비스까지, 만들고 굴려 보며 배운 것들을 이곳에 차곡차곡 기록하고 있습니다.',
  about_focus: [
    'AI & Formal Math — Lean, 멀티에이전트 추론, 강화학습 바둑 엔진',
    'Web Tools — 일상 불편을 덜어주는 가볍고 빠른 풀스택 웹 앱',
    'Self-Hosting — Oracle ARM64, Docker, Caddy 기반 개인 인프라 운영',
  ].join('\n'),
  wave_intro_enabled: 1,
  parallax_enabled: 1,
  blog_preview_enabled: 1,
  footer_note: '바람 부는 날의 연처럼, 가볍지만 선명하게 남는 작업을 이어갑니다.',
};

const SEED_WORKS = [
  {
    slug: 'open-math-agents',
    title: 'Open Math Agents',
    category: 'project',
    summary: '멀티에이전트 수학 연구를 위한 미해결 문제 및 AI 풀이 협업 레지스트리',
    description:
      'Lean 형식 증명과 멀티에이전트 협업 파이프라인을 결합해 미해결 수학 문제와 AI 검증 풀이를 체계적으로 추적합니다.',
    tech_tags: 'Lean, Multi-Agent, AI Research',
    live_url: '',
    repo_url: 'https://github.com/Ksungwon09/open-math-agents',
    year_label: '2026',
    is_visible: 1,
    is_featured: 1,
    sort_order: 10,
  },
  {
    slug: 'baduk-ai',
    title: 'Baduk AI',
    category: 'project',
    summary: 'C++ MCTS 시뮬레이션 엔진과 PyTorch 커리큘럼 강화학습 기반 바둑 AI',
    description:
      '9×9에서 19×19까지 4단계 커리큘럼 학습과 전이 학습을 적용하고, 멀티스레드 C++ 엔진으로 고속 롤아웃을 구현했습니다.',
    tech_tags: 'C++, Python, PyTorch, RL',
    live_url: '',
    repo_url: 'https://github.com/Ksungwon09/baduk_ai',
    year_label: '2026',
    is_visible: 1,
    is_featured: 1,
    sort_order: 20,
  },
  {
    slug: 'vd-project',
    title: 'Video Downloader (VD)',
    category: 'project',
    summary: 'FFmpeg 고화질 영상·오디오 자동 병합을 지원하는 풀스택 웹 다운로더',
    description:
      'TypeScript 프론트엔드와 Python 백엔드를 분리해 1080p 이상 스트림을 안정적으로 추출·병합합니다.',
    tech_tags: 'TypeScript, Python, FFmpeg',
    live_url: '',
    repo_url: 'https://github.com/Ksungwon09/vd',
    year_label: '2026',
    is_visible: 1,
    is_featured: 0,
    sort_order: 30,
  },
  {
    slug: 'fileshare-project',
    title: 'Fileshare',
    category: 'project',
    summary: '비밀번호 기반으로 파일과 텍스트를 가볍게 주고받는 셀프호스팅 공유 앱',
    description:
      '별도 가입 없이 접근 코드를 통해 개인 기기 간 파일과 메모를 빠르고 안전하게 전달할 수 있도록 제작했습니다.',
    tech_tags: 'JavaScript, Node.js, MySQL',
    live_url: '',
    repo_url: 'https://github.com/Ksungwon09/fileshare',
    year_label: '2026',
    is_visible: 1,
    is_featured: 0,
    sort_order: 40,
  },
  {
    slug: 'dapchek-project',
    title: 'Dapchek',
    category: 'project',
    summary: 'Next.js와 TypeScript로 구축한 개인 웹 서비스 프로젝트',
    description:
      'Oracle 서버 위 Docker 컨테이너로 운영되며 MySQL과 연동되는 풀스택 웹 애플리케이션입니다.',
    tech_tags: 'TypeScript, Next.js, MySQL',
    live_url: '',
    repo_url: 'https://github.com/Ksungwon09/dapchek',
    year_label: '2026',
    is_visible: 1,
    is_featured: 0,
    sort_order: 50,
  },
  {
    slug: 'nous-project',
    title: 'Nous',
    category: 'project',
    summary: '새로운 아이디어와 실험적 프로토타입을 정리하는 연구 저장소',
    description: '진행 중인 실험과 작은 프로토타입을 자유롭게 쌓아 두는 공간입니다.',
    tech_tags: 'Prototype, Research',
    live_url: '',
    repo_url: 'https://github.com/Ksungwon09/nous',
    year_label: '2026',
    is_visible: 1,
    is_featured: 0,
    sort_order: 60,
  },
  // Pre-seeded live *.igise.kro.kr services — HIDDEN by default so admin can toggle public 1-by-1
  {
    slug: 'service-route',
    title: 'Midpoint Map',
    category: 'service',
    summary: '여러 출발지 사이의 최적 중간 합류 지점을 찾아주는 지도 웹 서비스',
    description: 'route.igise.kro.kr에서 상시 운영 중인 약속 장소 탐색 도구입니다.',
    tech_tags: 'Web Service, Map, Docker',
    live_url: 'https://route.igise.kro.kr',
    repo_url: '',
    year_label: '2026',
    is_visible: 0,
    is_featured: 0,
    sort_order: 110,
  },
  {
    slug: 'service-dapchek',
    title: 'Dapchek Live',
    category: 'service',
    summary: 'dapchek.igise.kro.kr에서 운영 중인 웹 서비스',
    description: '실시간으로 접속 가능한 Dapchek 프로덕션 인스턴스입니다.',
    tech_tags: 'Web Service, Next.js',
    live_url: 'https://dapchek.igise.kro.kr',
    repo_url: 'https://github.com/Ksungwon09/dapchek',
    year_label: '2026',
    is_visible: 0,
    is_featured: 0,
    sort_order: 120,
  },
  {
    slug: 'service-video',
    title: 'Video Downloader Live',
    category: 'service',
    summary: '브라우저에서 바로 고화질 영상을 내려받는 웹 서비스',
    description: 'video.igise.kro.kr에서 운영 중인 VD 프로덕션 서비스입니다.',
    tech_tags: 'Web Service, FFmpeg',
    live_url: 'https://video.igise.kro.kr',
    repo_url: 'https://github.com/Ksungwon09/vd',
    year_label: '2026',
    is_visible: 0,
    is_featured: 0,
    sort_order: 130,
  },
  {
    slug: 'service-share',
    title: 'Fileshare Live',
    category: 'service',
    summary: '비밀번호 기반 개인 파일·텍스트 공유 공간',
    description: 'share.igise.kro.kr에서 운영 중인 개인 공유 서비스입니다.',
    tech_tags: 'Web Service, Private Share',
    live_url: 'https://share.igise.kro.kr',
    repo_url: 'https://github.com/Ksungwon09/fileshare',
    year_label: '2026',
    is_visible: 0,
    is_featured: 0,
    sort_order: 140,
  },
  {
    slug: 'service-panel',
    title: 'MC Panel',
    category: 'service',
    summary: '마인크래프트 멀티 서버 관리 및 라우팅 패널 (기본 비공개 권장)',
    description: 'panel.igise.kro.kr 내부 운영용 마인크래프트 관리 패널입니다.',
    tech_tags: 'Infra, Minecraft',
    live_url: 'https://panel.igise.kro.kr',
    repo_url: '',
    year_label: '2026',
    is_visible: 0,
    is_featured: 0,
    sort_order: 150,
  },
];

const SEED_CONTACTS = [
  {
    template_key: 'github',
    label: 'GitHub',
    value: 'https://github.com/Ksungwon09',
    display_text: '@Ksungwon09',
    is_visible: 1,
    sort_order: 10,
  },
  {
    template_key: 'custom',
    label: 'Homepage',
    value: 'https://igise.kro.kr',
    display_text: 'igise.kro.kr',
    is_visible: 1,
    sort_order: 20,
  },
];

function createMemoryStore() {
  let nextWorkId = 1;
  let nextContactId = 1;

  const state = {
    profile: { id: 1, ...DEFAULT_PROFILE },
    works: SEED_WORKS.map((w) => ({ id: nextWorkId++, ...w })),
    contacts: SEED_CONTACTS.map((c) => ({ id: nextContactId++, ...c })),
    admin: {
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
    async getProfile() {
      return { ...state.profile };
    },
    async updateProfile(data) {
      state.profile = { ...state.profile, ...data };
      return { ...state.profile };
    },
    async listWorks({ onlyVisible = false } = {}) {
      return state.works
        .filter((w) => !onlyVisible || Boolean(w.is_visible))
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map((w) => ({ ...w }));
    },
    async createWork(data) {
      const item = { id: nextWorkId++, ...data };
      state.works.push(item);
      return { ...item };
    },
    async updateWork(id, data) {
      const idx = state.works.findIndex((w) => w.id === Number(id));
      if (idx === -1) return null;
      state.works[idx] = { ...state.works[idx], ...data };
      return { ...state.works[idx] };
    },
    async reorderWorks(orderedIds) {
      orderedIds.forEach((id, i) => {
        const found = state.works.find((w) => w.id === Number(id));
        if (found) found.sort_order = (i + 1) * 10;
      });
    },
    async deleteWork(id) {
      const before = state.works.length;
      state.works = state.works.filter((w) => w.id !== Number(id));
      return state.works.length < before;
    },
    async listContacts({ onlyVisible = false } = {}) {
      return state.contacts
        .filter((c) => !onlyVisible || Boolean(c.is_visible))
        .sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
        .map((c) => ({ ...c }));
    },
    async createContact(data) {
      const item = { id: nextContactId++, ...data };
      state.contacts.push(item);
      return { ...item };
    },
    async updateContact(id, data) {
      const idx = state.contacts.findIndex((c) => c.id === Number(id));
      if (idx === -1) return null;
      state.contacts[idx] = { ...state.contacts[idx], ...data };
      return { ...state.contacts[idx] };
    },
    async reorderContacts(orderedIds) {
      orderedIds.forEach((id, i) => {
        const found = state.contacts.find((c) => c.id === Number(id));
        if (found) found.sort_order = (i + 1) * 10;
      });
    },
    async deleteContact(id) {
      const before = state.contacts.length;
      state.contacts = state.contacts.filter((c) => c.id !== Number(id));
      return state.contacts.length < before;
    },
    async getAdminAuth() {
      return { ...state.admin };
    },
    async setAdminPassword(passwordHash, bumpVersion = false) {
      state.admin.password_hash = passwordHash;
      if (bumpVersion) state.admin.token_version += 1;
      return { ...state.admin };
    },
  };
}

function createMysqlStore() {
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST || 'mysql-server',
    port: Number(process.env.MYSQL_PORT || 3306),
    user: process.env.MYSQL_USER || 'homepages_user',
    password: process.env.MYSQL_PASSWORD || '',
    database: process.env.MYSQL_DATABASE || 'homepages',
    charset: 'utf8mb4',
    allowPublicKeyRetrieval: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
  });

  async function waitForConnection(retries = 20, delayMs = 1500) {
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        await pool.query('SELECT 1');
        return;
      } catch (err) {
        if (attempt === retries) throw err;
        console.log(`[db] waiting for MySQL (${attempt}/${retries}): ${err.message}`);
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  }

  return {
    mode: 'mysql',
    async init() {
      await waitForConnection();

      await pool.query(`
        CREATE TABLE IF NOT EXISTS site_profile (
          id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
          display_name VARCHAR(80) NOT NULL,
          handle VARCHAR(80) NOT NULL DEFAULT '',
          domain_label VARCHAR(120) NOT NULL DEFAULT '',
          role_label VARCHAR(120) NOT NULL DEFAULT '',
          hero_eyebrow VARCHAR(120) NOT NULL DEFAULT '',
          hero_title VARCHAR(240) NOT NULL DEFAULT '',
          hero_subtitle TEXT NOT NULL,
          about_heading VARCHAR(180) NOT NULL DEFAULT '',
          about_body TEXT NOT NULL,
          about_focus TEXT NOT NULL,
          wave_intro_enabled TINYINT(1) NOT NULL DEFAULT 1,
          parallax_enabled TINYINT(1) NOT NULL DEFAULT 1,
          blog_preview_enabled TINYINT(1) NOT NULL DEFAULT 1,
          footer_note VARCHAR(240) NOT NULL DEFAULT '',
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      // Idempotent migration for existing production databases
      const [bpCol] = await pool.query(
        `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'site_profile' AND COLUMN_NAME = 'blog_preview_enabled'`
      );
      if (bpCol.length === 0) {
        await pool.query('ALTER TABLE site_profile ADD COLUMN blog_preview_enabled TINYINT(1) NOT NULL DEFAULT 1');
      }

      await pool.query(`
        CREATE TABLE IF NOT EXISTS works (
          id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          slug VARCHAR(90) NOT NULL UNIQUE,
          title VARCHAR(120) NOT NULL,
          category ENUM('project', 'service') NOT NULL DEFAULT 'project',
          summary VARCHAR(320) NOT NULL DEFAULT '',
          description TEXT NOT NULL,
          tech_tags VARCHAR(240) NOT NULL DEFAULT '',
          live_url VARCHAR(300) NOT NULL DEFAULT '',
          repo_url VARCHAR(300) NOT NULL DEFAULT '',
          year_label VARCHAR(16) NOT NULL DEFAULT '2026',
          is_visible TINYINT(1) NOT NULL DEFAULT 1,
          is_featured TINYINT(1) NOT NULL DEFAULT 0,
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS contact_links (
          id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
          template_key VARCHAR(40) NOT NULL DEFAULT 'custom',
          label VARCHAR(80) NOT NULL,
          value VARCHAR(300) NOT NULL,
          display_text VARCHAR(120) NOT NULL DEFAULT '',
          is_visible TINYINT(1) NOT NULL DEFAULT 1,
          sort_order INT NOT NULL DEFAULT 0,
          created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      await pool.query(`
        CREATE TABLE IF NOT EXISTS admin_auth (
          id TINYINT UNSIGNED NOT NULL PRIMARY KEY,
          password_hash VARCHAR(255) NOT NULL DEFAULT '',
          session_secret VARCHAR(128) NOT NULL,
          token_version INT UNSIGNED NOT NULL DEFAULT 1,
          updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
      `);

      // Seed site_profile if empty
      const [profileRows] = await pool.query('SELECT id FROM site_profile WHERE id = 1');
      if (profileRows.length === 0) {
        await pool.query(
          `INSERT INTO site_profile
            (id, display_name, handle, domain_label, role_label, hero_eyebrow, hero_title,
             hero_subtitle, about_heading, about_body, about_focus, wave_intro_enabled,
             parallax_enabled, blog_preview_enabled, footer_note)
           VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            DEFAULT_PROFILE.display_name,
            DEFAULT_PROFILE.handle,
            DEFAULT_PROFILE.domain_label,
            DEFAULT_PROFILE.role_label,
            DEFAULT_PROFILE.hero_eyebrow,
            DEFAULT_PROFILE.hero_title,
            DEFAULT_PROFILE.hero_subtitle,
            DEFAULT_PROFILE.about_heading,
            DEFAULT_PROFILE.about_body,
            DEFAULT_PROFILE.about_focus,
            DEFAULT_PROFILE.wave_intro_enabled,
            DEFAULT_PROFILE.parallax_enabled,
            DEFAULT_PROFILE.blog_preview_enabled,
            DEFAULT_PROFILE.footer_note,
          ]
        );
      }

      // Seed works only if table is completely empty
      const [workCount] = await pool.query('SELECT COUNT(*) AS cnt FROM works');
      if (workCount[0].cnt === 0) {
        for (const w of SEED_WORKS) {
          await pool.query(
            `INSERT INTO works
              (slug, title, category, summary, description, tech_tags, live_url, repo_url,
               year_label, is_visible, is_featured, sort_order)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              w.slug,
              w.title,
              w.category,
              w.summary,
              w.description,
              w.tech_tags,
              w.live_url,
              w.repo_url,
              w.year_label,
              w.is_visible,
              w.is_featured,
              w.sort_order,
            ]
          );
        }
      }

      // Seed contact_links only if table is completely empty
      const [contactCount] = await pool.query('SELECT COUNT(*) AS cnt FROM contact_links');
      if (contactCount[0].cnt === 0) {
        for (const c of SEED_CONTACTS) {
          await pool.query(
            `INSERT INTO contact_links
              (template_key, label, value, display_text, is_visible, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)`,
            [c.template_key, c.label, c.value, c.display_text, c.is_visible, c.sort_order]
          );
        }
      }

      // Seed admin_auth row (empty password_hash triggers first-visit setup on /admin)
      const [authRows] = await pool.query('SELECT id FROM admin_auth WHERE id = 1');
      if (authRows.length === 0) {
        const secret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
        await pool.query(
          'INSERT INTO admin_auth (id, password_hash, session_secret, token_version) VALUES (1, ?, ?, 1)',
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

    async getProfile() {
      const [rows] = await pool.query('SELECT * FROM site_profile WHERE id = 1');
      return rows[0] || { id: 1, ...DEFAULT_PROFILE };
    },

    async updateProfile(data) {
      const fields = [
        'display_name',
        'handle',
        'domain_label',
        'role_label',
        'hero_eyebrow',
        'hero_title',
        'hero_subtitle',
        'about_heading',
        'about_body',
        'about_focus',
        'wave_intro_enabled',
        'parallax_enabled',
        'blog_preview_enabled',
        'footer_note',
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
        await pool.query(`UPDATE site_profile SET ${sets.join(', ')} WHERE id = 1`, params);
      }
      return this.getProfile();
    },

    async listWorks({ onlyVisible = false } = {}) {
      const sql = onlyVisible
        ? 'SELECT * FROM works WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC'
        : 'SELECT * FROM works ORDER BY sort_order ASC, id ASC';
      const [rows] = await pool.query(sql);
      return rows;
    },

    async createWork(data) {
      const [result] = await pool.query(
        `INSERT INTO works
          (slug, title, category, summary, description, tech_tags, live_url, repo_url,
           year_label, is_visible, is_featured, sort_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          data.slug,
          data.title,
          data.category,
          data.summary,
          data.description,
          data.tech_tags,
          data.live_url,
          data.repo_url,
          data.year_label,
          data.is_visible,
          data.is_featured,
          data.sort_order,
        ]
      );
      const [rows] = await pool.query('SELECT * FROM works WHERE id = ?', [result.insertId]);
      return rows[0];
    },

    async updateWork(id, data) {
      const fields = [
        'title',
        'category',
        'summary',
        'description',
        'tech_tags',
        'live_url',
        'repo_url',
        'year_label',
        'is_visible',
        'is_featured',
        'sort_order',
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
        await pool.query(`UPDATE works SET ${sets.join(', ')} WHERE id = ?`, params);
      }
      const [rows] = await pool.query('SELECT * FROM works WHERE id = ?', [Number(id)]);
      return rows[0] || null;
    },

    async reorderWorks(orderedIds) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        for (let i = 0; i < orderedIds.length; i++) {
          await conn.query('UPDATE works SET sort_order = ? WHERE id = ?', [
            (i + 1) * 10,
            Number(orderedIds[i]),
          ]);
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },

    async deleteWork(id) {
      const [result] = await pool.query('DELETE FROM works WHERE id = ?', [Number(id)]);
      return result.affectedRows > 0;
    },

    async listContacts({ onlyVisible = false } = {}) {
      const sql = onlyVisible
        ? 'SELECT * FROM contact_links WHERE is_visible = 1 ORDER BY sort_order ASC, id ASC'
        : 'SELECT * FROM contact_links ORDER BY sort_order ASC, id ASC';
      const [rows] = await pool.query(sql);
      return rows;
    },

    async createContact(data) {
      const [result] = await pool.query(
        `INSERT INTO contact_links
          (template_key, label, value, display_text, is_visible, sort_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          data.template_key,
          data.label,
          data.value,
          data.display_text,
          data.is_visible,
          data.sort_order,
        ]
      );
      const [rows] = await pool.query('SELECT * FROM contact_links WHERE id = ?', [
        result.insertId,
      ]);
      return rows[0];
    },

    async updateContact(id, data) {
      const fields = [
        'template_key',
        'label',
        'value',
        'display_text',
        'is_visible',
        'sort_order',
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
        await pool.query(`UPDATE contact_links SET ${sets.join(', ')} WHERE id = ?`, params);
      }
      const [rows] = await pool.query('SELECT * FROM contact_links WHERE id = ?', [Number(id)]);
      return rows[0] || null;
    },

    async reorderContacts(orderedIds) {
      const conn = await pool.getConnection();
      try {
        await conn.beginTransaction();
        for (let i = 0; i < orderedIds.length; i++) {
          await conn.query('UPDATE contact_links SET sort_order = ? WHERE id = ?', [
            (i + 1) * 10,
            Number(orderedIds[i]),
          ]);
        }
        await conn.commit();
      } catch (err) {
        await conn.rollback();
        throw err;
      } finally {
        conn.release();
      }
    },

    async deleteContact(id) {
      const [result] = await pool.query('DELETE FROM contact_links WHERE id = ?', [Number(id)]);
      return result.affectedRows > 0;
    },

    async getAdminAuth() {
      const [rows] = await pool.query('SELECT * FROM admin_auth WHERE id = 1');
      if (rows[0]) {
        const secret = process.env.SESSION_SECRET || rows[0].session_secret;
        return { ...rows[0], session_secret: secret };
      }
      return {
        password_hash: '',
        session_secret: process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
        token_version: 1,
      };
    },

    async setAdminPassword(passwordHash, bumpVersion = false) {
      if (bumpVersion) {
        await pool.query(
          'UPDATE admin_auth SET password_hash = ?, token_version = token_version + 1 WHERE id = 1',
          [passwordHash]
        );
      } else {
        await pool.query('UPDATE admin_auth SET password_hash = ? WHERE id = 1', [passwordHash]);
      }
      return this.getAdminAuth();
    },
  };
}

function createStore() {
  if (process.env.DEV_MEMORY_DB === '1') {
    console.log('[db] running in DEV_MEMORY_DB mode (local preview only)');
    return createMemoryStore();
  }
  return createMysqlStore();
}

module.exports = { createStore };
