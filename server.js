/*
 * アニメ図書館・リンク情報取得サーバー
 * 利用許諾を得た配信元の公開ページから、基本的なページ情報だけを取得します。
 * 認証回避、アクセス制限回避、広告除去、暗号化ストリーム抽出は行いません。
 */
const express = require("express");
const cheerio = require("cheerio");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const dns = require("node:dns/promises");
const net = require("node:net");
const fs = require("node:fs/promises");
const path = require("node:path");

const app = express();
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"2mb"}));
// 公開するファイルだけを配信します（data/ やサーバーコードは非公開）。
const PUBLIC_FILES = ["index.html","style.css","app.js","catalog.js","extras.js","manga.js","links.js","LICENSE","sw.js","manifest.webmanifest"];
app.get("/", (_req,res)=>res.sendFile(path.join(__dirname,"index.html")));
for (const name of PUBLIC_FILES) app.get("/"+name, (_req,res)=>res.sendFile(path.join(__dirname,name)));
app.use("/api/", rateLimit({windowMs:60_000,limit:30,standardHeaders:true,legacyHeaders:false}));

const PORT = process.env.PORT || 3000;
const ALLOWED_HOSTS = (process.env.ALLOWED_HOSTS || "").split(",").map(x=>x.trim().toLowerCase()).filter(Boolean);
const MAX_BYTES = 2 * 1024 * 1024;

// サーバー側の永続保存。ホスティング先では永続ディスクを使用してください。
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, "data");
const DATA_FILE = path.join(DATA_DIR, "library.json");
let writeQueue = Promise.resolve();
async function readLibrary() {
  try { return JSON.parse(await fs.readFile(DATA_FILE, "utf8")); }
  catch (error) {
    if (error.code !== "ENOENT") throw error;
    return { titles: [], history: [], favorites: [] };
  }
}
async function writeLibrary(data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const temporary = DATA_FILE + ".tmp";
  await fs.writeFile(temporary, JSON.stringify(data, null, 2), "utf8");
  await fs.rename(temporary, DATA_FILE);
}
app.get("/api/library", async (_req, res) => {
  try { res.json(await readLibrary()); }
  catch { res.status(500).json({ error: "保存データを読み込めませんでした。" }); }
});
app.put("/api/library", async (req, res) => {
  if (process.env.ADMIN_TOKEN && req.get("x-admin-token") !== encodeURIComponent(process.env.ADMIN_TOKEN))
    return res.status(401).json({ error: "管理者パスワードが必要です。" });
  const data = req.body;
  if (!data || !Array.isArray(data.titles) || !Array.isArray(data.history) || !Array.isArray(data.favorites))
    return res.status(400).json({ error: "保存データの形式が正しくありません。" });
  if (data.titles.length > 5000) return res.status(413).json({ error: "登録できる作品数の上限を超えました。" });
  writeQueue = writeQueue.catch(()=>{}).then(() => writeLibrary(data));
  try { await writeQueue; res.json({ success: true }); }
  catch { res.status(500).json({ error: "サーバーへの保存に失敗しました。" }); }
});


function isPrivateAddress(address) {
  if (net.isIPv4(address)) {
    const p=address.split(".").map(Number);
    return p[0]===10 || p[0]===127 || p[0]===0 || (p[0]===169&&p[1]===254) ||
      (p[0]===172&&p[1]>=16&&p[1]<=31) || (p[0]===192&&p[1]===168) || p[0]>=224;
  }
  if (net.isIPv6(address)) return address==="::1" || address.startsWith("fc") || address.startsWith("fd") || address.startsWith("fe80");
  return true;
}
async function validateTarget(raw) {
  const url=new URL(raw);
  if (!["http:","https:"].includes(url.protocol)) throw new Error("HTTPまたはHTTPSのURLを入力してください。");
  if (url.username || url.password) throw new Error("認証情報を含むURLは利用できません。");
  const host=url.hostname.toLowerCase();
  if (!ALLOWED_HOSTS.some(allowed=>host===allowed || host.endsWith("."+allowed))) throw new Error("この配信元は許可リストに登録されていません。");
  const records=await dns.lookup(host,{all:true});
  if (!records.length || records.some(record=>isPrivateAddress(record.address))) throw new Error("この接続先は利用できません。");
  return url;
}
app.get("/api/import", async (req,res)=>{
  try {
    if (!req.query.url) return res.status(400).json({error:"URLを指定してください。"});
    const target=await validateTarget(req.query.url);
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),10000);
    let response;
    try { response=await fetch(target,{signal:controller.signal,redirect:"manual",headers:{"User-Agent":"AnimeLibraryMetadataImporter/1.0","Accept":"text/html"}}); }
    finally { clearTimeout(timer); }
    if ([301,302,303,307,308].includes(response.status)) return res.status(400).json({error:"転送先URLの自動追跡には対応していません。"});
    if (!response.ok) return res.status(502).json({error:"配信元ページを取得できませんでした。"});
    const type=response.headers.get("content-type")||"";
    if (!type.includes("text/html")) return res.status(415).json({error:"HTML形式の作品ページURLを指定してください。"});
    const reader=response.body.getReader(); let bytes=0; const chunks=[];
    while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.length;if(bytes>MAX_BYTES){await reader.cancel();return res.status(413).json({error:"ページサイズが上限を超えています。"});}chunks.push(value);}
    const html=Buffer.concat(chunks).toString("utf8");
    const $=cheerio.load(html);
    const meta=(...selectors)=>{for(const selector of selectors){const value=$(selector).attr("content")||$(selector).attr("href");if(value)return value.trim();}return "";};
    const title=meta('meta[property="og:title"]','meta[name="twitter:title"]') || $("h1").first().text().trim() || $("title").text().trim();
    const description=meta('meta[property="og:description"]','meta[name="description"]','meta[name="twitter:description"]');
    const imageRaw=meta('meta[property="og:image"]','meta[name="twitter:image"]');
    const image=imageRaw ? new URL(imageRaw,target).href : "";
    const episodeLinks=[];
    $("a[href]").each((_,el)=>{
      const label=$(el).text().trim().replace(/\s+/g," ");
      const href=$(el).attr("href");
      if(!label||!href||episodeLinks.length>=100)return;
      if(/第\s*\d+\s*話|episode\s*\d+|tập\s*\d+/i.test(label)){
        const absolute=new URL(href,target).href;
        if(["http:","https:"].includes(new URL(absolute).protocol) && !episodeLinks.some(x=>x.url===absolute)) episodeLinks.push({title:label,url:absolute});
      }
    });
    res.json({title,description,image,source:target.href,genre:"Khác",year:"",episodes:episodeLinks});
  } catch(error) {
    res.status(400).json({error:error.message || "読み込み中にエラーが発生しました。"});
  }
});
app.listen(PORT,()=>console.log(`アニメ図書館サーバー起動：${PORT}`));
