// Builds the Terms and Privacy pages (EN, ET, RU) from legal/<page>.<lang>.md.
// Output: terms/index.html (EN), terms/et/index.html, terms/ru/index.html,
//         privacy-policy/index.html (EN), privacy-policy/et/..., privacy-policy/ru/...
// The English URLs stay the same as before, so existing links keep working.
// Set UPDATED when the text changes: it is the "Last updated" date on all pages.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://www.fightbaseapp.com';
const UPDATED = { y: 2026, m: 12, d: 15 };

const MONTHS = {
  en: ['January','February','March','April','May','June','July','August','September','October','November','December'],
  et: ['jaanuar','veebruar','märts','aprill','mai','juuni','juuli','august','september','oktoober','november','detsember'],
  ru: ['января','февраля','марта','апреля','мая','июня','июля','августа','сентября','октября','ноября','декабря'],
};
const dateText = (lang) =>
  lang === 'et' ? `${UPDATED.d}. ${MONTHS.et[UPDATED.m - 1]} ${UPDATED.y}` : `${UPDATED.d} ${MONTHS[lang][UPDATED.m - 1]} ${UPDATED.y}`;

const PAGES = {
  terms: { dir: 'terms', title: { en: 'Terms of Service', et: 'Kasutustingimused', ru: 'Условия использования' } },
  privacy: { dir: 'privacy-policy', title: { en: 'Privacy Policy', et: 'Privaatsuspoliitika', ru: 'Политика конфиденциальности' } },
};
const LANGS = ['en', 'et', 'ru'];
const LANG_LABEL = { en: 'EN', et: 'ET', ru: 'RU' };
const BACK = { en: 'Back to FightBase', et: 'Tagasi FightBase\'i', ru: 'Назад на FightBase' };
const OTHER = { terms: { en: 'Privacy Policy', et: 'Privaatsuspoliitika', ru: 'Политика конфиденциальности' }, privacy: { en: 'Terms of Service', et: 'Kasutustingimused', ru: 'Условия использования' } };
const HOME = { en: '/en', et: '/', ru: '/ru' };

const urlPath = (page, lang) => `/${PAGES[page].dir}${lang === 'en' ? '' : '/' + lang}`;
const outFile = (page, lang) => join(root, PAGES[page].dir, ...(lang === 'en' ? [] : [lang]), 'index.html');

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) =>
  esc(s)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/([A-Za-z0-9._-]+@[A-Za-z0-9.-]+\.[a-z]{2,})/g, '<a href="mailto:$1">$1</a>');

