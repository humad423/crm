// Telegram attendance bot: Telegram posts each update to an n8n Webhook node, which forwards it here.
// Text or voice → Gemini understands it → the bot shows the changes with confirm / cancel buttons →
// on confirm the changes are written through the bot_* database functions (anon key + BOT_SECRET,
// never the service_role key).

import { encodeBase64 } from "jsr:@std/encoding@1/base64";

const BOT_SECRET = Deno.env.get("BOT_SECRET") ?? "";
const TELEGRAM_BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const GEMINI_API_KEY = Deno.env.get("GEMINI_API_KEY") ?? "";
const GEMINI_MODEL = Deno.env.get("GEMINI_MODEL") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const TIME_ZONE = "Europe/Istanbul";

const DAY_NAMES = ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
const STATUS_TEXT: Record<string, string> = { work: "دوام", absent: "غياب", leave: "إجازة مدفوعة", sick: "تقرير مرضي" };

type Edit = {
  date: string;
  action: "set" | "clear";
  status?: "work" | "absent" | "leave" | "sick";
  clock_in?: string;
  clock_out?: string;
  break_minutes?: number;
  note?: string;
};
type DayRow = { date: string; status: string; clock_in: string | null; clock_out: string | null; break_minutes: number | null; note: string };
type Context = { telegram_chat_id: number | null; config: Record<string, unknown> | null; days: DayRow[] };

