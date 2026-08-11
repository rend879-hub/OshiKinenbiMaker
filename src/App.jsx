import React, { useState, useMemo, useEffect } from "react";

/* ───────────────────────────────────────────
   推し記念日メーカー β版
   生誕祭・周年企画の告知文、参加方法、Googleフォーム質問例、企画ページをまとめて作れるセルフキット
─────────────────────────────────────────── */

const STORAGE_KEY = "oshi-kinenbi-maker-v1";

const OSHI_COLORS = [
  { name: "レッド", hex: "#E8384D" },
  { name: "ピンク", hex: "#FF6FA5" },
  { name: "オレンジ", hex: "#FF8A3C" },
  { name: "イエロー", hex: "#EDB012" },
  { name: "グリーン", hex: "#2FB56F" },
  { name: "水色", hex: "#38B6DE" },
  { name: "ブルー", hex: "#3D6BEB" },
  { name: "パープル", hex: "#9B5DE5" },
  { name: "ラベンダー", hex: "#B48CE0" },
];

const KINENBI_TYPES = [
  { id: "birthday", label: "誕生日（生誕祭）" },
  { id: "debut", label: "デビュー周年" },
  { id: "katsudo", label: "活動◯周年" },
  { id: "kessei", label: "結成記念日" },
  { id: "other", label: "その他の記念日" },
];

const KIKAKU_TYPES = [
  { id: "hashtag", label: "ハッシュタグ企画" },
  { id: "fanart", label: "イラスト・ファンアート募集" },
  { id: "message", label: "お祝いメッセージ募集" },
  { id: "nepuri", label: "ネップリ配布" },
  { id: "ad", label: "応援広告（センイル広告）" },
  { id: "countdown", label: "カウントダウン投稿" },
];

const DEFAULT_FORM = {
  name: "",
  group: "",
  type: "birthday",
  nen: "",
  eventDate: "",
  deadline: "",
  kikaku: ["hashtag", "message"],
  boshu: "お祝いメッセージ・ファンアート",
  hashtag: "",
  organizer: "",
  contact: "",
  hasNotes: true,
  hasNepuri: false,
  hasAd: false,
  formUrl: "",
  detailUrl: "",
  contactUrl: "",
  supportUrl: "",
};

/* 料金プラン（仮UI・実決済なし） */
const PLANS = [
  {
    id: "free",
    name: "Free",
    price: "¥0",
    note: "まずはお試し",
    features: ["企画タイトル生成", "告知文・参加方法", "企画ページ（LP）プレビュー", "推しカラーテーマ"],
    cta: "いま使えます",
    active: true,
  },
  {
    id: "pro",
    name: "Pro",
    price: "¥500",
    note: "買い切り（価格は仮）",
    features: ["Googleフォーム質問例", "注意事項テンプレ", "カウントダウン投稿 4本", "ネップリ案内文", "収支報告テンプレ"],
    cta: "近日公開",
    active: false,
  },
  {
    id: "complete",
    name: "Complete",
    price: "¥1,200",
    note: "買い切り（価格は仮）",
    features: ["Proの全機能", "企画ページのHTML書き出し", "募集フォーム・詳細ページへのCTAボタン", "告知カード画像テンプレ（予定）", "応援広告向け文面セット"],
    cta: "近日公開",
    active: false,
  },
];

/* タブ → プラン対応（ベータ版では全機能開放） */
const TAB_PLAN = {
  title: "FREE", kokuchi: "FREE", gaiyo: "FREE", sanka: "FREE", lp: "FREE",
  notes: "PRO", msg: "PRO", gform: "PRO", cd: "PRO", nepuri: "PRO", shushi: "PRO",
};

/* 免責・ガイドライン注意文（各所で共通利用） */
const GUIDELINE_TEXT =
  "応援広告の掲出、ネットプリントの配布、公式画像・ロゴ・映像の使用可否は、ご本人の所属事務所・運営が定める応援ガイドライン、および各プラットフォーム（X・印刷サービス・広告媒体など）の利用規約によって異なります。企画の公開・掲出前に、必ず最新の公式ガイドラインと各規約をご確認ください。";

/* ───── ユーティリティ ───── */
function hexToRgb(hex) {
  const m = hex.replace("#", "");
  return [parseInt(m.slice(0, 2), 16), parseInt(m.slice(2, 4), 16), parseInt(m.slice(4, 6), 16)];
}
function tint(hex, ratio) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => Math.round(c + (255 - c) * ratio);
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function shade(hex, ratio) {
  const [r, g, b] = hexToRgb(hex);
  const f = (c) => Math.round(c * (1 - ratio));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
function fmtDate(iso) {
  if (!iso) return "（開催日未定）";
  const d = new Date(iso + "T00:00:00");
  const w = ["日", "月", "火", "水", "木", "金", "土"][d.getDay()];
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日(${w})`;
}
function fmtShort(iso) {
  if (!iso) return "--/--";
  const d = new Date(iso + "T00:00:00");
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
function daysUntil(iso) {
  if (!iso) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(iso + "T00:00:00");
  return Math.round((target - today) / 86400000);
}

/* HTMLエスケープ（書き出しHTMLの安全確保） */
function esc(s) {
  return String(s == null ? "" : s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
/* ファイル名に使えない記号を除去 */
function sanitizeFilename(s) {
  const cleaned = String(s || "")
    .replace(/[\\/:*?"<>|#%&{}$!'@+`=~^;,\[\]()]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
  return cleaned || "kikaku";
}
/* URLの簡易チェック（http/https 始まりを推奨、自動補正はしない） */
function urlNeedsWarn(v) {
  const s = String(v || "").trim();
  return s !== "" && !/^https?:\/\//i.test(s);
}

/* localStorage 安全ラッパー
   ※ 一部の埋め込み環境（Claude.aiプレビュー等）ではストレージが
   使えないため、失敗時は静かにスキップします。デプロイ先では動作します。 */
function safeLoad() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    return null;
  }
}
function safeSave(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch (e) {
    return false;
  }
}
function safeClear() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (e) {}
}