function render(md) {
  const lines = md.split('\n');
  let h1 = '', html = '', list = false, para = [];
  const flushPara = () => { if (para.length) { html += `<p>${inline(para.join(' '))}</p>\n`; para = []; } };
  const closeList = () => { if (list) { html += '</ul>\n'; list = false; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    if (!line.trim()) { flushPara(); closeList(); continue; }
    if (line.startsWith('# ')) { h1 = line.slice(2); continue; }
    if (line.startsWith('### ')) { flushPara(); closeList(); html += `<h2>${inline(line.slice(4))}</h2>\n`; continue; }
    if (line.startsWith('- ')) { flushPara(); if (!list) { html += '<ul>\n'; list = true; } html += `<li>${inline(line.slice(2))}</li>\n`; continue; }
    if (/^(Last updated|Viimati uuendatud|Последнее обновление):/.test(line)) { flushPara(); closeList(); html += `<p class="meta">@@META@@</p>\n`; continue; }
    para.push(line);
  }
  flushPara(); closeList();
  return { h1, html };
}

const CSS = `
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { background: #07070A; color: #e5e5e5; font-family: Georgia, 'Times New Roman', serif; font-size: 16px; line-height: 1.8; padding: 60px 24px; }
    .container { max-width: 720px; margin: 0 auto; }
    .top { display: flex; align-items: center; justify-content: space-between; gap: 16px; flex-wrap: wrap; margin-bottom: 48px; font-family: Arial, sans-serif; }
    .logo { font-family: Arial Black, sans-serif; font-size: 22px; font-weight: 900; color: #DC2626; letter-spacing: 0.05em; }
    .langs { display: flex; gap: 4px; font-size: 13px; font-weight: 600; letter-spacing: 0.05em; }
    .langs a, .langs span { padding: 4px 8px; border-radius: 4px; color: #888; }
    .langs span { color: #fff; background: rgba(255,255,255,0.1); }
    .langs a:hover { color: #fff; text-decoration: none; }
    h1 { font-size: 32px; font-weight: normal; color: #ffffff; margin-bottom: 8px; letter-spacing: -0.01em; }
    .meta { color: #777; font-size: 14px; margin-bottom: 40px; font-family: Arial, sans-serif; }
    h2 { font-size: 18px; font-weight: normal; color: #DC2626; margin-top: 40px; margin-bottom: 12px; font-family: Arial, sans-serif; letter-spacing: 0.04em; }
    p { margin-bottom: 16px; color: #c0c0c0; }
    ul { margin: 0 0 16px 20px; color: #c0c0c0; }
    ul li { margin-bottom: 6px; }
    a { color: #EEC748; text-decoration: none; }
    a:hover { text-decoration: underline; }
    hr { border: none; border-top: 1px solid #1e1e1e; margin: 48px 0; }
    .footer { font-size: 13px; color: #666; font-family: Arial, sans-serif; display: flex; gap: 20px; flex-wrap: wrap; }`;

const errors = [];
for (const page of Object.keys(PAGES)) {
  for (const lang of LANGS) {
    const md = readFileSync(join(root, 'legal', `${page}.${lang}.md`), 'utf8');
    const { h1, html } = render(md);
    const stray = (html.match(/\[[^\]<]*\]|\*\*|`/g) || []);
    if (stray.length) errors.push(`${page}.${lang}: leftover markers ${JSON.stringify(stray)}`);
    const meta = md.split('\n').find((l) => /^(Last updated|Viimati uuendatud|Последнее обновление):/.test(l)) || '';
    const label = meta.split(':')[0];
    const company = (meta.split('·')[1] || 'Poksiklubi Kalev MTÜ').trim();
    const metaHtml = `${label}: ${dateText(lang)} &nbsp;·&nbsp; ${esc(company)}`;
    const body = html.replace('@@META@@', metaHtml);
    const switcher = LANGS.map((l) => (l === lang ? `<span>${LANG_LABEL[l]}</span>` : `<a href="${urlPath(page, l)}" hreflang="${l}">${LANG_LABEL[l]}</a>`)).join('');
    const other = page === 'terms' ? 'privacy' : 'terms';
    const alternates = LANGS.map((l) => `  <link rel="alternate" hreflang="${l}" href="${SITE}${urlPath(page, l)}" />`).join('\n');
    const doc = `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${esc(h1)} — FightBase</title>
  <link rel="canonical" href="${SITE}${urlPath(page, lang)}" />
${alternates}
  <meta name="robots" content="index, follow" />
  <style>${CSS}
  </style>
</head>
<body>
  <div class="container">
    <div class="top">
      <a class="logo" href="${HOME[lang]}">FIGHTBASE</a>
      <div class="langs">${switcher}</div>
    </div>

    <h1>${esc(h1)}</h1>
${body}
    <hr />
    <div class="footer">
      <a href="${HOME[lang]}">${esc(BACK[lang])}</a>
      <a href="${urlPath(other, lang)}">${esc(OTHER[page][lang])}</a>
      <a href="mailto:support@fightbaseapp.com">support@fightbaseapp.com</a>
    </div>
  </div>
</body>
</html>
`;
    const file = outFile(page, lang);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, doc);
    console.log('wrote', file.replace(root + '/', ''));
  }
}
if (errors.length) { console.error('\nBUILD FAILED:\n' + errors.join('\n')); process.exit(1); }
