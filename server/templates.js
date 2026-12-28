'use strict';

/**
 * Contact & external link template definitions.
 * Admin selects from these presets when adding or editing links on igise.kro.kr.
 */
const CONTACT_TEMPLATES = [
  {
    key: 'github',
    name: 'GitHub',
    defaultLabel: 'GitHub',
    inputType: 'url',
    placeholder: 'https://github.com/Ksungwon09',
    displayPlaceholder: '@Ksungwon09',
    helper: 'GitHub 프로필 또는 저장소 URL을 입력하세요.',
    actionMode: 'link',
  },
  {
    key: 'email',
    name: 'Email',
    defaultLabel: 'Email',
    inputType: 'email',
    placeholder: 'hello@igise.kro.kr',
    displayPlaceholder: 'hello@igise.kro.kr',
    helper: '이메일 주소를 입력하면 자동으로 mailto: 링크로 연결됩니다.',
    actionMode: 'mailto',
  },
  {
    key: 'discord',
    name: 'Discord',
    defaultLabel: 'Discord',
    inputType: 'text',
    placeholder: 'username 또는 https://discord.gg/...',
    displayPlaceholder: 'i_gise',
    helper: '초대 URL은 바로 열리고, 아이디만 입력하면 클릭 시 클립보드로 복사됩니다.',
    actionMode: 'auto',
  },
  {
    key: 'x',
    name: 'X (Twitter)',
    defaultLabel: 'X',
    inputType: 'url',
    placeholder: 'https://x.com/username',
    displayPlaceholder: '@username',
    helper: 'X 프로필 링크를 입력하세요.',
    actionMode: 'link',
  },
  {
    key: 'instagram',
    name: 'Instagram',
    defaultLabel: 'Instagram',
    inputType: 'url',
    placeholder: 'https://instagram.com/username',
    displayPlaceholder: '@username',
    helper: 'Instagram 프로필 링크를 입력하세요.',
    actionMode: 'link',
  },
  {
    key: 'blog',
    name: 'Blog / Notes',
    defaultLabel: 'Blog',
    inputType: 'url',
    placeholder: 'https://blog.igise.kro.kr',
    displayPlaceholder: 'blog.igise.kro.kr',
    helper: '개인 블로그, 기술 노트, Notion 공개 페이지 등.',
    actionMode: 'link',
  },
  {
    key: 'youtube',
    name: 'YouTube',
    defaultLabel: 'YouTube',
    inputType: 'url',
    placeholder: 'https://youtube.com/@channel',
    displayPlaceholder: '@channel',
    helper: 'YouTube 채널 링크를 입력하세요.',
    actionMode: 'link',
  },
  {
    key: 'linkedin',
    name: 'LinkedIn',
    defaultLabel: 'LinkedIn',
    inputType: 'url',
    placeholder: 'https://linkedin.com/in/username',
    displayPlaceholder: 'in/username',
    helper: 'LinkedIn 프로필 링크를 입력하세요.',
    actionMode: 'link',
  },
  {
    key: 'telegram',
    name: 'Telegram',
    defaultLabel: 'Telegram',
    inputType: 'url',
    placeholder: 'https://t.me/username',
    displayPlaceholder: '@username',
    helper: 'Telegram 링크를 입력하세요.',
    actionMode: 'link',
  },
  {
    key: 'custom',
    name: 'Custom Link',
    defaultLabel: 'Website',
    inputType: 'url',
    placeholder: 'https://example.com',
    displayPlaceholder: 'example.com',
    helper: '원하는 라벨과 외부 URL을 자유롭게 연결합니다.',
    actionMode: 'link',
  },
];

const TEMPLATE_MAP = new Map(CONTACT_TEMPLATES.map((t) => [t.key, t]));

function getTemplate(key) {
  return TEMPLATE_MAP.get(key) || TEMPLATE_MAP.get('custom');
}

function sanitizeHref(templateKey, rawValue) {
  const value = String(rawValue || '').trim();
  if (!value) return { href: '', copyValue: '' };

  if (templateKey === 'email') {
    const cleanEmail = value.replace(/^mailto:/i, '').trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { href: `mailto:${cleanEmail}`, copyValue: cleanEmail };
    }
    return { href: '', copyValue: cleanEmail };
  }

  // Allow safe http/https URLs only (blocks javascript:, data:, etc.)
  if (/^https?:\/\//i.test(value)) {
    try {
      const parsed = new URL(value);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        return { href: parsed.toString(), copyValue: parsed.toString() };
      }
    } catch {
      return { href: '', copyValue: value };
    }
  }

  if (templateKey === 'discord') {
    // Plain Discord handle -> copy-to-clipboard mode on public page
    return { href: '', copyValue: value };
  }

  return { href: '', copyValue: value };
}

module.exports = {
  CONTACT_TEMPLATES,
  getTemplate,
  sanitizeHref,
};
