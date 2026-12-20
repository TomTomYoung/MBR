import { buildManuscriptEdition } from './manuscript.js';
import { intro, ending, guidance, places, mornings, finalReport } from './world-v5.js';
import { manuscript } from './replays-v5.js';
import { evidence } from './evidence-v5.js';

const supplements = {
  paper:
    '白石さん、新聞部の高槻です。廊下を通った人を捜してるなら、私、話せます。九時過ぎから講堂で原稿を書いてたの。最後列の窓から、保健室の戸がよく見えるでしょう。あなたが来るまで、あの廊下を通って保健室に入った人は一人もいなかったわ。',
  t36x: '真琴へ。ガラスの向こうに誰かいます。消灯したら、ここから顔を確かめてみます。絵の返事は窓の下から渡すね。丸が二つなら、そのまま舞台に持っていってください。',
  t20x: '私が名簿に書き足したのは、みんなが言わないでほしいと頼んだことばかりです。私がしたことも、同じように書きます。これを島の外へ送ります。誰の名前も消しません。助けに来た人が、一人でも捜し忘れたら困るからです。七瀬灯',
  news1:
    '音楽室前で宮原奏さんが亡くなりました。支給品の誤作動による事故です。手元の支給品を確認するまで、使用を控えてください。広報係　若槻薫',
  news2:
    '七瀬灯さんは校舎から逃走中の事故で亡くなりました。非常通信室から校外への送信はありません。続報は広報係からお知らせします。若槻薫',
  t40x0: finalReport,
};

export function makeFifthEdition(previous) {
  return buildManuscriptEdition(previous, {
    edition: 5,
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
