import { arenaPlates, studyCss, studyHeaderBackground, studyScenery, studyScript } from './study-document';
import { translateCss, translateScript } from './translate-document';
import { rankingCss, rankingScript } from './ranking-document';
import { garaCss, garaScript } from './gara-document';
import { profileCss, profileScript } from './profile-document';
import type { StudyRuntime } from './runtime';

const layout = `
  *, *::before, *::after { box-sizing: border-box; }
  body { margin: 0; }
  button, input, textarea { font: inherit; }
  button { cursor: pointer; }
  button:disabled { cursor: default; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0,0,0,0); white-space: nowrap; }
  .app-shell.embedded-learning { display: block; padding-bottom: 0; }
  .embedded-learning .app-main { width: 100%; height: 100%; }
  .embedded-learning .learning-page-map { margin-inline: auto; }
  .embedded-learning .mobile-study-dashboard { display: none; }
  .embedded-learning .embedded-desktop-review { display: none; }
  .embedded-learning .roadmap-stop-card [disabled] { cursor: default; }
  .embedded-profile { position: relative; }
  .embedded-profile .profile-page-intro { padding-inline-end: 54px; }
  .embedded-profile-settings { position: absolute; top: 18px; right: var(--learning-inline-padding, 18px); z-index: 8; }
  .embedded-profile-settings summary {
    display: grid; place-items: center; min-width: 44px; min-height: 44px; cursor: pointer;
    color: var(--ink); list-style: none;
  }
  .embedded-profile-settings summary::-webkit-details-marker { display: none; }
  .embedded-profile-settings > div {
    position: absolute; right: 0; width: 205px; padding: 8px 12px;
    background: var(--paper); color: var(--ink); border: 1px solid var(--line); border-radius: 12px;
  }
  @media (min-width: 961px) {
    .embedded-learning .embedded-desktop-review { display: grid; position: absolute; top: 24px; right: 28px; z-index: 5; }
  }
  @media (max-width: 1080px) {
    .translate-page .translate-pair { align-self: center; margin-inline: auto; }
  }
  @media (max-width: 960px) {
    .embedded-learning .roadmap-stop-card {
      position: fixed;
      z-index: 10;
      inset: auto 12px max(8px, env(safe-area-inset-bottom));
      width: auto;
      max-width: 380px;
      margin: 0 auto;
    }
  }
  @media (max-width: 720px) {
    .embedded-learning .study-map-greeting { display: none; }
    .embedded-learning .mobile-study-dashboard {
      display: block;
      position: sticky;
      top: 0;
      z-index: 15;
      margin: -22px calc(-1 * var(--learning-inline-padding, 14px)) 12px;
      padding: 8px 12px 12px;
      border-radius: 0 0 18px 18px;
      background: #0F1928;
      color: #F7FBFF;
      font-family: var(--font-sans);
    }
    .embedded-learning .mobile-brand-row {
      position: relative;
      z-index: 20;
      display: flex;
      min-height: 40px;
      align-items: center;
      justify-content: space-between;
      flex-wrap: nowrap;
      gap: 6px;
      margin: 0 0 8px;
    }
    .embedded-learning .mobile-brand-row::before {
      content: "";
      position: absolute;
      z-index: -1;
      inset: -8px -12px -8px;
      pointer-events: none;
      background-color: #0F1928;
      background-image:
        linear-gradient(
          90deg,
          rgb(15 25 40 / 76%) 0%,
          rgb(15 44 75 / 48%) 22%,
          rgb(13 104 151 / 18%) 42%,
          rgb(11 126 181 / 4%) 50%,
          rgb(13 104 151 / 18%) 58%,
          rgb(15 44 75 / 48%) 78%,
          rgb(15 25 40 / 76%) 100%
        ),
        linear-gradient(
          180deg,
          rgb(15 25 40 / 8%) 0%,
          rgb(15 25 40 / 12%) 45%,
          rgb(15 25 40 / 84%) 100%
        ),
        url("${studyHeaderBackground}");
      background-position: center, center, center 58%;
      background-repeat: no-repeat;
      background-size: 100% 100%, 100% 100%, cover;
    }
    .embedded-learning .mobile-brand-row .brand-block { min-width: 0; gap: 7px; --brand-logo: 42px; }
    .embedded-learning .mobile-brand-row .brand-logo-img { width: 42px; height: 42px; }
    .embedded-learning .mobile-brand-row .brand-name { color: #FFFFFF; font-size: 19px; }
    .mobile-brand-actions { display: flex; flex: none; align-items: center; gap: 5px; margin-left: auto; }
    .mobile-study-pill {
      display: inline-flex;
      min-height: 34px;
      align-items: center;
      gap: 4px;
      padding: 4px 7px;
      border: 1px solid rgb(255 255 255 / 24%);
      border-radius: 999px;
      background: rgb(255 255 255 / 8%);
      color: #FFFFFF;
      font-size: 11px;
      font-weight: 700;
      white-space: nowrap;
    }
    .mobile-study-pill small { color: #DBEAF8; font-size: 10px; font-weight: 600; }
    .mobile-streak-pill .streak-summary { margin: 0; padding: 0; border: 0; color: #FFFFFF; }
    .mobile-streak-pill .streak-summary-line { gap: 1px; }
    .mobile-streak-pill .streak-summary-line strong { font-size: 13px; }
    .mobile-coins-pill svg { color: #C8A2FF; }
    .embedded-learning .mobile-brand-actions .mobile-settings-btn {
      width: 44px;
      height: 44px;
      border: 1px solid rgb(255 255 255 / 24%);
      border-radius: 50%;
      background: rgb(255 255 255 / 8%);
      color: #FFFFFF;
    }
    .mobile-learner-summary {
      display: grid;
      grid-template-columns: 42px minmax(0, 1fr) 92px;
      align-items: center;
      gap: 8px;
      padding: 8px;
      border: 1px solid rgb(255 255 255 / 25%);
      border-radius: 18px;
      background: rgb(4 24 45 / 68%);
    }
    .mobile-learner-details { display: grid; min-width: 0; gap: 5px; }
    .mobile-learner-heading,
    .mobile-xp-label,
    .mobile-course-progress-label {
      display: flex;
      min-width: 0;
      align-items: center;
      justify-content: space-between;
      gap: 6px;
    }
    .mobile-learner-heading strong {
      overflow: hidden;
      color: #FFFFFF;
      font-size: 12px;
      font-weight: 700;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .mobile-learner-heading > span {
      flex: none;
      padding: 2px 7px;
      border-radius: 999px;
      background: #FFD23F;
      color: #14203A;
      font-size: 10px;
      font-weight: 800;
      white-space: nowrap;
    }
    .mobile-xp-label { color: #DFEAF4; font-size: 10px; font-weight: 600; }
    .mobile-xp-label small { color: #FFD23F; font-size: 10px; font-weight: 800; }
    .mobile-xp-meter,
    .mobile-course-progress {
      overflow: hidden;
      height: 7px;
      border-radius: 999px;
      background: rgb(255 255 255 / 19%);
    }
    .mobile-xp-meter > span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: #FFD23F;
    }
    .mobile-learning-counts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 5px; }
    .mobile-learning-counts > div { display: grid; justify-items: center; gap: 2px; text-align: center; }
    .mobile-learning-counts strong { color: #FFFFFF; font-size: 13px; font-weight: 800; line-height: 1; }
    .mobile-learning-counts small { color: #C9D8E8; font-size: 9px; font-weight: 600; }
    .mobile-stage-summary { display: grid; gap: 6px; padding: 9px 2px 0; }
    .mobile-stage-heading { display: grid; grid-template-columns: auto minmax(0, 1fr) 44px; align-items: center; gap: 7px; }
    .mobile-stage-heading > span {
      padding: 5px 9px;
      border-radius: 999px;
      background: #FFD23F;
      color: #14203A;
      font-size: 11px;
      font-weight: 800;
      white-space: nowrap;
    }
    .mobile-stage-heading > strong {
      overflow: hidden;
      color: #FFFFFF;
      font-size: 12px;
      font-weight: 700;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .mobile-stage-review {
      display: grid;
      width: 44px;
      height: 44px;
      place-items: center;
      border: 1px solid rgb(255 255 255 / 24%);
      border-radius: 12px;
      background: rgb(255 255 255 / 8%);
      color: #FFFFFF;
    }
    .mobile-course-progress-label { color: #DCEAF6; font-size: 10px; }
    .mobile-course-progress-label strong { color: #FFFFFF; font-size: 11px; }
    .mobile-course-progress > span {
      display: block;
      height: 100%;
      border-radius: inherit;
      background: #76D85D;
      transition: width 180ms ease;
    }
    .mobile-stage-review:focus-visible,
    .mobile-brand-actions .mobile-settings-btn:focus-visible {
      outline: 2px solid #FFD23F;
      outline-offset: 2px;
    }
    @media (max-width: 380px) {
      .embedded-learning .mobile-brand-row .brand-block { gap: 6px; --brand-logo: 40px; }
      .embedded-learning .mobile-brand-row .brand-logo-img { width: 40px; height: 40px; }
      .embedded-learning .mobile-brand-row .brand-name { font-size: 18px; }
      .mobile-learner-summary { grid-template-columns: 42px minmax(0, 1fr); }
      .mobile-learning-counts {
        grid-column: 1 / -1;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        padding-top: 6px;
        border-top: 1px solid rgb(255 255 255 / 20%);
      }
    }
    @media (max-width: 350px) {
      .embedded-learning .mobile-brand-row .brand-name { display: none; }
      .mobile-brand-actions { gap: 4px; }
      .mobile-study-pill { gap: 3px; padding-inline: 5px; }
    }
    .mobile-settings-menu {
      position: absolute;
      z-index: 30;
      top: calc(100% + 6px);
      right: 0;
      width: min(260px, calc(100vw - 24px));
      padding: 8px 12px 10px;
      border: 1px solid var(--line);
      border-radius: 14px;
      background: var(--paper);
      color: var(--ink);
      box-shadow: var(--shadow-float);
      font-family: var(--font-sans);
    }
    .mobile-settings-menu:focus { outline: none; }
    .mobile-settings-menu button:focus-visible {
      outline: 2px solid var(--brand-600);
      outline-offset: 2px;
    }
    .mobile-settings-menu-heading {
      display: flex;
      min-height: 40px;
      align-items: center;
      justify-content: space-between;
      border-bottom: 1px solid var(--line);
    }
    .mobile-settings-menu-heading h2 { margin: 0; font-size: 14px; font-weight: 700; }
    .mobile-settings-menu-heading button {
      display: grid;
      width: 40px;
      height: 40px;
      place-items: center;
      border: 0;
      border-radius: 10px;
      background: transparent;
      color: var(--muted);
    }
    .mobile-settings-menu-row {
      display: flex;
      min-height: 48px;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      border-bottom: 1px solid var(--line);
      font-size: 12px;
      font-weight: 600;
    }
    .mobile-settings-languages { display: flex; gap: 4px; }
    .mobile-settings-languages button {
      min-height: 40px;
      padding: 0 8px;
      border: 1px solid var(--line);
      border-radius: 9px;
      background: var(--paper-muted);
      color: var(--muted);
      font: inherit;
      font-size: 11px;
      white-space: nowrap;
    }
    .mobile-settings-languages button[aria-pressed="true"] {
      border-color: var(--brand-600);
      background: var(--brand-100);
      color: var(--ink);
      font-weight: 700;
    }
    .mobile-settings-theme {
      display: flex;
      width: 48px;
      height: 40px;
      align-items: center;
      padding: 0 5px;
      border: 0;
      border-radius: 99px;
      background: var(--line-strong);
    }
    .mobile-settings-theme span {
      width: 18px;
      height: 18px;
      border-radius: 50%;
      background: var(--paper);
      transition: transform 160ms ease;
    }
    .mobile-settings-theme[aria-checked="true"] { background: var(--brand-700); }
    .mobile-settings-theme[aria-checked="true"] span { transform: translateX(20px); }
    .mobile-settings-account {
      width: 100%;
      min-height: 44px;
      margin-top: 6px;
      border: 0;
      border-radius: 9px;
      background: transparent;
      color: var(--brand-700);
      font: inherit;
      font-size: 12px;
      font-weight: 700;
      text-align: left;
    }
  }
`;
const defaultDocument = { script: escapeScript(studyScript), css: studyCss };
const featureDocuments = {
  translate: { script: escapeScript(translateScript), css: translateCss },
  ranking: { script: escapeScript(rankingScript), css: rankingCss },
  gara: { script: escapeScript(garaScript), css: garaCss },
  profile: { script: escapeScript(profileScript), css: profileCss },
};
const scenery = JSON.stringify(studyScenery);
const plates = JSON.stringify(arenaPlates);

function escapeScript(script: string) {
  return script.replace(/<\/script/gi, '<\\/script');
}

export function buildStudyDocument(config: StudyRuntime, embedScenery: boolean) {
  const settings = JSON.stringify(config).replace(/</g, '\\u003c');
  const images = config.mode === 'roadmap' ? scenery
    : config.mode === 'arena' || config.mode === 'gara' || config.mode === 'profile' ? plates : '';
  const assets = images && embedScenery ? `window.studyScenery=${images};` : '';
  const { css, script } = featureDocuments[config.mode as keyof typeof featureDocuments] ?? defaultDocument;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
    <style>${css}\n${layout}</style>
    <script>window.studyRuntime=${settings};${assets}</script>
    <script type="module">${script}</script></head><body><div id="root"></div></body></html>`;
}
