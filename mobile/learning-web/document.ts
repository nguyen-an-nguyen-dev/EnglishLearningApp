import { arenaPlates, studyCss, studyScenery, studyScript } from './study-document';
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
