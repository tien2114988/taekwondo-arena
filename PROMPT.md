Bạn là game developer chuyên nghiệp. Hãy tự xây dựng END-TO-END một game
đối kháng Taekwondo 3D chạy trên trình duyệt, ƯU TIÊN CHƠI TRÊN ĐIỆN THOẠI
(vẫn chơi được trên máy tính), rồi deploy lên mạng miễn phí.

Linh hồn của game: cảm giác giữ nhịp – lùi nhịp né đòn – phản đòn như
taekwondo thi đấu thật (xem mục 7). Mọi quyết định thiết kế phải phục vụ
cảm giác này.

==================================================
## 0. NGUYÊN TẮC LÀM VIỆC
==================================================
- Làm việc tự động, KHÔNG hỏi lại tôi. Gặp lỗi thì tự debug và sửa.
- CHỈ DỪNG LẠI chờ tôi trong các trường hợp:
  1. Cần đăng nhập tài khoản (Adobe/Mixamo, Hugging Face, GitHub...).
  2. Đặt marker khi rig nhân vật trên Mixamo Auto-Rigger.
  3. Cần cấp quyền cài đặt phần mềm hệ thống.
  Khi dừng: nói rõ tôi cần làm gì, làm xong tôi sẽ gõ "xong".
- Prompt này được lưu ở PROMPT.md. Nếu phiên làm việc bị ngắt, đọc lại
  PROMPT.md + PLAN.md và tiếp tục từ milestone đang dở.
- Không dùng asset trả phí. Ghi nguồn + giấy phép mọi asset vào ASSETS.md.
- Không dùng logo/thương hiệu WT, Olympic, tên hoặc hình ảnh vận động
  viên thật trong game.
- Toàn bộ giao diện game bằng tiếng Việt.

==================================================
## 1. CÔNG NGHỆ
==================================================
- Three.js + Vite, JavaScript thuần (ES modules).
- Model/animation định dạng GLB (chuyển từ FBX), nén meshopt/Draco.
- GLTFLoader + AnimationMixer, crossFade mượt giữa các trạng thái.
- Âm thanh tự sinh bằng Web Audio API: trúng thân (bịch), trúng đầu
  (chát), tiếng gió khi đá hụt, còi trọng tài, tiếng hô "kiap".
- Blender headless (cài nếu chưa có) để xử lý model/animation.
- Cấu trúc: src/core, src/fighters, src/combat, src/ai, src/input,
  src/ui, src/audio. Test bằng Vitest.

==================================================
## 2. M0 – NGHIÊN CỨU TAEKWONDO THI ĐẤU (làm TRƯỚC TIÊN)
==================================================
Dùng chrome-devtools MCP:
1. Đọc luật thi đấu hiện hành trên trang chính thức World Taekwondo
   (tính điểm, phạt gam-jeom, thời gian hiệp, cách phân thắng thua).
   Nếu khác mục 8 thì cập nhật theo luật mới, ghi chú lý do.
2. Tìm trên YouTube các trận WT công khai (Olympic, World
   Championships, Grand Prix). Xem ít nhất 3 trận, tua từng pha,
   chụp screenshot để PHÂN TÍCH:
   - Thế đứng, góc nghiêng người, độ cao tay, nhún nhún (ước lượng
     thời gian 1 nhịp).
   - Khoảng cách khi thăm dò vs khi ra đòn; độ dài 1 bước lùi.
   - 5–8 đòn dùng nhiều nhất, đòn nào ghi điểm nhiều nhất.
   - Tốc độ ra đòn ước lượng.
   - Các pha lùi nhịp né rồi phản đòn: lùi mấy bước, phản bằng đòn gì,
     sau bao lâu.
   - Đá liên hoàn: nhịp giữa các cú.
   - Bố cục bảng điểm truyền hình.
3. Đọc thêm bài hướng dẫn kỹ thuật/chiến thuật taekwondo thi đấu,
   đặc biệt về phản đòn (counter-attack).
4. Ghi vào RESEARCH.md: bảng đòn (tên Hàn, tên Việt, cơ chế, tốc độ,
   điểm), nhịp chân, các mẫu phản đòn, hành vi võ sĩ, link nguồn.
