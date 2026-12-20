# MBR 制作資料

『白鐘学園・最終出席簿』の仕様と本文です。初期選択は第6版です。確定仕様は design/SPEC.md、検証状況は STATUS.md を参照してください。

- [第6版「四十人目の返事」の読者への情報提示と全40件の解答](scenario/EDITION_6.md)
- [第6版・全40事件](scenario/PLAYABLE_CASES_V6.md)、[41地点](scenario/NODES_V6.md)、[序章・点呼・結末](scenario/NARRATIVE_V6.md)
- [第5版「迎えの船」の改稿と解答](scenario/EDITION_5.md)
- [第5版・全40事件](scenario/PLAYABLE_CASES_V5.md)、[41地点](scenario/NODES_V5.md)、[序章・点呼・結末](scenario/NARRATIVE_V5.md)
- [第4版の改稿方針と40事件の別解検討](scenario/EDITION_4.md)
- [第4版・全40事件](scenario/PLAYABLE_CASES_V4.md)、[41地点](scenario/NODES_V4.md)、[導入・点呼・結末・観測図](scenario/NARRATIVE_V4.md)
- [第3版の改稿方針と推理の検証](scenario/EDITION_3.md)
- [第3版・全40事件](scenario/PLAYABLE_CASES_V3.md)、[41地点](scenario/NODES_V3.md)、[導入・結末・共通資料](scenario/NARRATIVE_V3.md)
- [第2版の改稿方針・モデル参照元・本文レビュー](scenario/EDITION_2.md)
- [第2版・全40事件](scenario/PLAYABLE_CASES_V2.md)、[41地点](scenario/NODES_V2.md)、[導入・結末・共通資料](scenario/NARRATIVE_V2.md)
- [初版・全40事件](scenario/PLAYABLE_CASES.md)、[41地点](scenario/NODES.md)

第6版の本文は `src/data/replays-v6.js`、`world-v6.js`、`evidence-v6.js`、`edition-v6.js` に収めます。第5版と第6版の共通の読み込み処理は `manuscript.js` にあります。第4版の正本は `src/data/edition-v4.js`、`src/data/replays-v4.js`、`src/data/roll.js` です。第3版の本文は `src/data/case-text-v3.js` と `src/data/world-text-v3.js` を変更します。初版・第2版の本文は各版に残します。版別の生成資料は `npm run docs` で同時に更新します。

GitHub Pagesの公開設定と復旧手順は[DEPLOYMENT.md](DEPLOYMENT.md)を参照してください。

scenario/ORIGINAL_40.md と original-40.json は会話で作成した40人の原案です。死亡者・加害者・凶器・トリックの基礎資料として保存します。原案の「死亡瞬間の記録」「記録名の入力」「時間帯別探索」は現行の探索仕様ではありません。原案をそのままプレイヤーに表示しません。

仕様の優先順位は、最新のユーザー指定、design/SPEC.md、現在の src/data、旧原案です。Notionの原本は変更しません。

本文の修正は src/data の正本へ反映し、npm run docs で実装本文の資料を再生成します。生成資料だけを書き換えないでください。

素材の現状は[配置記録](../inbox/ASSET_PLACEMENT.md)と[不足素材一覧](../inbox/MISSING_ASSETS.md)を参照してください。

音素材は全47点を配置済みで、[試聴ページ](../assets/audio/preview.html)から確認できます。現在の実装には全41地点のPNGがあります。地点画と既存音源は共通です。第4版では新たに人物画と観測図、放送比較用の合成音を使います。
