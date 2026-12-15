/* アニメ図書館：ブラウザー内で作品情報を管理します。 */
const STORAGE_KEY = "anime-library-data-v1";
const HISTORY_KEY = "anime-library-history-v1";
const FAVORITES_KEY = "anime-library-favorites-v1";

const starterTitles = [
  {id:"sample-1",title:"Phim mẫu",description:"ここに作品の紹介文が表示されます。利用許諾を得た作品の情報と視聴先を登録して、自分だけのライブラリを作成しましょう。",genre:"Giả tưởng",year:"2026",image:"",source:"",episodes:[],sample:true}
];
let titles = load(STORAGE_KEY, starterTitles);
let history = load(HISTORY_KEY, []);
let favorites = load(FAVORITES_KEY, []);
let currentTitleId = null;
let installPrompt = null;

const $ = (id) => document.getElementById(id);
function load(key, fallback){try{const value=JSON.parse(localStorage.getItem(key));return Array.isArray(value)?value:fallback}catch{return fallback}}
let saveQueue = Promise.resolve();
function save(){
  localStorage.setItem(STORAGE_KEY,JSON.stringify(titles));
  localStorage.setItem(HISTORY_KEY,JSON.stringify(history));
  localStorage.setItem(FAVORITES_KEY,JSON.stringify(favorites));
  if (location.protocol === "file:") return;
  const snapshot = { titles: titles.filter(x=>!x.sample), history, favorites };
  saveQueue = saveQueue.then(async()=>{
    const send = () => fetch("/api/library", {method:"PUT",headers:{"Content-Type":"application/json","x-admin-token":encodeURIComponent(localStorage.getItem("adminToken")||"")},body:JSON.stringify(snapshot)});
    let response = await send();
    if (response.status === 401) {
      const token = prompt("Mật khẩu quản trị (ADMIN_TOKEN):");
      if (token) { localStorage.setItem("adminToken", token); response = await send(); }
    }
    if (response.status === 404 || response.status === 405) return; // hosting tĩnh: chỉ lưu trên máy
    if (!response.ok) throw new Error("サーバー保存に失敗しました。");
  }).catch(error=>{ console.error(error); toast("Không lưu được lên server."); });
  return saveQueue;
}
async function loadServerLibrary(){
  try {
    const response = await fetch("/api/library", {headers:{"Accept":"application/json"}});
    if (!response.ok) throw new Error("サーバー保存データを読み込めません。");
    const data = await response.json();
    // サーバーが空の場合は、端末内のデータを消さずにアップロードします。
    if (!data.titles?.length && titles.some(x=>!x.sample)) { save(); return; }
    if (Array.isArray(data.titles)) titles = data.titles;
    if (Array.isArray(data.history)) history = data.history;
    if (Array.isArray(data.favorites)) favorites = data.favorites;
    localStorage.setItem(STORAGE_KEY,JSON.stringify(titles));
    localStorage.setItem(HISTORY_KEY,JSON.stringify(history));
    localStorage.setItem(FAVORITES_KEY,JSON.stringify(favorites));
    render();
  } catch(error) { console.warn("サーバー同期を利用できません。", error); }
}
function escapeHTML(value=""){return String(value).replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]))}
function safeURL(value){try{const url=new URL(value);return ["http:","https:"].includes(url.protocol)?url.href:""}catch{return ""}}
function toast(message){const node=document.createElement("div");node.className="toast";node.textContent=message;document.body.append(node);setTimeout(()=>node.remove(),2600)}
function posterMarkup(item){const url=safeURL(item.image||"");return url?`<img loading="lazy" src="${escapeHTML(url)}" alt="${escapeHTML(item.title)}" onerror="this.remove()">`:`<div class="poster-placeholder">Chưa có ảnh</div>`}
function cardMarkup(item){return `<article class="anime-card" data-open="${escapeHTML(item.id)}"><div class="poster">${posterMarkup(item)}</div><div class="card-info"><p class="card-title">${escapeHTML(item.title)}</p><div class="card-meta"><span class="tag">${escapeHTML(item.genre||"Khác")}</span>${escapeHTML(item.year||"")}</div></div></article>`}
function renderCards(targetId,items){$(targetId).innerHTML=items.map(cardMarkup).join("");}
function visibleTitles(){const query=$("searchInput").value.trim().toLocaleLowerCase();const genre=$("genreFilter").value;return titles.filter(item=>!item.sample&&(!query||(item.title+" "+item.description+" "+item.genre).toLocaleLowerCase().includes(query))&&(!genre||item.genre===genre))}
function render(){const items=visibleTitles();$("countLabel").textContent=`${titles.filter(x=>!x.sample).length} bộ`;$("emptyState").hidden=titles.some(x=>!x.sample);renderCards("libraryGrid",items);renderCards("featuredGrid",items.slice(0,5));renderCards("historyGrid",history.map(id=>titles.find(x=>x.id===id)).filter(Boolean));renderCards("favoritesGrid",favorites.map(id=>titles.find(x=>x.id===id)).filter(Boolean));}
function showPage(page){["homePage","detailPage","historyPage","favoritesPage"].forEach(id=>$(id).hidden=true);$("hero").hidden=page!=="home";$("searchArea").hidden=page!=="home"&&page!=="library";$(page==="library"?"homePage":page+"Page").hidden=false;document.querySelectorAll(".nav-btn").forEach(btn=>btn.classList.toggle("active",btn.dataset.page===page));if(page==="library")$("homePage").hidden=false;window.scrollTo({top:0,behavior:"smooth"})}
function openTitle(id){const item=titles.find(x=>x.id===id);if(!item)return;currentTitleId=id;showPage("detail");$("detailPage").hidden=false;const episodes=item.episodes||[];const favorite=favorites.includes(id);$("detailContent").innerHTML=`<div class="detail-hero"><div class="poster detail-poster">${posterMarkup(item)}</div><div class="detail-copy"><h1>${escapeHTML(item.title)}</h1><div class="card-meta"><span class="tag">${escapeHTML(item.genre||"Khác")}</span>${escapeHTML(item.year||"")}</div><p>${escapeHTML(item.description||"Chưa có giới thiệu.")}</p><div class="detail-actions"><button class="primary-button" id="playMainButton">Mở trang gốc</button><button class="outline-button" id="favoriteButton">${favorite?"★ Bỏ yêu thích":"☆ Yêu thích"}</button><button class="outline-button" id="addEpisodeButton">Thêm tập</button></div></div></div><div id="playerArea"></div><div class="section-heading"><div><h2>Danh sách tập</h2></div><span class="muted">${episodes.length} tập</span></div><div class="episode-list">${episodes.map((ep,index)=>`<button class="episode-button" data-episode="${index}">${escapeHTML(ep.title)}</button>`).join("")||"<p class='muted'>Chưa có tập nào.</p>"}</div>`;
$("playMainButton").onclick=()=>openExternal(item.source,id);$("favoriteButton").onclick=()=>toggleFavorite(id);$("addEpisodeButton").onclick=()=> $("episodeDialog").showModal();document.querySelectorAll("[data-episode]").forEach(button=>button.onclick=()=>playEpisode(item,Number(button.dataset.episode)));}
function openExternal(url,id){const safe=safeURL(url);if(!safe){toast("Chưa có link xem.");return}recordHistory(id);window.open(safe,"_blank","noopener,noreferrer");}
function playEpisode(item,index){const ep=item.episodes[index];if(!ep)return;document.querySelectorAll("[data-episode]").forEach(b=>b.classList.toggle("active",Number(b.dataset.episode)===index));const url=safeURL(ep.url);if(!url){toast("Link xem không hợp lệ.");return}recordHistory(item.id);const area=$("playerArea");const isVideo=/\.(mp4|webm|ogg)(\?|$)/i.test(url);const isHls=/\.m3u8(\?|$)/i.test(url);area.innerHTML=`<div class="player-wrap">${isVideo?`<video controls playsinline preload="metadata" src="${escapeHTML(url)}"></video>`:`<iframe src="${escapeHTML(url)}" title="${escapeHTML(ep.title)}" allow="fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>`}</div>`;if(isHls)toast("この形式はブラウザーによって再生に対応しない場合があります。");area.scrollIntoView({behavior:"smooth",block:"start"});}
function recordHistory(id){history=[id,...history.filter(x=>x!==id)].slice(0,50);save();render()}
function toggleFavorite(id){favorites=favorites.includes(id)?favorites.filter(x=>x!==id):[id,...favorites];save();openTitle(id);render();toast("Đã cập nhật yêu thích.")}
function addTitle(event){event.preventDefault();const title=$("titleInput").value.trim(),source=safeURL($("sourceInput").value);if(!title||!source){toast("Hãy nhập tên và link hợp lệ.");return}const item={id:crypto.randomUUID?crypto.randomUUID():String(Date.now()),title,description:$("descriptionInput").value.trim(),genre:$("genreInput").value,year:$("yearInput").value,image:safeURL($("imageInput").value),source,episodes:[]};titles=[item,...titles.filter(x=>!x.sample)];save();$("importDialog").close();$("importForm").reset();render();openTitle(item.id);toast("Đã thêm phim.")}
function addEpisode(event){event.preventDefault();const item=titles.find(x=>x.id===currentTitleId);const url=safeURL($("episodeUrlInput").value);if(!item||!url){toast("Hãy nhập link hợp lệ.");return}item.episodes=item.episodes||[];item.episodes.push({title:$("episodeTitleInput").value.trim(),url});save();$("episodeDialog").close();$("episodeForm").reset();openTitle(item.id);toast("Đã thêm tập.")}
document.querySelectorAll(".nav-btn").forEach(btn=>btn.addEventListener("click",()=>showPage(btn.dataset.page)));
document.addEventListener("click",event=>{const card=event.target.closest("[data-open]");if(card)openTitle(card.dataset.open);const goto=event.target.closest("[data-goto]");if(goto)showPage(goto.dataset.goto)});
$("browseButton").onclick=()=>$("searchArea").scrollIntoView({behavior:"smooth"});
$("importOpen").onclick=()=>$("importDialog").showModal();$("emptyAdd").onclick=()=>$("importDialog").showModal();
$("backButton").onclick=()=>showPage("home");$("importForm").addEventListener("submit",addTitle);$("episodeForm").addEventListener("submit",addEpisode);
$("searchInput").addEventListener("input",render);$("genreFilter").addEventListener("change",render);
window.addEventListener("beforeinstallprompt",event=>{event.preventDefault();installPrompt=event;$("installButton").hidden=false});
$("installButton").onclick=async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$("installButton").hidden=true};
if("serviceWorker" in navigator && location.protocol!=="file:"){window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}))}
render();
if (location.protocol !== "file:") loadServerLibrary();

