"use client";

import { useEffect, useRef, useState } from "react";

const FORTUNE_TOPICS = [
  { label: "星座・ホロスコープ", value: "今月の星座占い・ホロスコープ" },
  { label: "日本の未来", value: "日本の未来予測・国運占い" },
  { label: "地震・災害", value: "地震・自然災害に関する霊的予言" },
  { label: "経済・運気", value: "日本経済と金運の流れ" },
];

const LENGTH_OPTIONS = [
  { label: "短め", chars: 1500, desc: "約5分" },
  { label: "普通", chars: 4000, desc: "約13分" },
  { label: "長め", chars: 8000, desc: "約25分" },
  { label: "フル", chars: 14000, desc: "約40分" },
];

const STORAGE_KEY = "shiori_voice_presets";

interface VoicePreset {
  id: string;
  name: string;
  voiceId: string;
}

function loadPresets(): VoicePreset[] {
  if (typeof window === "undefined") return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  } catch {
    return [];
  }
}

function savePresets(presets: VoicePreset[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(presets));
}

function charsToMinutes(chars: number) {
  return Math.round(chars / 350);
}

export default function Home() {
  const [topic, setTopic] = useState("");
  const [youtubeUrl, setYoutubeUrl] = useState("");
  const [targetChars, setTargetChars] = useState(4000);
  const [script, setScript] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  // ElevenLabs
  const [voiceId, setVoiceId] = useState("");
  const [ttsLoading, setTtsLoading] = useState(false);
  const [ttsError, setTtsError] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);

  // Voice presets
  const [presets, setPresets] = useState<VoicePreset[]>([]);
  const [newPresetName, setNewPresetName] = useState("");
  const [showSaveForm, setShowSaveForm] = useState(false);

  useEffect(() => {
    setPresets(loadPresets());
  }, []);

  const handleSavePreset = () => {
    if (!newPresetName.trim() || !voiceId.trim()) return;
    const preset: VoicePreset = {
      id: Date.now().toString(),
      name: newPresetName.trim(),
      voiceId: voiceId.trim(),
    };
    const updated = [...presets, preset];
    setPresets(updated);
    savePresets(updated);
    setNewPresetName("");
    setShowSaveForm(false);
  };

  const handleDeletePreset = (id: string) => {
    const updated = presets.filter((p) => p.id !== id);
    setPresets(updated);
    savePresets(updated);
  };

  const handleGenerate = async () => {
    if (!topic.trim() && !youtubeUrl.trim()) {
      setError("テーマまたはYouTube URLを入力してください");
      return;
    }

    setLoading(true);
    setError("");
    setScript("");
    setAudioUrl("");

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic: topic.trim(), youtubeUrl: youtubeUrl.trim(), targetChars }),
      });

      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        setError(data.error || "エラーが発生しました");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        setScript((prev) => prev + decoder.decode(value, { stream: true }));
      }
    } catch {
      setError("通信エラーが発生しました");
    } finally {
      setLoading(false);
    }
  };

  const handleTts = async () => {
    if (!script.trim()) return;
    setTtsLoading(true);
    setTtsError("");
    setAudioUrl("");

    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: script, voiceId: voiceId.trim() || undefined }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setTtsError(data.error || "音声生成に失敗しました");
        return;
      }

      const blob = await res.blob();
      setAudioUrl(URL.createObjectURL(blob));
    } catch {
      setTtsError("通信エラーが発生しました");
    } finally {
      setTtsLoading(false);
    }
  };

  const handleAudioDownload = () => {
    if (!audioUrl) return;
    const a = document.createElement("a");
    a.href = audioUrl;
    a.download = `しおりの占い音声_${new Date().toLocaleDateString("ja-JP").replace(/\//g, "-")}.mp3`;
    a.click();
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(script);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([script], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `しおりの占い台本_${new Date().toLocaleDateString("ja-JP").replace(/\//g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const estimatedMinutes = charsToMinutes(targetChars);
  const totalParts = Math.max(1, Math.ceil(targetChars / 5000));

  return (
    <main className="min-h-screen bg-gradient-to-b from-indigo-950 via-purple-950 to-slate-900 text-white">
      <header className="text-center py-12 px-4">
        <div className="text-6xl mb-4">⛩️</div>
        <h1 className="text-4xl font-bold mb-2 bg-gradient-to-r from-yellow-200 via-pink-200 to-purple-200 bg-clip-text text-transparent">
          しおりの占い台本生成
        </h1>
        <p className="text-purple-300 text-sm mt-2">
          女子高生巫女・しおりが、あなたのテーマで占い台本を生成します
        </p>
      </header>

      <div className="max-w-3xl mx-auto px-4 pb-20">
        {/* Character Card */}
        <div className="bg-white/5 border border-purple-500/30 rounded-2xl p-6 mb-8 backdrop-blur-sm">
          <div className="flex items-start gap-4">
            <div className="text-5xl">🌸</div>
            <div>
              <p className="font-bold text-pink-300 text-lg">しおり（17歳・京都の女子校・巫女）</p>
              <p className="text-purple-200 text-sm leading-relaxed mt-1">
                「神様のお声は、幼い頃からずっと聞こえています。<br />
                今日も、皆さまのために精いっぱい務めさせていただきます。」
              </p>
              <p className="text-purple-500 text-xs mt-2">両親は神職 ／ 霊感あり ／ 神楽舞・バトン・チア ／ 京都在住</p>
            </div>
          </div>
        </div>

        {/* Input Section */}
        <div className="bg-white/5 border border-purple-500/30 rounded-2xl p-6 mb-6 backdrop-blur-sm">
          <h2 className="text-lg font-semibold text-purple-200 mb-4">占いのテーマを設定</h2>

          <div className="mb-4">
            <p className="text-sm text-purple-400 mb-2">よく使うテーマ</p>
            <div className="flex flex-wrap gap-2">
              {FORTUNE_TOPICS.map((t) => (
                <button
                  key={t.value}
                  onClick={() => setTopic(t.value)}
                  className="text-xs px-3 py-1.5 rounded-full border border-purple-500/50 text-purple-300 hover:bg-purple-500/20 hover:border-purple-400 transition-all"
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mb-4">
            <label className="block text-sm text-purple-300 mb-1">
              テーマ・お題 <span className="text-purple-500">（自由記述）</span>
            </label>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="例：2025年下半期の日本の地震予言、今月のおひつじ座の運勢..."
              className="w-full bg-white/10 border border-purple-500/40 rounded-xl px-4 py-3 text-white placeholder-purple-500 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all"
            />
          </div>

          <div className="mb-6">
            <label className="block text-sm text-purple-300 mb-1">
              YouTube URL <span className="text-purple-500">（任意・参考として）</span>
            </label>
            <input
              type="url"
              value={youtubeUrl}
              onChange={(e) => setYoutubeUrl(e.target.value)}
              placeholder="https://www.youtube.com/watch?v=..."
              className="w-full bg-white/10 border border-purple-500/40 rounded-xl px-4 py-3 text-white placeholder-purple-500 focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all"
            />
          </div>

          <div className="mb-6">
            <div className="flex items-center justify-between mb-3">
              <label className="text-sm text-purple-300">台本の長さ</label>
              <span className="text-sm font-semibold text-pink-300">
                約{estimatedMinutes}分 ／ {targetChars.toLocaleString()}文字
                {totalParts > 1 && (
                  <span className="text-xs text-purple-400 ml-1">（{totalParts}パート生成）</span>
                )}
              </span>
            </div>
            <div className="grid grid-cols-4 gap-2 mb-3">
              {LENGTH_OPTIONS.map((o) => (
                <button
                  key={o.chars}
                  onClick={() => setTargetChars(o.chars)}
                  className={`py-2 rounded-lg text-sm font-medium border transition-all ${
                    targetChars === o.chars
                      ? "bg-purple-600/50 border-purple-400 text-white"
                      : "border-purple-500/40 text-purple-400 hover:bg-purple-500/10"
                  }`}
                >
                  {o.label}
                  <span className="block text-xs opacity-70">{o.desc}</span>
                </button>
              ))}
            </div>
            <input
              type="range"
              min={500}
              max={14000}
              step={500}
              value={targetChars}
              onChange={(e) => setTargetChars(Number(e.target.value))}
              className="w-full accent-purple-400"
            />
            <div className="flex justify-between text-xs text-purple-500 mt-1">
              <span>500文字（約1分）</span>
              <span>14,000文字（約40分）</span>
            </div>
          </div>

          {error && (
            <div className="mb-4 px-4 py-3 bg-red-900/40 border border-red-500/50 rounded-xl text-red-300 text-sm">
              {error}
            </div>
          )}

          <button
            onClick={handleGenerate}
            disabled={loading}
            className="w-full py-4 rounded-xl font-bold text-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-purple-900/50"
          >
            {loading ? (
              <span className="flex items-center justify-center gap-2">
                <span className="animate-spin inline-block">⛩️</span>
                神様のお告げを受信中... ({script.length.toLocaleString()}文字)
              </span>
            ) : (
              "✨ しおりに台本を生成させる"
            )}
          </button>
        </div>

        {/* Script Output */}
        {(script || loading) && (
          <div className="bg-white/5 border border-purple-500/30 rounded-2xl p-6 mb-6 backdrop-blur-sm">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-semibold text-purple-200">
                  生成された台本
                  {loading && <span className="ml-2 text-sm text-purple-400 animate-pulse">生成中...</span>}
                </h2>
                <p className="text-xs text-purple-500 mt-0.5">{script.length.toLocaleString()}文字</p>
              </div>
              {!loading && script && (
                <div className="flex gap-2">
                  <button onClick={handleCopy} className="text-sm px-4 py-1.5 rounded-lg border border-purple-500/50 text-purple-300 hover:bg-purple-500/20 transition-all">
                    {copied ? "✓ コピー完了" : "コピー"}
                  </button>
                  <button onClick={handleDownload} className="text-sm px-4 py-1.5 rounded-lg border border-purple-500/50 text-purple-300 hover:bg-purple-500/20 transition-all">
                    TXTダウンロード
                  </button>
                </div>
              )}
            </div>
            {loading ? (
              <pre className="whitespace-pre-wrap text-purple-100 text-sm leading-relaxed font-sans">
                {script}
                <span className="animate-pulse">▌</span>
              </pre>
            ) : (
              <textarea
                value={script}
                onChange={(e) => setScript(e.target.value)}
                rows={20}
                className="w-full bg-white/5 border border-purple-500/20 rounded-xl px-4 py-3 text-purple-100 text-sm leading-relaxed font-sans resize-y focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all"
              />
            )}
          </div>
        )}

        {/* ElevenLabs TTS Section */}
        {script && !loading && (
          <div className="bg-white/5 border border-yellow-500/30 rounded-2xl p-6 backdrop-blur-sm">
            <h2 className="text-lg font-semibold text-yellow-200 mb-4">音声生成（ElevenLabs）</h2>

            {/* Voice Presets */}
            {presets.length > 0 && (
              <div className="mb-4">
                <p className="text-sm text-yellow-300/70 mb-2">保存済みボイス</p>
                <div className="flex flex-wrap gap-2">
                  {presets.map((p) => (
                    <div
                      key={p.id}
                      className={`flex items-center gap-1 rounded-full border text-sm transition-all ${
                        voiceId === p.voiceId
                          ? "bg-yellow-500/20 border-yellow-400 text-yellow-200"
                          : "border-yellow-500/30 text-yellow-400"
                      }`}
                    >
                      <button
                        onClick={() => setVoiceId(p.voiceId)}
                        className="px-3 py-1"
                      >
                        {p.name}
                      </button>
                      <button
                        onClick={() => handleDeletePreset(p.id)}
                        className="pr-2 text-yellow-600 hover:text-red-400 transition-colors"
                        title="削除"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Voice ID input */}
            <div className="mb-3">
              <label className="block text-sm text-yellow-300/80 mb-1">
                Voice ID <span className="text-yellow-600">（空欄の場合はデフォルトボイスを使用）</span>
              </label>
              <input
                type="text"
                value={voiceId}
                onChange={(e) => setVoiceId(e.target.value)}
                placeholder="例：JBFqnCBsd6RMkjVDRZzb"
                className="w-full bg-white/10 border border-yellow-500/30 rounded-xl px-4 py-3 text-white placeholder-yellow-700 focus:outline-none focus:border-yellow-400 focus:ring-1 focus:ring-yellow-400 transition-all font-mono text-sm"
              />
            </div>

            {/* Save preset */}
            {voiceId.trim() && (
              <div className="mb-4">
                {!showSaveForm ? (
                  <button
                    onClick={() => setShowSaveForm(true)}
                    className="text-xs text-yellow-500 hover:text-yellow-300 transition-colors"
                  >
                    + このボイスIDを名前をつけて保存
                  </button>
                ) : (
                  <div className="flex gap-2 mt-1">
                    <input
                      type="text"
                      value={newPresetName}
                      onChange={(e) => setNewPresetName(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSavePreset()}
                      placeholder="ボイス名（例：しおり・落ち着き系）"
                      autoFocus
                      className="flex-1 bg-white/10 border border-yellow-500/30 rounded-lg px-3 py-2 text-white placeholder-yellow-700 text-sm focus:outline-none focus:border-yellow-400"
                    />
                    <button
                      onClick={handleSavePreset}
                      disabled={!newPresetName.trim()}
                      className="px-4 py-2 rounded-lg bg-yellow-600 hover:bg-yellow-500 disabled:opacity-40 text-sm font-medium transition-all"
                    >
                      保存
                    </button>
                    <button
                      onClick={() => { setShowSaveForm(false); setNewPresetName(""); }}
                      className="px-3 py-2 rounded-lg border border-yellow-500/30 text-yellow-500 hover:text-yellow-300 text-sm transition-all"
                    >
                      キャンセル
                    </button>
                  </div>
                )}
              </div>
            )}

            {ttsError && (
              <div className="mb-4 px-4 py-3 bg-red-900/40 border border-red-500/50 rounded-xl text-red-300 text-sm">
                {ttsError}
              </div>
            )}

            <button
              onClick={handleTts}
              disabled={ttsLoading}
              className="w-full py-3 rounded-xl font-bold text-base bg-gradient-to-r from-yellow-600 to-orange-600 hover:from-yellow-500 hover:to-orange-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-lg shadow-yellow-900/30 mb-4"
            >
              {ttsLoading ? (
                <span className="flex items-center justify-center gap-2">
                  <span className="animate-spin inline-block">🎙️</span>
                  音声を生成中...（{Math.ceil(script.length / 2000)}チャンク処理中）
                </span>
              ) : (
                "🎙️ 音声を生成する"
              )}
            </button>

            {audioUrl && (
              <div className="bg-white/5 rounded-xl p-4">
                <audio ref={audioRef} src={audioUrl} controls className="w-full mb-3" />
                <button
                  onClick={handleAudioDownload}
                  className="w-full py-2 rounded-lg border border-yellow-500/50 text-yellow-300 hover:bg-yellow-500/10 transition-all text-sm font-medium"
                >
                  MP3をダウンロード
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