// ── Helpers ───────────────────────────────────────────────────────────────────

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function sha256Hex(text: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/** One-time code for linking the Telegram chat: /start <code>. */
const linkCode = async () => (await sha256Hex(`${BOT_SECRET}:link`)).slice(0, 12);
/** Token Telegram sends with every update (X-Telegram-Bot-Api-Secret-Token); n8n passes it on. */
const telegramToken = async () => (await sha256Hex(`${BOT_SECRET}:telegram`)).slice(0, 48);

function todayInTz(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function addDays(date: string, n: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dayOfWeek = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay();
const shortDate = (date: string) => `${Number(date.slice(8, 10))}/${Number(date.slice(5, 7))}`;

async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_secret: BOT_SECRET, ...args }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${fn}: ${res.status} ${text.slice(0, 200)}`);
  return (text ? JSON.parse(text) : null) as T;
}

async function telegram(method: string, body: Record<string, unknown>) {
  const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!data.ok) throw new Error(`telegram ${method}: ${data.description}`);
  return data.result;
}
const send = (chatId: number, text: string, extra: Record<string, unknown> = {}) =>
  telegram("sendMessage", { chat_id: chatId, text, ...extra });

// ── Gemini ────────────────────────────────────────────────────────────────────

let chosenModel = "";

/** The newest stable "gemini-X-flash" model this key can use, unless GEMINI_MODEL pins one. */
async function geminiModel(): Promise<string> {
  if (GEMINI_MODEL) return GEMINI_MODEL;
  if (chosenModel) return chosenModel;
  const res = await fetch("https://generativelanguage.googleapis.com/v1beta/models?pageSize=200", {
    headers: { "x-goog-api-key": GEMINI_API_KEY },
  });
  if (!res.ok) throw new Error(`gemini models: ${res.status} ${(await res.text()).slice(0, 200)}`);
  const { models = [] } = await res.json();
  const usable = (models as { name: string; supportedGenerationMethods?: string[] }[])
    .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
    .map((m) => m.name.replace(/^models\//, ""));
  const version = (n: string) => Number(n.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
  const stableFlash = usable.filter((n) => /^gemini-\d+(\.\d+)?-flash$/.test(n)).sort((a, b) => version(b) - version(a));
  const anyFlash = usable
    .filter((n) => n.includes("flash") && !/(lite|image|tts|live|audio|embedding|thinking|exp)/.test(n))
    .sort((a, b) => version(b) - version(a));
  chosenModel = stableFlash[0] ?? anyFlash[0] ?? "";
  if (!chosenModel) throw new Error("no Gemini flash model available for this key");
  return chosenModel;
}

const EDIT_SCHEMA = {
  type: "OBJECT",
  properties: {
    transcript: { type: "STRING", description: "What the user said (for voice messages), word for word." },
    reply: { type: "STRING", description: "Short Levantine Arabic reply when there is nothing to change or something is unclear." },
    edits: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          date: { type: "STRING", description: "YYYY-MM-DD" },
          action: { type: "STRING", enum: ["set", "clear"] },
          status: { type: "STRING", enum: ["work", "absent", "leave", "sick"] },
          clock_in: { type: "STRING", description: "HH:MM, 24-hour" },
          clock_out: { type: "STRING", description: "HH:MM, 24-hour" },
          break_minutes: { type: "INTEGER" },
          note: { type: "STRING" },
        },
        required: ["date", "action"],
      },
    },
  },
  required: ["edits"],
};

function scheduleText(config: Record<string, unknown> | null, today: string): string {
  const templates = (config?.templates as { effectiveFrom: string; days: { scheduled: boolean; start: string; end: string }[] }[]) ?? [];
  const active = templates.filter((t) => t.effectiveFrom <= today).pop() ?? templates[0];
  if (!active) return "Monday–Friday 07:30–18:00; Saturday and Sunday are optional days off.";
  return active.days
    .map((d, i) => `${DAY_NAMES[i]}: ${d.scheduled ? `work ${d.start}–${d.end}` : `optional (normally off, usual hours ${d.start}–${d.end})`}`)
    .join("\n");
}

function calendarText(ctx: Context, today: string): string {
  const byDate = new Map(ctx.days.map((d) => [d.date, d]));
  const lines: string[] = [];
  for (let i = -14; i <= 7; i++) {
    const date = addDays(today, i);
    const r = byDate.get(date);
    const saved = r
      ? `saved: ${r.status}${r.clock_in ? ` in ${r.clock_in}` : ""}${r.clock_out ? ` out ${r.clock_out}` : ""}${r.break_minutes != null ? ` break ${r.break_minutes}min` : ""}${r.note ? ` note "${r.note}"` : ""}`
      : "nothing saved (counts as a normal day if it is a work day)";
    lines.push(`${date} ${DAY_NAMES[dayOfWeek(date)]}${date === today ? " (TODAY)" : ""}: ${saved}`);
  }
  return lines.join("\n");
}

const SYSTEM_PROMPT = `You turn a factory worker's Telegram messages (Levantine/Syrian Arabic, sometimes Turkish or English, text or voice) into changes to their attendance records.

Each day can have one record: status (work | absent | leave = paid leave | sick = sick report), clock_in and clock_out (HH:MM, 24-hour), break_minutes (total break minutes for the day, only when the user states it; when it is not given the app deducts the scheduled breaks automatically) and a short note.
Evening/overtime work is simply a later clock_out (e.g. left at 21:30). A clock_out earlier than clock_in means the next morning.
A day with no record counts as a normal day on the schedule, so only record what differs.

Rules:
- Resolve relative dates (اليوم، مبارح، أول مبارح، الجمعة الماضية، السبت الجاي …) using the calendar below. Weeks run Monday to Sunday.
- Convert spoken times to 24-hour: "تسعة ونص بالليل" = 21:30, "سبعة ونص الصبح" = 07:30, "الضهر" ≈ 12:00. Afternoon/evening times after a morning start are PM.
- Only include the fields the user actually mentioned; omit the rest so saved values are kept. Example: "مبارح طلعت ع تسعة ونص" → {date: yesterday, action: "set", clock_out: "21:30"}.
- "ما رحت / غبت" → status absent. "إجازة" → leave. "تقرير / مريض" → sick. "داومت" with times → status work.
- "رجّعه عادي / امسح التعديل / شيل" → action "clear" (removes the record so the day follows the schedule).
- "ما استرحت" → break_minutes 0.
- One message may change several days; return one edit per day.
- If the message is not about attendance, or something essential is unclear (which day? which time?), return no edits and ask a short question in Levantine Arabic in "reply".
- For voice messages, put what you heard in "transcript".`;

async function understand(ctx: Context, today: string, input: { text?: string; audio?: { data: string; mimeType: string } }) {
  const model = await geminiModel();
  const parts: Record<string, unknown>[] = [
    { text: `Work schedule:\n${scheduleText(ctx.config, today)}\n\nCalendar (today is ${today}, ${DAY_NAMES[dayOfWeek(today)]}):\n${calendarText(ctx, today)}` },
  ];
  if (input.audio) parts.push({ inline_data: { mime_type: input.audio.mimeType, data: input.audio.data } }, { text: "The user's voice message is attached." });
  if (input.text) parts.push({ text: `User message: ${input.text}` });

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: "POST",
    headers: { "x-goog-api-key": GEMINI_API_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
      contents: [{ role: "user", parts }],
      generationConfig: { responseMimeType: "application/json", responseSchema: EDIT_SCHEMA, temperature: 0 },
    }),
  });
  if (!res.ok) throw new Error(`gemini ${model}: ${res.status} ${(await res.text()).slice(0, 300)}`);
  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("") ?? "";
  const parsed = JSON.parse(text || "{}") as { transcript?: string; reply?: string; edits?: Edit[] };
  return { transcript: parsed.transcript?.trim() ?? "", reply: parsed.reply?.trim() ?? "", edits: parsed.edits ?? [] };
}

// ── Validation and wording ──────────────────────────────────────────────────

const TIME_RE = /^([01]?\d|2[0-3]):[0-5]\d$/;
const pad = (t: string) => (t.length === 4 ? `0${t}` : t);

/** Keep only well-formed edits within two months of today; drop fields that are not valid. */
function cleanEdits(edits: Edit[], today: string): Edit[] {
  const min = addDays(today, -62);
  const max = addDays(today, 31);
  const out = new Map<string, Edit>();
  for (const e of edits) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date ?? "") || e.date < min || e.date > max) continue;
    if (e.action === "clear") {
      out.set(e.date, { date: e.date, action: "clear" });
      continue;
    }
    const c: Edit = { date: e.date, action: "set" };
    if (e.status && STATUS_TEXT[e.status]) c.status = e.status;
    if (e.clock_in && TIME_RE.test(e.clock_in)) c.clock_in = pad(e.clock_in);
    if (e.clock_out && TIME_RE.test(e.clock_out)) c.clock_out = pad(e.clock_out);
    if (Number.isInteger(e.break_minutes) && e.break_minutes! >= 0 && e.break_minutes! <= 600) c.break_minutes = e.break_minutes;
    if (e.note?.trim()) c.note = e.note.trim().slice(0, 300);
    if (c.status === "work" && !c.clock_in && !c.clock_out && c.break_minutes === undefined && !c.note) continue;
    if (Object.keys(c).length > 2) out.set(e.date, c);
  }
  return [...out.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function describe(e: Edit, saved?: DayRow): string {
  const head = `• ${DAY_NAMES[dayOfWeek(e.date)]} ${shortDate(e.date)}: `;
  if (e.action === "clear") return `${head}يرجع يوم عادي (بينمسح المسجّل)`;
  const status = e.status ?? (saved?.status as Edit["status"]) ?? "work";
  if (status !== "work") return `${head}${STATUS_TEXT[status]}${e.note ? ` · ${e.note}` : ""}`;
  const clockIn = e.clock_in ?? saved?.clock_in ?? null;
  const clockOut = e.clock_out ?? saved?.clock_out ?? null;
  const parts = [`دوام ${clockIn ?? "حسب الجدول"} – ${clockOut ?? "حسب الجدول"}`];
  const brk = e.break_minutes !== undefined ? e.break_minutes : saved?.break_minutes;
  if (brk != null) parts.push(brk === 0 ? "بلا استراحة" : `استراحة ${brk} د`);
  const note = e.note ?? saved?.note;
  if (note) parts.push(note);
  return head + parts.join(" · ");
}

const HELP = `أهلاً 👋 ابعتلي كتابة أو صوت عن دوامك، مثلاً:
• "اليوم طلعت ع تسعة ونص بالليل"
• "مبارح دخلت تمانة وطلعت ستة، استرحت ساعة"
• "الخميس ما رحت"
• "السبت داومت من تمانة لأربعة"
• "رجّع يوم الإثنين عادي"
وأنا بعرضلك التعديل، وما بيتسجّل إلا لما تكبس ✅.`;

// ── Handlers ──────────────────────────────────────────────────────────────────

async function handleMessage(msg: Record<string, any>) {
  const chatId = Number(msg.chat?.id);
  const text: string = (msg.text ?? msg.caption ?? "").trim();
  const today = todayInTz();
  const ctx = await rpc<Context>("bot_context", { p_from: addDays(today, -62), p_to: addDays(today, 31) });

  // Not linked yet: only "/start <code>" from the owner links the chat.
  if (ctx.telegram_chat_id == null) {
    if (text === `/start ${await linkCode()}`) {
      await rpc<boolean>("bot_claim_chat", { p_chat_id: chatId });
      await send(chatId, `✅ انربط البوت بحسابك.\n\n${HELP}`);
    } else {
      await send(chatId, "هالبوت خاص.");
    }
    return;
  }
  if (Number(ctx.telegram_chat_id) !== chatId) return; // someone else: ignore quietly

  if (text === "/start" || text.startsWith("/start ") || text === "/help") {
    await send(chatId, HELP);
    return;
  }

  let input: { text?: string; audio?: { data: string; mimeType: string } } = {};
  const voice = msg.voice ?? msg.audio;
  if (voice?.file_id) {
    if ((voice.file_size ?? 0) > 15 * 1024 * 1024) {
      await send(chatId, "الرسالة الصوتية كتير طويلة، ابعتها أقصر.");
      return;
    }
    const file = await telegram("getFile", { file_id: voice.file_id });
    const audioRes = await fetch(`https://api.telegram.org/file/bot${TELEGRAM_BOT_TOKEN}/${file.file_path}`);
    if (!audioRes.ok) throw new Error(`download voice: ${audioRes.status}`);
    const mimeType = msg.voice ? "audio/ogg" : voice.mime_type || "audio/mpeg";
    input = { audio: { data: encodeBase64(new Uint8Array(await audioRes.arrayBuffer())), mimeType }, text: text || undefined };
  } else if (text) {
    input = { text };
  } else {
    await send(chatId, "ابعتلي كتابة أو رسالة صوتية عن دوامك.");
    return;
  }

  await telegram("sendChatAction", { chat_id: chatId, action: "typing" }).catch(() => {});
  const result = await understand(ctx, today, input);
  const edits = cleanEdits(result.edits, today);
  const heard = result.transcript && input.audio ? `🎙️ "${result.transcript}"\n\n` : "";

  if (edits.length === 0) {
    await send(chatId, `${heard}${result.reply || "ما فهمت شو بدك عدّل. احكيلي اليوم والساعة، مثلاً: مبارح طلعت ع تسعة ونص."}`);
    return;
  }

  const saved = new Map(ctx.days.map((d) => [d.date, d]));
  const id = await rpc<string>("bot_stage", { p_edits: edits });
  const lines = edits.map((e) => describe(e, saved.get(e.date))).join("\n");
  await send(chatId, `${heard}رح سجّل:\n${lines}\n\nمظبوط؟`, {
    reply_markup: {
      inline_keyboard: [[
        { text: "✅ تأكيد", callback_data: `ok:${id}` },
        { text: "❌ إلغاء", callback_data: `no:${id}` },
      ]],
    },
  });
}

