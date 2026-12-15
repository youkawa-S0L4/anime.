/* Đổi link thường thành link nhúng, và cho tự tạo khu manga mới. */
function toEmbed(raw) {
  const u = new URL(raw), host = u.hostname.replace(/^(www|m)\./, ""), parts = u.pathname.split("/").filter(Boolean);
  if (host === "youtube.com" || host === "youtu.be") {
    if (parts[0] === "embed") return raw;
    const id = host === "youtu.be" ? parts[0] : u.searchParams.get("v") || (["shorts","live"].includes(parts[0]) ? parts[1] : "");
    if (id) return "https://www.youtube.com/embed/" + encodeURIComponent(id);
    const list = u.searchParams.get("list");
    if (list) return "https://www.youtube.com/embed/videoseries?list=" + encodeURIComponent(list);
  }
  if (host === "drive.google.com" && parts[1] === "d") return `https://drive.google.com/file/d/${parts[2]}/preview`;
  if (host === "vimeo.com" && /^\d+$/.test(parts[0])) return "https://player.vimeo.com/video/" + parts[0];
  if (host === "dailymotion.com" && parts[0] === "video") return "https://www.dailymotion.com/embed/video/" + parts[1];
  return raw;
}
const playLink = playEpisode;
playEpisode = function (item, index) {
  const ep = item.episodes[index];
  if (!ep || !safeURL(ep.url)) return playLink(item, index);
  const url = toEmbed(safeURL(ep.url));
  playLink({ ...item, episodes: item.episodes.map((e, i) => i === index ? { ...e, url } : e) }, index);
  last[item.id] = ep.url; localStorage.setItem("lastEpisode", JSON.stringify(last));
  const open = document.createElement("a");
  open.href = safeURL(ep.url); open.target = "_blank"; open.rel = "noopener"; open.className = "download-link"; open.textContent = "Không phát được? Mở link gốc";
  document.getElementById("playerArea").append(open);
};
Object.assign(JA, {"Không phát được? Mở link gốc":"再生できない場合は元のリンクを開く","Khu (chọn hoặc gõ tên mới)":"コーナー（選択または新規入力）"});
const zone = document.getElementById("mGenre");
const zoneInput = Object.assign(document.createElement("input"), { id: "mGenre", required: true, value: "Khác" });
zoneInput.setAttribute("list", "zones");
const zoneList = Object.assign(document.createElement("datalist"), { id: "zones" });
[...zone.options].forEach(o => zoneList.append(new Option(o.value)));
zone.parentElement.firstChild.textContent = "Khu (chọn hoặc gõ tên mới)";
zone.replaceWith(zoneInput); zoneInput.after(zoneList);
translate(document.body);

/* Tải nhiều file một lúc: chỉ link trỏ thẳng tới file, có tiến độ và nút huỷ. */
Object.assign(JA, {"Tải nhiều file (mỗi dòng một link trực tiếp)":"複数ファイルのダウンロード（1行に直接リンク1件）","Bắt đầu tải":"ダウンロード開始","Huỷ":"中止","Đã tải xong":"完了","Đã huỷ":"中止しました","Không phải link file":"ファイルのリンクではありません","Trang chặn tải trong web, mở link":"サイト側で制限されています。リンクを開く"});
const dl = document.createElement("div");
dl.innerHTML = `<label>Tải nhiều file (mỗi dòng một link trực tiếp)<textarea id="dlLinks" rows="4" style="width:100%"></textarea></label><button type="button" class="primary-button" id="dlStart">Bắt đầu tải</button><div id="dlList"></div>`;
document.getElementById("mToggle").after(dl);
async function download(url, row) {
  const status = row.querySelector("span"), stop = row.querySelector("button"), control = new AbortController();
  stop.onclick = () => control.abort();
  try {
    const res = await fetch(url, { signal: control.signal });
    if (!res.ok) throw new Error(res.status);
    const total = Number(res.headers.get("content-length")), reader = res.body.getReader(), chunks = [];
    for (let got = 0;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value); got += value.length;
      status.textContent = total ? Math.min(100, Math.round(got / total * 100)) + "%" : (got / 1048576).toFixed(1) + " MB";
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(chunks));
    a.download = new URL(url).pathname.split("/").pop(); a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    status.textContent = "Đã tải xong";
  } catch (error) {
    if (error.name === "AbortError") status.textContent = "Đã huỷ";
    else status.replaceChildren(Object.assign(document.createElement("a"), { href: url, target: "_blank", rel: "noopener", textContent: "Trang chặn tải trong web, mở link" }));
  }
  stop.remove();
}
document.getElementById("dlStart").onclick = async () => {
  const list = document.getElementById("dlList"); list.replaceChildren();
  const jobs = [...new Set(document.getElementById("dlLinks").value.split(/\s+/).filter(Boolean))].map(raw => {
    const url = safeURL(raw), isFile = url && /\.(mp4|webm|ogg|mp3|pdf|cbz|zip|jpe?g|png|webp)$/i.test(new URL(url).pathname);
    const row = document.createElement("div"); row.className = "manga-row";
    row.innerHTML = `<b class="card-title"></b><span></span><button type="button">Huỷ</button>`;
    row.querySelector("b").textContent = raw.split("/").pop() || raw;
    list.append(row);
    if (!isFile) { row.querySelector("span").textContent = "Không phải link file"; row.querySelector("button").remove(); }
    return isFile && [url, row];
  }).filter(Boolean);
  const worker = async () => { while (jobs.length) await download(...jobs.shift()); };
  await Promise.all([worker(), worker()]);
};
translate(document.body);

/* Gợi ý ngẫu nhiên một bộ. */
JA["Xem gì đây?"] = "おまかせ";
document.getElementById("importOpen").before(tool("Xem gì đây?", () => {
  const list = visibleTitles();
  if (!list.length) return toast("Chưa có phim để chọn.");
  openTitle(list[Math.floor(Math.random() * list.length)].id);
}));
JA["Chưa có phim để chọn."] = "選べる作品がありません。";
translate(document.body);
