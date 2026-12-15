/* Kệ manga: link chính thức, file của chính bạn, khu 18+ ẩn mặc định. */
Object.assign(JA, {"Manga":"マンガ","Thêm manga":"マンガを追加","Tên truyện":"作品名","Link trang chính thức hoặc file (CBZ, PDF, ZIP)":"公式ページまたはファイル（CBZ・PDF・ZIP）のURL","Truyện 18+":"18歳以上向け","Thêm":"追加","Mở":"開く","Tải về":"ダウンロード","Xoá":"削除","Đọc ảnh từ máy":"端末の画像を読む","Hiện khu 18+":"18+コーナーを表示","Ẩn khu 18+":"18+コーナーを隠す","Khu 18+":"18+コーナー","Chưa có truyện.":"まだ作品がありません。","Bạn đủ 18 tuổi trở lên?":"18歳以上ですか？","Giấy phép mã nguồn (MIT)":"ソースコードのライセンス（MIT）","Video YouTube được nhúng từ kênh Muse Việt Nam. Web này không liên kết với Muse.":"YouTube動画はMuse Việt Namチャンネルの埋め込みです。当サイトはMuseと提携していません。"});
let manga = []; try { manga = JSON.parse(localStorage.getItem("manga")) || []; } catch {}
let adult = false;
const keep = () => localStorage.setItem("manga", JSON.stringify(manga));
const page = document.createElement("section");
page.className = "content-section"; page.id = "mangaPage"; page.hidden = true;
page.innerHTML = `<form id="mangaForm" class="manga-form"><label>Tên truyện<input id="mName" required></label><label>Link trang chính thức hoặc file (CBZ, PDF, ZIP)<input id="mUrl" type="url" required></label><label>Thể loại<select id="mGenre">${["Hành động","Giả tưởng","Tình cảm","Hài","Học đường","Khác"].map(g => `<option value="${g}">${g}</option>`).join("")}</select></label><label class="check"><input id="mAdult" type="checkbox"> <span>Truyện 18+</span></label><button class="primary-button">Thêm manga</button></form><label>Đọc ảnh từ máy<input id="mFiles" type="file" accept="image/*" multiple></label><div id="mReader" class="reader"></div><div id="mList"></div><button type="button" class="outline-button" id="mToggle">Hiện khu 18+</button>`;
document.querySelector("main").append(page);
const $m = id => document.getElementById(id);
function drawManga() {
  const groups = {};
  manga.filter(m => adult || !m.adult).forEach(m => (groups[(m.adult ? "Khu 18+" : m.genre)] ||= []).push(m));
  $m("mList").innerHTML = Object.entries(groups).map(([name, items]) => `<h2>${escapeHTML(name)}</h2>` + items.map(m => `<div class="manga-row"><b class="card-title">${escapeHTML(m.name)}</b><a href="${escapeHTML(safeURL(m.url))}" target="_blank" rel="noopener">Mở</a>${/\.(cbz|pdf|zip)(\?|$)/i.test(m.url) ? `<a href="${escapeHTML(safeURL(m.url))}" download target="_blank" rel="noopener">Tải về</a>` : ""}<button type="button" data-del="${escapeHTML(m.id)}">Xoá</button></div>`).join("")).join("") || `<p class="muted">Chưa có truyện.</p>`;
  $m("mToggle").textContent = adult ? "Ẩn khu 18+" : "Hiện khu 18+";
}
$m("mangaForm").onsubmit = e => {
  e.preventDefault();
  const url = safeURL($m("mUrl").value);
  if (!url) return toast("Link không hợp lệ.");
  manga.push({ id: String(Date.now()), name: $m("mName").value.trim(), url, genre: $m("mGenre").value, adult: $m("mAdult").checked });
  keep(); e.target.reset(); drawManga();
};
$m("mList").onclick = e => { const id = e.target.dataset.del; if (id) { manga = manga.filter(m => m.id !== id); keep(); drawManga(); } };
$m("mToggle").onclick = () => { adult = adult ? false : confirm(t("Bạn đủ 18 tuổi trở lên?")); drawManga(); };
$m("mFiles").onchange = e => {
  $m("mReader").querySelectorAll("img").forEach(i => URL.revokeObjectURL(i.src));
  $m("mReader").replaceChildren(...[...e.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map(f => Object.assign(new Image(), { src: URL.createObjectURL(f), alt: f.name })));
};
const tab = document.createElement("button");
tab.className = "nav-btn"; tab.dataset.page = "manga"; tab.textContent = "Manga";
document.querySelector(".nav").append(tab);
const pageBase = showPage;
showPage = function (name) {
  if (name !== "manga") { page.hidden = true; return pageBase(name); }
  ["homePage","detailPage","historyPage","favoritesPage","searchArea"].forEach(id => $m(id).hidden = true);
  $m("playerArea")?.replaceChildren();
  page.hidden = false; adult = false; drawManga();
  document.querySelectorAll(".nav-btn").forEach(b => b.classList.toggle("active", b === tab));
};
tab.onclick = () => showPage("manga");
const foot = document.createElement("footer");
foot.innerHTML = `<a href="./LICENSE" target="_blank">Giấy phép mã nguồn (MIT)</a><p>Video YouTube được nhúng từ kênh Muse Việt Nam. Web này không liên kết với Muse.</p>`;
document.querySelector("main").append(foot);
drawManga(); translate(document.body);
