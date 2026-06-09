import { ElevenLabsClient } from "elevenlabs";
import { Readable } from "stream";
import { NextRequest } from "next/server";

const client = new ElevenLabsClient({ apiKey: process.env.ELEVENLABS_API_KEY });

// 2000文字以下でセンテンス境界に分割
function splitText(text: string, maxChars = 2000): string[] {
  const chunks: string[] = [];
  let remaining = text.trim();

  while (remaining.length > 0) {
    if (remaining.length <= maxChars) {
      chunks.push(remaining);
      break;
    }

    const slice = remaining.slice(0, maxChars);
    const lastBreak = Math.max(
      slice.lastIndexOf("。"),
      slice.lastIndexOf("！"),
      slice.lastIndexOf("？"),
      slice.lastIndexOf("\n")
    );

    const cutAt = lastBreak > 0 ? lastBreak + 1 : maxChars;
    chunks.push(remaining.slice(0, cutAt).trim());
    remaining = remaining.slice(cutAt).trim();
  }

  return chunks.filter((c) => c.length > 0);
}

// Node.js Readable → Buffer
async function readableToBuffer(readable: Readable): Promise<Buffer> {
  const parts: Buffer[] = [];
  for await (const chunk of readable) {
    parts.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(parts);
}

export async function POST(request: NextRequest) {
  try {
    const { text, voiceId } = await request.json();

    if (!text?.trim()) {
      return new Response(JSON.stringify({ error: "テキストがありません" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!process.env.ELEVENLABS_API_KEY) {
      return new Response(
        JSON.stringify({ error: "ElevenLabs APIキーが設定されていません" }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const voice = voiceId?.trim() || "JBFqnCBsd6RMkjVDRZzb";
    const chunks = splitText(text);

    const audioBuffers: Buffer[] = [];

    for (const chunk of chunks) {
      const readable = await client.textToSpeech.convert(voice, {
        text: chunk,
        model_id: "eleven_v3",
        voice_settings: {
          stability: 0.5,
          similarity_boost: 0.75,
          style: 0.3,
        },
      });

      const buf = await readableToBuffer(readable as unknown as Readable);
      audioBuffers.push(buf);
    }

    const combined = Buffer.concat(audioBuffers);

    return new Response(combined, {
      headers: {
        "Content-Type": "audio/mpeg",
        "Content-Disposition": 'attachment; filename="shiori.mp3"',
      },
    });
  } catch (error) {
    console.error("TTS error:", error);
    return new Response(
      JSON.stringify({ error: "音声生成に失敗しました。APIキーとボイスIDを確認してください。" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}
