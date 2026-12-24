# RESEARCH.md — Nghiên cứu Taekwondo thi đấu (Milestone M0)

> Căn cứ thiết kế cho: animation, nhịp, AI đối thủ, HUD, luật.
> Nguồn: (1) Luật WT chính thức PDF từ worldtaekwondo.org; (2) 3 trận WT công khai trên YouTube — **chỉ xem, không tải video, không trích chuyển động**; (3) bài kỹ thuật phản đòn.
> Chi tiết khung hình: `research/shots-notes.md`, ảnh: `research/shots/*.png`, luật gốc: `research/wt2.pdf` (81 trang) + `research/wt2.txt`.

---

## 1. Luật thi đấu hiện hành — WT Competition Rules *in force as of June 1, 2026*

Nguồn chính thức: `https://www.worldtaekwondo.org/upload/files/2026/05/9c7b3e13-0f32-4b64-b36b-36ca01747ad3.pdf`

### 1.1 Bảng điểm (Article 12.3)
| Đòn | Vùng | Điểm |
|---|---|---|
| Đấm thẳng (jireugi) | Giáp thân (trunk PSS) | **1** |
| Đá | Giáp thân | **2** |
| Đá | **Mặt** | **3** |
| Đá xoay (turning kick) | Giáp thân | **4** |
| Đá xoay | **Mặt** | **6** ← *luật 2026 nhân đôi, trước đây là 5* |
| Mỗi gam-jeom của đối thủ | — | **1** (cho đối thủ) |
| Gam-jeom vì **hành vi bị động trong 10 giây cuối hiệp** | — | gam-jeom **+ 2 điểm** cho đối thủ (mới) |

- Không có đấm tính điểm vào mặt; **đấm tay vào đầu = hành vi cấm → gam-jeom** (Art. 14.4.1.8).
- Điểm = tổng 3 hiệp.

### 1.2 Thời gian (Article 11.1)
- **3 hiệp × 2 phút, nghỉ 1 phút giữa hiệp.** ← *PROMPT.md nói 3×60s + nghỉ 10s → SAI so với luật, phải cập nhật.*
- Hòa sau 3 hiệp → **hiệp vàng (Golden round) 1 phút** sau khi nghỉ 1 phút.
- Luật cho phép Technical Delegate điều chỉnh: **1 phút × 3 hiệp**, 1 phút 30 × 3, 2 phút × 2, 5 phút × 1 → game được phép dùng 60s/hiệp như một "mức ngắn".

### 1.3 Kết thúc sớm (Article 16, Explanation #3)
- **Thắng sớm 20 điểm chênh lệch: chỉ khi kết thúc hiệp 2, hoặc bất kỳ lúc nào trong hiệp 3** (không áp dụng bán kết/chung kết senior theo quy định giải). ← *PROMPT nói "chênh 20" không rõ thời điểm → cập nhật.*
- **10 gam-jeom → thua bằng quyết định trừng phạt (PUN).**
- RSC: bị knock-down không đứng dậy được, từ chối thi đấu 3 lần, bác sĩ yêu cầu dừng.
  Trong game: bị đếm từ lần thứ 3 trong trận trở đi thì có thể knock-out; khả năng theo loại đòn, số cú đã trúng và giờ thi đấu, xem §1.9 và `RULES.down`. Số ngẫu nhiên do máy chủ phát nên hai máy ra cùng kết quả.