/* 許可された配信元のページ情報をサーバー経由で取り込みます。 */
$("importUrlButton").addEventListener("click", async () => {
  const input = $("sourcePageInput");
  const status = $("importStatus");
  const url = safeURL(input.value);
  if (!url) { toast("Link không hợp lệ."); return; }
  status.textContent = "Đang tải...";
  $("importUrlButton").disabled = true;
  try {
    const response = await fetch("/api/import?url=" + encodeURIComponent(url), {headers:{"Accept":"application/json"}});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "読み込みに失敗しました。");
    const item = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      title: data.title || "名称未設定",
      description: data.description || "",
      genre: data.genre || "Khác",
      year: data.year || "",
      image: safeURL(data.image || ""),
      source: safeURL(data.source || url),
      episodes: Array.isArray(data.episodes) ? data.episodes.filter(ep=>ep && safeURL(ep.url)).map(ep=>({title:ep.title||"エピソード",url:safeURL(ep.url)})) : []
    };
    if (!item.title || item.title === "名称未設定") throw new Error("作品名をページから取得できませんでした。手動登録を利用してください。");
    titles = [item, ...titles.filter(x=>!x.sample && x.source!==item.source)];
    save(); render(); input.value="";
    status.textContent = "Đã thêm phim.";
    openTitle(item.id);
    toast("リンクからĐã thêm phim.");
  } catch(error) {
    status.textContent = error.message + " Kiểm tra lại server và nguồn phim.";
    toast(error.message);
  } finally { $("importUrlButton").disabled = false; }
});
