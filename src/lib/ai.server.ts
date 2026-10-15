// Server-only: streams a Lovable AI Gateway Responses call and returns the final text.
type Input = { role: "user" | "assistant" | "system"; content: string | Record<string, unknown>[] }[];

export async function aiText(opts: { instructions: string; input: Input; schema?: { name: string; schema: Record<string, unknown> } }): Promise<string> {
  const key = process.env["LOVABLE_API_KEY"];
  if (!key) throw new Error("AI key missing");
  const body: Record<string, unknown> = {
    model: "openai/gpt-6-astra",
    instructions: opts.instructions,
    input: opts.input,
    stream: true,
    store: false,
    reasoning: { effort: "low" },
  };
  if (opts.schema) body["text"] = { format: { type: "json_schema", name: opts.schema.name, strict: true, schema: opts.schema.schema } };
  const res = await fetch("https://ai.gateway.lovable.dev/v1/responses", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Lovable-API-Key": key, Authorization: `Bearer ${key}`, "X-Lovable-AIG-SDK": "fetch" },
    body: JSON.stringify(body),
  });
  if (!res.ok || !res.body) {
    const t = await res.text().catch(() => "");
    if (res.status === 429) throw new Error("AI abhi busy hai, thodi der baad try karein");
    if (res.status === 402) throw new Error("AI credits khatam ho gaye hain");
    let msg = t;
    try { msg = JSON.parse(t)?.error?.message ?? JSON.parse(t)?.message ?? t; } catch { /* raw */ }
    throw new Error(`AI error (${res.status}): ${String(msg).slice(0, 200)}`);
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", out = "";
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (!line.startsWith("data:")) continue;
      const d = line.slice(5).trim();
      if (!d || d === "[DONE]") continue;
      try {
        const ev = JSON.parse(d);
        if (ev.type === "response.output_text.delta") out += ev.delta ?? "";
        else if (ev.type === "response.failed" || ev.type === "error") throw new Error(ev.response?.error?.message ?? ev.message ?? "AI failed");
      } catch (e) { if (e instanceof Error && !(e instanceof SyntaxError)) throw e; }
    }
  }
  if (!out.trim()) throw new Error("AI ne koi jawab nahi diya");
  return out;
}
