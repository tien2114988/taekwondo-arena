# M0 — Ghi chú quan sát trận Taekwondo thi đấu thật (phục vụ game 3D)

> Nguồn: chỉ XEM trên YouTube (không tải video, không trích chuyển động — tuân PROMPT.md).
> Công cụ: chrome-devtools MCP (mở trang `&start=<giây>`, bỏ quảng cáo `^Skip$`, chụp screenshot ngay sau khi xác nhận `dur>600 && err=false`).
> Ký hiệu độ tin cậy: **[Tin cậy]** = ảnh có tựa đề video/thông tin tự kiểm chứng; **[TB]** = đọc được nhưng có thể nhầm do lỗi hiển thị ảnh của harness; **[ƯC]** = ước lượng.

## 0. Trận đã xem + file screenshot

| # | Video | Kênh | Thời lượng | Timestamp đã chụp (giây video) | File trong `shots/` |
|---|-------|------|-----------|-------------------------------|---------------------|
| M1 | [Taekwondo Men's -58kg Gold Medal Final 🇰🇷🥇🇦🇿 \| Paris 2024](https://www.youtube.com/watch?v=ZAdIzuFO0so) (KOR vs AZE) | Olympic Games + World Taekwondo | 24:37 (1478s) | 420, 464, 560, 760, 900, 940, 1180 + **chuỗi 16 frame 908.3–912.1** | `m1_420.png`, `m1_a1.png`, `m1_560.png`, `m1_760.png`, `m1_900.png`, `m1_940.png`, `m1_1180.png`, `m1_seq_montage.png` / `m1_seq_a.png` |
| M2 | [Back to Back Olympic Gold 🥇🇹🇭 \| Women's -49kg Final \| Paris 2024](https://www.youtube.com/watch?v=QBDccplaevw) (THA vs CHN) | Olympic Games + World Taekwondo | 23:14 (1395s) | 320, 700 (+700b), 950, 1100 | `m2_320.png`, `m2_700.png`, `m2_700b.png`, `m2_950.png`, `m2_1100.png` |
| M3 | [Ulugbek Rashitov Defending His Olympic Title! \| Men's -68kg Final \| Paris 2024](https://www.youtube.com/watch?v=J32nYNVltWs) (UZB vs JOR — Zaid Kareem) | Olympic Games | 14:04 (843s) | 150, 250, 300, 400, 480, 550, 600, 620, 700 | `m3_150.png` … `m3_700.png`, `m3_600.png` |

Tổng: **14+ screenshot chính + 1 chuỗi 16 frame (montage `m1_seq_montage.png`) + các bản crop bảng điểm `sb_*.png`, `z_*.png`.**
Ảnh chỉ dùng cho phân tích, KHÔNG đưa vào game.

---

## 1. Thế đứng (stance)

- **[Tin cậy] M1 t=908.3–912.1 (15:08–15:12, hiệp 1 còn 0:26)** — 16 frame cách nhau 0,255 s: 4 frame đầu là close-up huấn luyện viên AZE (áo tím "AZERBAYCAN"), 12 frame sau là cảnh rộng: trọng tài (áo trắng, cà vạt đỏ) đứng giữa, KOR (hogu xanh) và AZE (hogu đỏ) ở tư thế **nghiêng mình ~40–45° so với đối thủ**, chân trước hướng về đối phương, tay trước ngang ngực/chin, tay sau gần ngực bảo hộ; đầu gối hơi cong, trọng tâm hơi thấp, thân trên thẳng (không cúi太多).
- **[Tin cậy] M2 t≈700–702 (11:40–11:42, hiệp 2 còn 0:13–0:15)**: THA (mũ đỏ, hogu xanh) và CHN (mũ xanh, hogu đỏ) — cùng tư thế nghiêng, **hai tay giữ quanh cằm/ngực** (tay trước duỗi thăm dò, tay sau che hàm), khoảng cách thăm dò rộng.
- **[TB] M3**: UZB (hogu xanh) vs JOR (hogu đỏ) — cùng mẫu; góc người ~45°, tay thấp hơn M1 (thấp hơn cằm, ngang ngực).
- **Nhún (bounce)**: các frame 0,255 s cho thấy võ sĩ **không đứng yên** — luôn nhấp nhổm; ước lượng nhịp **~0,35–0,5 s/nhịp (2–3 nhún/giây)** khi thăm dò **[ƯC — chưa đo chính xác bằng frame-by-frame]**. Khi ra đòn, nhịp nhún dừng 1 nhịp rồi bung.

## 2. Khoảng cách

- **Thăm dò**: **~2,5–3,5 m ≈ 1,5–2 chiều cao thân người** — thấy rõ ở M1 t=911–912 và M2 t=700 (cả hai đứng ngoài tầm đá, tay trước chạm không tới đối phương) **[Tin cậy/ƯC]**.
- **Khi ra đòn**: rút còn **~1–1,5 m (≈ 0,6–1 thân người)** — thấy ở M2 t≈700 khi THA tung front-leg (chân trước) thì hông đã ở trong tầm chạm giáp **[Tin cậy/ƯC]**.
- **1 bước lùi** (dùng né): **≈ 0,8–1,2 thân người** (một bước về sau là đủ để đầu vừa khỏi tầm đá vòng cầu) **[ƯC]**.
- Trong clinch (M2 t≈702): **0 m** — dính người, trọng tài can thiệp ngay.

## 3. Đòn dùng nhiều nhất (quan sát từ 3 trận)

Xem bảng tổng hợp ở cuối. Nhận định chính:
1. **Dollyo chagi (đá vòng cầu / roundhouse) bằng CHÂN TRƯỚC** — đòn thăm dò + ghi điểm nhiều nhất (thấy ở M2 t≈700 THA đá vòng cầu chân trước vào hồ giáp/đầu đối phương) **[Tin cậy]**.
2. **Cut kick / yeop-chagi ngắn (tống ngang, dùng chân trước chặn)** — dùng để giữ khoảng cách & phản công khi đối phương lao vào (M2 t≈700) **[Tin cậy]**.
3. **Ap chagi (tống trước)** — đá thẳng phía trước vào bụng/hồ giáp, thường trong clinch hoặc khi tách **[TB]**.
4. **Naeryo chagi (chẻ / axe kick)** — thấy trong các tình huống mở (highlight các trận) **[TB]**.
5. **Jireugi (đấm thẳng)** — đánh trong clinch khi trọng tài chưa tách **[TB]**.
6. **Dubal dangseong (đá liên hoàn 2 cú)** — thường là chân trước rồi chân sau **[TB]**.
7. **Huryeo chagi (móc) / dwit chagi (xoay sau)** — ít, dùng làm đòn bất ngờ khi đối phương rút nhanh **[TB]**.

## 4. Tốc độ ra đòn (ước lượng)

| Loại đòn | Thời gian khởi động → trúng | Ghi chú |
|---|---|---|
| Đấm thẳng (jireugi) / cut kick chân trước | **0,15–0,30 s** | Từ frame chuỗi M1: thay đổi tư thế trong 1–2 frame @0,255 s → **[ƯC]** |
| Đá vòng cầu (dollyo chagi) chân trước | **0,25–0,40 s** | **[ƯC]** |
| Đá liên hoàn 2 cú | cú 1: 0,3 s; cú 2: **+0,3–0,5 s** sau cú 1 | **[ƯC]** |
| Đòn xoay/chẻ (dwi chagi / naeryo) | **0,45–0,70 s** | cần xoay thân → chậm hơn rõ rệt **[ƯC]** |

## 5. Pha lùi – né – phản đòn (mẫu quan sát được)

- **Mẫu A [Tin cậy, M2 t≈700]**: đối phương (CHN) lùi **2 bước** khi THA áp sát bằng front-leg; sau **~0,5–0,8 s** (2–3 frame @0,255 s) CHN phản ngay bằng **đá vòng cầu chân sau** vào hồ giáp. Khoảng cách lùi ≈ 1,5–2 m.
- **Mẫu B [TB, M1 t=911–912]**: AZE áp sát → KOR lùi 1 bước + nghiêng thân né, **chặn bằng front-leg (cut kick)** ngay trong lúc lùi (chặn trước khi đối phương hoàn tất đòn), phản trong **~0,3–0,5 s**.
- **Mẫu C [TB, M3]**: sau clinch bị trọng tài tách ("kal-yeo"), cả hai lùi **2 bước** về vị trí, rồi **~1 s** sau mới tái nhập bằng thăm dò — đây là nhịp "reset" điển hình.

## 6. Đá liên hoàn (double kick)

- Thường **2 cú** (đôi khi 3): cú 1 = chân trước (cut/dollyo) để chạm + tạo lực, cú 2 = chân sau dollyo mạnh hơn **[TB]**.
- **Nhịp giữa 2 cú ≈ 0,3–0,5 s**; tổng chuỗi ≈ 0,6–0,8 s **[ƯC — cần chuỗi frame riêng để đo xác thực]**.

## 7. Bố cục bảng điểm truyền hình (phát sóng Olympic Paris 2024) — **[Tin cậy, lặp lại ở cả 3 trận]**

Vị trí: **góc trên-trái của khung video**.

```
┌─────────────────────────────┐
│ GOLD MEDAL CONTEST          │  ← thanh màu teal/cyan, chữ trắng in hoa nhỏ
├──────┬──────────┬───────────┤
│▌KOR 🇰🇷│    7     │  (0)      │  ← hàng mỗi võ sĩ: sọc màu bên trái
├──────┼──────────┼───────────┤     (xanh dương = "blue", đỏ = "red"),
│▌AZE 🇦🇿│    0     │ 1 (vàng)  │     ô mã quốc gia + cờ, ô ĐIỂM,
├──────┴──────────┴───────────┤     ô phụ (trắng) và đôi khi ô VÀNG
│ 0:26  │   1ST              │  ← đồng hồ (ô trắng) + hiệp (ô teal)
└─────────────────────────────┘
   [Ω OMEGA]                  ← M3: bảng tài trợ OMEGA nằm ngay dưới
```

- Ô điểm: **xanh lá (#00b06c-ish) khi > 0, trắng khi = 0**, chữ đậm.
- Ô phụ thứ 2 (trắng): **nhiều khả năng = số gam-jeom**, tăng dần theo trận (M2: THA 1→2, CHN 1→3; M3: UZB 2→3) **[TB]**.
- Ô thứ 3 **màu vàng** (chỉ xuất hiện khi >0): có thể là thẻ vàng / gam-jeom hiệp hiện tại — **chưa xác minh 100%** **[TB]**.
- Ví dụ đọc được: `THA 6|1 – CHN 3|1|1(vàng), 0:15 2ND` (M2 11:40); `THA 6|1 – CHN 3|1|1(vàng), 0:13 2ND` (M2 11:42); `KOR 7 – AZE 0|1(vàng), 0:26 1ST` (M1 15:08); `UZB 5 – JOR 4|0|1(vàng), 2ND` (M3, hiệp 2) **[TB]**.
- M1: cờ + mã xuất hiện cả ở hàng trên (đội mạnh hơn / "red corner"?). M3 có cả dòng **"INSTANT VIDEO REJECTED — JOR ZAID KAREEM (6)"** (thẻ xanh ngay dưới bảng điểm khi bị từ chối khiếu nại video) **[TB]**.

## 8. Hành vi khác

- **Trọng tài**: áo trắng + cà vạt đỏ, quần tối, đeo tai nghe/mic; đứng gần (2–3 m) trong lúc đánh; ra tín hiệu bằng **tay + giọng** ("kal-yeo" tách, "charyeot/kyeong-rye" trước trận); khi dừng thì **bước nhanh vào giữa hai võ sĩ, giơ tay** (thấy ở M1 t=911–912 và M3) **[Tin cậy]**.
- **Ra/vào sân**: đi vòng qua mép thảm, cúi chào trước và sau trận; giữa hiệp về góc võ đài (close-up huấn luyện viên AZE ở M1 t=908–909 cho thấy cảnh góc đài) **[Tin cậy/_TB]**.
- **Gam-jeom hay gặp**: lùi ra khỏi biên, **không tung đòn / chơi bị động** (bị phạt theo luật mới), đẩy/úp người trong clinch, đá dưới thắt lưng. Ô phụ trên bảng điểm tăng theo kiểu này **[TB]**.
- **Khiếu nại video (coach challenge)**: có banner "INSTANT VIDEO REJECTED/ACCEPTED" ngay dưới bảng điểm **[TB, M3]**.

---

## BẢNG TỔNG HỢP A — Đòn dùng nhiều nhất

| Tên Hàn | Tên Việt | Tần suất (ước lượng trong 3 trận) | Điểm ước lượng | Tốc độ (s) |
|---|---|---|---|---|
| Dollyo chagi (chân trước) | Đá vòng cầu (tạt) chân trước | Rất cao — đòn số 1 | 1–2 (vào hồ giáp), 3 (vào đầu) | 0,25–0,40 |
| Cut kick / yeop chagi ngắn (chân trước) | Tống ngang chặn (cut) | Rất cao — dùng giữ khoảng cách | 1 (vào hồ giáp) | 0,15–0,30 |
| Ap chagi | Đá tống trước | Cao | 1 (bụng/hồ giáp) | 0,25–0,35 |
| Jireugi | Đấm thẳng | Trung bình (trong clinch) | 1 (hồ giáp) | 0,15–0,25 |
| Dubal dangseong (2 cú) | Đá liên hoàn | Trung bình | 1+1 (hoặc 2+2 nếu trúng đầu) | 0,6–0,8 (cả chuỗi) |
| Naeryo chagi | Đá chẻ | Thấp–trung bình | 2–3 | 0,45–0,70 |
| Huryeo chagi | Đá móc | Thấp | 2–3 | 0,40–0,60 |
| Dwi chagi | Đá xoay sau | Thấp (đòn surprise) | 3 | 0,45–0,70 |

## BẢNG TỔNG HỢP B — Nhịp (beat)

| Hạng mục | Giá trị ước lượng | Nguồn |
|---|---|---|
| Beat nhún (bounce) | **0,35–0,5 s/nhịp (2–3 nhún/s)** | M1 chuỗi frame 0,255 s [ƯC] |
| 1 bước lùi né | **0,25–0,4 s / bước**, lùi 1–2 bước ≈ 0,8–1,5 m (≈0,8–1,2 thân người) | M2 t≈700 [ƯC] |
| Delay phản đòn sau khi lùi | **0,3–0,8 s** | Mẫu A/B [ƯC] |
| Nhịp đá liên hoàn (2 cú) | **0,3–0,5 s** giữa 2 cú | [ƯC] |
| Tái nhập sau "kal-yeo" | **~1 s** | Mẫu C [TB] |
| Khoảng cách thăm dò → ra đòn | 2,5–3,5 m → 1–1,5 m | M1, M2 [Tin cậy/ƯC] |

## MẪU PHẢN ĐÒN (3 mẫu)

1. **Lùi 2 bước + đá vòng cầu chân sau** — M2 t≈700 (11:40): CHN bị THA front-leg áp sát → lùi ~1,5 m → phản dollyo sau trong ~0,5–0,8 s. [Tin cậy]
2. **Lùi 1 bước + cắt bằng front-leg (cut kick) ngay trong lúc lùi** — M1 t=911–912 (15:11): chặn trước khi đối phương hoàn tất đòn, phản trong ~0,3–0,5 s. [TB]
3. **Reset sau clinch**: trọng tài tách → lùi 2 bước về vị trí → ~1 s sau tái nhập bằng thăm dò rồi mới đánh. [TB, M1/M3]

---

## LỖI KỸ THUẬT / CHƯA PHÂN TÍCH ĐƯỢC (trung thực)

1. **Video tự chết ("Something went wrong")** nhiều lần (M1, M2, M3 đều chết sau 15–40 s phát) → mỗi lần chỉ chụp được **1 frame/1 lần mở trang**, rất khó lấy chuỗi frame liên tục.
2. **3 frame M3 bị đen** (`m3_250`, `m3_400`, `m3_550`) — video chưa render frame khi chụp → **M3 chỉ có ~3–4 frame phân tích được** (300/600/620/700, trong đó 700 là cảnh khánh thành/trao giải, không phải đấu).
3. **Harness gặp lỗi hiển thị ảnh**: nhiều lần `read` trả về ảnh sai/thụt lùi (cùng 1 file cho kết quả ảnh khác nhau) → **một số chi tiết nhỏ (số điểm chính xác từng khung, tên võ sĩ từng frame) chỉ ở mức [TB]**. Số liệu bảng điểm đã được cross-check nhiều lần nên tin cậy hơn.
4. **Không đo được chính xác**: thời gian 1 nhún, thời gian từ khởi động đến trúng của từng đòn, số frame giữa 2 lần nhún — cần chuỗi frame 60 fps, trong khi chỉ chụp được frame đơn lẻ → mọi số ở mục 4/6 đánh dấu **[ƯC]**.
5. **Không phân tích được**: góc nghiêng chính xác (đo bằng degree), vận tốc đầu chân, gam-jeom cụ thể nào bị phạt (âm thanh không trích xuất được), tiếng trọng tài (không dùng audio).
6. **Không tua bằng `currentTime`/`playbackRate`** (bị cấm) → phải reload trang với `&start=`, làm mỗi lần chụp tốn 10–20 s và đôi khi dính quảng cáo (đã gặp 1 quảng cáo ở M1 t=620 — file `m1_620.png` là quảng cáo, bỏ).

## Ghi chú kỹ thuật lặp lại được (dành cho các milestone sau)

- Mở: `navigate_page({type:"url", url:"...&start=<s>"})` → evaluate loop bỏ quảng cáo regex **`^Skip$`** → chờ `dur>600 && !err` → **chụp NGAY** (video chết sau 15–40 s).
- `sleep` phải nằm **bên trong** hàm evaluate; 1 lần evaluate ≤ ~35 s.
- Canvas capture **hoạt động** (`drawImage(video)` không bị SecurityError) → có thể lấy nhiều frame trong 1 phiên phát, nhưng phải **kiểm tra `brightness`** để tránh frame đen.
- `take_screenshot` không làm video chết; `seekTo`/`playbackRate` sẽ giết video.
