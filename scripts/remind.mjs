// 毎朝、グループごとに各メンバーの「締切が近い未完了タスク」をプッシュ通知で送る
import admin from 'firebase-admin';
import { today, reminders, pd, WD } from '../logic.js';

const sa = process.env.FIREBASE_SERVICE_ACCOUNT;
if (!sa) { console.error('FIREBASE_SERVICE_ACCOUNT が設定されていません'); process.exit(1); }
admin.initializeApp({ credential: admin.credential.cert(JSON.parse(sa)) });
const db = admin.firestore();
const APP_URL = (process.env.APP_URL || '').replace(/\/?$/, '/');
const t0 = today();
const fmt = s => { const d = pd(s); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
const label = x => x.days < 0 ? `${-x.days}日超過` : x.days === 0 ? '今日' : `あと${x.days}日`;
let sent = 0, removed = 0;

const groups = (await db.collection('groups').get()).docs;
for (const g of groups) {
  const all = async name => (await g.ref.collection(name).get()).docs.map(d => ({ id: d.id, ...d.data() }));
  const [tasks, checks, members, tokens] = await Promise.all(['tasks', 'checks', 'members', 'tokens'].map(all));
  const doneOf = Object.fromEntries(checks.map(c => [c.id, c.done || {}]));
  const memberIds = new Set(members.map(m => m.id));
  const byMember = {};
  for (const t of tokens) if (memberIds.has(t.member)) (byMember[t.member] ||= []).push(t.id);

  const gname = g.data().name || 'グループ';
  for (const [member, tks] of Object.entries(byMember)) {
    const rem = reminders(tasks, doneOf[member], t0);
    if (!rem.length) continue;
    const over = rem.filter(x => x.days < 0).length, td = rem.filter(x => x.days === 0).length;
    const head = over ? `期限すぎが${over}件` : td ? `今日しめきりが${td}件` : `締切が近いタスクが${rem.length}件`;
    const lines = rem.slice(0, 4).map(x => `・${x.t.title}（${fmt(x.date)} ${label(x)}）`);
    if (rem.length > 4) lines.push(`ほか${rem.length - 4}件`);
    const link = APP_URL ? `${APP_URL}?g=${g.id}` : undefined;
    const res = await admin.messaging().sendEachForMulticast({
      tokens: tks,
      notification: { title: `【${gname}】こむぎ：${head}`, body: lines.join('\n') },
      webpush: { fcmOptions: link ? { link } : undefined, notification: { icon: APP_URL ? APP_URL + 'icon-192.png' : undefined } }
    });
    sent += res.successCount;
    await Promise.all(res.responses.map((r, i) => {
      const code = r.error?.code || '';
      if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token') || code.includes('invalid-argument')) {
        removed++; return g.ref.collection('tokens').doc(tks[i]).delete();
      }
    }));
  }
}
console.log(`グループ ${groups.length} 件、送信 ${sent} 件、無効な端末の削除 ${removed} 件`);