/* ───── 単体HTML書き出し（React非依存・静的） ───── */
function buildStandaloneHtml({ gen, form, oshi }) {
  const deep = shade(oshi, 0.35);
  const soft = tint(oshi, 0.88);
  const softer = tint(oshi, 0.94);
  const mid = tint(oshi, 0.55);
  const groupNote = form.group.trim() ? `（${form.group.trim()}）` : "";

  const kikakuChips = gen.kikakuLabels.map((l) => `<span class="chip">${esc(l)}</span>`).join("");
  const notesLis = gen.notesList.map((n) => `<li>${esc(n)}</li>`).join("");
  const faqHtml = gen.faq
    .map((f) => `<div class="qa"><div class="q">Q. ${esc(f.q)}</div><div class="a">A. ${esc(f.a)}</div></div>`)
    .join("");

  const countdownHtml = form.eventDate
    ? `<div class="cd-badge" id="cd" data-date="${esc(form.eventDate)}"></div>`
    : "";

  /* CTAボタン（URLが空欄のものは出力しない） */
  const ctas = [];
  if (gen.urls.form) ctas.push(`<a class="cta primary" href="${esc(gen.urls.form)}" target="_blank" rel="noopener noreferrer">📮 募集フォームへ</a>`);
  if (gen.urls.detail) ctas.push(`<a class="cta" href="${esc(gen.urls.detail)}" target="_blank" rel="noopener noreferrer">🔗 企画詳細を見る</a>`);
  if (gen.tag) ctas.push(`<a class="cta" href="${esc(gen.tweetUrl)}" target="_blank" rel="noopener noreferrer">🐦 このタグで投稿する</a>`);
  if (gen.urls.contact) ctas.push(`<a class="cta" href="${esc(gen.urls.contact)}" target="_blank" rel="noopener noreferrer">👤 主催者に連絡する</a>`);
  if (gen.hasAd && gen.urls.support) ctas.push(`<a class="cta" href="${esc(gen.urls.support)}" target="_blank" rel="noopener noreferrer">📣 応援広告の支援ページへ</a>`);
  const ctaHtml = ctas.length ? `<div class="cta-area">${ctas.join("\n      ")}</div>` : "";

  return `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(gen.kinenbi)} 応援企画</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Maru+Gothic:wght@400;500;700;900&display=swap');
:root{
  --oshi:${oshi}; --deep:${deep}; --soft:${soft}; --softer:${softer}; --mid:${mid};
}
*{box-sizing:border-box;}
body{
  margin:0; padding:16px 12px 48px;
  font-family:'Zen Maru Gothic','Hiragino Maru Gothic ProN',sans-serif;
  color:#3A3340; line-height:1.9;
  background:linear-gradient(180deg,var(--softer) 0%,#FFFDF8 40%);
  -webkit-font-smoothing:antialiased;
}
.page{max-width:560px;margin:0 auto;border-radius:24px;overflow:hidden;border:3px solid var(--oshi);background:#fff;box-shadow:0 8px 0 var(--soft);}
.hero{background:linear-gradient(160deg,var(--oshi),var(--deep));color:#fff;padding:40px 20px 32px;text-align:center;position:relative;overflow:hidden;}
.hero::before{content:"";position:absolute;inset:0;opacity:.15;background-image:radial-gradient(circle,#fff 2px,transparent 2.5px);background-size:26px 26px;}
.hero>*{position:relative;}
.eyebrow{font-size:12px;letter-spacing:4px;font-weight:700;opacity:.9;}
h1{font-family:'Dela Gothic One','Zen Maru Gothic',sans-serif;font-weight:400;font-size:26px;line-height:1.35;margin:10px 0 6px;}
.date{font-size:14px;font-weight:700;}
.cd-badge{display:inline-block;margin-top:14px;background:rgba(255,255,255,.92);color:var(--deep);border-radius:999px;padding:8px 20px;font-weight:900;font-size:14px;}
.cd-badge:empty{display:none;}
.cd-num{font-family:'Dela Gothic One',sans-serif;font-size:22px;}
.tag-hero{margin-top:12px;font-size:13px;font-weight:700;letter-spacing:1px;}
main{padding:24px 18px 18px;}
section{margin-bottom:22px;}
.sec-h{display:flex;align-items:center;gap:8px;margin-bottom:8px;}
.sec-h .t{font-size:14px;font-weight:900;color:var(--deep);letter-spacing:1px;}
.sec-h .line{flex:1;height:2px;background:var(--soft);border-radius:2px;}
.body{font-size:13.5px;}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;}
.chip{font-size:11.5px;font-weight:700;background:var(--softer);color:var(--deep);border-radius:999px;padding:5px 11px;border:1px solid var(--mid);}
.deadline{font-weight:900;color:var(--oshi);}
ol,ul{margin:0;padding-left:20px;}
.notes ul{font-size:12.5px;color:#5C5563;padding-left:18px;}
.notes li{margin-bottom:4px;}
.tag-pill{display:inline-block;background:var(--softer);border:2px solid var(--mid);border-radius:999px;padding:8px 16px;font-weight:900;color:var(--deep);}
.cta-area{display:flex;flex-direction:column;gap:10px;margin:4px 0 22px;}
.cta{display:block;text-align:center;padding:15px 0;border-radius:999px;text-decoration:none;font-weight:900;font-size:14.5px;letter-spacing:1px;background:#fff;color:var(--deep);border:2px solid var(--oshi);}
.cta.primary{background:var(--oshi);color:#fff;box-shadow:0 3px 0 var(--deep);}
.cta:active{transform:scale(.98);}
.qa{margin-bottom:10px;}
.q{font-weight:900;font-size:13px;color:var(--deep);}
.a{font-size:12.5px;color:#5C5563;}
.org-name{font-weight:900;}
.org-contact{font-size:12.5px;color:#5C5563;}
.disclaimer{background:var(--softer);border-radius:14px;padding:14px 16px;font-size:11.5px;line-height:1.8;color:#6B6472;}
.disclaimer b{display:block;margin-bottom:4px;}
.disclaimer ul{padding-left:16px;margin-top:4px;}
footer{max-width:560px;margin:20px auto 0;text-align:center;font-size:10.5px;color:#9A93A2;line-height:1.9;}
@media (min-width:600px){h1{font-size:32px;}}
</style>
</head>
<body>
<div class="page">
  <div class="hero">
    <div class="eyebrow">FAN PROJECT</div>
    <h1>${esc(gen.kinenbi)}</h1>
    <div class="date">${esc(gen.dateStr)}</div>
    ${countdownHtml}
    <div class="tag-hero">${esc(gen.tag)}</div>
  </div>
  <main>
    <section>
      <div class="sec-h"><span>🎂</span><span class="t">企画概要</span><span class="line"></span></div>
      <div class="body">${esc(gen.dateStr)}の${esc(gen.name)}さん${esc(groupNote)}の${esc(gen.kinenbiShort)}を、ファンみんなでお祝いする非公式企画です。
        ${gen.kikakuLabels.length ? `<div class="chips">${kikakuChips}</div>` : ""}
      </div>
    </section>
    <section>
      <div class="sec-h"><span>📮</span><span class="t">募集内容</span><span class="line"></span></div>
      <div class="body">${esc(form.boshu || "お祝いメッセージ")}</div>
    </section>
    <section>
      <div class="sec-h"><span>⏰</span><span class="t">募集締切</span><span class="line"></span></div>
      <div class="body"><span class="deadline">${esc(gen.deadStr)}</span>${form.eventDate ? `　→　企画当日：${esc(gen.dateStr)}` : ""}</div>
    </section>
    <section>
      <div class="sec-h"><span>🙌</span><span class="t">参加方法</span><span class="line"></span></div>
      <div class="body"><ol>
        <li>${esc(form.boshu || "お祝いメッセージ")}を用意する</li>
        <li>「${esc(gen.tag)}」を付けて投稿、または募集フォームから送信する</li>
        <li>当日はみんなで一緒にお祝いする🎉</li>
      </ol></div>
    </section>
    <section>
      <div class="sec-h"><span>🏷️</span><span class="t">ハッシュタグ</span><span class="line"></span></div>
      <div class="body"><span class="tag-pill">${esc(gen.tag)}</span></div>
    </section>
    ${ctaHtml}
    ${form.hasNotes ? `<section class="notes">
      <div class="sec-h"><span>📋</span><span class="t">注意事項</span><span class="line"></span></div>
      <div class="body"><ul>${notesLis}</ul></div>
    </section>` : ""}
    <section>
      <div class="sec-h"><span>❓</span><span class="t">よくある質問</span><span class="line"></span></div>
      <div class="body">${faqHtml}</div>
    </section>
    <section>
      <div class="sec-h"><span>👤</span><span class="t">主催者情報</span><span class="line"></span></div>
      <div class="body">
        <div class="org-name">${esc(gen.org)}</div>
        ${gen.contact ? `<div class="org-contact">連絡先：${esc(gen.contact)}（DMにてお問い合わせください）</div>` : ""}
      </div>
    </section>
    <div class="disclaimer">
      <b>免責事項</b>
      <ul>
        <li>本企画はファン有志による非公式企画であり、ご本人・所属事務所・運営とは一切関係ありません。</li>
        <li>公式画像・ロゴ・映像の無断使用は権利侵害となるおそれがあります。掲載物は自作・許諾済みのものに限ります。</li>
        <li>応援広告・ネットプリント・SNS投稿などの実施にあたっては、所属事務所・運営の応援ガイドライン、広告媒体・印刷サービス・各SNSの利用規約を必ず事前にご確認ください。</li>
        <li>本ページは「推し記念日メーカー」で作成されたものであり、本ツールは各種ガイドライン・規約への適合を保証しません。最終的な確認と責任は企画主催者にあります。</li>
        <li>企画内容は予告なく変更・中止となる場合があります。</li>
      </ul>
    </div>
  </main>
</div>
<footer>Generated with 推し記念日メーカー</footer>
<script>
(function(){
  var el = document.getElementById('cd');
  if (!el) return;
  var iso = el.getAttribute('data-date');
  if (!iso) return;
  var target = new Date(iso + 'T00:00:00');
  var now = new Date(); now.setHours(0,0,0,0);
  var d = Math.round((target - now) / 86400000);
  if (isNaN(d)) return;
  if (d > 0) { el.innerHTML = 'あと <span class="cd-num">' + d + '</span> 日'; }
  else if (d === 0) { el.textContent = '🎉 本日開催！'; }
  else { el.textContent = '開催済み・ご参加ありがとうございました🎉'; }
})();
</script>
</body>
</html>`;
}

