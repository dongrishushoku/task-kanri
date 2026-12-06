// バックグラウンド通知を受け取るためのサービスワーカー
importScripts(
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js',
  './firebase-config.js'
);
firebase.initializeApp(self.FIREBASE_CONFIG);
firebase.messaging();
// 通知をタップしたときは、送信側で指定したリンク（グループ付きURL）をFirebaseが開く
