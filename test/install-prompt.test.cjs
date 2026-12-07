const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.join(__dirname,'..');
const layout=fs.readFileSync(path.join(root,'app/layout.tsx'),'utf8');
const settings=fs.readFileSync(path.join(root,'app/settings/page.tsx'),'utf8');
const prompt=fs.readFileSync(path.join(root,'components/layout/InstallPrompt.tsx'),'utf8');
const styles=fs.readFileSync(path.join(root,'app/mobile-navigation.css'),'utf8');

test('MADSI install guidance is shown in Settings, not as a site-wide interruption',()=>{
  assert.doesNotMatch(layout,/InstallPrompt/);
  assert.match(settings,/import InstallPrompt from '@\\/components\\/layout\\/InstallPrompt'/);
  assert.match(settings,/<InstallPrompt \\/>/);
});

test('iPhone and iPad users receive manual Safari Add to Home Screen steps',()=>{
  assert.match(prompt,/iPad\\|iPhone\\|iPod/);
  assert.match(prompt,/open MADSI in Safari, tap Share/);
  assert.match(prompt,/Add to Home Screen/);
  assert.match(prompt,/navigator\\.serviceWorker\\.register\\('\\/sw\\.js'\\)/);
});

test('native installation is offered only when the browser supplies its install event',()=>{
  assert.match(prompt,/window\\.addEventListener\\('beforeinstallprompt'/);
  assert.match(prompt,/{installEvent && <button/);
  assert.match(prompt,/await installEvent\\.prompt\\(\\)/);
});

test('users can dismiss install guidance and keep it dismissed across visits',()=>{
  assert.match(prompt,/const DISMISS_KEY = 'madsi-install-prompt-dismissed'/);
  assert.match(prompt,/localStorage\\.getItem\\(DISMISS_KEY\\) === '1'/);
  assert.match(prompt,/localStorage\\.setItem\\(DISMISS_KEY, '1'\\)/);
  assert.match(prompt,/aria-label="Dismiss install guidance"/);
  assert.match(prompt,/dismissed\\) return null/);
});

test('install guidance is an inline settings card rather than a fixed popup',()=>{
  const block=styles.match(/\\.madsi-install-prompt \\{([\\s\\S]*?)\\n\\}/)?.[1]||'';
  assert.match(block,/position:\\s*relative/);
  assert.doesNotMatch(block,/position:\\s*fixed/);
});