### 1.9 Đòn nào dễ làm ngã (số liệu nghiên cứu)
- Gia tốc đầu khi bị đá, đo trên hình nộm Hybrid II (Fife 2013, dẫn lại ở [UBC FIB book](https://wiki.ubc.ca/Documentation:FIB_book/Taekwondo_Head_Impact)): vòng cầu 130 g, lái nhảy xoay 99 g, tuýt nhảy 84 g, chẻ ép 55 g, chẻ chân trước 34 g. Ngưỡng dễ chấn động khoảng 85 g.
- Tần suất chấn động rất khác nhau theo trình độ: giải thế giới 1999 khoảng 8 / 1.000 lượt đấu trên 365 cú trúng đầu (≈2% số cú); sinh viên 35 / 175 cú (20%); trẻ nam 41 / 134 (31%).
- Không tìm được số liệu riêng về tỉ lệ bị đếm, tỉ lệ knock-out theo từng đòn hay theo hiệp. Vì vậy cú đầu vào mặt để 2% (theo giải thế giới); đòn xoay vào mặt cao hơn vì điểm cao hơn, phần cộng dồn và độ mệt là quy ước của game rồi cân bằng máy đấu máy.

**Chạm mà không có điểm** (quy ước của game, làm theo cách giáp điện tử cần cả bàn chân ép vào vùng hợp lệ; `Combat.off`, `CFG.full`): đá thân mà chỉ sượt mũi chân hoặc đứng gần quá, chân không nằm trọn trên giáp. Không có yếu tố may rủi; đá vào giáp lưng vẫn có điểm; đá mặt chạm là có điểm.
Đo bằng máy đấu máy, hiệp 90 giây: mức Vừa khoảng 28 điểm mỗi bên, mức Khó khoảng 34 (bản đầu tiên cao nhất 179 điểm cả hai bên).

### 1.4 Hành vi cấm → gam-jeom (Article 14.4)
Ra khỏi biên · ngã · **tránh né / trì hoãn trận đấu** · đẩy/úp (grab & push) · nhấc chân chặn · đá vào chân để cản đá đối phương · **đá dưới thắt lưng** · đá lên không trung ≥4 lần · giữ chân nâng trên không >3 giây · **tấn công sau khi trọng tài hô "kal-yeo" (tách)** · **đấm tay vào đầu** · đầu gối/tép · tấn công đối thủ đã ngã · tấn công ở clinch bằng cạnh/dưới bàn chân · không tuân quyết định trọng tài.
- Bị động: trong **10 giây cuối hiệp**, tự ra khỏi biên / ngã / chạy-tránh → gam-jeom **và 2 điểm cho đối thủ**.

### 1.5 Điểm cho game (rút gọn để không quá dài hiệp)
- Giữ luật đầy đủ ở trên, đặt `ROUND_SECONDS`, `REST_SECONDS`, `EARLY_WIN_GAP`, `EARLY_WIN_ROUND` trong `src/combat/config.js`.
- Đề xuất mặc định mobile: **hiệp 90s** (nằm trong các mức luật cho phép? → không, chỉ 60/90/120 được TD chọn: "1 phút × 3", "1 phút 30 × 3", "2 phút × 3" đều hợp lệ) → **dùng 90s/hiệp, nghỉ 30s** để ván vừa tay, ghi chú rõ đây là mức TD-adjustable của luật; cài đặt có thể chọn 120s (chính thức) hoặc 60s.

---

### 1.6 Đính chính 22/12/2026 — thể thức đang dùng trong game
Đọc lại đủ Điều 11–17 của `research/wt2.txt`: luật có thể thức **thắng 2 trong 3 hiệp** và Paris 2024 (các trận đã xem) đấu theo thể thức này.
Game chuyển sang nó, nên các dòng "tổng 3 hiệp", "hiệp vàng", "20 điểm", "10 gam-jeom" ở trên chỉ đúng cho thể thức cộng dồn.
Văn bản tự mâu thuẫn về mức chênh điểm dừng hiệp: Điều 16 giải thích #3 ghi 15, giải thích #8 ghi 12. Game chọn **15**.

Hai video xem thêm (chỉ xem): [tổng hợp đá mặt](https://www.youtube.com/watch?v=oti8K8uWOYg), [hướng dẫn dwit chagi](https://www.youtube.com/watch?v=EDgDyGmmYCw).
Đính chính thế đứng (§2.1): khi không ra đòn tay để **thấp và lỏng**, hai chân rộng khoảng 0,75 m; khi đá tạt thân ngả sau 30–40°, chân trụ gần thẳng.

Hai trận xem thêm (chỉ xem): [chung kết nam −54kg VĐTG 2025](https://www.youtube.com/watch?v=JoR3i4MeXpQ), [Park Tae-joon, Muju 2025](https://www.youtube.com/watch?v=nrrncYEOHi8).
- Thế chờ: người đứng **cao**, gối gần thẳng, chân rộng; tay trước buông cạnh hông, tay sau gập trước bụng.
- Sau mỗi pha đổi đòn hai người hay ôm sát, trọng tài chen vào tách ra ngay → game: `clinchTime`.
- Trọng tài mặc áo trắng, cà vạt đỏ sẫm, quần và giày trắng.

### 1.7 Bổ sung 23/12/2026: luật 5 giây, đẩy, tên đòn
- **Luật 5 giây.** Luật WTF hiệu lực 24/6/2017: hai bên không đánh 5 giây thì trọng tài hô "Fight", 10 giây sau vẫn không đánh thì gam-jeom. [Giải Professional Taekwondo League](https://viapzrpkytodeklwezcq.supabase.co/storage/v1/object/public/public-files/Official%20Rules%20&%20Regulations%20Professional%20Taekwondo%20League.pdf): 5 giây không vào đánh thì "Fight" rồi phạt.
  [Luật WT 1/11/2026](https://www.taekwondobond.nl/wp-content/uploads/WT-Competition-Rules-and-Interpretation-November-1-2026.pdf), Điều 14: 3 giây thì "Gong-gyeok", thêm 3 giây thì phạt. → Game: một người 5 giây không ra đòn là gam-jeom; cả hai đứng im thì nhắc ở giây thứ 3, phạt ở giây thứ 5.
- **Đẩy** được phép khi áp sát nếu tách ra ngay; phạt khi đẩy đối thủ ra vạch, đẩy lúc đối thủ đang đá, đẩy liên tục. Ngã sau khi ăn điểm đòn xoay thì không phạt.
- 10 giây cuối chỉ ra vạch, ngã, né tránh mới cho đối thủ 2 điểm.
- **Tên đòn:** vòng cầu = dollyo chagi, chẻ = naeryo chagi ([video](https://www.youtube.com/watch?v=u0zcmcmsLXQ)), đạp = mireo chagi / cut kick ([video](https://www.youtube.com/watch?v=hZmUds5N79c)), tuýt = xoay người đạp gót vào bụng, dwi chagi ([video](https://www.youtube.com/watch?v=EDgDyGmmYCw)), lái = xoay người móc gót vào mặt, dwi huryeo chagi ([video tiếng Việt](https://www.youtube.com/watch?v=Hfy4_h0lBfY)), xoay 360 = dolgae chagi ([video](https://www.youtube.com/watch?v=NMICZNCv4hE)).
- **Xem từng khung.** Chẻ: chân vung gần thẳng lên quá đầu trong ~0,24 giây rồi bổ một mạch xuống sàn trong ~0,24 giây. Đạp chân trước: đứng nghiêng, gối co lên trước ngực, tống thẳng ra trong ~0,2 giây, thân ngả sau. Lái: từ lúc nhấc chân tới lúc chạm ~0,3 giây.
- **Thế thủ** xem lại chung kết −68 kg Paris: người thẳng, gối gần thẳng, tay thấp; đi thì chân trụ duỗi thẳng. Trọng tài mặc sơ mi trắng, cà vạt đỏ, quần sẫm.

---

### 1.8 Màu giáp theo nhánh đấu
Trong game: võ sĩ ở ô trên của cặp đấu là CHUNG (xanh, đứng bên trái), ô dưới là HONG (đỏ, bên phải); người thắng nhánh trái vào chung kết bên xanh, nhánh phải bên đỏ. Người chơi ở ô nào thì đấu bằng màu đó.

## 2. Quan sát 3 trận WT thật (YouTube — chỉ xem)

| # | Trận | Link | Thời lượng | Frame phân tích |
|---|---|---|---|---|
| M1 | Chung kết Nam −58kg Paris 2024 (KOR vs AZE) | [ZAdIzuFO0so](https://www.youtube.com/watch?v=ZAdIzuFO0so) | 24:37 | 7 ảnh + chuỗi 16 frame @0,255s |
| M2 | Chung kết Nữ −49kg Paris 2024 (THA vs CHN) | [QBDccplaevw](https://www.youtube.com/watch?v=QBDccplaevw) | 23:14 | 5 ảnh |
| M3 | Chung kết Nam −68kg Paris 2024 (Rashitov, UZB vs JOR) | [J32nYNVltWs](https://www.youtube.com/watch?v=J32nYNVltWs) | 14:04 | 4 ảnh (3 ảnh bị đen do video chưa render) |

Chi tiết khung hình + ảnh: **`research/shots-notes.md`** và `research/shots/`.

### 2.1 Thế đứng & nhịp
- Nghiêng **~40–45°** so với đối thủ, chân trước hướng đối phương, đầu gối cong, trọng tâm hơi thấp, thân thẳng.
- Tay: tay trước duỗi thăm dò ngang ngực, tay sau gần cằm/hàm (khác "tay thả thấp" — võ sĩ thật tay giữ cao khi thăm dò).
- **Không đứng yên**: nhấp nhổm liên tục. Ước lượng **beat nhún ≈ 0,35–0,5 s/nhịp (2–3 nhún/giây)**; khi quyết định ra đòn thì **dừng 1 nhịp rồi bung**.
- → Cài cho game: `BEAT_SECONDS = 0.4` (trong khoảng 0,35–0,45 mà PROMPT yêu cầu), nhún 2,5 nhịp/giây.

### 2.2 Khoảng cách & bước lùi
| Tình huống | Khoảng cách (ước lượng) |
|---|---|
| Thăm dò | **2,5–3,5 m ≈ 1,5–2 chiều cao thân** |
| Ra đòn | **1–1,5 m ≈ 0,6–1 thân người** |
| Clinch | 0 m (trọng tài tách ngay) |
| **1 bước lùi né** | **0,8–1,2 thân người** ≈ 0,9–1,4 m, mất **0,25–0,4 s** |

- Khoảng cách counter lý tưởng (bài Mat Manual): "nửa bước ngoài tầm thoải mái — đủ gần để đối phương tin là đá trúng, đủ xa để thấy chamber trước khi bàn chân tới".

### 2.3 Tốc độ ra đòn (ước lượng, chưa đo bằng frame 60fps)
| Đòn | Khởi động → trúng |
|---|---|
| Đấm thẳng / cut kick chân trước | **0,15–0,30 s** |
| Dollyo chagi (tạt) chân trước | 0,25–0,40 s |
| Ap chagi | 0,25–0,35 s |
| Đá liên hoàn 2 cú | cú 1 ~0,3 s, **cú 2 +0,3–0,5 s** |
| Đòn xoay / chẻ | **0,45–0,70 s** (rõ ràng chậm hơn, hở hơn) |

→ Căn cứ cho frame data: đòn nhanh khó phản (khởi động ngắn), đòn mạnh dễ phản. **Đòn MẶT chậm hơn GIÁP ~15%** (PROMPT) + rủi ro hở khi hụt.

### 2.4 5–8 đòn phổ biến nhất (xếp theo tần suất)
1. **Dollyo chagi (đá vòng cầu/tạt) chân trước** — thăm dò + ghi điểm nhiều nhất (giáp 2 / mặt 3).
2. **Cut kick / tống ngang chân trước (ap-bal dollyo / yeop ngắn)** — giữ khoảng cách, chặn đối phương lao vào → 1 điểm giáp.
3. **Ap chagi (tống trước)** vào giáp.
4. **Jireugi (đấm thẳng)** — chủ yếu trong clinch, 1 điểm.
5. **Dubal dangseong (đá liên hoàn 2 cú)** — chân trước chạm rồi chân sau mạnh.
6. Naeryo chẻ (mặt), huryeo móc (mặt), dwit chagi xoay sau (surprise, giáp).
- Điểm cao nhất đến từ **đá xoay/đá đầu** khi đối phương lao vào (counter kinh điển).

### 2.5 Mẫu lùi nhịp → né → phản đòn (quan sát được)
- **Mẫu A [M2 ~11:40]**: đối phương front-leg áp sát → **lùi 2 bước (~1,5 m)** → phản **dollyo chân sau sau 0,5–0,8 s**.
- **Mẫu B [M1 ~15:11]**: **lùi 1 bước + chặn ngang bằng front-leg ngay trong lúc lùi** → phản trong **0,3–0,5 s**.
- **Mẫu C**: sau clinch/"kal-yeo" → lùi 2 bước về vị trí → **~1 s** mới tái nhập thăm dò (nhịp reset).
- Đá liên hoàn: **2 cú, nhịp 0,3–0,5 s giữa các cú** → người chơi đếm "1–2" rồi lùi theo.

### 2.6 Bố cục bảng điểm truyền hình (góc trên-trái, Olympic Paris 2024)
```
┌─────────────────────────────┐
│ GOLD MEDAL CONTEST          │  ← thanh teal, chữ in hoa trắng
├──────┬──────────┬───────────┤
│▌KOR 🇰│    7     │  (0)      │  ← sọc màu (xanh/đỏ) + cờ + mã + ĐIỂM + ô phụ (gam-jeom)
│▌AZE 🇦│    0     │ 1 (vàng)  │
├──────┴──────────┴───────────┤
│  0:26  │     1ST            │  ← đồng hồ (trắng) + hiệp (teal)
└─────────────────────────────┘
```
- Ô điểm **xanh lá khi > 0, trắng khi = 0**; ô phụ = gam-jeom; ô vàng thỉnh thoảng (thẻ/gam-jeom hiệp).
- Có banner "INSTANT VIDEO REJECTED/ACCEPTED" khi khiếu nại video → UI: dòng thông báo nhỏ dưới bảng điểm.
- Trọng tài: áo trắng + cà vạt đỏ, đứng 2–3 m, bước nhanh vào giữa + giơ tay khi dừng.

---

## 3. Kỹ thuật phản đòn (đọc bài chuyên môn)

Nguồn:
- Sang H. Kim — *Counterattacking to Score in Taekwondo*: https://sanghkim.com/articles/2013/9/12/counterattacking-to-score-in-taekwondo
- Sang H. Kim — *Taekwondo Sparring Strategies* (direct/indirect counter): https://sanghkim.com/articles/2013/9/12/taekwondo-sparring-strategies
- Mat Manual — *Strike Second on Purpose: Counter-Kicking*: https://matmanual.com/korean-arts/taekwondo/counter-kicking/
- Sportdify — drill *Counter kicks off the back leg*: https://sportdify.com/drills/taekwondo/counter-kicks-off-the-back-leg
- Frank Murphy — *Counter Attacking Sparring Option*: https://frankmurphysmasterclass.com/2013/07/taekwondo-counter-attacking-sparring-option/
- Coaching Taekwondo — *Counter-Attack*: http://coachingtaekwondo.blogspot.com/2009/06/counter-attack.html
- Park & Jung (2020), *Effects of back-step footwork on taekwondo roundhouse kick for the counterattack* (EURJHM): https://www.eurjhm.com/index.php/eurjhm/article/view/538

### 3.1 Nguyên tắc cốt lõi
1. **"Let it land, then answer"** — phản **ngay khi bàn chân đối phương đang hạ** (hồi đòn): họ không thể đá tiếp hay tránh đi được. ← chính là **cửa sổ phản đòn 0,3–0,5 s** trong PROMPT.
2. **Lùi vừa đủ, không lùi quá xa**: "nếu lùi quá xa sẽ mất khoảng cách phản đòn hoặc tạo khoảng cách cho đối phương tấn công tiếp" (Sang H. Kim). Lùi **2/3 quãng thông thường** với đối thủ hit-and-run.
3. **Đọc *chamber* (động tác thu chân), không đọc cú đá**: khi cú đá nhận diện được thì cửa sổ đã mất ½. Dấu hiệu: đầu gối nâng thẳng = tống trước/cut; đầu gối nâng & xoay = vòng cầu; vai xoay nhưng hông đóng = **giả đòn → đừng phản**.
4. **2 câu trả lời đủ cả trận**: (a) **cut kick chân trước** chặn ngay khi đối phương dồn trọng tâm — chặn/làm đứt đòn; (b) **roundhouse/chữ sau chân sau** — đợi 1 nhịp, đá vào khoảng trống đòn đối phương vừa mở ra.
5. **Phản trực tiếp** (không đổi vị trí, nhanh) vs **phản gián tiếp** (dùng footwork né rồi phản) — game cần cả 2.
6. **Nhìn thấy tín hiệu trước khi đối phương ra đòn**: "shoulders turn more than usual or he sinks deeper in his stance" → đó là lúc nạp đòn cho **dwit chagi (xoay sau)** counter kinh điển.
7. Không phản vào giả đòn; phản lúc mình đang ở gót chân (khởi động chậm) → luôn nhún trên mũi chân.

### 3.2 Áp thẳng vào thiết kế game (mục 7 PROMPT)
| Nguyên tắc thật | Biểu hiện trong game |
|---|---|
| Đọc chamber = "tin hiệu khởi động" | Mỗi đòn có **telegraph**: vai/hông xoay, chân sau nhấc — thấy rõ 0,15–0,3 s trước |
| Hồi đòn = không đỡ được | **Cửa sổ phản đòn 0,3–0,5 s** sau cú hụt: đối thủ không block được, chữ "PHẢN ĐÒN!" |
| Lùi vừa đủ | Bước lùi cố định **0,6–0,8 tầm chân** (≈ 0,9–1,2 m), thời gian **0,25–0,4 s** |
| Né bằng khoảng cách thật | Hitbox của đối thủ đuổi theo; **lùi đúng lúc → cú đá đi qua chỗ mình vừa đứng** |
| Lùi sớm/muộn | Sớm → đối thủ chỉnh hướng đuổi; muộn → dính đòn. Né hoàn hảo = **lùi trong ~0,1 s cuối** → cửa sổ phản đòn +0,15 s |
| Liên hoàn N cú = N nhịp | Nhịp đều 0,3–0,5 s/cú → đếm 1–2 rồi lùi 2 bước |
| Cut kick chặn giữa đòn | Đòn **cut kick** khởi động ngắn → phản nhanh, khó bị chặn |

---

## 4. Quyết định thiết kế chốt lại cho các milestone sau

1. **Nhịp**: `BEAT = 0.4 s`; nhún liên tục; vòng tròn dưới chân hiển thị nhịp ở mức Dễ.
2. **Bước lùi**: 1 nhịp = 0,6–0,8 tầm chân, thời gian 0,3 s cố định; gạt joystick nhanh ra sau / chạm nhanh phím lùi / vuốt nhanh về sau.
3. **Đòn**: đủ bộ dollyo/ap/yeop/naeryo/huryeo/dwit/dwi huryeo/dubal dangsung + jireugi; mỗi đòn đá có biến thể GIÁP/MẶT; MẶT chậm hơn 15% và hở hơn.
4. **Phản đòn**: cửa sổ 0,3–0,5 s, né hoàn hảo +0,15 s, điểm theo luật (không cộng thêm), đối thủ không đỡ được trong cửa sổ.
5. **Luật**: áp dụng §1 (2026) — **hiệp 90s mặc định (TD-adjustable, có cài 120s/60s), đá xoay mặt 6 điểm, thắng sớm 20 từ hết hiệp 2/trong hiệp 3, gam-jeom bị động 10s cuối = +2 điểm**.
6. **AI**: dùng chính cơ chế lùi nhịp–phản đòn; đọc chamber (telegraph) chứ không đọc input người chơi; độ trễ phản xạ theo độ khó.
7. **HUD**: layout bảng điểm kiểu truyền hình (điểm xanh/đỏ, đồng hồ, hiệp, gam-jeom) + banner thông báo kiểu "INSTANT VIDEO…".

## 5. Hạn chế của nghiên cứu (trung thực)
- Chưa đo được bằng frame 60fps: thời gian nhún, thời gian khởi động→trúng chỉ là **ước lượng** (video bị YouTube cắt phiên sau 15–40s, không tua được khi đang phát → chỉ chụp được frame đơn lẻ + 1 chuỗi 16 frame).
- Không trích audio → không xác định loại gam-jeom cụ thể từng tình huống.
- 3 frame của M3 bị đen; một số chi đọc bảng điểm chỉ mức tin cậy trung bình (đã cross-check nhiều lần).
- **Không tải video, không trích chuyển động** — đúng quy định PROMPT.md.

## 6. Bổ sung 23/12/2026 — đo từng khung hình và chọn bộ đòn
Chung kết nam +80 kg Paris 2024 (YouTube, chỉ xem):
- Nhấc chân → chạm khoảng 0,36 giây, chạm → đặt chân khoảng 0,36 giây; chân duỗi không bao giờ đứng yên hẳn.
- Chân trước đá nhiều nhất. Người ngả sau 25–30°, gối trụ hơi chùng. Trúng giáp hầu như không gập người, chỉ xoay vai và lùi nửa bước.

Tần suất đòn trong các nghiên cứu đã đọc:
- Đá tạt 63–73% tổng số đòn; đá cắt/đạp 7–9%; đá xoay sau khoảng 8%; chẻ 3–9% (PMC6914813, core.ac.uk/download/328026417.pdf).
- Giải Grand Prix Muju 2025: đá tạt nhiều nhất, sau đó là đá cắt.

→ (cũ) gộp còn 4 nút. Từ 23/12 mỗi đòn một nút đánh số, xem COMBAT.md.

## 7. Bổ sung 23/12/2026 (lần 2) — luật phạt, màn vào sân, đồ hoạ truyền hình
Luật:
- Luật WT hiệu lực 01/06/2026 (Điều 14) **không ghi** "lùi 3 bước là phạt". Luật phạt việc lùi để tránh đánh hoặc câu giờ, quay lưng, ra vạch, ngã, nhấc chân cản từ 4 lần, và cả hai đứng im sau lệnh "Gong-gyeok".
- Một trang câu lạc bộ (nbtkda.com/olympic-rules, theo luật 2020) ghi "lùi hoặc đi ngang 3 lần mà không tấn công" là lỗi. Game lấy con số này làm ngưỡng lùi né cho dễ hiểu.

Truyền hình, chung kết nam −68 kg Paris 2024 (youtube.com/watch?v=J32nYNVltWs, chỉ xem):
- Vào sân: ôm mũ, vẫy tay, có bảng tên phía dưới; chào nhau rồi mới đội mũ.
- Máy quay thấp ngang thảm, ống kính dài nên khán đài nhoè; hai người đi vòng và đổi bên liên tục.
- Bảng điểm nhỏ ở góc trên trái: tên giải, hai dòng màu, cột điểm từng hiệp, thẻ tên đòn vừa ghi điểm, đồng hồ có số lẻ khi dưới 10 giây.
- Thảm tím nhạt, dải vạch trắng rộng, viền tím đậm.

## 8. Bổ sung 24/12/2026 — hệ thống giải cho chế độ Giải đấu

Đọc trực tiếp từ hai văn bản: *WT Ranking Bylaw* (hiệu lực 30/09/2024) và *Qualification System – LA28, Taekwondo* (bản 12/05/2026).

| Việc | Luật thật | Trong game |
|---|---|---|
| Hệ số | G-1 giải mở rộng và đại hội khu vực (SEA Games), G-2 giải mở rộng lớn, G-4 châu lục và đại hội châu lục (ASIAD), G-6 Grand Prix, G-10 chung kết Grand Prix, G-14 thế giới, G-20 Olympic | Giống. Bỏ G-3 và giải thế giới |
| Điểm | Nhất = G × 10; nhì, ba, năm: mỗi bậc còn 60%; từ hạng 9: mỗi bậc còn 70%. Olympic có bảng riêng | Giống. Chung kết Grand Prix dùng bảng chung (thật ra chỉ có một huy chương đồng) |
| G-1 tới G-3 | Phải thắng ít nhất một trận mới có điểm, được miễn đấu không tính | Giống |
| Hạn của điểm | Sau 12 tháng còn 50%, hết sau 24 tháng; xoá sạch mỗi 2 năm; trần 40 điểm một năm cho G-1 tới G-4 | Giảm 50% rồi hết; không xoá sạch, không có trần |
| Suất Olympic | 16 người mỗi hạng cân: top 5 thế giới, 1 từ Grand Slam, 9 từ vòng loại châu lục (mỗi châu 2, châu Đại Dương 1), còn lại chủ nhà và đặc cách | Giống; suất cuối lấy theo xếp hạng |
| Đấu vớt | Chỉ ở Olympic: người thua hai võ sĩ vào chung kết đánh với nhau, người thắng gặp người thua bán kết nhánh kia để tranh đồng | Giống |
| Hạt giống | Theo xếp hạng, còn lại bốc thăm | Tối đa 8 hạt giống, xếp theo sức mạnh của nước (thành tích 2023–2026, xem dưới); nhóm 3–4 và 5–8 bốc thăm chỗ |

Là quy ước của game, không phải luật: ngưỡng điểm hoặc hạng để vào từng giải (3 điểm, top 32, top 10), cách tính sức mạnh của mỗi nước, số người mỗi giải (8 / 16 / 32), mỗi nước một võ sĩ.

**Bổ sung cùng ngày: Đại hội toàn quốc, ASIAD, hai giải tích điểm**

| Giải | Thật | Trong game |
|---|---|---|
| [Đại hội toàn quốc 2026](https://voh.com.vn/the-thao/taekwondo-tp-ho-chi-minh-lap-hat-trick-nhat-toan-doan-tai-dai-hoi-the-thao-toan-quoc-2026-683183.html) | Taekwondo, theo [cổng thông tin đại hội](https://congthongtindaihoi.indivisys.vn/vi/bang-xep-hang) (Theo môn đấu → Taekwondo), vàng-bạc-đồng: TP.HCM 7-3-3, Đà Nẵng 4-3-3, Hà Nội 3-3-2, Vĩnh Long 3-0-3, Gia Lai 2-2-3, Lâm Đồng 2-1-2, Đồng Tháp 1-1-4, An Giang 1-1-1, Sơn La 1-0-2, Quân đội 0-2-2, Công an 0-2-0, Quảng Ninh 0-1-4, Hưng Yên và Thanh Hóa 0-1-2, Huế, Lai Châu và Lào Cai 0-1-0, Cần Thơ và Khánh Hòa 0-0-3, Cà Mau, Đồng Nai, Hải Phòng và Nghệ An 0-0-2, Thái Nguyên 0-0-1; dự mà không có huy chương: Đắk Lắk, Lạng Sơn, Phú Thọ, Quảng Ngãi, Tây Ninh; không dự: Bắc Ninh, Cao Bằng, Điện Biên, Hà Tĩnh, Ninh Bình, Quảng Trị, Tuyên Quang | 36 đoàn: [34 tỉnh thành](https://baolamdong.vn/danh-sach-34-tinh-thanh-cua-viet-nam-theo-vung-mien-394955.html), Công an, Quân đội; 8 đoàn yếu nhất đấu vòng loại |
| [SEA Games 33](https://en.wikipedia.org/wiki/Taekwondo_at_the_2025_SEA_Games) | Vàng: Thái Lan 10, Việt Nam 4, Philippines 2, Indonesia 2, Malaysia 1, Singapore 1 | Đủ 11 nước, sức mạnh theo thứ tự này |
| [ASIAD 2026](https://en.wikipedia.org/wiki/Taekwondo_at_the_2026_Asian_Games) | 35 nước, tối đa 16 người mỗi hạng cân (80 kg: 16 nước, 68 kg: 15 nước). Suất: top 7 giải châu Á cùng năm, chủ nhà, 1 đặc cách | 16 nước; vào tứ kết giải châu Á, hoặc top 32 thế giới |
| [Grand Prix 2026](https://www.taekwondo-oezer.de/wp-content/uploads/Turniere/20261128-29-WT-World-Grand-Prix-Finale-2026-Ausschreibung.pdf) | Ba chặng Rome, Muju, Paris; chung kết lấy nhất và nhì mỗi chặng, còn lại theo xếp hạng | Giống |
| [Grand Slam](https://baike.baidu.com/en/item/World%20Taekwondo%20Grand%20Slam%20Champions%20Series%20Challenge%20Tournament/6670903) | Challenge lấy 2 người mỗi hạng cân vào Final; cộng điểm hai năm, nhất bảng có vé Olympic | Cộng trong một mùa; điểm từng hạng không thấy công bố nên tự đặt (nhất 100) |

Quy ước của game: sức mạnh 36 đoàn xếp theo đúng bảng trên, đoàn không dự là yếu nhất. Tên võ sĩ ghép ngẫu nhiên từ họ và tên phổ biến mỗi nước, đã đối chiếu không trùng 261 vận động viên dự các giải lấy làm nguồn.

**Bổ sung: tên giải, số nước, đồ mặc trên bục**

- Lịch: ngoài đời Đại hội toàn quốc, ASIAD, Olympic cách nhau 4 năm, SEA Games 2 năm. Game dồn vào một mùa để người chơi thấy trọn đường lên Olympic; giải vô địch thế giới bỏ, đích là Olympic.
- Giải mở rộng dùng tên thật: Vietnam Open (G-1) và Korea Open (G-2), theo [lịch ATU 2026](https://asiantaekwondo.org/gboard/data/calendar/ATU_2026%20Event%20Schedule_17th.pdf) và [điều lệ Chuncheon Korea Open 2026](https://www.taekwondo-oezer.de/wp-content/uploads/Turniere/20260720-21-Chuncheon-Korea-Open-2026-Ausschreibung.pdf).

| Giải | Số nước thật | Trong game |
|---|---|---|
| Giải mở rộng | Không thấy số của Vietnam Open và Korea Open 2026. Cùng hệ số G-2: [Indonesia Open 2026](https://voi.id/en/sports/586822) có 36 nước, 478 võ sĩ | 32 nước |
| Vô địch châu Á 2026 | [43 nước](https://www.ubpost.mn/a/13793), 1.318 võ sĩ, tính cả quyền và biểu diễn | Ghi 43 nước, nhánh 32 người |
| ASIAD 2026 | 35 nước, tối đa 16 người mỗi hạng cân | Ghi 35 nước, nhánh 16 người |
| Grand Prix 2026 | Tối đa 32 người mỗi hạng cân ([điều lệ chặng Paris](https://worldtkd.simplycompete.com/files/eventDocuments/200ec9d3-8eab-4358-ad97-f9952019b193.pdf)); [Muju 247 người, 8 hạng cân](https://mundotaekwondo.com/?p=71039) | 32 người |
| [Olympic 2024](https://en.wikipedia.org/wiki/Taekwondo_at_the_2024_Summer_Olympics) | 60 nước, 16 người mỗi hạng cân (chưa kể đặc cách) | Ghi 60 nước, nhánh 16 người |

- Trên bục: xem ảnh trao giải, võ sĩ mặc võ phục, không mang giáp; ở giải quốc tế thường khoác hoặc giơ quốc kỳ. Không tìm thấy điều luật nào bắt buộc. Game: giải trong nước và giải nhóm bạn chỉ mặc võ phục, giải quốc tế thì khoác cờ.

**Bổ sung: sức mạnh các nước theo thành tích 2023–2026**

- Điểm một nước = tổng (vàng + 0,6 bạc + 0,36 đồng) × hệ số giải × độ gần. Độ gần: 2026 là 1; 2025 là 0,85; 2024 là 0,7; 2023 là 0,5. Sức mạnh = 1000 + 950 × ln(1 + điểm/6) / ln(1 + điểm Hàn Quốc/6). Không có huy chương thì 1000.
- Hệ số: [Olympic 2024](https://en.wikipedia.org/wiki/Taekwondo_at_the_2024_Summer_Olympics) 20; vô địch thế giới [2025](https://en.wikipedia.org/wiki/2025_World_Taekwondo_Championships), [2023](https://en.wikipedia.org/wiki/2023_World_Taekwondo_Championships) 14; ASIAD [2026](https://en.wikipedia.org/wiki/Taekwondo_at_the_2026_Asian_Games), [2022 (đấu năm 2023)](https://en.wikipedia.org/wiki/Taekwondo_at_the_2022_Asian_Games), châu Á [2026](https://en.wikipedia.org/wiki/2026_Asian_Taekwondo_Championships), [2024](https://en.wikipedia.org/wiki/2024_Asian_Taekwondo_Championships), châu Âu [2026](https://en.wikipedia.org/wiki/2026_European_Taekwondo_Championships), [2024](https://en.wikipedia.org/wiki/2024_European_Taekwondo_Championships) 4; châu Mỹ [2026](https://es.wikipedia.org/wiki/Campeonato_Panamericano_de_Taekwondo_de_2026), [2024](https://es.wikipedia.org/wiki/Campeonato_Panamericano_de_Taekwondo_de_2024), [đại hội 2023](https://en.wikipedia.org/wiki/Taekwondo_at_the_2023_Pan_American_Games) 3; châu Phi [2026](https://fr.wikipedia.org/wiki/Championnats_d%27Afrique_de_taekwondo_2026), [đại hội 2023](https://en.wikipedia.org/wiki/Taekwondo_at_the_2023_African_Games) 2; [SEA Games 2025](https://en.wikipedia.org/wiki/Taekwondo_at_the_2025_SEA_Games) 1; [Thái Bình Dương 2023](https://en.wikipedia.org/wiki/Taekwondo_at_the_2023_Pacific_Games) 0,2.
- Thiếu: châu Phi 2024, châu Đại Dương 2024 và 2026, các chặng Grand Prix (không tìm thấy bảng huy chương). Châu Mỹ 2024, 2026 đếm từ danh sách từng hạng cân. Hệ số và công thức là của game.
- Kết quả trận không có mình: hơn 100 điểm thì thắng 64%, hơn 400 thì 91%. Thắng thua làm sức mạnh lên xuống, qua mùa kéo 30% về mức thật.
- Độ khó của đối thủ chỉ theo sức mạnh của họ, không cộng thêm theo giải hay theo vòng.