5. Dùng RESEARCH.md làm căn cứ cho animation, nhịp, AI đối thủ và HUD.
QUY TẮC: chỉ xem để tham khảo. KHÔNG tải video về, KHÔNG trích xuất
chuyển động từ video thi đấu, screenshot không đưa vào game.

==================================================
## 3. NHÂN VẬT VÕ SĨ TAEKWONDO
==================================================
Mục tiêu: võ sĩ mặc võ phục (dobok) trắng cổ chữ V màu đen, đai đen,
giáp thân (hogu), mũ bảo hộ cùng màu giáp, găng tay, bảo hộ ống chân.
Hai bên: Chung (giáp XANH) và Hong (giáp ĐỎ).
KHÔNG dùng ma-nơ-canh chỉ đổi màu.

### Phương án A (ưu tiên): model AI + Mixamo Auto-Rigger
1. Mở Hunyuan3D trên Hugging Face Spaces (hoặc công cụ text/image-to-3D
   miễn phí khác). Cần đăng nhập thì DỪNG chờ tôi.
   Prompt: "full body taekwondo athlete, white dobok uniform with black
   V-neck collar, black belt, red chest protector (hogu), red headgear,
   gloves, shin guards, strict T-pose, arms straight out horizontally,
   legs slightly apart, symmetrical, game character, clean topology".
2. Tải GLB, dùng Blender headless: kiểm tra tư thế, giảm dưới 20k tri,
   xuất FBX/OBJ.
3. Upload lên mixamo.com (Upload Character). Tới bước đặt marker:
   DỪNG LẠI cho tôi tự đặt.
4. Bản giáp xanh: đổi màu vùng giáp + mũ trên texture (Blender hoặc
   code), không tạo model thứ hai.
5. Chạy thử các animation, chụp screenshot. Nếu tay chân méo/xuyên
   nặng thì tạo lại, tối đa 3 lần.
6. Kiểm tra giấy phép sử dụng của công cụ tạo model, ghi vào ASSETS.md.

### Phương án B (dự phòng, tự động 100%)
Nếu A thất bại sau 3 lần: dùng Y Bot của Mixamo và
- Tô thân + tay chân trắng (võ phục), mặt/bàn tay màu da.
- Dựng bằng geometry rồi attach vào bone:
  + Giáp thân bo tròn ôm ngực-bụng → bone Spine2.
  + Mũ bảo hộ bo tròn hở mặt → bone Head.
  + Đai đen quanh hông + 2 dải buông → bone Hips.
  + Găng tay, bảo hộ ống chân → bone tương ứng.
  + Cổ áo chữ V đen trên ngực.
- Đảm bảo đồ không xuyên thân khi đá xoay, đá chẻ.

==================================================
## 4. TẢI ANIMATION TỪ MIXAMO
==================================================
- Dùng chrome-devtools MCP trên mixamo.com. Chưa đăng nhập Adobe thì
  DỪNG chờ tôi.
- Áp animation lên nhân vật đã chọn ở mục 3.
- FBX Binary, 30fps, tick "In Place" nếu có.
  File đầu "With Skin" (character), các file sau "Without Skin".
- Danh sách (tìm tên gần nhất nếu không khớp):
  Fighting Idle, Roundhouse Kick, Front Kick / Mma Kick,
  Spinning Back Kick / Spin Kick, Hurricane Kick, Axe Kick / High Kick,
  Side Kick, Punching (Jab / Straight Punch), Body Block,
  Head Hit Reaction, Body Hit Reaction, Knocked Down, Getting Up,
  Step Forward, Step Backward, Jump, Victory, Defeated.
- Sau mỗi lần tải: kiểm tra file trong Downloads, đổi tên gọn
  (vd: roundhouse_kick.fbx), chuyển vào ./raw/animations.
- CHỈ thao tác qua giao diện như người dùng thật, KHÔNG gọi API nội bộ.
- Chuyển tất cả sang GLB dùng chung 1 skeleton → ./public/assets.

