// 毎朝、各メンバーの「締切が近い未完了タスク」をプッシュ通知で送る
import admin from 'firebase-admin';
import { today, reminders, pd, WD } from '../logic.js';

const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!sa) { console.error('FIREBASE_SERVICE_ACCOUNT が設定されていません'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(sa)) });
const db = admin.firestore();
const APP_URL = process.env.APP_URL || '';

const all = async name => (await db.collection(name).get()).docs.map(d => ({ id: d.id, ...d.data() }));
const [tasks, checks, members, tokens] = await Promise.all(['tasks', 'checks', 'members', 'tokens'].map(all));
const doneOf = Object.fromEntries(checks.map(c => [c.id, c.done || {}]));
const memberIds = new Set(members.map(m => m.id));
const t0 = today();

// 端末トークンをメンバーごとにまとめる
const byMember = {};
for (const t of tokens) {
  if (!memberIds.has(t.member)) continue;
  (byMember[t.member] ||= []).push(t.id);
}

const fmt = s => { const d = pd(s); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
const label = x => x.days < 0 ? `${-x.days}日超過` : x.days === 0 ? '今日' : `あと${x.days}日`;
let sent = 0, removed = 0;

for (const [member, tks] of Object.entries(byMember)) {
  const rem = reminders(tasks, doneOf[member], t0);
  if (!rem.length) continue;
  const over = rem.filter(x => x.days < 0).length, td = rem.filter(x => x.days === 0).length;
  const title = over ? `こむぎ：期限すぎが${over}件あるよ` : td ? `こむぎ：今日しめきりが${td}件` : `こむぎ：締切が近いタスクが${rem.length}件`;
  const lines = rem.slice(0, 4).map(x => `・${x.t.title}（${fmt(x.date)} ${label(x)}）`);
  if (rem.length > 4) lines.push(`ほか${rem.length - 4}件`);
  const res = await admin.messaging().sendEachForMulticast({
    tokens: tks,
    notification: { title, body: lines.join('\n') },
    webpush: { fcmOptions: APP_URL ? { link: APP_URL } : undefined, notification: { icon: APP_URL ? APP_URL.replace(/\/?$/, '/') + 'icon-192.png' : undefined } }
  });
  sent += res.successCount;
  // 使えなくなった端末トークンは削除
  await Promise.all(res.responses.map((r, i) => {
    const code = r.error?.code || '';
    if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token') || code.includes('invalid-argument')) {
      removed++; return db.collection('tokens').doc(tks[i]).delete();
    }
  }));
}
console.log(`送信 ${sent} 件、無効な端末の削除 ${removed} 件`);
