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
  assert.equal(layout.includes('InstallPrompt'),false);
  assert.ok(settings.includes("import InstallPrompt from '@/components/layout/InstallPrompt'"));
  assert.ok(settings.includes('<InstallPrompt />'));
});

test('iPhone and iPad users receive manual Safari Add to Home Screen steps',()=>{
  assert.ok(prompt.includes('/iPad|iPhone|iPod/'));
  assert.ok(prompt.includes('open MADSI in Safari, tap Share'));
  assert.ok(prompt.includes('Add to Home Screen'));
  assert.ok(prompt.includes("navigator.serviceWorker.register('/sw.js')"));
});

test('native installation is offered only when the browser supplies its install event',()=>{
  assert.ok(prompt.includes("window.addEventListener('beforeinstallprompt'"));
  assert.ok(prompt.includes('{installEvent && <button'));
  assert.ok(prompt.includes('await installEvent.prompt()'));
});

test('users can dismiss install guidance and keep it dismissed across visits',()=>{
  assert.ok(prompt.includes("const DISMISS_KEY = 'madsi-install-prompt-dismissed'"));
  assert.ok(prompt.includes("localStorage.getItem(DISMISS_KEY) === '1'"));
  assert.ok(prompt.includes("localStorage.setItem(DISMISS_KEY, '1')"));
  assert.ok(prompt.includes('aria-label="Dismiss install guidance"'));
  assert.ok(prompt.includes('!ready || standalone || dismissed'));
});

test('install guidance is an inline settings card rather than a fixed popup',()=>{
  const block=styles.split('.madsi-install-prompt {')[1]?.split('\n}')[0]||'';
  assert.ok(block.includes('position: relative'));
  assert.equal(block.includes('position: fixed'),false);
});
