/* Danh sách gợi ý: mỗi mục mở trang tìm kiếm trên kênh chính thức Muse Việt Nam. */
const CATALOG = {
  "Hành động": ["Kimetsu no Yaiba","Jujutsu Kaisen","Chainsaw Man","Spy x Family","Blue Lock","Tokyo Revengers","Mashle","Kaiju No. 8","Solo Leveling","Dandadan"],
  "Giả tưởng": ["Sousou no Frieren","Mushoku Tensei","Tensei Shitara Slime","Re:Zero","Overlord","Dungeon Meshi","Tate no Yuusha","Honzuki no Gekokujou"],
  "Tình cảm": ["Kaguya-sama","Horimiya","Sono Bisque Doll","Kanojo Okarishimasu"],
  "Hài": ["Bocchi the Rock","Konosuba","Gintama","Grand Blue"],
  "Học đường": ["Hyouka","Classroom of the Elite","Haikyuu","Oshi no Ko"],
  "Viễn tưởng": ["Steins;Gate","86 Eighty Six","Dr. Stone"],
  "Đời thường": ["Yuru Camp","K-On"],
  "Bí ẩn": ["Kusuriya no Hitorigoto","Yakusoku no Neverland"]
};
/* Nạp toàn bộ playlist chính thức qua YouTube Data API (khóa chỉ lưu trên máy này). */
const MUSE_ID = "UCott96qGP5ADmsB_yNQMvDA";
const plain = s => s.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const embed = q => "https://www.youtube.com/embed/" + q;
async function youtube(path, params) {
  let key = localStorage.getItem("ytKey") || prompt("Dán khóa YouTube Data API v3:");
  if (!key) throw new Error("Chưa có khóa API.");
  const items = []; let pageToken = "";
  do {
    const res = await fetch("https://www.googleapis.com/youtube/v3/" + path + "?" +
      new URLSearchParams({ ...params, part: "snippet", maxResults: 50, pageToken, key: key.trim() }));
    const data = await res.json();
    if (!res.ok) { localStorage.removeItem("ytKey"); throw new Error(data.error?.message || "Lỗi YouTube API"); }
    localStorage.setItem("ytKey", key.trim());
    items.push(...data.items); pageToken = data.nextPageToken || "";
  } while (pageToken);
  return items;
}
const genreOf = name => Object.keys(CATALOG).find(g => CATALOG[g].some(t => plain(name).includes(plain(t)))) || "Khác";

const loadButton = document.getElementById("ytKeySave");
loadButton.onclick = async () => {
  loadButton.disabled = true;
  try {
    const lists = await youtube("playlists", { channelId: MUSE_ID });
    const known = new Set(titles.map(x => x.id));
    const added = lists.filter(p => !known.has("yt-" + p.id)).map(p => ({
      id: "yt-" + p.id, playlist: p.id, title: p.snippet.title, genre: genreOf(p.snippet.title), year: "",
      image: p.snippet.thumbnails?.high?.url || "", description: p.snippet.description.slice(0, 300),
      source: "https://www.youtube.com/playlist?list=" + p.id,
      episodes: [{ title: "Phát cả danh sách", url: embed("videoseries?list=" + p.id) }]
    }));
    titles = [...titles.filter(x => !x.sample && !x.id.startsWith("muse-")), ...added]
      .sort((a, b) => a.genre.localeCompare(b.genre) || a.title.localeCompare(b.title, "vi"));
    save(); render(); toast("Đã thêm " + added.length + " danh sách phát.");
  } catch (e) { toast(e.message); } finally { loadButton.disabled = false; }
};

/* Khi mở một bộ: tải danh sách từng tập (một lần) và xếp theo số tập. */
const openBase = openTitle;
openTitle = async function (id) {
  openBase(id);
  const item = titles.find(x => x.id === id);
  if (!item?.playlist || item.loaded) return;
  try {
    const videos = await youtube("playlistItems", { playlistId: item.playlist });
    item.episodes = videos.filter(v => !["Private video", "Deleted video"].includes(v.snippet.title))
      .map(v => ({ title: v.snippet.title, url: embed(v.snippet.resourceId.videoId) }))
      .sort((a, b) => a.title.localeCompare(b.title, "vi", { numeric: true }));
    item.loaded = true; save();
    if (currentTitleId === id) openBase(id);
  } catch (e) { toast(e.message); }
};

const el = id => document.getElementById(id);
const openSettings = () => { el("ytKeyInput").value = localStorage.getItem("ytKey") || ""; el("settingsDialog").showModal(); };
el("settingsOpen").onclick = el("emptySetup").onclick = openSettings;
const load_ = loadButton.onclick;
loadButton.onclick = async () => {
  const key = el("ytKeyInput").value.trim();
  if (!key) return toast("Bạn chưa nhập key.");
  localStorage.setItem("ytKey", key); el("settingsDialog").close(); toast("Đang nạp phim..."); await load_();
};
const OLD = {'アクション': 'Hành động', 'ファンタジー': 'Giả tưởng', '恋愛': 'Tình cảm', 'コメディ': 'Hài', '学園': 'Học đường', 'ＳＦ': 'Viễn tưởng', '日常': 'Đời thường', 'ミステリー': 'Bí ẩn', 'その他': 'Khác'};
const renderBase = render;
render = function () {
  titles.forEach(t => { t.genre = OLD[t.genre] || t.genre; });
  renderBase();
  const current = el("genreFilter").value;
  const genres = ["", ...new Set(titles.filter(t => !t.sample).map(t => t.genre))];
  el("chips").innerHTML = genres.map(g => `<button class="chip${g === current ? " active" : ""}" data-genre="${escapeHTML(g)}">${escapeHTML(g || "Tất cả")}</button>`).join("");
};
el("chips").onclick = e => { const b = e.target.closest("[data-genre]"); if (b) { el("genreFilter").value = b.dataset.genre; render(); } };
render();
