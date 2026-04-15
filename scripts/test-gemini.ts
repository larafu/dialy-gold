import "dotenv/config";
import OpenAI from "openai";

async function main() {
  const client = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY,
    baseURL: process.env.OPENAI_BASE_URL,
    timeout: 15000,
  });

  const model = process.env.LLM_MODEL || "deepseek-chat";
  console.log("Base URL:", process.env.OPENAI_BASE_URL);
  console.log("Model:", model);

  const res = await client.chat.completions.create({
    model,
    max_tokens: 50,
    messages: [{ role: "user", content: "回复两个字：成功" }],
  });

  console.log("Response:", res.choices[0]?.message?.content);
  console.log("✅ DeepSeek 连接成功！");
}

main().catch((err) => {
  console.error("❌ 连接失败:", err.message || err);
  process.exit(1);
});
