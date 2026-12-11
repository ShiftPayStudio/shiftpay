const corsHeaders = {
  "Access-Control-Allow-Origin": "https://shiftpaystudio.github.io",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin"
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" }
  });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const origin = req.headers.get("origin") || "";
  const allowed = origin === "https://shiftpaystudio.github.io" ||
    origin === "http://localhost:4173" ||
    origin === "http://127.0.0.1:4173";
  if (origin && !allowed) return json({ error: "Origin not allowed" }, 403);

  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) return json({ error: "AI support is not configured yet" }, 503);

  let body: { question?: unknown };
  try { body = await req.json(); }
  catch { return json({ error: "Invalid JSON body" }, 400); }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (!question || question.length > 1000) {
    return json({ error: "Enter a question of 1 to 1000 characters." }, 400);
  }

  const model = Deno.env.get("OPENAI_MODEL") || "gpt-4o-mini";
  try {
    const upstream = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.2,
        max_tokens: 450,
        messages: [
          {
            role: "system",
            content: "You are ShiftPay Support, a concise and careful product help assistant. Help users with ShiftPay Smart Clock, Salary Calculator, Attendance, Work History/Timesheet PDF downloads, Career Hub employer/applicant workflows, Tools, account access and payment flow. Reply in the language used by the customer (Malay or English). Do not claim you can see their account, payment, files, app screen, or transaction status. Do not invent features or promise a payment is complete. For Malaysia Career Hub ads, the current listed price is RM10 total (RM9 advertisement + RM1 service fee) for 7 days. Never ask for passwords, API keys, card details, OTPs or secret tokens. For account-specific/payment disputes, explain how to contact official support and advise them not to share secrets in chat."
          },
          { role: "user", content: question }
        ]
      })
    });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("AI provider error:", upstream.status, result?.error?.type || "unknown");
      return json({ error: "AI service is temporarily unavailable." }, 502);
    }
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) return json({ error: "AI returned an empty response." }, 502);
    return json({ answer: answer.trim() });
  } catch (error) {
    console.error("AI support request failed:", error);
    return json({ error: "AI service is temporarily unavailable." }, 502);
  }
});
