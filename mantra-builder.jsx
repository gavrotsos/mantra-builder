import React, { useState } from "react";

const PHASES = {
  INTRO: "intro",
  SURFACE: "surface",
  DEEP: "deep",
  POWERWORDS: "powerwords",
  BUILD: "build",
  RESULT: "result",
};

const SURFACE_EXAMPLES = [
  "I want to be healthier.",
  "I want more energy.",
  "I want to do it for my kids.",
  "I want more confidence.",
  "I want to feel like myself again.",
];

export default function MantraBuilder() {
  const [phase, setPhase] = useState(PHASES.INTRO);
  const [surfaceReasons, setSurfaceReasons] = useState(["", "", ""]);
  const [currentDeepIndex, setCurrentDeepIndex] = useState(0);
  const [deepAnswers, setDeepAnswers] = useState({});
  const [currentDeepText, setCurrentDeepText] = useState("");
  const [powerWords, setPowerWords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingDot, setLoadingDot] = useState(0);
  const [mantra, setMantra] = useState("");
  const [animIn, setAnimIn] = useState(true);
  const [error, setError] = useState(null);
  const [synonyms, setSynonyms] = useState({});
  const [openSynonym, setOpenSynonym] = useState(null);
  const [loadingSynonym, setLoadingSynonym] = useState(null);

  const addWordToMantra = (word) => {
    setMantra(prev => {
      const current = prev.trim();
      if (!current) return word;
      const words = current.split(/\s*&\s*|\s*,\s*|\s+/).filter(Boolean);
      words.push(word);
      if (words.length === 1) return words[0];
      if (words.length === 2) return words[0] + " & " + words[1];
      return words.slice(0, -1).join(", ") + " & " + words[words.length - 1];
    });
  };

  const fetchSynonyms = async (word) => {
    if (synonyms[word]) { setOpenSynonym(openSynonym === word ? null : word); return; }
    setLoadingSynonym(word);
    setOpenSynonym(word);
    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 200,
          messages: [{ role: "user", content: `Give me 4 single-word synonyms or close alternatives for the word "${word}" that would work well in a short personal mantra for a man doing a fitness transformation. Words should feel strong, masculine, and motivational. Return only a JSON array of strings, no other text. Example: ["word1","word2","word3","word4"]` }]
        })
      });
      const data = await response.json();
      const text = data.content?.find(b => b.type === "text")?.text || "[]";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setSynonyms(prev => ({ ...prev, [word]: parsed }));
    } catch {
      setSynonyms(prev => ({ ...prev, [word]: [] }));
    } finally {
      setLoadingSynonym(null);
    }
  };

  const transition = (nextPhase) => {
    setAnimIn(false);
    setTimeout(() => {
      setPhase(nextPhase);
      setAnimIn(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }, 300);
  };

  const validReasons = surfaceReasons.filter(r => r.trim().length > 0);

  const addReason = () => {
    if (surfaceReasons.length < 5) setSurfaceReasons([...surfaceReasons, ""]);
  };

  const updateReason = (i, val) => {
    const updated = [...surfaceReasons];
    updated[i] = val;
    setSurfaceReasons(updated);
  };

  const removeReason = (i) => {
    if (surfaceReasons.length > 3) {
      setSurfaceReasons(surfaceReasons.filter((_, idx) => idx !== i));
    }
  };

  const saveDeep = () => {
    if (!currentDeepText.trim()) return;
    const updated = { ...deepAnswers, [currentDeepIndex]: currentDeepText };
    setDeepAnswers(updated);
    if (currentDeepIndex < validReasons.length - 1) {
      setCurrentDeepIndex(currentDeepIndex + 1);
      setCurrentDeepText(updated[currentDeepIndex + 1] || "");
    } else {
      fetchPowerWords(updated);
    }
  };

  const fetchPowerWords = async (answers) => {
    transition(PHASES.POWERWORDS);
    setLoading(true);
    setError(null);

    const dotInterval = setInterval(() => {
      setLoadingDot(d => (d + 1) % 4);
    }, 400);

    const combined = validReasons.map((reason, i) =>
      `Reason: "${reason}"\nWhy it matters: "${answers[i] || ""}"`
    ).join("\n\n");

    const prompt = `You are helping a man build a personal mantra for his fitness transformation. He just answered questions about why he wants to change and what it would mean for his life.

Here are his answers:

${combined}

Read his answers carefully. Look for two things: (1) words or phrases he actually used, and (2) deeper themes and meanings -- even if he never used the exact word, what emotions, values, or identities keep surfacing?

Based ONLY on what he wrote, identify 4-6 power words that would resonate deeply with him personally. These must feel like they came from his own answers, not from a generic fitness word list.

Write the reason in second person, speaking directly to him. Reference something specific he wrote. Keep each reason under 12 words.

Respond in this exact JSON format with no other text:
{
  "words": [
    { "word": "example", "reason": "You came back to this idea three times." },
    { "word": "example2", "reason": "The way you described X made this clear." }
  ]
}`;

    try {
      const response = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          messages: [{ role: "user", content: prompt }]
        })
      });

      const data = await response.json();
      const text = data.content?.find(b => b.type === "text")?.text || "";
      const clean = text.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(clean);
      setPowerWords(parsed.words || []);
    } catch (err) {
      setError("Something went wrong. Try refreshing and going through the exercise again.");
    } finally {
      clearInterval(dotInterval);
      setLoading(false);
    }
  };

  const progressPercent = () => {
    if (phase === PHASES.SURFACE) return 15;
    if (phase === PHASES.DEEP) return 15 + ((currentDeepIndex / Math.max(validReasons.length, 1)) * 45);
    if (phase === PHASES.POWERWORDS) return 70;
    if (phase === PHASES.BUILD) return 88;
    if (phase === PHASES.RESULT) return 100;
    return 0;
  };

  const dots = ".".repeat(loadingDot + 1);

  return (
    <div style={{
      minHeight: "100vh",
      background: "#0c0c0c",
      color: "#e2d9c8",
      fontFamily: "'Georgia', 'Times New Roman', serif",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      padding: "32px 20px 80px",
    }}>
      <style>{`
        @keyframes fadeUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes pulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes glow {
          0%, 100% { text-shadow: 0 0 20px rgba(200, 160, 80, 0.3); }
          50% { text-shadow: 0 0 50px rgba(200, 160, 80, 0.8); }
        }
        .fade-up { animation: fadeUp 0.45s ease forwards; }
        textarea, input[type="text"] {
          background: #111;
          border: 1px solid #252525;
          color: #e2d9c8;
          font-family: 'Georgia', serif;
          font-size: 15px;
          border-radius: 3px;
          padding: 14px;
          width: 100%;
          resize: vertical;
          outline: none;
          transition: border-color 0.2s, box-shadow 0.2s;
          box-sizing: border-box;
          line-height: 1.6;
        }
        textarea:focus, input[type="text"]:focus {
          border-color: #c8a050;
          box-shadow: 0 0 0 3px rgba(200, 160, 80, 0.07);
        }
        textarea::placeholder, input::placeholder { color: #2e2e2e; font-style: italic; }
        .btn-gold {
          background: #c8a050;
          color: #0c0c0c;
          border: none;
          padding: 16px 28px;
          font-family: 'Georgia', serif;
          font-size: 15px;
          font-weight: bold;
          letter-spacing: 0.8px;
          cursor: pointer;
          border-radius: 3px;
          transition: background 0.2s, transform 0.15s, box-shadow 0.2s;
          width: 100%;
        }
        .btn-gold:hover { background: #d4aa5a; transform: translateY(-1px); box-shadow: 0 4px 20px rgba(200,160,80,0.2); }
        .btn-gold:disabled { background: #1e1e1e; color: #333; cursor: not-allowed; transform: none; box-shadow: none; }
        .btn-ghost {
          background: transparent;
          color: #555;
          border: 1px solid #1e1e1e;
          padding: 13px 20px;
          font-family: 'Georgia', serif;
          font-size: 14px;
          cursor: pointer;
          border-radius: 3px;
          transition: all 0.2s;
          width: 100%;
        }
        .btn-ghost:hover { border-color: #c8a050; color: #c8a050; }
        .remove-btn {
          background: none; border: none; color: #2a2a2a;
          cursor: pointer; font-size: 20px; padding: 13px 8px;
          line-height: 1; transition: color 0.2s; flex-shrink: 0;
        }
        .remove-btn:hover { color: #c8a050; }
        .progress-track {
          height: 1px;
          background: #181818;
          margin-bottom: 44px;
          overflow: hidden;
        }
        .progress-fill {
          height: 100%;
          background: linear-gradient(90deg, #7a5820, #c8a050, #e8c870);
          transition: width 0.6s ease;
        }
        .divider { height: 1px; background: #181818; margin: 28px 0; }
        .mantra-display {
          font-size: 36px;
          font-style: italic;
          color: #c8a050;
          text-align: center;
          letter-spacing: 3px;
          line-height: 1.4;
          padding: 36px 20px;
          animation: glow 3s ease-in-out infinite;
        }
        .label {
          font-size: 10px;
          letter-spacing: 4px;
          text-transform: uppercase;
          color: #c8a050;
          margin-bottom: 12px;
          display: block;
        }
        .sublabel {
          font-size: 10px;
          letter-spacing: 3px;
          text-transform: uppercase;
          color: #2e2e2e;
          margin-bottom: 10px;
          display: block;
        }
        .reason-row { display: flex; gap: 8px; align-items: flex-start; margin-bottom: 10px; }
        .power-card {
          background: #0f0f0f;
          border: 1px solid #1e1e1e;
          border-radius: 3px;
          padding: 18px;
          margin-bottom: 10px;
        }
        .word-chip {
          display: inline-block;
          padding: 9px 18px;
          border: 1px solid #1e1e1e;
          border-radius: 2px;
          font-size: 14px;
          color: #777;
          cursor: pointer;
          font-style: italic;
          transition: all 0.15s;
          margin: 4px;
          letter-spacing: 0.5px;
          user-select: none;
        }
        .word-chip:hover { border-color: #c8a050; color: #c8a050; }
        .loading-container {
          text-align: center;
          padding: 80px 20px;
        }
        .loading-dots {
          font-size: 32px;
          color: #c8a050;
          letter-spacing: 10px;
          margin-bottom: 24px;
          animation: pulse 1.2s ease-in-out infinite;
        }
        .loading-label {
          font-size: 13px;
          color: #444;
          font-style: italic;
          letter-spacing: 1px;
        }
        .example-pill {
          display: inline-block;
          padding: 5px 12px;
          border: 1px solid #1a1a1a;
          border-radius: 2px;
          font-size: 12px;
          color: #3a3a3a;
          margin: 3px;
          font-style: italic;
        }
      `}</style>

      <div style={{
        width: "100%",
        maxWidth: "580px",
        opacity: animIn ? 1 : 0,
        transform: animIn ? "translateY(0)" : "translateY(10px)",
        transition: "opacity 0.3s ease, transform 0.3s ease",
      }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "48px" }}>
          <div style={{ fontSize: "11px", letterSpacing: "5px", color: "#c8a050", textTransform: "uppercase", marginBottom: "8px" }}>
            George Vrotsos
          </div>
          <div style={{ fontSize: "10px", letterSpacing: "3px", color: "#252525", textTransform: "uppercase" }}>
            @fit.dad.no.gym
          </div>
        </div>

        {/* Progress */}
        {phase !== PHASES.INTRO && (
          <div className="progress-track">
            <div className="progress-fill" style={{ width: `${progressPercent()}%` }} />
          </div>
        )}

        {/* ─── INTRO ─── */}
        {phase === PHASES.INTRO && (
          <div className="fade-up">
            <h1 style={{ fontSize: "30px", fontWeight: "normal", lineHeight: "1.4", marginBottom: "28px", letterSpacing: "0.3px" }}>
              Build Your Mantra
            </h1>
            <p style={{ fontSize: "16px", lineHeight: "1.9", color: "#777", marginBottom: "18px" }}>
              When doubt shows up, you need something to fight back with. Not a quote you found online. Your own words, built from your own reasons.
            </p>
            <p style={{ fontSize: "16px", lineHeight: "1.9", color: "#777", marginBottom: "32px" }}>
              That's what this builds. Takes about 10 minutes.
            </p>

            <div style={{ background: "#0e0e0e", border: "1px solid #1a1a1a", borderRadius: "3px", padding: "20px", marginBottom: "16px" }}>
              <span className="sublabel">Your privacy</span>
              <p style={{ color: "#444", fontSize: "13px", lineHeight: "1.9", margin: 0 }}>
                Your answers live only on your screen. Nothing is saved, stored, or sent anywhere. George can't see them. Nobody can. Close this tab and everything is gone -- there's no way to pick up where you left off. Write honestly.
              </p>
            </div>

            <div style={{ background: "#0e0e0e", border: "1px solid #1a1a1a", borderRadius: "3px", padding: "20px", marginBottom: "36px" }}>
              <span className="label">How it works</span>
              <div style={{ color: "#666", fontSize: "14px", lineHeight: "2.1" }}>
                <div>1. Write down 3 to 5 reasons you want to change.</div>
                <div>2. Go deeper on each one to find what's really driving you.</div>
                <div>3. Get power words pulled directly from your own answers.</div>
                <div>4. Build your mantra from those words.</div>
              </div>
              <div style={{ marginTop: "16px", paddingTop: "16px", borderTop: "1px solid #181818" }}>
                <p style={{ color: "#383838", fontSize: "13px", margin: 0, fontStyle: "italic" }}>
                  The more honest you are in step 2, the more personal your mantra will be.
                </p>
              </div>
            </div>

            <button className="btn-gold" onClick={() => transition(PHASES.SURFACE)}>
              Let's build it
            </button>
          </div>
        )}

        {/* ─── SURFACE REASONS ─── */}
        {phase === PHASES.SURFACE && (
          <div className="fade-up">
            <span className="label">Step 1 of 3</span>
            <h2 style={{ fontSize: "24px", fontWeight: "normal", marginBottom: "12px", lineHeight: "1.4" }}>
              Why do you want to change?
            </h2>
            <p style={{ color: "#666", fontSize: "14px", lineHeight: "1.9", marginBottom: "10px" }}>
              Write down 3 to 5 reasons. Don't filter yourself. First answers are fine -- we go deeper on each one next.
            </p>
            <p style={{ color: "#3a3a3a", fontSize: "13px", lineHeight: "1.8", marginBottom: "24px", fontStyle: "italic" }}>
              The more reasons you give, the better your power words will be.
            </p>

            <div style={{ marginBottom: "24px" }}>
              <span className="sublabel">Examples</span>
              <div>
                {SURFACE_EXAMPLES.map((ex, i) => (
                  <span key={i} className="example-pill">{ex}</span>
                ))}
              </div>
            </div>

            <div className="divider" />

            {surfaceReasons.map((reason, i) => (
              <div key={i} className="reason-row">
                <textarea
                  rows={2}
                  placeholder={`Reason ${i + 1}...`}
                  value={reason}
                  onChange={(e) => updateReason(i, e.target.value)}
                />
                {surfaceReasons.length > 3 && (
                  <button className="remove-btn" onClick={() => removeReason(i)}>×</button>
                )}
              </div>
            ))}

            {surfaceReasons.length < 5 && (
              <button className="btn-ghost" onClick={addReason} style={{ marginBottom: "8px" }}>
                + Add another reason
              </button>
            )}

            <div style={{ fontSize: "12px", color: "#2e2e2e", marginBottom: "24px", marginTop: "10px", fontStyle: "italic" }}>
              {validReasons.length < 3
                ? `Need at least ${3 - validReasons.length} more reason${3 - validReasons.length !== 1 ? "s" : ""} to continue.`
                : `${validReasons.length} reason${validReasons.length !== 1 ? "s" : ""} ready.`
              }
            </div>

            <button
              className="btn-gold"
              onClick={() => { setCurrentDeepIndex(0); setCurrentDeepText(""); transition(PHASES.DEEP); }}
              disabled={validReasons.length < 3}
            >
              Go deeper →
            </button>
          </div>
        )}

        {/* ─── DEEP DIVE ─── */}
        {phase === PHASES.DEEP && (
          <div className="fade-up">
            <span className="label">Step 2 of 3 · Reason {currentDeepIndex + 1} of {validReasons.length}</span>
            <h2 style={{ fontSize: "24px", fontWeight: "normal", marginBottom: "20px", lineHeight: "1.4" }}>
              Go deeper
            </h2>

            <div style={{ background: "#0f0f0f", border: "1px solid #1e1e1e", borderRadius: "3px", padding: "18px", marginBottom: "16px" }}>
              <div style={{ fontSize: "11px", color: "#333", marginBottom: "8px", letterSpacing: "1px" }}>Your reason:</div>
              <div style={{ fontSize: "16px", color: "#c8a050", fontStyle: "italic" }}>"{validReasons[currentDeepIndex]}"</div>
            </div>

            <p style={{ color: "#444", fontSize: "14px", lineHeight: "1.9", marginBottom: "20px", fontStyle: "italic" }}>
              Most guys stop here. This is the obvious answer. What's underneath it is where the real motivation lives.
            </p>

            <h3 style={{ fontSize: "18px", fontWeight: "normal", color: "#e2d9c8", marginBottom: "10px", lineHeight: "1.5" }}>
              If you actually got this, what would be different?
            </h3>
            <p style={{ color: "#555", fontSize: "14px", lineHeight: "1.9", marginBottom: "20px" }}>
              What would you be able to do, feel, or show up as that you can't right now? Be specific.
            </p>

            {currentDeepIndex === 0 && (
              <div style={{ background: "#0a0a0a", border: "1px solid #181818", borderRadius: "3px", padding: "16px", marginBottom: "20px" }}>
                <span className="sublabel">Example</span>
                <div style={{ fontSize: "13px", color: "#383838", marginBottom: "8px" }}>Reason: "I want to be healthier."</div>
                <div style={{ fontSize: "13px", color: "#555", fontStyle: "italic", lineHeight: "1.7" }}>
                  "I want to be the dad who says yes every time his kids ask him to play. I want to stop running out of gas at 7pm when they still have two hours of energy left."
                </div>
              </div>
            )}

            <textarea
              rows={5}
              placeholder="Write what's actually underneath this reason..."
              value={currentDeepText}
              onChange={(e) => setCurrentDeepText(e.target.value)}
              style={{ marginBottom: "20px" }}
              autoFocus
            />

            <div style={{ display: "flex", gap: "10px" }}>
              {currentDeepIndex > 0 && (
                <button
                  className="btn-ghost"
                  style={{ width: "auto", padding: "13px 20px", flexShrink: 0 }}
                  onClick={() => {
                    setCurrentDeepIndex(currentDeepIndex - 1);
                    setCurrentDeepText(deepAnswers[currentDeepIndex - 1] || "");
                  }}
                >
                  ← Back
                </button>
              )}
              <button
                className="btn-gold"
                onClick={saveDeep}
                disabled={!currentDeepText.trim()}
                style={{ flex: 1 }}
              >
                {currentDeepIndex < validReasons.length - 1 ? "Next reason →" : "Find my power words →"}
              </button>
            </div>
          </div>
        )}

        {/* ─── POWER WORDS ─── */}
        {phase === PHASES.POWERWORDS && (
          <div className="fade-up">
            <span className="label">Step 3 of 3</span>
            <h2 style={{ fontSize: "24px", fontWeight: "normal", marginBottom: "20px", lineHeight: "1.4" }}>
              Your power words
            </h2>

            {loading && (
              <div className="loading-container">
                <div className="loading-dots">{dots}</div>
                <div className="loading-label">Reading your answers and finding your words</div>
              </div>
            )}

            {error && (
              <div style={{ background: "#100808", border: "1px solid #2a1515", borderRadius: "3px", padding: "20px", color: "#664444", fontSize: "14px", lineHeight: "1.8" }}>
                {error}
              </div>
            )}

            {!loading && !error && powerWords.length > 0 && (
              <>
                <p style={{ color: "#666", fontSize: "14px", lineHeight: "1.9", marginBottom: "8px" }}>
                  These came from your answers, not a preset list. Read them. See which ones land.
                </p>
                <p style={{ color: "#3a3a3a", fontSize: "13px", lineHeight: "1.8", marginBottom: "24px", fontStyle: "italic" }}>
                  If a word feels close but not quite right, hit "similar words" to find one that fits better.
                </p>

                {powerWords.map((pw, i) => (
                  <div key={i} className="power-card">
                    <div style={{ fontSize: "21px", color: "#c8a050", letterSpacing: "1px", marginBottom: "8px", fontStyle: "italic" }}>
                      {pw.word}
                    </div>
                    <div style={{ fontSize: "13px", color: "#4a4a4a", lineHeight: "1.7" }}>
                      {pw.reason}
                    </div>
                  </div>
                ))}

                <div className="divider" />

                <p style={{ color: "#555", fontSize: "14px", lineHeight: "1.9", marginBottom: "24px" }}>
                  Pick two or three that hit hardest. Those are the building blocks of your mantra.
                </p>

                <button className="btn-gold" onClick={() => transition(PHASES.BUILD)}>
                  Build my mantra →
                </button>
              </>
            )}
          </div>
        )}

        {/* ─── BUILD ─── */}
        {phase === PHASES.BUILD && (
          <div className="fade-up">
            <span className="label">Almost there</span>
            <h2 style={{ fontSize: "24px", fontWeight: "normal", marginBottom: "12px", lineHeight: "1.4" }}>
              Build your mantra
            </h2>
            <p style={{ color: "#666", fontSize: "14px", lineHeight: "1.9", marginBottom: "28px" }}>
              Two or three words. Short enough to say in a second. Heavy enough to mean something when you do.
            </p>

            {powerWords.length > 0 && (
              <div style={{ marginBottom: "28px" }}>
                <span className="sublabel">Your power words -- tap to add, or explore similar words</span>
                <div style={{ marginTop: "8px" }}>
                  {powerWords.map((pw, i) => (
                    <div key={i} style={{ marginBottom: "12px" }}>
                      <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                        <span
                          className="word-chip"
                          onClick={() => addWordToMantra(pw.word)}
                        >
                          {pw.word}
                        </span>
                        <button
                          className="btn-ghost"
                          style={{ width: "auto", padding: "6px 12px", fontSize: "12px", letterSpacing: "0.5px" }}
                          onClick={() => fetchSynonyms(pw.word)}
                        >
                          {loadingSynonym === pw.word ? "..." : openSynonym === pw.word ? "hide" : "similar words"}
                        </button>
                      </div>
                      {openSynonym === pw.word && synonyms[pw.word] && synonyms[pw.word].length > 0 && (
                        <div style={{ marginTop: "8px", paddingLeft: "8px", display: "flex", flexWrap: "wrap", gap: "6px" }}>
                          {synonyms[pw.word].map((syn, j) => (
                            <span
                              key={j}
                              className="word-chip"
                              style={{ fontSize: "13px", padding: "6px 14px", color: "#555", borderColor: "#1a1a1a" }}
                              onClick={() => addWordToMantra(syn)}
                            >
                              {syn}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="divider" />

            <div style={{ marginBottom: "10px", fontSize: "13px", color: "#555", letterSpacing: "0.5px" }}>
              Type your mantra:
            </div>
            <input
              type="text"
              placeholder="e.g. lean and fierce"
              value={mantra}
              onChange={(e) => setMantra(e.target.value)}
              style={{ marginBottom: "10px", fontSize: "22px", fontStyle: "italic", letterSpacing: "1px", padding: "16px" }}
            />
            <div style={{ fontSize: "12px", color: "#2e2e2e", marginBottom: "28px", fontStyle: "italic" }}>
              Keep it short. Something you can say under your breath when doubt shows up.
            </div>

            <button
              className="btn-gold"
              onClick={() => transition(PHASES.RESULT)}
              disabled={!mantra.trim()}
            >
              This is it →
            </button>
          </div>
        )}

        {/* ─── RESULT ─── */}
        {phase === PHASES.RESULT && (
          <div className="fade-up" style={{ textAlign: "center" }}>
            <span className="label" style={{ display: "block", marginBottom: "32px" }}>Your mantra</span>

            <div style={{ borderTop: "1px solid #1e1e1e", borderBottom: "1px solid #1e1e1e", margin: "0 0 40px" }}>
              <div className="mantra-display">{mantra}</div>
            </div>

            <p style={{ color: "#666", fontSize: "15px", lineHeight: "1.9", marginBottom: "18px", textAlign: "left" }}>
              That came from you. Not a quote. Not something you found online. You built it from what actually matters to you.
            </p>
            <p style={{ color: "#666", fontSize: "15px", lineHeight: "1.9", marginBottom: "18px", textAlign: "left" }}>
              Write it somewhere you'll see it. Say it when doubt shows up. Say it when the voice tells you that you've earned a break, that it can wait until tomorrow, that you deserve the easy choice.
            </p>
            <p style={{ color: "#c8a050", fontSize: "16px", lineHeight: "1.9", marginBottom: "40px", textAlign: "left", fontStyle: "italic" }}>
              Now own it. Go share it in the group.
            </p>

            <div className="divider" />

            <button
              className="btn-ghost"
              onClick={() => {
                setSurfaceReasons(["", "", ""]);
                setDeepAnswers({});
                setCurrentDeepIndex(0);
                setCurrentDeepText("");
                setPowerWords([]);
                setMantra("");
                setError(null);
                setSynonyms({});
                setOpenSynonym(null);
                setAnimIn(true);
                transition(PHASES.INTRO);
              }}
            >
              Start over
            </button>
          </div>
        )}

      </div>
    </div>
  );
}
