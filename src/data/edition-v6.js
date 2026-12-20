import { buildManuscriptEdition } from './manuscript.js';
import { intro, ending, guidance, places, mornings, lastWords } from './world-v6.js';
import { manuscript } from './replays-v6.js';
import { evidence } from './evidence-v6.js';

const supplements = {
  paper:
    '白石さんへ。さっき保健室に誰か来なかったかって聞いてたわね。新聞部の高槻千景です。私、九時過ぎから講堂で原稿を書いてたの。最後列の窓の正面が、そっちの引き戸でしょう。あなたが来るまで、あの廊下を歩いて保健室に入った人はいなかったわ。',
  t36x: '真琴へ。二枚とも舞台に出していいときは、丸を二つ書いて窓の下から渡します。さっきからガラスの向こうで何か動いてるの。こっちの明かりを一度消して、誰がいるか見てみます。小夜',
  t20x: '名簿を船の人に送ります。けがをして動けない人も、亡くなった人も、どこにいるか書きました。頼まれて黙っていたことも書きます。私のしたことだけ黙っているのは嫌なので、それも書きます。迎えに来た人には、四十人全員を捜してほしいです。七瀬灯',
  news1:
    '広報係の若槻薫です。音楽室前で宮原奏さんが亡くなりました。支給品の誤作動による事故です。点検が終わるまでは、音楽室には近づかないでください。',
  news2:
    '七瀬灯さんは校舎から逃走中の事故で亡くなりました。非常通信室から校外へ送られたものはありません。広報係　若槻薫',
  t40x0: lastWords,
};
export function makeSixthEdition(previous) {
  return buildManuscriptEdition(previous, {
    edition: 6,
    intro,
    ending,
    guidance,
    places,
    mornings,
    manuscript,
    evidence,
    supplements,
  });
}
