/* Nhật / Việt, sáng / tối, xem tiếp, chuyển tập, xoá phim, sao lưu. */
const JA = {"Tủ Anime":"アニメ図書館","Phim":"作品","Đã xem":"視聴履歴","Yêu thích":"お気に入り","Cài đặt":"設定","Cài ứng dụng":"インストール","Tìm tên phim":"作品名で検索","Thêm phim":"作品を追加","Tất cả":"すべて",
"Hành động":"アクション","Giả tưởng":"ファンタジー","Tình cảm":"恋愛","Hài":"コメディ","Học đường":"学園","Viễn tưởng":"ＳＦ","Đời thường":"日常","Bí ẩn":"ミステリー","Khác":"その他",
"Tủ phim đang trống":"作品がまだありません","Nhập YouTube API key để nạp anime Vietsub từ Muse Việt Nam.":"YouTube APIキーを入力すると、Muse Việt Namのベトナム語字幕作品を読み込めます。","Nhập key":"キーを入力","Quay lại":"戻る","Đã xem gần đây":"最近見た作品","Key chỉ lưu trên trình duyệt này.":"キーはこのブラウザーにのみ保存されます。","Lưu và nạp phim":"保存して読み込む","Đóng":"閉じる",
"Tự lấy từ link (cần server)":"リンクから取得（サーバーが必要）","Lấy thông tin":"情報を取得","Tên phim":"作品名","Link xem chính thức":"公式視聴URL","Thể loại":"ジャンル","Năm":"公開年","Link ảnh bìa":"ポスター画像URL","Giới thiệu":"作品紹介","Thêm tập":"エピソード追加","Tên tập":"エピソード名","Link video":"動画URL",
"Chưa có ảnh":"画像なし","Mở trang gốc":"公式ページを開く","★ Bỏ yêu thích":"★ お気に入り解除","☆ Yêu thích":"☆ お気に入り","Danh sách tập":"エピソード一覧","Chưa có tập nào.":"エピソードはまだありません。","Chưa có giới thiệu.":"作品紹介はありません。","Phát cả danh sách":"すべて再生",
"Đã thêm phim.":"作品を追加しました。","Đã thêm tập.":"エピソードを追加しました。","Đã cập nhật yêu thích.":"お気に入りを更新しました。","Link không hợp lệ.":"URLが正しくありません。","Bạn chưa nhập key.":"キーを入力してください。","Đang nạp phim...":"読み込み中...",
"◀ Tập trước":"◀ 前の話","Tập sau ▶":"次の話 ▶","▶ Xem tiếp":"▶ 続きから見る","Xoá phim":"作品を削除","Xoá phim này?":"この作品を削除しますか？","Xuất bản sao lưu":"バックアップを保存","Khôi phục từ file":"ファイルから復元","Đã khôi phục.":"復元しました。","File không hợp lệ.":"ファイルが正しくありません。"};
let lang = localStorage.getItem("lang") || (navigator.language.startsWith("ja") ? "ja" : "vi");
const t = s => {
  if (lang !== "ja") return s;
  const k = s.trim();
  if (JA[k]) return s.replace(k, JA[k]);
  return s.replace(/^(\d+) bộ$/, "$1作品").replace(/^(\d+) tập$/, "$1話").replace(/^Đã thêm (\d+) danh sách phát\.$/, "$1件の再生リストを追加しました。");
};
function translate(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n = walker.currentNode; n; n = walker.nextNode()) {
    const p = n.parentElement;
    if (n.nodeType !== 3 || p?.closest("script,.card-title,h1,.no-tr")) continue;
    if (p.tagName === "OPTION" && !p.hasAttribute("value")) p.value = p.textContent;
    n.vi ??= n.nodeValue;
    const next = t(n.vi); if (next !== n.nodeValue) n.nodeValue = next;
  }
  root.querySelectorAll?.("[placeholder],[aria-label]").forEach(e => ["placeholder","aria-label"].forEach(a => {
    if (!e.hasAttribute(a)) return;
    e["vi_" + a] ??= e.getAttribute(a); e.setAttribute(a, t(e["vi_" + a]));
  }));
}