==================================================
## 5. ĐÒN TAEKWONDO ĐÚNG CHẤT
==================================================
Animation Mixamo là võ chung chung/MMA, KHÔNG phải taekwondo.
Dựa trên RESEARCH.md, chỉnh để giống taekwondo thi đấu:
- Thế đứng: nghiêng ~45° so với đối thủ, nhún nhảy liên tục theo nhịp,
  tay thả thấp. Tạo bằng blend/procedural nếu không có sẵn.
- Bước lùi 1 nhịp: nhanh, gọn, giữ thế đứng nghiêng, có thể tạo
  procedural từ Step Backward.
- Tăng tốc đòn đá 1.3–1.8 lần, cắt bớt frame chuẩn bị,
  giữ frame va chạm rõ ràng.
- Đấm: CHỈ đấm thẳng (jireugi) – tay duỗi thẳng từ hông ra trước,
  ngang giáp ngực đối thủ, thu về nhanh. KHÔNG đấm vòng/móc.
  Nếu Mixamo chỉ có jab/cross kiểu quyền anh thì chỉnh cho thẳng,
  thấp ngang giáp.
- Mỗi đòn đá có 2 biến thể mục tiêu: GIÁP (thân) và MẶT (đầu).
- Tạo thêm bằng chỉnh/ghép animation (Blender headless nếu cần):
  + Đá tạt / vòng cầu (dollyo chagi) – giáp và mặt.
  + Đá cắt chân trước (ap-bal dollyo chagi / cut kick) – giáp và mặt.
  + Đá tống trước (ap chagi), đá tống ngang (yeop chagi).
  + Đá chẻ (naeryo chagi) – mặt.
  + Đá móc (huryeo chagi) – mặt.
  + Đá xoay sau (dwit chagi) – giáp.
  + Đá móc xoay (dwi huryeo chagi) / tornado kick – mặt.
  + Đá liên hoàn đổi chân (dubal dangsung) – 2 cú liên tiếp.
- Nếu ./mocap có file .fbx/.bvh (tôi tạo từ video tự quay qua
  DeepMotion/Rokoko): retarget lên skeleton, làm sạch trượt chân,
  ưu tiên dùng thay bản Mixamo. Thư mục trống thì bỏ qua.

==================================================
## 6. GAMEPLAY CƠ BẢN
==================================================
- Sàn đấu bát giác, viền rõ, đèn sân khấu, khán đài đơn giản,
  bảng điểm điện tử.
- Camera bên hông kiểu game đối kháng 2.5D, tự zoom theo khoảng cách.
- Di chuyển tiến/lùi/nhảy bước, luôn quay mặt về đối thủ.
- Hitbox gắn xương bàn chân/nắm tay; hurtbox GIÁP (thân) và MẶT (đầu).
  Chỉ tính điểm trong khung frame va chạm của đòn.
- Đấm chỉ có hitbox với hurtbox GIÁP; đấm không bao giờ nhắm/tính mặt.
- Hiệu ứng: hit-stop, slow-motion + rung camera khi trúng mặt,
  tia sáng tại điểm va chạm, số điểm bay lên, rung điện thoại.

==================================================
## 7. NHỊP, NÉ BẰNG LÙI NHỊP & PHẢN ĐÒN (CỐT LÕI – ƯU TIÊN CAO NHẤT)
==================================================
### 7.1 Hệ thống NHỊP (footwork)
- Võ sĩ luôn nhún theo nhịp (beat ~0.35–0.45s, lấy theo RESEARCH.md).
- "Lùi 1 nhịp" = bước lùi nhanh 1 bước cố định (~0.6–0.8 tầm chân).
  Thực hiện bằng: chạm nhanh phím lùi (A / mũi tên trái), hoặc gạt
  joystick ra sau, hoặc vuốt nhanh về sau.
- Bước lùi có độ dài và thời gian cố định để người chơi đoán được.
- Hiển thị nhịp kín đáo (vòng tròn dưới chân nhấp nháy theo beat)
  ở chế độ Dễ, tắt ở chế độ Khó.

### 7.2 Né bằng lùi nhịp
Quy tắc cốt lõi: đối thủ đá N cú → mình lùi N nhịp → né hết → phản đòn.
- Né dựa trên KHOẢNG CÁCH THẬT: mỗi bước lùi đưa mình ra ngoài tầm
  hitbox của cú đá đang tới, nên cú đá hụt (không dùng bất tử giả).
