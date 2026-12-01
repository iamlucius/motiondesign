// Prepare a profile: sample data, setup marked done (not part of the video).
// Usage: node prep.cjs <profile-dir> [--oath]   (--oath shows the fourth card)
const { chromium } = require('playwright');
const oath = process.argv.includes('--oath');
(async () => {
  const ctx = await chromium.launchPersistentContext(process.argv[2], { viewport: { width: 1440, height: 810 } });
  const p = await ctx.newPage();
  await p.goto('http://localhost:4173/');
  await p.waitForTimeout(3000);
  await p.evaluate(async (oath) => {
    const db = await new Promise((r) => { const q = indexedDB.open('lucius'); q.onsuccess = () => r(q.result); });
    await new Promise((r) => { const tx = db.transaction('settings', 'readwrite'); const st = tx.objectStore('settings'); const g = st.get('app'); g.onsuccess = () => { const v = g.result; v.value.onboarded = true; v.value.motion = 'full'; v.value.hasSampleData = false; v.value.lastBackupAt = Date.now(); if (oath) v.value.cards = { trades: true, setups: true, treasury: true, oath: true }; st.put(v); }; tx.oncomplete = r; });
  }, oath);
  await p.waitForTimeout(1000);
  await ctx.close();
  console.log('prepared');
})();