const tool = (text, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "outline-button"; b.textContent = text; b.onclick = fn; return b; };
const settingsButton = document.getElementById("settingsOpen");
const langButton = tool("", () => { lang = lang === "vi" ? "ja" : "vi"; localStorage.setItem("lang", lang); applyLang(); });
langButton.classList.add("no-tr");
function applyLang() { document.documentElement.lang = lang; langButton.textContent = lang === "vi" ? "日本語" : "Tiếng Việt"; document.title = t("Tủ Anime"); translate(document.body); }
const dark = () => (document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light")) === "dark";
document.documentElement.dataset.theme = localStorage.getItem("theme") || "";
const themeButton = tool("", () => { const next = dark() ? "light" : "dark"; document.documentElement.dataset.theme = next; localStorage.setItem("theme", next); themeButton.textContent = dark() ? "☀" : "☾"; });
themeButton.textContent = dark() ? "☀" : "☾"; themeButton.setAttribute("aria-label", "Sáng / Tối");
settingsButton.before(langButton, themeButton);

/* Nhớ tập đang xem và chuyển tập */
let last = {}; try { last = JSON.parse(localStorage.getItem("lastEpisode")) || {}; } catch {}
const playBase = playEpisode;
playEpisode = function (item, index) {
  playBase(item, index);
  if (!item.episodes[index]) return;
  last[item.id] = item.episodes[index].url; localStorage.setItem("lastEpisode", JSON.stringify(last));
  const nav = document.createElement("div"); nav.className = "detail-actions";
  if (index > 0) nav.append(tool("◀ Tập trước", () => playEpisode(item, index - 1)));
  if (index < item.episodes.length - 1) nav.append(tool("Tập sau ▶", () => playEpisode(item, index + 1)));
  document.getElementById("playerArea").append(nav);
};
function addControls() {
  const box = document.querySelector("#detailContent .detail-actions:not([data-x])");
  const item = titles.find(x => x.id === currentTitleId);
  if (!box || !item) return;
  box.dataset.x = 1;
  const i = (item.episodes || []).findIndex(e => e.url === last[item.id]);
  if (i >= 0) box.prepend(tool("▶ Xem tiếp", () => playEpisode(item, i)));
  box.append(tool("Xoá phim", () => {
    if (!confirm(t("Xoá phim này?"))) return;
    titles = titles.filter(x => x.id !== item.id); history = history.filter(x => x !== item.id); favorites = favorites.filter(x => x !== item.id);
    save(); render(); showPage("home");
  }));
}

/* Sao lưu và khôi phục */
const picker = document.createElement("input"); picker.type = "file"; picker.accept = ".json"; picker.hidden = true;
picker.onchange = async () => {
  try {
    const data = JSON.parse(await picker.files[0].text());
    if (![data.titles, data.history, data.favorites].every(Array.isArray)) throw 0;
    ({ titles, history, favorites } = data); if (Array.isArray(data.manga)) { manga = data.manga; keep(); } save(); render(); toast("Đã khôi phục.");
  } catch { toast("File không hợp lệ."); }
  picker.value = "";
};
document.querySelector("#settingsDialog form").append(tool("Xuất bản sao lưu", () => {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ titles, history, favorites, manga })], { type: "application/json" }));
  a.download = "anime-backup.json"; a.click();
}), tool("Khôi phục từ file", () => picker.click()), picker);

new MutationObserver(() => { addControls(); translate(document.body); }).observe(document.body, { childList: true, subtree: true });
applyLang();

/* Tải xuống và chọn độ phân giải: chỉ cho file video trực tiếp (MP4 / WebM). */
Object.assign(JA, {"Tải tập này":"この話をダウンロード","Chất lượng":"画質","Gốc":"オリジナル","Link 720p (không bắt buộc)":"720pのURL（任意）","Link 480p (không bắt buộc)":"480pのURL（任意）","Chỉ dùng cho file MP4 hoặc WebM.":"MP4またはWebMファイル専用です。"});
const extra = document.createElement("div");
extra.innerHTML = `<label>Link 720p (không bắt buộc)<input id="q720" type="url"></label><label>Link 480p (không bắt buộc)<input id="q480" type="url"></label><p class="muted">Chỉ dùng cho file MP4 hoặc WebM.</p>`;
document.getElementById("saveEpisodeButton").before(extra);
document.addEventListener("submit", e => {
  if (e.target.id !== "episodeForm") return;
  const item = titles.find(x => x.id === currentTitleId);
  const count = item?.episodes?.length || 0;
  const more = { "720p": safeURL(document.getElementById("q720").value), "480p": safeURL(document.getElementById("q480").value) };
  setTimeout(() => { if (item?.episodes.length > count) { item.episodes.at(-1).more = more; save(); } });
}, true);
const playQuality = playEpisode;
playEpisode = function (item, index) {
  playQuality(item, index);
  const video = document.querySelector("#playerArea video");
  if (!video) return;
  const ep = item.episodes[index];
  const sources = [["Gốc", ep.url], ...Object.entries(ep.more || {})].filter(([, url]) => safeURL(url));
  const row = document.createElement("div"); row.className = "detail-actions";
  const link = document.createElement("a");
  link.textContent = "Tải tập này"; link.className = "download-link"; link.href = safeURL(ep.url); link.download = ""; link.target = "_blank"; link.rel = "noopener";
  if (sources.length > 1) {
    const label = document.createElement("label"); label.textContent = "Chất lượng";
    const select = document.createElement("select");
    sources.forEach(([name, url]) => select.add(new Option(name, url)));
    select.onchange = () => {
      const time = video.currentTime, paused = video.paused;
      video.src = link.href = select.value;
      video.addEventListener("loadedmetadata", () => { video.currentTime = time; if (!paused) video.play(); }, { once: true });
    };
    label.append(select); row.append(label);
  }
  row.append(link); document.getElementById("playerArea").append(row);
};
translate(document.body);