async function handleCallback(cb: Record<string, any>) {
  const chatId = Number(cb.message?.chat?.id);
  const messageId = cb.message?.message_id;
  const today = todayInTz();
  const ctx = await rpc<Context>("bot_context", { p_from: today, p_to: today });
  if (ctx.telegram_chat_id == null || Number(ctx.telegram_chat_id) !== chatId) {
    await telegram("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  const [action, id] = String(cb.data ?? "").split(":");
  const original: string = cb.message?.text ?? "";
  const body = original.replace(/\n\nمظبوط؟$/, "");

  if (action === "ok") {
    const res = await rpc<{ ok: boolean }>("bot_confirm", { p_id: id });
    await telegram("answerCallbackQuery", { callback_query_id: cb.id, text: res.ok ? "انحفظ ✅" : "انتهت صلاحيته" });
    await telegram("editMessageText", {
      chat_id: chatId,
      message_id: messageId,
      text: res.ok ? `${body.replace(/^رح سجّل:/m, "سجّلت:")}\n\n✅ انحفظ` : `${body}\n\n⌛ انتهت صلاحية هالطلب، ابعته من جديد.`,
    });
  } else if (action === "no") {
    await rpc<boolean>("bot_cancel", { p_id: id });
    await telegram("answerCallbackQuery", { callback_query_id: cb.id, text: "انلغى" });
    await telegram("editMessageText", { chat_id: chatId, message_id: messageId, text: `${body}\n\n❌ انلغى، ما تسجّل شي.` });
  } else {
    await telegram("answerCallbackQuery", { callback_query_id: cb.id });
  }
}

// ── Setup ─────────────────────────────────────────────────────────────────────

/** Point the Telegram bot at the n8n webhook. Done from here because n8n may not reach Telegram. */
async function setupWebhook(url: string) {
  if (!/^https:\/\//.test(url)) throw new Error("webhook url must start with https://");
  await telegram("setWebhook", {
    url,
    secret_token: await telegramToken(),
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  const me = await telegram("getMe", {});
  const info = await telegram("getWebhookInfo", {});
  return {
    bot_username: me.username,
    link: `https://t.me/${me.username}?start=${await linkCode()}`,
    webhook: { url: info.url, pending_update_count: info.pending_update_count, last_error_message: info.last_error_message ?? null },
  };
}

// ── Entry ─────────────────────────────────────────────────────────────────────

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ ok: false }, 405);
  if (!BOT_SECRET || req.headers.get("x-bot-secret") !== BOT_SECRET) return json({ ok: false, error: "unauthorized" }, 401);
  const missing = ["TELEGRAM_BOT_TOKEN", "GEMINI_API_KEY"].filter((k) => !Deno.env.get(k));
  if (missing.length) return json({ ok: false, error: `missing secrets: ${missing.join(", ")}` }, 500);

  const raw = await req.json().catch(() => ({}));
  if (typeof raw.setup_webhook === "string") {
    try {
      return json({ ok: true, ...(await setupWebhook(raw.setup_webhook)) });
    } catch (err) {
      return json({ ok: false, error: String((err as Error).message) }, 200);
    }
  }

  // Updates must carry the token Telegram was given in setWebhook (forwarded by n8n).
  if (req.headers.get("x-telegram-secret") !== (await telegramToken())) return json({ ok: false, error: "not from telegram" }, 401);
  // n8n forwards the update itself; accept {update: …} or {body: …} wrappers too.
  const update = raw.update ?? raw.body ?? raw;
  const chatId = Number(update.message?.chat?.id ?? update.callback_query?.message?.chat?.id);

  try {
    if (update.callback_query) await handleCallback(update.callback_query);
    else if (update.message) await handleMessage(update.message);
    return json({ ok: true });
  } catch (err) {
    console.error(err);
    // Tell the owner what went wrong (only an already-linked chat gets past bot_context checks above).
    try {
      const ctx = await rpc<Context>("bot_context", { p_from: todayInTz(), p_to: todayInTz() });
      if (chatId && Number(ctx.telegram_chat_id) === chatId) await send(chatId, `⚠️ صار خطأ: ${String((err as Error).message).slice(0, 300)}`);
    } catch { /* ignore */ }
    return json({ ok: false, error: String((err as Error).message) }, 200);
  }
});