- Đối thủ đá 1 cú: lùi 1 nhịp đúng lúc → né → phản đòn.
- Đối thủ đá liên hoàn 2 cú: lùi 2 nhịp, mỗi nhịp né 1 cú → phản đòn
  ngay sau cú thứ 2.
- Đối thủ đá 3 cú: lùi 3 nhịp. Nếu bị dồn chạm mép sàn thì không lùi
  được nữa → phải đỡ, hoặc ra khỏi sàn và bị gam-jeom.
- Lùi SỚM quá: đối thủ kịp điều chỉnh đuổi theo. Lùi MUỘN quá: dính đòn.
- NÉ HOÀN HẢO: lùi trong khung ~0.1s cuối trước khi đòn chạm →
  slow-motion thoáng qua + cửa sổ phản đòn dài thêm ~0.15s.

### 7.3 Phản đòn
- CỬA SỔ PHẢN ĐÒN: sau khi đòn đối thủ hụt, đối thủ có ~0.3–0.5s hồi
  đòn (chân đang hạ, mất thăng bằng, không đỡ được). Ra đòn trong cửa
  sổ này = PHẢN ĐÒN.
- Phản đòn thành công: hiện chữ "PHẢN ĐÒN!", hit-stop dài hơn,
  slow-motion ngắn, rung camera, rung điện thoại. Điểm vẫn theo luật
  (không cộng thêm), nhưng đối thủ KHÔNG thể đỡ.
- Các mẫu phản đòn phải làm tốt:
  + Lùi 1 nhịp + đá tạt giáp.
  + Lùi 1 nhịp + đá tạt mặt.
  + Lùi 2 nhịp (né liên hoàn 2 cú) + đá tạt giáp/mặt.
  + Lùi nhịp + đá cắt chân trước.
  + Lùi nhịp + đá xoay sau (phản kinh điển khi đối thủ lao vào).
  + Áp sát sau khi né + đấm thẳng giáp.

### 7.4 Thiết kế đòn để phản đòn được
- Mỗi đòn có 3 pha rõ ràng: khởi động (nhìn thấy được, có tín hiệu như
  vai/hông xoay, chân sau nhấc), va chạm, hồi đòn.
- Đòn nhanh (cut kick, đấm) khởi động ngắn, hồi ngắn → khó phản.
- Đòn mạnh (xoay, chẻ, đòn MẶT) khởi động dài, hồi dài → dễ bị phản.
  Đòn MẶT chậm hơn đòn GIÁP ~15% và hở hơn khi hụt (rủi ro cao – điểm cao).
- Đá liên hoàn có nhịp đều để người chơi đếm được 1–2 và lùi theo.
- Ghi bảng frame data (khởi động / va chạm / hồi / tầm đánh / điểm)
  cho từng đòn vào COMBAT.md, chỉnh cho cân bằng.
- Mọi thông số (độ dài nhịp, độ dài bước lùi, cửa sổ phản đòn, cửa sổ
  né hoàn hảo, frame data) để trong 1 file config (src/combat/config.js)
  để tôi dễ chỉnh cảm giác sau này.

==================================================
## 8. LUẬT THI ĐẤU (cập nhật theo M0 nếu luật mới khác)
==================================================
- Đấm thẳng trúng giáp: 1 điểm. Không có đấm vào mặt.
- Đá trúng giáp: 2 điểm | Đá xoay trúng giáp: 4 điểm.
- Đá trúng mặt: 3 điểm | Đá xoay trúng mặt: 5 điểm.
- Đá liên hoàn: mỗi cú trúng tính điểm riêng.
- Gam-jeom (đối thủ +1): ra khỏi sàn, ngã không do đòn, thụ động/né
  tránh quá 10 giây.
- 3 hiệp x 60 giây, nghỉ 10 giây giữa hiệp.
- Thắng sớm: chênh 20 điểm hoặc đối thủ nhận 10 gam-jeom.
- Hòa: hiệp vàng (golden point), ai ghi điểm trước thắng.

==================================================
## 9. CHẾ ĐỘ CHƠI, ĐIỀU KHIỂN & AI ĐỐI THỦ
==================================================
- Chế độ: 1 người vs máy (Dễ / Trung bình / Khó), 2 người chung thiết
  bị, Tập luyện (mục 11).

