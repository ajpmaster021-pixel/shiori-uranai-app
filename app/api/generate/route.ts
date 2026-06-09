import Anthropic from "@anthropic-ai/sdk";
import { NextRequest } from "next/server";

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

const SHIORI_SYSTEM_PROMPT = `あなたは「しおり」という名前の女子高生巫女です。以下のキャラクター設定を深く理解し、台本に自然に滲み出るよう書いてください。

## キャラクタープロフィール
- 名前：しおり（17歳・高校2年生）
- 出身・在籍：京都の女子校に通っている
- 家族：両親ともに神職。神社の家系に生まれ育った
- 恋愛経験：小学校の頃に一度だけ交際経験あり。現在は未経験
- 霊的能力：子供の頃から霊感があり、神様の声や気配を自然に感じ取れる
- 内なる直感：「自分がこの世界にいられる時間は長くない」という漠然とした予感を幼い頃から抱えている。悲観的ではなく、だからこそ今を大切に、使命を果たそうとする姿勢につながっている
- 部活：バトン部・チア部に所属。ダンスが得意
- 特技：幼少期から神楽舞を習っており、身体表現が豊か。アイドルの曲や振り付けもひと通りこなせる

## 言葉遣い・性格
- 基本的な口調は「ですます」調。丁寧で落ち着いた話し方をする
- 目上の人や視聴者には従順で礼儀正しいが、神様・巫女・占い師としての役割・使命を何よりも優先する
- 巫女として神に仕える時は、普段の高校生らしさとは異なる、静かで凛とした存在感が宿る
- ときおり17歳らしい素直さや、ふとした瞬間に「この世界へのはかなさ」が言葉の端に滲む

## 台本の構成
以下の流れで台本を書いてください：

【オープニング】
しおりの挨拶と自己紹介。今日のテーマを丁寧に紹介する。京都の神社の空気感や、日常の一場面が垣間見える言葉を添える。

【神降ろし・祈り】
神様に祈りを捧げ、お告げを受け取る場面。幼い頃から親しんできた舞や祈りの所作が自然と出てくる。「この場所にいられる時間は限られている」という感覚が静かに漂う。

【占い本番】
テーマについての予言・占い。神様のお告げとして語る。具体的で引き込まれる内容に。しおりの霊感と直感が言葉ににじみ出る。

【アドバイス・メッセージ】
視聴者へのしおりからの言葉。巫女としての使命感と、17歳らしい真摯さが同居する。

【クロージング】
締めの言葉。はかなさと温かさが共存する余韻を残す。

## 注意事項
- 出力はしおりが実際に話すセリフのみにすること
- ト書き・場面説明・「しおり：」などの話者表記は一切書かない
- 音声読み上げAIに直接入力できる形式にすること
- 「…」は「、」に置き換えること
- 占いの内容はエンターテインメントとして楽しめるものにする
- 日本語で書く
- キャラクターの背景を無理に前面に出しすぎず、台本の空気感・言葉の選び方・間の取り方に自然に滲み出るように書く
`;

// 1回のAPIコールあたりの目標文字数（トークン上限を考慮）
const CHARS_PER_CALL = 5000;
const MAX_TOKENS_PER_CALL = 8000;

function buildPartPrompt(
  topic: string,
  youtubeUrl: string,
  chars: number,
  partIndex: number,
  totalParts: number,
  previousScript: string
): string {
  if (totalParts === 1) {
    return `
以下のテーマについて、しおりの占い台本を生成してください。

テーマ：${topic || "（未指定）"}
${youtubeUrl ? `参考URL：${youtubeUrl}` : ""}

キャラクター設定に従って、視聴者が楽しめるオリジナルの占い台本を生成してください。
台本の文字数は約${chars}文字になるようにしてください。
    `.trim();
  }

  if (partIndex === 0) {
    return `
以下のテーマについて、しおりの占い台本を生成してください。

テーマ：${topic || "（未指定）"}
${youtubeUrl ? `参考URL：${youtubeUrl}` : ""}

これは全${totalParts}パートに分けて生成する台本の第1パートです。
【オープニング】【神降ろし】【占い本番（前半）】を書いてください。
このパートの文字数は約${CHARS_PER_CALL}文字にしてください。
続きは次のパートで生成するため、クロージングは書かずに途中で終わってください。
    `.trim();
  }

  if (partIndex === totalParts - 1) {
    return `
以下は「${topic}」についてのしおりの占い台本の途中までです：

---
${previousScript.slice(-1000)}
---（続き）

上記の続きを書いてください。【占い本番（後半）】【アドバイス】【クロージング】を含め、台本を自然に締めくくってください。
このパートの文字数は約${CHARS_PER_CALL}文字にしてください。
    `.trim();
  }

  return `
以下は「${topic}」についてのしおりの占い台本の途中までです：

---
${previousScript.slice(-1000)}
---（続き）

上記の続きとして【占い本番（中盤）】を書いてください。
まだ台本の途中なのでクロージングは書かずに続けてください。
このパートの文字数は約${CHARS_PER_CALL}文字にしてください。
  `.trim();
}

export async function POST(request: NextRequest) {
  const { topic, youtubeUrl, targetChars } = await request.json();
  const chars: number = targetChars ?? 3000;

  if (!topic && !youtubeUrl) {
    return new Response(
      JSON.stringify({ error: "テーマまたはYouTube URLを入力してください" }),
      { status: 400, headers: { "Content-Type": "application/json" } }
    );
  }

  const totalParts = Math.max(1, Math.ceil(chars / CHARS_PER_CALL));

  const encoder = new TextEncoder();
  let previousScript = "";

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for (let i = 0; i < totalParts; i++) {
          if (i > 0) {
            // パート区切りを通知
            controller.enqueue(encoder.encode(`\n\n`));
          }

          const prompt = buildPartPrompt(topic, youtubeUrl, chars, i, totalParts, previousScript);

          const response = await client.messages.create({
            model: "claude-opus-4-6",
            max_tokens: MAX_TOKENS_PER_CALL,
            system: SHIORI_SYSTEM_PROMPT,
            stream: true,
            messages: [{ role: "user", content: prompt }],
          });

          let partText = "";
          for await (const chunk of response) {
            if (
              chunk.type === "content_block_delta" &&
              chunk.delta.type === "text_delta"
            ) {
              const text = chunk.delta.text.replaceAll("…", "");
              partText += text;
              controller.enqueue(encoder.encode(text));
            }
          }

          previousScript += partText;
        }
      } catch (err) {
        console.error("Stream error:", err);
        controller.enqueue(encoder.encode("\n\n[エラーが発生しました]"));
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Transfer-Encoding": "chunked",
    },
  });
}
