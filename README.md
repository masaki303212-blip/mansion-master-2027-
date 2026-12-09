# マンションマスター 2027

マンション管理士・管理業務主任者向けの学習ゲーム。日本語のレスポンシブPWAとして、Vercelの静的ホスティングで稼働します。アカウント登録や外部課金は不要です。

## 開発

Node.jsとPython 3を利用します。npmパッケージの追加インストールは不要です。

```sh
npm run build
npm test
npm start
```

初期問題バンクは44問で、公式過去問の改題28問とオリジナル16問を収録しています。対象試験、分野、出典を指定できます。問題バンクはSupabaseから取得し、通信できないときは同梱版で学習できます。学習データはブラウザ内に保存します。

## 問題バンクの更新

1. 公式の出題基準日、e-Govの施行法、国土交通省の規約・指針を確認します。
2. `scripts/questions.mjs` を更新します。公式問題を改題する場合は、年度・試験名・設問番号・公開元・原問題と正答URLを記録します。旧年度の基準でのみ扱う設問は `historical` として通常出題から外します。変更前の解答と比較できなくなる問題には新しいIDを割り当てます。
3. `npm run seed:generate` と `npm test` を実行します。同梱のJSONとSupabase用シードが生成されます。Supabaseの公開テーブルは読み取り専用で、管理者がシードを適用します。問題の削除や旧版取り下げは、データベースと同梱版の両方に反映して再公開します。

新規Supabaseプロジェクトへ移設する場合は `supabase/migrations/` のスキーマを適用後、`supabase/seed.sql` を適用します。`public/config.js` と `vercel.json` の接続先をそのプロジェクトに切り替え、ブラウザ用の公開可能キーを設定します。

## 主な出典

- [マンション管理センター 公式過去問](https://www.mankan.org/kakomondai.html)
- [マンション管理業協会 公式問題・正解](https://www.kanrikyo.or.jp/kanri/mondaiseikai/index.html)
- [マンション管理業協会の過去問利用条件](https://www.kanrikyo.or.jp/kanri/pdf/kakomonshiyou.pdf)
- [e-Gov 建物の区分所有等に関する法律](https://laws.e-gov.go.jp/law/337AC0000000069)