export default function App() {
  const saved = useMemo(() => safeLoad(), []);
  const [form, setForm] = useState(() => (saved?.form ? { ...DEFAULT_FORM, ...saved.form } : DEFAULT_FORM));
  const [colorIdx, setColorIdx] = useState(() => (Number.isInteger(saved?.colorIdx) ? saved.colorIdx : 1));
  const [view, setView] = useState("form"); // form | output | plans
  const [tab, setTab] = useState("title");
  const [copied, setCopied] = useState(null);
  const [saveState, setSaveState] = useState(null); // "saved" | null
  const [resetArmed, setResetArmed] = useState(false);
  const [exportState, setExportState] = useState(null); // "ok" | "err" | null

  const oshi = OSHI_COLORS[colorIdx]?.hex || OSHI_COLORS[1].hex;
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const toggleKikaku = (id) =>
    setForm((f) => ({
      ...f,
      kikaku: f.kikaku.includes(id) ? f.kikaku.filter((x) => x !== id) : [...f.kikaku, id],
    }));

  /* 自動保存 */
  useEffect(() => {
    const ok = safeSave({ form, colorIdx });
    if (ok) {
      setSaveState("saved");
      const t = setTimeout(() => setSaveState(null), 1200);
      return () => clearTimeout(t);
    }
  }, [form, colorIdx]);

  const resetForm = () => {
    if (!resetArmed) {
      setResetArmed(true);
      setTimeout(() => setResetArmed(false), 3000);
      return;
    }
    setForm(DEFAULT_FORM);
    setColorIdx(1);
    safeClear();
    setResetArmed(false);
  };

  /* コピー：clipboard API 優先 → execCommand フォールバック */
  const copy = async (text, id) => {
    let ok = false;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch (e) {
      ok = false;
    }
    if (!ok) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        ok = document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (e) {
        ok = false;
      }
    }
    setCopied(ok ? id : "err:" + id);
    setTimeout(() => setCopied(null), 1400);
  };

  /* ───── 文面生成 ───── */
  const gen = useMemo(() => {
    const name = form.name.trim() || "推しさん";
    const year = form.eventDate ? new Date(form.eventDate + "T00:00:00").getFullYear() : new Date().getFullYear();
    const nen = form.nen.trim();
    const dateStr = fmtDate(form.eventDate);
    const deadStr = form.deadline ? fmtDate(form.deadline) : "（締切日を設定してください）";
    const days = daysUntil(form.eventDate);

    let kinenbi, kinenbiShort;
    switch (form.type) {
      case "birthday":
        kinenbi = `${name}生誕祭${year}`;
        kinenbiShort = "お誕生日";
        break;
      case "debut":
        kinenbi = `${name}デビュー${nen || "◯"}周年`;
        kinenbiShort = `デビュー${nen || "◯"}周年`;
        break;
      case "katsudo":
        kinenbi = `${name}活動${nen || "◯"}周年`;
        kinenbiShort = `活動${nen || "◯"}周年`;
        break;
      case "kessei":
        kinenbi = `${name}結成${nen || "◯"}周年`;
        kinenbiShort = `結成${nen || "◯"}周年`;
        break;
      default:
        kinenbi = `${name}記念日${year}`;
        kinenbiShort = "記念日";
    }

    const autoTag = "#" + kinenbi.replace(/\s+/g, "");
    const tag = form.hashtag.trim()
      ? (form.hashtag.trim().startsWith("#") ? form.hashtag.trim() : "#" + form.hashtag.trim())
      : autoTag;

    const org = form.organizer.trim() || "有志一同";
    const contact = form.contact.trim();
    const groupNote = form.group.trim() ? `（${form.group.trim()}）` : "";
    const hasAd = form.hasAd || form.kikaku.includes("ad");

    const urls = {
      form: (form.formUrl || "").trim(),
      detail: (form.detailUrl || "").trim(),
      contact: (form.contactUrl || "").trim(),
      support: (form.supportUrl || "").trim(),
    };
    const tweetUrl = `https://twitter.com/intent/tweet?hashtags=${encodeURIComponent(tag.replace(/^#/, ""))}`;

    const titles = [
      `🎉 ${kinenbi} 応援企画 🎉`,
      `${name}${groupNote} ${kinenbiShort}お祝い企画`,
      `✦ ${kinenbi} ✦ みんなで祝おう大作戦`,
      `【${fmtShort(form.eventDate)}】${kinenbi} 記念企画のお知らせ`,
    ];

    const kikakuLabels = form.kikaku.map((id) => KIKAKU_TYPES.find((k) => k.id === id)?.label).filter(Boolean);

    const gaiyo = [
      `━━━━━━━━━━━━━━`,
      ` ${kinenbi} 応援企画 企画概要`,
      `━━━━━━━━━━━━━━`,
      ``,
      `${dateStr}の${name}さん${groupNote}の${kinenbiShort}をお祝いする、ファン有志による非公式応援企画です。`,
      ``,
      `▼ 企画内容`,
      ...(kikakuLabels.length ? kikakuLabels.map((l) => `・${l}`) : ["・（企画タイプを選択してください）"]),
      ``,
      `▼ 募集するもの`,
      `・${form.boshu || "（募集内容を入力してください）"}`,
      ``,
      `▼ スケジュール`,
      `・募集締切：${deadStr}`,
      `・企画当日：${dateStr}`,
      ``,
      `▼ 参加ハッシュタグ`,
      `${tag}`,
      ``,
      `▼ 主催`,
      `${org}${contact ? `（${contact}）` : ""}`,
      ``,
      `※本企画はファンによる非公式企画です。ご本人・所属事務所とは一切関係ありません。`,
    ].join("\n");

    const kokuchi = [
      `＼🎊 企画告知 🎊／`,
      ``,
      `${dateStr}は ${name}さんの${kinenbiShort}！`,
      `みんなでお祝いする企画を開催します🎂✨`,
      ``,
      `📮 募集：${form.boshu || "お祝いメッセージ"}`,
      `⏰ 締切：${deadStr}`,
      `🏷️ タグ：${tag}`,
      ...(urls.form ? [``, `📮 募集フォーム：`, urls.form] : []),
      ...(urls.detail ? [``, `🔗 詳細：`, urls.detail] : []),
      ...(hasAd && urls.support ? [``, `📣 応援広告の支援・詳細：`, urls.support] : []),
      ``,
      urls.detail || urls.form ? `詳しくは上記リンクをご覧ください！` : `詳細はリプ欄・固定ツイートをご覧ください！`,
      `たくさんのご参加お待ちしています💐`,
    ].join("\n");

    const sanka = [
      `▼ 参加方法（かんたん3ステップ）`,
      ``,
      `① ${form.boshu || "お祝いメッセージ"}を用意する`,
      `② ハッシュタグ「${tag}」を付けて投稿、または募集フォームから送信する`,
      `③ 当日（${dateStr}）、みんなで一緒にお祝いする🎉`,
      ...(urls.form ? [``, `▶ 募集フォームはこちら：`, urls.form] : []),
      ``,
      `・投稿は締切（${deadStr}）までにお願いします`,
      `・フォームからの参加は匿名でもOKです`,
      contact ? `・不明点は主催（${contact}）のDMまでお気軽にどうぞ` : `・不明点は主催アカウントのDMまでお気軽にどうぞ`,
    ].join("\n");

    const notesList = [
      `本企画はファン有志による非公式企画です。ご本人および所属事務所・運営とは一切関係ありません。`,
      `公序良俗に反する内容、誹謗中傷、他者への攻撃を含む投稿はお控えください。`,
      `公式画像・ロゴ・映像の無断使用はご遠慮ください（ファンアートは自作のものに限ります）。`,
      `投稿いただいた作品・メッセージは、本企画のまとめ・掲載に使用させていただく場合があります。掲載不可の方は送信時にお知らせください。`,
      `営利目的の利用、参加作品の無断転載は禁止です。`,
      `企画内容は予告なく変更・中止となる場合があります。あらかじめご了承ください。`,
      `トラブル防止のため、個人情報（本名・住所など）の記載はお控えください。`,
      ...(hasAd ? [`応援広告は、掲出媒体の審査基準および所属事務所の応援ガイドラインに従って実施します。ガイドライン違反が判明した場合、企画を中止することがあります。`] : []),
    ];
    const notes = [
      `▼ 注意事項（参加前に必ずお読みください）`,
      ``,
      ...notesList.map((n) => `・${n}`),
      ``,
      `【主催者の方へ】`,
      GUIDELINE_TEXT,
    ].join("\n");

    const messageBoshu = [
      `＼💌 お祝いメッセージ大募集 💌／`,
      ``,
      `${dateStr}の「${kinenbi}」に向けて、${name}さんへのお祝いメッセージを募集します！`,
      ``,
      `📝 内容：お祝いの言葉、好きなところ、思い出のエピソードなど（100字程度まで）`,
      `📮 送り方：募集フォーム または「${tag}」を付けてポスト`,
      `⏰ 締切：${deadStr}`,
      ``,
      `いただいたメッセージは当日、企画まとめとして掲載予定です。`,
      `短い一言でも大歓迎！あなたの「おめでとう」を届けませんか？🕊️`,
    ].join("\n");

    const formQ = [
      `▼ Googleフォーム質問例（コピーしてフォーム作成にお使いください）`,
      ``,
      `1. お名前・ハンドルネーム（記述式・必須）`,
      `   ※掲載時に表示される名前です。匿名希望の方は「匿名」とご記入ください。`,
      ``,
      `2. X（Twitter）ID（記述式・任意）`,
      `   例：@example　※掲載時にIDの記載を希望する方のみ`,
      ``,
      `3. ${name}さんへのお祝いメッセージ（段落・必須）`,
      `   ※100字程度まで。`,
      ``,
      `4. ファンアート・画像の添付（ファイルアップロード・任意）`,
      `   ※自作の作品に限ります。`,
      ``,
      `5. メッセージ・作品の掲載可否（ラジオボタン・必須）`,
      `   ○ まとめへの掲載OK　○ 掲載NG（主催のみ閲覧）`,
      ``,
      `6. 注意事項への同意（チェックボックス・必須）`,
      `   □ 企画の注意事項を読み、同意しました`,
      ``,
      `7. 主催への一言・連絡事項（記述式・任意）`,
    ].join("\n");

    const cdWrap = (n, body) => [`＼${kinenbi}まで あと${n}日🎂／`, ``, body, ``, `${tag}`].join("\n");
    const countdown = [
      { label: "7日前", text: cdWrap(7, `いよいよ1週間前！\n${form.boshu || "メッセージ"}の募集は${deadStr}まで。\n駆け込み参加、お待ちしてます🏃💨`) },
      { label: "3日前", text: cdWrap(3, `あと3日…！\nみなさんの投稿、ぜんぶ大切に受け取っています💐\n当日は一緒にタイムラインをお祝いで埋めましょう✨`) },
      { label: "前日", text: cdWrap(1, `ついに明日…！！\n日付が変わった瞬間から、${tag} でお祝い開始です🎉\n寝落ち注意！⏰`) },
      {
        label: "当日",
        text: [
          `🎊✨ HAPPY ${form.type === "birthday" ? "BIRTHDAY" : "ANNIVERSARY"} ✨🎊`,
          ``,
          `${name}さん、${kinenbiShort}おめでとうございます！！`,
          `この日を一緒にお祝いできて幸せです。`,
          `これからもずっと応援しています💖`,
          ``,
          `みんなの「おめでとう」は ${tag} から🕊️`,
        ].join("\n"),
      },
    ];

    const nepuri = [
      `＼🖨️ ネップリ配布のお知らせ 🖨️／`,
      ``,
      `「${kinenbi}」記念デザインをネットプリントで配布します！`,
      ``,
      `▼ セブンイレブン`,
      `　予約番号：【ここに予約番号】`,
      `▼ ファミマ・ローソン等（ネットワークプリント）`,
      `　ユーザー番号：【ここに番号】`,
      ``,
      `🗓️ 印刷期限：【ここに期限】まで`,
      `💴 料金：L判◯円／2L判◯円（実費・各自ご負担ください）`,
      ``,
      `・印刷したら ${tag} で見せてくれたら嬉しいです📸`,
      `・転売・再配布はご遠慮ください`,
      ``,
      `※デザインに公式画像を使用することはできません。配布前に印刷サービスの規約と所属事務所のガイドラインをご確認ください。`,
    ].join("\n");

    const shushi = [
      `━━━━━━━━━━━━━━`,
      ` ${kinenbi} 応援広告企画 収支報告`,
      `━━━━━━━━━━━━━━`,
      `報告日：____年__月__日　／　主催：${org}`,
      ``,
      `▼ 収入`,
      `・支援金合計：______円（支援者 __名）`,
      ``,
      `▼ 支出`,
      `・広告掲出費：______円`,
      `・デザイン費：______円`,
      `・印刷・制作費：______円`,
      `・振込・決済手数料：______円`,
      `・その他（　　　　）：______円`,
      `　支出合計：______円`,
      ``,
      `▼ 残額：______円`,
      `・残額の取り扱い：（例）次回企画へ繰越／◯◯へ寄付／返金対応`,
      ``,
      `▼ 領収書・明細`,
      `・領収書画像は以下に添付／リンク先にて公開します`,
      `【画像またはURL】`,
      ``,
      `ご支援・ご参加いただいた皆さま、本当にありがとうございました。`,
      contact ? `お問い合わせ：${contact}` : ``,
    ].join("\n");

    /* LP用 FAQ */
    const faq = [
      { q: "誰でも参加できますか？", a: `はい、${name}さんを応援したい方ならどなたでも参加できます。フォロワーさんでなくても大歓迎です。` },
      { q: "匿名でも参加できますか？", a: "できます。募集フォームからの送信時に「匿名希望」を選んでください。ハンドルネームのみの掲載も可能です。" },
      { q: "参加に費用はかかりますか？", a: hasAd ? "メッセージ・タグ投稿での参加は無料です。応援広告への支援は任意で、金額の詳細は別途ご案内します。" : "かかりません。メッセージやタグ投稿での参加はすべて無料です。" },
      { q: "締切を過ぎてしまったら？", a: `原則は${deadStr}締切ですが、当日のハッシュタグ「${tag}」でのお祝い投稿はいつでも参加できます。` },
    ];

    return { name, kinenbi, kinenbiShort, dateStr, deadStr, tag, org, contact, days, titles, gaiyo, kokuchi, sanka, notes, notesList, messageBoshu, formQ, countdown, nepuri, shushi, kikakuLabels, faq, hasAd, urls, tweetUrl };
  }, [form]);

  /* ───── 企画ページHTML書き出し ───── */
  const exportHtml = () => {
    try {
      const html = buildStandaloneHtml({ gen, form, oshi });
      const filename = `oshi-kinenbi-${sanitizeFilename(gen.kinenbi)}.html`;
      const blob = new Blob([html], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setExportState("ok");
    } catch (e) {
      console.error(e);
      setExportState("err");
    }
    setTimeout(() => setExportState(null), 2500);
  };

  /* ───── タブ定義 ───── */
  const tabs = useMemo(() => {
    const t = [
      { id: "title", label: "タイトル" },
      { id: "kokuchi", label: "告知文" },
      { id: "gaiyo", label: "概要" },
      { id: "sanka", label: "参加方法" },
    ];
    if (form.hasNotes) t.push({ id: "notes", label: "注意事項" });
    if (form.kikaku.includes("message")) t.push({ id: "msg", label: "メッセージ募集" });
    t.push({ id: "gform", label: "フォーム質問例" });
    if (form.kikaku.includes("countdown")) t.push({ id: "cd", label: "カウントダウン" });
    if (form.hasNepuri || form.kikaku.includes("nepuri")) t.push({ id: "nepuri", label: "ネップリ" });
    if (form.hasAd || form.kikaku.includes("ad")) t.push({ id: "shushi", label: "収支報告" });
    t.push({ id: "lp", label: "企画ページ" });
    return t;
  }, [form]);

  const activeTab = tabs.find((t) => t.id === tab) ? tab : tabs[0].id;

  /* ───── スタイル ───── */
  const c = {
    oshi,
    deep: shade(oshi, 0.35),
    soft: tint(oshi, 0.88),
    softer: tint(oshi, 0.94),
    mid: tint(oshi, 0.55),
  };

  const S = {
    page: { minHeight: "100vh", background: `linear-gradient(180deg, ${c.softer} 0%, #FFFDF8 40%)`, fontFamily: "'Zen Maru Gothic', sans-serif", color: "#3A3340", paddingBottom: 80 },
    wrap: { maxWidth: 560, margin: "0 auto", padding: "0 16px" },
    label: { fontSize: 13, fontWeight: 700, color: c.deep, marginBottom: 6, display: "block" },
    input: { width: "100%", boxSizing: "border-box", padding: "12px 14px", borderRadius: 14, border: `2px solid ${c.mid}`, background: "#fff", fontSize: 15, fontFamily: "inherit", color: "#3A3340", outline: "none" },
    field: { marginBottom: 18 },
    chip: (on) => ({ padding: "9px 14px", borderRadius: 999, border: `2px solid ${on ? c.oshi : c.mid}`, background: on ? c.oshi : "#fff", color: on ? "#fff" : c.deep, fontSize: 13, fontWeight: 700, fontFamily: "inherit", cursor: "pointer" }),
    card: { background: "#fff", borderRadius: 20, border: `2px solid ${c.soft}`, boxShadow: `0 4px 0 ${c.soft}`, padding: 18, marginBottom: 16 },
    pre: { whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.9, margin: 0, fontFamily: "inherit", wordBreak: "break-word" },
    copyBtn: (state) => ({ marginTop: 12, width: "100%", padding: "12px 0", borderRadius: 999, border: "none", background: state === "err" ? "#B04A5A" : state === "ok" ? c.deep : c.oshi, color: "#fff", fontSize: 14, fontWeight: 900, fontFamily: "inherit", cursor: "pointer", letterSpacing: 2 }),
    badge: (plan) => ({ fontSize: 9, fontWeight: 900, letterSpacing: 1, padding: "2px 7px", borderRadius: 999, marginLeft: 6, background: plan === "FREE" ? "#EDEBF0" : c.softer, color: plan === "FREE" ? "#8B8494" : c.deep, border: plan === "FREE" ? "1px solid #DDD9E2" : `1px solid ${c.mid}` }),
    sectionH: { fontSize: 13, fontWeight: 900, color: c.oshi, marginBottom: 6, letterSpacing: 1 },
  };

  const copyState = (id) => (copied === id ? "ok" : copied === "err:" + id ? "err" : null);
  const copyLabel = (id) => (copyState(id) === "ok" ? "コピーしました ✓" : copyState(id) === "err" ? "コピーできませんでした（長押しで選択してください）" : "コピーする");

  const CopyCard = ({ id, title, text }) => (
    <div style={S.card}>
      {title && <div style={S.sectionH}>{title}</div>}
      <pre style={S.pre}>{text}</pre>
      <button style={S.copyBtn(copyState(id))} onClick={() => copy(text, id)}>{copyLabel(id)}</button>
    </div>
  );

  /* URL入力欄（コンポーネント化するとキー入力ごとに再マウントされるため関数呼び出しで描画） */
  const urlField = (label, k, placeholder) => (
    <div style={S.field}>
      <label style={S.label}>{label}</label>
      <input
        style={S.input}
        type="url"
        inputMode="url"
        value={form[k] || ""}
        onChange={(e) => set(k, e.target.value)}
        placeholder={placeholder}
      />
      {urlNeedsWarn(form[k]) && (
        <div style={{ fontSize: 11, color: "#B04A5A", fontWeight: 700, marginTop: 5 }}>
          URLは https:// から始まる形式を推奨します
        </div>
      )}
    </div>
  );

  const CtaLink = ({ href, primary, children }) => (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: "block", textAlign: "center", padding: "14px 0", borderRadius: 999,
        textDecoration: "none", fontWeight: 900, fontSize: 14.5, letterSpacing: 1,
        fontFamily: "inherit",
        background: primary ? c.oshi : "#fff",
        color: primary ? "#fff" : c.deep,
        border: `2px solid ${c.oshi}`,
        boxShadow: primary ? `0 3px 0 ${shade(oshi, 0.4)}` : "none",
      }}
    >
      {children}
    </a>
  );

  const GuidelineNotice = () => (
    <div style={{ background: "#FFF6E8", border: "2px solid #F0D9AE", borderRadius: 16, padding: "14px 16px", marginBottom: 16 }}>
      <div style={{ fontSize: 13, fontWeight: 900, color: "#9A6B1F", marginBottom: 6 }}>⚠️ 公開前に必ずご確認ください</div>
      <div style={{ fontSize: 12.5, lineHeight: 1.8, color: "#6E5A33" }}>{GUIDELINE_TEXT}</div>
    </div>
  );

  /* ───── LP（企画ページ）プレビュー ───── */
  const LPSection = ({ icon, title, children }) => (
    <section style={{ marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
        <span style={{ fontSize: 15 }}>{icon}</span>
        <span style={{ fontSize: 14, fontWeight: 900, color: c.deep, letterSpacing: 1 }}>{title}</span>
        <span style={{ flex: 1, height: 2, background: c.soft, borderRadius: 2 }} />
      </div>
      <div style={{ fontSize: 13.5, lineHeight: 1.9 }}>{children}</div>
    </section>
  );

  const LP = () => (
    <div style={{ borderRadius: 24, overflow: "hidden", border: `3px solid ${c.oshi}`, background: "#fff", boxShadow: `0 8px 0 ${c.soft}` }}>
      {/* ヒーロー */}
      <div style={{ background: `linear-gradient(160deg, ${c.oshi}, ${shade(oshi, 0.25)})`, color: "#fff", padding: "36px 20px 30px", textAlign: "center", position: "relative", overflow: "hidden" }}>
        <div style={{ position: "absolute", inset: 0, opacity: 0.15, backgroundImage: "radial-gradient(circle, #fff 2px, transparent 2.5px)", backgroundSize: "26px 26px" }} />
        <div style={{ position: "relative" }}>
          <div style={{ fontSize: 12, letterSpacing: 4, fontWeight: 700, opacity: 0.9 }}>FAN PROJECT</div>
          <h2 style={{ fontFamily: "'Dela Gothic One', 'Zen Maru Gothic', sans-serif", fontSize: 26, margin: "10px 0 6px", lineHeight: 1.3, fontWeight: 400 }}>{gen.kinenbi}</h2>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{gen.dateStr}</div>
          {gen.days !== null && gen.days >= 0 && (
            <div style={{ marginTop: 14, display: "inline-block", background: "rgba(255,255,255,.92)", color: c.deep, borderRadius: 999, padding: "8px 20px", fontWeight: 900, fontSize: 14 }}>
              {gen.days === 0 ? "🎉 本日開催！" : <>あと <span style={{ fontFamily: "'Dela Gothic One', sans-serif", fontSize: 22 }}>{gen.days}</span> 日</>}
            </div>
          )}
          <div style={{ marginTop: 12, fontSize: 13, fontWeight: 700, letterSpacing: 1 }}>{gen.tag}</div>
        </div>
      </div>

      <div style={{ padding: "22px 18px 18px" }}>
        <LPSection icon="🎂" title="企画概要">
          {gen.dateStr}の{gen.name}さん{form.group.trim() ? `（${form.group.trim()}）` : ""}の{gen.kinenbiShort}を、ファンみんなでお祝いする非公式企画です。
          {gen.kikakuLabels.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 10 }}>
              {gen.kikakuLabels.map((l, i) => (
                <span key={i} style={{ fontSize: 11.5, fontWeight: 700, background: c.softer, color: c.deep, borderRadius: 999, padding: "5px 11px", border: `1px solid ${c.mid}` }}>{l}</span>
              ))}
            </div>
          )}
        </LPSection>

        <LPSection icon="📮" title="募集内容">
          {form.boshu || "お祝いメッセージ"}
        </LPSection>

        <LPSection icon="⏰" title="募集締切">
          <span style={{ fontWeight: 900, color: c.oshi }}>{gen.deadStr}</span>
          {form.eventDate && <>　→　企画当日：{gen.dateStr}</>}
        </LPSection>

        <LPSection icon="🙌" title="参加方法">
          <ol style={{ margin: 0, paddingLeft: 20 }}>
            <li>{form.boshu || "お祝いメッセージ"}を用意する</li>
            <li>「{gen.tag}」を付けて投稿、または募集フォームから送信する</li>
            <li>当日はみんなで一緒にお祝いする🎉</li>
          </ol>
        </LPSection>

        <LPSection icon="🏷️" title="ハッシュタグ">
          <span style={{ display: "inline-block", background: c.softer, border: `2px solid ${c.mid}`, borderRadius: 999, padding: "8px 16px", fontWeight: 900, color: c.deep }}>{gen.tag}</span>
        </LPSection>

        {/* CTAボタン群（URLが入力されているものだけ表示） */}
        <div style={{ display: "flex", flexDirection: "column", gap: 10, margin: "4px 0 22px" }}>
          {gen.urls.form && !urlNeedsWarn(gen.urls.form) && <CtaLink href={gen.urls.form} primary>📮 募集フォームへ</CtaLink>}
          {gen.urls.detail && !urlNeedsWarn(gen.urls.detail) && <CtaLink href={gen.urls.detail}>🔗 企画詳細を見る</CtaLink>}
          {gen.tag && <CtaLink href={gen.tweetUrl}>🐦 このタグで投稿する</CtaLink>}
          {gen.urls.contact && !urlNeedsWarn(gen.urls.contact) && <CtaLink href={gen.urls.contact}>👤 主催者に連絡する</CtaLink>}
          {gen.hasAd && gen.urls.support && !urlNeedsWarn(gen.urls.support) && <CtaLink href={gen.urls.support}>📣 応援広告の支援ページへ</CtaLink>}
        </div>

        {form.hasNotes && (
          <LPSection icon="📋" title="注意事項">
            <ul style={{ margin: 0, paddingLeft: 18, fontSize: 12.5, color: "#5C5563" }}>
              {gen.notesList.map((n, i) => <li key={i} style={{ marginBottom: 4 }}>{n}</li>)}
            </ul>
          </LPSection>
        )}

        <LPSection icon="❓" title="よくある質問">
          {gen.faq.map((f, i) => (
            <div key={i} style={{ marginBottom: 10 }}>
              <div style={{ fontWeight: 900, fontSize: 13, color: c.deep }}>Q. {f.q}</div>
              <div style={{ fontSize: 12.5, color: "#5C5563" }}>A. {f.a}</div>
            </div>
          ))}
        </LPSection>

        <LPSection icon="👤" title="主催者情報">
          <div style={{ fontWeight: 900 }}>{gen.org}</div>
          {gen.contact && <div style={{ fontSize: 12.5, color: "#5C5563" }}>連絡先：{gen.contact}（DMにてお問い合わせください）</div>}
        </LPSection>

        {/* 免責 */}
        <div style={{ background: c.softer, borderRadius: 14, padding: "14px 16px", fontSize: 11.5, lineHeight: 1.8, color: "#6B6472" }}>
          <div style={{ fontWeight: 900, marginBottom: 4 }}>免責事項</div>
          本企画はファン有志による非公式企画であり、ご本人・所属事務所・運営とは一切関係ありません。
          企画内容は予告なく変更・中止となる場合があります。
          公式画像・ロゴ等の使用、応援広告の掲出は、所属事務所の応援ガイドラインおよび各プラットフォームの規約に従います。
        </div>
      </div>
    </div>
  );

  /* ───── 料金プラン ───── */
  const Plans = () => (
    <div>
      <p style={{ fontSize: 13, color: "#6B6472", margin: "4px 2px 16px", lineHeight: 1.8 }}>
        推し記念日メーカーは、生誕祭・周年企画の告知文、参加方法、Googleフォーム質問例、企画ページをまとめて作れる<b>セルフキット</b>です。
        現在はベータ版として公開中のため、すべての機能を無料でお試しいただけます。
      </p>
      {PLANS.map((p) => (
        <div key={p.id} style={{ ...S.card, border: p.id === "pro" ? `2px solid ${c.oshi}` : S.card.border, position: "relative" }}>
          {p.id === "pro" && (
            <div style={{ position: "absolute", top: -12, right: 14, background: c.oshi, color: "#fff", fontSize: 10, fontWeight: 900, letterSpacing: 1, borderRadius: 999, padding: "4px 12px" }}>おすすめ</div>
          )}
          <div style={{ display: "flex", alignItems: "baseline", justifyContent: "space-between" }}>
            <div style={{ fontFamily: "'Dela Gothic One', sans-serif", fontSize: 18, color: c.deep }}>{p.name}</div>
            <div>
              <span style={{ fontFamily: "'Dela Gothic One', sans-serif", fontSize: 20, color: c.oshi }}>{p.price}</span>
              <span style={{ fontSize: 11, color: "#8B8494", marginLeft: 6 }}>{p.note}</span>
            </div>
          </div>
          <ul style={{ margin: "12px 0", paddingLeft: 18, fontSize: 13.5, lineHeight: 2 }}>
            {p.features.map((f, i) => <li key={i}>{f}</li>)}
          </ul>
          <button
            disabled={!p.active}
            style={{ width: "100%", padding: "11px 0", borderRadius: 999, border: p.active ? "none" : `2px dashed ${c.mid}`, background: p.active ? c.oshi : "#fff", color: p.active ? "#fff" : "#8B8494", fontWeight: 900, fontSize: 13, fontFamily: "inherit", cursor: p.active ? "pointer" : "default", letterSpacing: 1 }}
          >
            {p.cta}
          </button>
        </div>
      ))}
      <p style={{ fontSize: 11, color: "#9A93A2", lineHeight: 1.8 }}>
        ※ 価格・機能構成は開発中の仮のものです。実際の販売開始時に変更となる場合があります。決済機能は未実装です。
      </p>
    </div>
  );

  /* ───── 画面 ───── */
  return (
    <div style={S.page}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Dela+Gothic+One&family=Zen+Maru+Gothic:wght@400;500;700;900&display=swap');
        input:focus, select:focus, textarea:focus { border-color: ${c.oshi} !important; }
        button { transition: transform .08s ease; }
        button:active { transform: scale(.97); }
        @media (prefers-reduced-motion: reduce) { button { transition: none; } }
      `}</style>

      {/* ヘッダー */}
      <header style={{ textAlign: "center", padding: "34px 16px 18px" }}>
        <div style={{ fontSize: 11, letterSpacing: 5, fontWeight: 700, color: c.oshi }}>OSHI ANNIVERSARY MAKER</div>
        <h1 style={{ fontFamily: "'Dela Gothic One', sans-serif", fontSize: 30, margin: "8px 0 4px", fontWeight: 400, color: "#3A3340", display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
          推し記念日<span style={{ color: c.oshi }}>メーカー</span>
          <span style={{ fontFamily: "inherit", fontSize: 11, fontWeight: 900, letterSpacing: 1, color: "#fff", background: c.oshi, borderRadius: 999, padding: "3px 10px", verticalAlign: "middle" }}>BETA</span>
        </h1>
        <p style={{ fontSize: 13, margin: 0, color: "#6B6472", fontWeight: 500 }}>生誕祭・周年企画の告知文、参加方法、Googleフォーム質問例、企画ページをまとめて作れるセルフキット🎂</p>
        <p style={{ fontSize: 11, margin: "6px 0 0", color: "#9A93A2", fontWeight: 700 }}>現在ベータ版として無料公開中です。予告なく機能・仕様が変更となる場合があります。</p>
        <div style={{ marginTop: 8, fontSize: 10.5, color: "#9A93A2", fontWeight: 700, height: 14 }}>
          {saveState === "saved" ? "✓ 入力を自動保存しました" : "入力内容はこの端末に自動保存されます"}
        </div>
      </header>

      {/* 推しカラーピッカー */}
      <div style={{ ...S.wrap, marginBottom: 18 }}>
        <div style={{ textAlign: "center", fontSize: 12, fontWeight: 700, color: "#6B6472", marginBottom: 8 }}>あなたの推しカラーは？</div>
        <div style={{ display: "flex", justifyContent: "center", gap: 10, flexWrap: "wrap" }}>
          {OSHI_COLORS.map((col, i) => (
            <button
              key={col.hex}
              onClick={() => setColorIdx(i)}
              aria-label={col.name}
              title={col.name}
              style={{
                width: 34, height: 34, borderRadius: "50%", cursor: "pointer",
                background: `linear-gradient(180deg, ${tint(col.hex, 0.35)}, ${col.hex})`,
                border: i === colorIdx ? `3px solid ${shade(col.hex, 0.3)}` : "3px solid #fff",
                boxShadow: i === colorIdx ? `0 0 0 3px ${tint(col.hex, 0.6)}, 0 0 14px ${col.hex}` : "0 1px 4px rgba(0,0,0,.15)",
              }}
            />
          ))}
        </div>
      </div>

      {/* 画面切替 */}
      <div style={{ ...S.wrap, display: "flex", gap: 8, marginBottom: 20 }}>
        {[["form", "① 入力"], ["output", "② 企画書"], ["plans", "料金"]].map(([v, l]) => (
          <button key={v} onClick={() => setView(v)} style={{ flex: 1, padding: "12px 0", borderRadius: 999, fontFamily: "inherit", fontWeight: 900, fontSize: 14, cursor: "pointer", border: `2px solid ${c.oshi}`, background: view === v ? c.oshi : "#fff", color: view === v ? "#fff" : c.oshi }}>
            {l}
          </button>
        ))}
      </div>

      {view === "form" && (
        <div style={S.wrap}>
          <div style={S.card}>
            <div style={S.field}>
              <label style={S.label}>推しの名前 *</label>
              <input style={S.input} value={form.name} onChange={(e) => set("name", e.target.value)} placeholder="例：星野ひかり" />
            </div>
            <div style={S.field}>
              <label style={S.label}>グループ・肩書き（任意）</label>
              <input style={S.input} value={form.group} onChange={(e) => set("group", e.target.value)} placeholder="例：Vtuber／◯◯所属" />
            </div>
            <div style={S.field}>
              <label style={S.label}>記念日の種類</label>
              <select style={S.input} value={form.type} onChange={(e) => set("type", e.target.value)}>
                {KINENBI_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </div>
            {form.type !== "birthday" && form.type !== "other" && (
              <div style={S.field}>
                <label style={S.label}>周年数</label>
                <input style={S.input} value={form.nen} onChange={(e) => set("nen", e.target.value)} placeholder="例：3" inputMode="numeric" />
              </div>
            )}
            <div style={{ display: "flex", gap: 10 }}>
              <div style={{ ...S.field, flex: 1 }}>
                <label style={S.label}>開催日 *</label>
                <input type="date" style={S.input} value={form.eventDate} onChange={(e) => set("eventDate", e.target.value)} />
              </div>
              <div style={{ ...S.field, flex: 1 }}>
                <label style={S.label}>募集締切</label>
                <input type="date" style={S.input} value={form.deadline} onChange={(e) => set("deadline", e.target.value)} />
              </div>
            </div>
          </div>

          <div style={S.card}>
            <div style={S.field}>
              <label style={S.label}>企画タイプ（複数OK）</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                {KIKAKU_TYPES.map((k) => (
                  <button key={k.id} style={S.chip(form.kikaku.includes(k.id))} onClick={() => toggleKikaku(k.id)}>{k.label}</button>
                ))}
              </div>
            </div>
            <div style={S.field}>
              <label style={S.label}>募集するもの</label>
              <input style={S.input} value={form.boshu} onChange={(e) => set("boshu", e.target.value)} placeholder="例：お祝いメッセージ・ファンアート" />
            </div>
            <div style={S.field}>
              <label style={S.label}>ハッシュタグ（空欄なら自動生成）</label>
              <input style={S.input} value={form.hashtag} onChange={(e) => set("hashtag", e.target.value)} placeholder={gen.tag} />
            </div>
          </div>

          <div style={S.card}>
            <div style={S.field}>
              <label style={S.label}>主催者名</label>
              <input style={S.input} value={form.organizer} onChange={(e) => set("organizer", e.target.value)} placeholder="例：ひかり生誕祭実行委員会" />
            </div>
            <div style={S.field}>
              <label style={S.label}>連絡先（X ID など）</label>
              <input style={S.input} value={form.contact} onChange={(e) => set("contact", e.target.value)} placeholder="例：@hikari_fanproj" />
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                ["hasNotes", "注意事項ページをつくる"],
                ["hasNepuri", "ネップリ案内文をつくる"],
                ["hasAd", "応援広告（収支報告テンプレ）をつくる"],
              ].map(([k, l]) => (
                <label key={k} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                  <input type="checkbox" checked={form[k]} onChange={(e) => set(k, e.target.checked)} style={{ width: 20, height: 20, accentColor: c.oshi }} />
                  {l}
                </label>
              ))}
            </div>
          </div>

          <div style={S.card}>
            <div style={{ fontSize: 13, fontWeight: 900, color: c.oshi, marginBottom: 14, letterSpacing: 1 }}>🔗 リンク設定（任意）</div>
            {urlField("募集フォームURL", "formUrl", "例：https://forms.gle/xxxx")}
            {urlField("企画詳細URL（note・lit.link・固定ポストなど）", "detailUrl", "例：https://note.com/xxxx")}
            {urlField("主催者連絡先URL（Xプロフィールなど）", "contactUrl", "例：https://x.com/xxxx")}
            {(form.hasAd || form.kikaku.includes("ad")) && urlField("応援広告支援URL", "supportUrl", "例：https://xxxx")}
            <p style={{ fontSize: 11, color: "#9A93A2", margin: 0, lineHeight: 1.7 }}>
              入力したURLは、告知文・参加方法・企画ページのボタンに自動で反映されます。空欄の項目はページに表示されません。
            </p>
          </div>

          <GuidelineNotice />

          <button
            onClick={() => { setView("output"); setTab("title"); window.scrollTo({ top: 0 }); }}
            style={{ width: "100%", padding: "16px 0", borderRadius: 999, border: "none", background: `linear-gradient(135deg, ${c.oshi}, ${shade(oshi, 0.2)})`, color: "#fff", fontFamily: "'Dela Gothic One', 'Zen Maru Gothic', sans-serif", fontSize: 17, cursor: "pointer", boxShadow: `0 5px 0 ${shade(oshi, 0.4)}`, letterSpacing: 2 }}
          >
            🎂 企画書をつくる！
          </button>

          <button
            onClick={resetForm}
            style={{ width: "100%", marginTop: 14, padding: "11px 0", borderRadius: 999, border: resetArmed ? "2px solid #B04A5A" : `2px solid ${c.mid}`, background: "#fff", color: resetArmed ? "#B04A5A" : "#8B8494", fontWeight: 900, fontSize: 13, fontFamily: "inherit", cursor: "pointer" }}
          >
            {resetArmed ? "もう一度タップで入力を全消去します" : "入力をリセット"}
          </button>
        </div>
      )}

      {view === "output" && (
        <div style={S.wrap}>
          <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 10, marginBottom: 8, WebkitOverflowScrolling: "touch" }}>
            {tabs.map((t) => (
              <button key={t.id} onClick={() => setTab(t.id)} style={{ ...S.chip(activeTab === t.id), whiteSpace: "nowrap", flexShrink: 0, display: "flex", alignItems: "center" }}>
                {t.label}
                <span style={S.badge(TAB_PLAN[t.id] || "FREE")}>{TAB_PLAN[t.id] || "FREE"}</span>
              </button>
            ))}
          </div>
          <p style={{ fontSize: 11, color: "#9A93A2", margin: "0 2px 12px" }}>
            ベータ版のため、Pro機能もすべて無料で開放中です。
          </p>

          {activeTab === "title" && (
            <>
              <p style={{ fontSize: 13, color: "#6B6472", margin: "4px 2px 14px" }}>お好きなタイトルをコピーしてお使いください。</p>
              {gen.titles.map((t, i) => <CopyCard key={i} id={`t${i}`} title={`案 ${i + 1}`} text={t} />)}
            </>
          )}
          {activeTab === "kokuchi" && <CopyCard id="kokuchi" title="X（Twitter）告知文" text={gen.kokuchi} />}
          {activeTab === "gaiyo" && <CopyCard id="gaiyo" title="企画概要ページ" text={gen.gaiyo} />}
          {activeTab === "sanka" && <CopyCard id="sanka" title="参加方法" text={gen.sanka} />}
          {activeTab === "notes" && (
            <>
              <GuidelineNotice />
              <CopyCard id="notes" title="注意事項" text={gen.notes} />
            </>
          )}
          {activeTab === "msg" && <CopyCard id="msg" title="メッセージ募集文" text={gen.messageBoshu} />}
          {activeTab === "gform" && <CopyCard id="gform" title="Googleフォーム質問例" text={gen.formQ} />}
          {activeTab === "cd" && (
            <>
              {gen.days !== null && (
                <div style={{ ...S.card, textAlign: "center", background: c.softer }}>
                  <span style={{ fontSize: 13, fontWeight: 700 }}>開催日まで </span>
                  <span style={{ fontFamily: "'Dela Gothic One', sans-serif", fontSize: 30, color: c.oshi }}>{Math.max(gen.days, 0)}</span>
                  <span style={{ fontSize: 13, fontWeight: 700 }}> 日</span>
                </div>
              )}
              {gen.countdown.map((cdItem, i) => <CopyCard key={i} id={`cd${i}`} title={`${cdItem.label}の投稿`} text={cdItem.text} />)}
            </>
          )}
          {activeTab === "nepuri" && (
            <>
              <GuidelineNotice />
              <CopyCard id="nepuri" title="ネップリ案内文（番号・期限は発行後に差し替え）" text={gen.nepuri} />
            </>
          )}
          {activeTab === "shushi" && (
            <>
              <GuidelineNotice />
              <CopyCard id="shushi" title="収支報告テンプレート" text={gen.shushi} />
            </>
          )}
          {activeTab === "lp" && (
            <>
              <p style={{ fontSize: 13, color: "#6B6472", margin: "4px 2px 14px" }}>
                企画ページの完成イメージです。スクショして告知画像の下書きにも使えます📸
              </p>

              {/* HTML書き出し（Complete版予定機能・ベータ版では開放中） */}
              <div style={{ ...S.card, background: c.softer }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 13, fontWeight: 900, color: c.deep }}>企画ページをHTMLで書き出す</span>
                  <span style={{ ...S.badge("PRO"), background: c.oshi, color: "#fff", border: "none" }}>COMPLETE</span>
                </div>
                <p style={{ fontSize: 12, color: "#6B6472", margin: "0 0 12px", lineHeight: 1.8 }}>
                  このページを単体のHTMLファイルとして保存できます。そのままブラウザで開けて、共有・アップロードにも使えます。
                  Complete版の予定機能ですが、ベータ版では試験開放中です。
                </p>
                <button
                  onClick={exportHtml}
                  style={{ width: "100%", padding: "13px 0", borderRadius: 999, border: "none", background: exportState === "ok" ? c.deep : exportState === "err" ? "#B04A5A" : c.oshi, color: "#fff", fontWeight: 900, fontSize: 14, fontFamily: "inherit", cursor: "pointer", letterSpacing: 1 }}
                >
                  {exportState === "ok" ? "✓ HTMLを書き出しました" : exportState === "err" ? "書き出しに失敗しました（環境の制限の可能性）" : "⬇️ HTMLファイルをダウンロード"}
                </button>
                <p style={{ fontSize: 10.5, color: "#9A93A2", margin: "8px 0 0", lineHeight: 1.7 }}>
                  ファイル名：oshi-kinenbi-{sanitizeFilename(gen.kinenbi)}.html ／ 書き出したHTMLにも免責事項が自動で含まれます。<br />
                  書き出したHTMLはそのまま端末で開いて確認できます。Webで公開したい場合は、ご自身のWebスペースやホームページ公開サービスにアップロードしてください。
                </p>
              </div>

              <LP />
              <div style={{ marginTop: 16 }}>
                <GuidelineNotice />
              </div>
            </>
          )}
        </div>
      )}

      {view === "plans" && (
        <div style={S.wrap}>
          <Plans />
        </div>
      )}

      <footer style={{ textAlign: "center", marginTop: 40, padding: "0 24px", fontSize: 11, color: "#9A93A2", fontWeight: 500, lineHeight: 2 }}>
        推し記念日メーカー β版<br />
        すべての文面は内容を確認・編集のうえご利用ください
        <p style={{ maxWidth: 440, margin: "10px auto 0", fontSize: 10, lineHeight: 1.8 }}>
          【免責事項】本サービスは現在ベータ版として提供しており、予告なく内容の変更・機能の追加削除・提供の停止を行う場合があります。本サービスの利用により生じたいかなる損害についても、運営者は責任を負いかねます。入力データは端末（ブラウザ）内にのみ保存され、端末の変更やストレージのクリア等により消失する場合があります。あらかじめご了承のうえご利用ください。
        </p>
      </footer>
    </div>
  );
}
