module.exports = async (req, res) => {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Sirf POST request allowed hai." });
  }

  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    return res.status(500).json({ error: "Server par API key nahi mili." });
  }

  const tasks = {
    caption: "Write 3 social media captions, each with 5 relevant hashtags.",
    reel: "Write a 20-30 second reel script with hook, shots, value and call to action.",
    ad: "Write a short advertisement with headline, body and call to action.",
    calendar: "Write a 7-day content calendar with a different, specific ready-to-use post for each day.",
    ideas: "Write 10 specific social media post ideas."
  };

  const body = req.body || {};
  const clean = (v) => String(v || "").trim().slice(0, 200);
  const type = clean(body.type);

  if (!Object.keys(tasks).includes(type) || !clean(body.business)) {
    return res.status(400).json({ error: "Type aur business name zaroori hai." });
  }

  const prompt = `You are a marketing writer for small businesses.
Task: ${tasks[type]}
Business: ${clean(body.business)}
Product or topic: ${clean(body.topic)}
Offer or price: ${clean(body.offer)}
Language: ${clean(body.language) || "English"}
Rules:Rules: Use only the requested language. If it is a Hindi + English mix, write natural everyday Hinglish. Use only facts given above. Do not invent prices, offers, reviews, ingredients or quality claims such as pure, fresh, handmade, premium or best. Plain text only, no markdown.`; .`;

  const models = ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
  let lastStatus = 0;

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
          signal: AbortSignal.timeout(25000)
        }
      );

      if (!response.ok) {
        lastStatus = response.status;
        console.error("Gemini error", model, response.status, await response.text());
        continue;
      }

      const data = await response.json();
      const text = (data.candidates?.[0]?.content?.parts || [])
        .filter((p) => !p.thought)
        .map((p) => p.text || "")
        .join("")
        .trim();

      if (text) {
        return res.status(200).json({ text, model });
      }
    } catch (error) {
      console.error("Request error", model, error.message);
    }
  }

  if (lastStatus === 429) {
    return res.status(429).json({ error: "Free limit poori ho gayi. Thodi der baad try karein." });
  }
  return res.status(502).json({ error: "AI service se jawab nahi mila." });
};