### Điện thoại (ưu tiên)
- Tự phát hiện cảm ứng, hiện điều khiển ảo:
  + Trái: joystick ảo (trái/phải di chuyển, gạt nhanh ra sau = lùi
    1 nhịp, kéo lên = chọn mục tiêu MẶT).
  + Phải: nút tròn lớn TẠT, CẮT, TỐNG, CHẺ, XOAY, ĐẤM, ĐỠ.
  + Bấm nút = đá GIÁP; kéo joystick lên + bấm nút = đá MẶT.
- Tuỳ chọn điều khiển vuốt ở nửa phải: vuốt ngang = đá tạt,
  vuốt lên = tống, vuốt xuống = chẻ, vẽ vòng = xoay, chạm = đấm thẳng,
  giữ = đỡ, vuốt chéo lên = đòn MẶT, vuốt nhanh về sau = lùi 1 nhịp.
- Nút ≥ 64px, bán trong suốt, rung phản hồi (navigator.vibrate).
- Cài đặt: kích thước/độ mờ nút, bật/tắt rung, kiểu nút hoặc vuốt.
- 2 người trên điện thoại: mỗi người một nửa màn hình (máy nằm ngang).

### Máy tính
- P1: A/D di chuyển (chạm nhanh A = lùi 1 nhịp), W nhảy bước,
  J đấm thẳng, K đá tạt, L đá tống, O đá cắt, I đá chẻ, U đá xoay,
  S đỡ. Giữ W + đòn đá = đòn MẶT.
- P2: mũi tên di chuyển, Numpad cho đòn.
- Hỗ trợ tay cầm (Gamepad API).

### AI đối thủ
- State machine dựa trên RESEARCH.md: thăm dò bằng chân trước, giữ
  khoảng cách, áp sát, tấn công, đá liên hoàn, giả đòn, phòng thủ,
  lùi nhịp né và phản đòn.
- AI dùng CHÍNH cơ chế lùi nhịp – phản đòn ở mục 7 với người chơi.
- Dễ: hiếm khi phản đòn, đá liên hoàn chậm có tín hiệu rõ.
- Trung bình: phản đòn khi người chơi đá hụt đòn mạnh, đá 1–2 cú.
- Khó: đá liên hoàn 2–3 cú, dồn người chơi ra mép sàn, giả đòn (nhấc
  chân rồi rút về) để dụ lùi, phản đòn nhanh.
- Công bằng: AI không đọc input người chơi trước khi đòn bắt đầu, chỉ
  phản ứng theo animation nhìn thấy + độ trễ phản xạ theo độ khó.

==================================================
## 10. TỐI ƯU ĐIỆN THOẠI & PWA
==================================================
- Ép màn hình ngang; đang dọc thì hiện "Xoay ngang điện thoại để chơi".
- Fullscreen khi bấm Chơi; xử lý tai thỏ bằng safe-area-inset.
- Chặn zoom, kéo trang, menu giữ-ngón (touch-action: none,
  user-scalable=no). UI co giãn mọi kích thước màn hình.
- Mục tiêu 60fps điện thoại tầm trung, tối thiểu 30fps máy yếu.
  Độ trễ input thấp nhất có thể (quan trọng cho lùi nhịp/phản đòn).
- Tổng dung lượng game dưới 15MB.
- Chất lượng đồ hoạ tự động (Thấp/Trung bình/Cao) theo FPS thực tế:
  giảm pixelRatio, tắt bóng đổ, giảm hạt khi máy yếu.
- Âm thanh khởi tạo sau lần chạm đầu tiên (yêu cầu của iOS).
- Màn hình loading có thanh phần trăm.
- PWA: manifest + service worker, "Thêm vào màn hình chính",
  chơi offline sau lần tải đầu. Icon taekwondo tự tạo bằng SVG.

==================================================
## 11. GIAO DIỆN & CHẾ ĐỘ TẬP LUYỆN
==================================================
- Menu chính: Chơi vs Máy, 2 Người, Tập luyện, Hướng dẫn, Cài đặt.
- HUD kiểu bảng điểm thi đấu: điểm hai bên (xanh/đỏ), đồng hồ hiệp,
  số hiệp, số gam-jeom.
- Màn hình kết quả: người thắng, thống kê đòn (số cú trúng giáp/mặt,
  số lần né, số lần phản đòn), Đấu lại / Menu.
- Hướng dẫn: điều khiển (cảm ứng + bàn phím), luật tính điểm, cách
  lùi nhịp và phản đòn.
- Chế độ Tập luyện:
  + Bài 1: đối thủ đá 1 cú → lùi 1 nhịp → phản đá tạt giáp.
  + Bài 2: đối thủ đá liên hoàn 2 cú → lùi 2 nhịp → phản đá tạt mặt.
  + Bài 3: đối thủ lao vào → lùi + đá xoay sau.
  + Bài 4: áp sát → đấm thẳng giáp.
  + Bài 5: đá cắt chân trước vào giáp và mặt.
  Có hướng dẫn chữ + mũi tên, chấm Đạt/Chưa đạt, đúng nhịp hiện "CHUẨN!".

==================================================
## 12. QUY TRÌNH & MILESTONE
==================================================
Ghi kế hoạch vào PLAN.md, cập nhật tiến độ sau mỗi bước:
  M0: nghiên cứu taekwondo (mục 2)
  M1: scaffold Vite + Three.js, sàn đấu, camera, PWA cơ bản
  M2: tạo nhân vật (mục 3) + tải/xử lý animation (mục 4, 5)
  M3: di chuyển, NHỊP, lùi 1 nhịp, đòn đánh, chọn mục tiêu giáp/mặt,
      điều khiển CẢM ỨNG VÀ BÀN PHÍM cùng lúc
  M4: hitbox, tính điểm, luật, hiệp đấu, né bằng khoảng cách,
      cửa sổ phản đòn, né hoàn hảo
  M5: AI đối thủ (có lùi nhịp + phản đòn), chế độ 2 người
  M6: UI, chế độ Tập luyện, âm thanh, hiệu ứng
  M7: tối ưu điện thoại, test, deploy

Sau MỖI milestone:
- Chạy `npm run build` và dev server với `--host`, in địa chỉ IP LAN
  để tôi mở trên điện thoại thật cùng WiFi.
- Dùng chrome-devtools MCP: test bản desktop VÀ giả lập điện thoại
  (iPhone 14, Pixel 7, màn hình ngang, bật touch); chụp screenshot,
  đọc console, giả lập phím/chạm để test đòn.
- Không lỗi console và chạy đúng mới sang milestone tiếp.
- Commit git theo từng milestone.

Unit test (Vitest) bắt buộc:
- Tính điểm giáp/mặt/xoay, luật phạt, chuyển hiệp, thắng sớm.
- Đấm chỉ tính điểm khi trúng giáp; đấm không thể nhắm mặt.
- Lùi đúng nhịp thì cú đá hụt; lùi muộn thì trúng.
- Đá liên hoàn N cú cần N bước lùi để né hết.
- Bị dồn tới mép sàn thì không lùi tiếp được.
- Phản đòn trong cửa sổ thì đối thủ không đỡ được; ngoài cửa sổ thì đỡ được.

==================================================
## 13. DEPLOY & BÁO CÁO
==================================================
- Tạo repo GitHub bằng `gh` CLI. Chưa đăng nhập thì DỪNG, hướng dẫn
  tôi chạy `gh auth login`.
- Deploy GitHub Pages bằng GitHub Actions (cấu hình base path Vite).
- Mở link đã deploy bằng chrome-devtools MCP (desktop + giả lập
  điện thoại) để xác nhận chạy được.
- Báo cáo cuối:
  + Link chơi game + link repo, hướng dẫn "Thêm vào màn hình chính".
  + Nhân vật dùng phương án A hay B, screenshot cả 2 màu giáp.
  + Bảng đòn: nguồn (Mixamo gốc / đã chỉnh / mocap), đòn còn thiếu.
  + Thông số nhịp/lùi/phản đòn hiện tại và vị trí file config.
  + Những gì chưa làm được và lý do.
  + 5 gợi ý cải thiện tiếp theo.

Bắt đầu ngay từ M0.
