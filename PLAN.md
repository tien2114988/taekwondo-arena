# PLAN — Game đối kháng Taekwondo 3D (Three.js + Vite) — PHIÊN MỚI (ưu tiên điện thoại)

Xem `PROMPT.md` cho spec đầy đủ. Bản cũ (M1–M7 theo spec trước) đã deploy tại
https://tien2114988.github.io/taekwondo-arena/ — dùng làm nền tảng, mở rộng theo spec mới.

## Milestones

| M | Nội dung | Trạng thái |
|---|----------|-----------|
| M0 | Nghiên cứu WT: luật chính thức + ≥3 trận YouTube + bài phản đòn → `RESEARCH.md` | ✅ |
| M1 | Scaffold/điều chỉnh: cấu trúc `src/input`, PWA (manifest/SW/icon), ép ngang, camera, sàn | ✅ |
| M2 | Nhân vật: người MakeHuman + võ phục mô phỏng vải trong Blender (`scripts/blender`) → rig tự động lên skeleton Mixamo → GLB | ✅ |
| M3 | NHỊP, lùi 1 nhịp, đòn, giáp/mặt, điều khiển **cảm ứng + bàn phím** | ✅ |
| M4 | Hitbox, luật, hiệp, né theo khoảng cách thật, cửa sổ phản đòn, né hoàn hảo, `config.js` + `COMBAT.md` | ✅ |
| M5 | AI dùng cơ chế lùi nhịp–phản đòn (chế độ 2 người đã bỏ ngày 23/12) | ✅ |
| M6 | UI + chế độ Tập luyện 5 bài + âm thanh + hiệu ứng | ✅ |
| M7 | Tối ưu điện thoại, test desktop + giả lập (iPhone 14/Pixel 7), deploy, báo cáo | 🟡 còn thử máy thật |
| M8 | Đấu online: ghép trận, phòng riêng, máy cùng trình sau 5 giây, bảng xếp hạng (`src/net`, `src/ui/lobby.js`, `server/`) | ✅ |

## Quy ước kỹ thuật
- JS ES modules thuần, Three.js, Vite, Vitest; **GLB + Draco/meshopt + GLTFLoader** (chuyển từ FBX).
- Cấu trúc: `src/core, fighters, combat, ai, input, ui, audio`.
- Toàn bộ thông số nhịp/lùi/phản đòn/né hoàn hảo/frame data → **`src/combat/config.js`**; bảng frame → `COMBAT.md`.
- Không asset trả phí → ghi `ASSETS.md`; không logo WT/Olympic, không VĐV thật. UI tiếng Việt.
- Sau mỗi M: `npm run build` + dev `--host` in IP LAN, test desktop + giả lập điện thoại, console sạch, commit.

## Tiến độ

### M0 — Nghiên cứu taekwondo ✅
- [x] Lưu `PROMPT.md`
- [x] Luật WT chính thức: PDF 81 trang "in force as of June 1, 2026" → `research/wt2.pdf|txt`
      **Lệch mục 8 (đã cập nhật vào RESEARCH.md §1):** 3 hiệp × **2 phút**/nghỉ 1 phút (không phải 60s/10s);
      **đá xoay trúng MẶT = 6 điểm** (không phải 5); thắng sớm 20 điểm **chỉ từ hết hiệp 2 / trong hiệp 3**;
      gam-jeom bị động trong **10 giây cuối hiệp → +2 điểm** cho đối thủ; luật cho phép TD chọn 60s/90s/120s mỗi hiệp.
- [x] Xem 3 trận WT (chung kết Paris 2024 −58kg/−49kg/−68kg), 14+ screenshot + chuỗi 16 frame → `research/shots/`, `research/shots-notes.md`
      (YouTube chặn seek khi phát → phải mở lại trang với `&start=`; seekTo/playbackRate giết video)
- [x] Bài kỹ thuật phản đòn (Sang H. Kim, Mat Manual, Sportdify, Frank Murphy, EURJHM 2020)
- [x] `RESEARCH.md`: bảng đòn Hàn/Việt, nhịp 0,4s, bước lùi, 3 mẫu phản đòn, layout bảng điểm, ứng dụng thiết kế

### M1–M6 ✅
Khác với spec, cần biết:
- **Rig:** không dùng Mixamo Auto-Rigger; `scripts/build-character.mjs` tự gắn xương nên không phải đặt marker tay.
- **Đòn và thế đứng:** mocap rút vào `src/fighters/motion.json` (đòn: karate B0367; thế thủ, trúng đòn: Mixamo; đạp, chẻ, đẩy: dựng tay theo video), chỉnh theo video (tay thấp, đứng cao, chân tới đúng điểm chạm) trong `poses.js`.
- **Hitbox:** đặt theo điểm vươn trong `config.js`, IK kéo bàn chân tới đúng điểm đó (không đọc ngược từ xương).

### M7 🟡
- [x] Unit test, build, offline (tắt server rồi tải lại), giả lập 740×360 và 844×390 có cảm ứng, xoay dọc
- [x] 22/12: chơi thử Safari trên iPhone giả lập (iOS 27.2): menu, 1 người, 2 người, xoay máy
- [ ] Thử trên điện thoại thật (iOS Safari, Android)
- [x] 22/12: thay nhân vật, sân, khán giả, thêm trọng tài; sửa dáng đòn theo video; luật thắng 2/3 hiệp
- [x] 22/12 (lần 2): người MakeHuman, động tác từ mocap, trọng tài tách khi ôm sát
- [x] 22/12: deploy GitHub Pages
- [x] 23/12: đòn lấy từ mocap võ sĩ (B0367, CC0), chuyển động tác không gãy vận tốc, bàn chân ghim sàn (`feet.js`), vạt áo và đai đung đưa; 11 đòn/7 nút → 10 đòn/4 nút (ĐÁ, CẮT, XOAY, ĐỠ)
- [x] 23/12 (lần 2): đi lại hai chiều và đi vòng, ra vạch bị phạt, cùng đá cùng ghi điểm, trọng tài dừng trận để phạt, màn vào sân, bảng điểm và thống kê kiểu truyền hình, thảm tím, xoá phông khán đài
- [x] 23/12 (lần 3): 8 nút đòn theo tên ở phòng tập (vòng cầu, chẻ/đạp, tuýt, đấm, áp sát/đẩy, lái, 360), luật 5 giây và lỗi đẩy, thế thủ và dáng đi thẳng, khuôn mặt vẽ trên GPU, 8 bài tập
- [x] 23/12 (lần 4): bỏ chiếu chậm và đứng hình, đòn nhanh hơn ~20%, gộp tuýt/lái thành 1 nút (còn 7 nút đòn), dựng lại đạp và chẻ theo video, bỏ chế độ 2 người, máy phản xạ nhanh và trả đòn nhiều hơn
- [x] 23/12 (lần 5): màn hình cảm ứng còn 4 nút; đỡ, áp sát, đẩy tự động; 360 = giữ tới + nút 2; đấm = nút 1 khi áp sát

---
## Tham khảo: milestone bản cũ (đã hoàn thành, spec trước)
| M | Nội dung | Trạng thái |
|---|----------|-----------|
| M1 | Scaffold Vite + Three.js, sàn bát giác, camera 2.5D, ánh sáng, khán đài, bảng điểm | ✅ |
| M2 | Animation Mixamo FBX, AnimationMixer + crossFade, võ phục/giáp/đai, hitbox theo xương | ✅ |
| M3 | Di chuyển, điều khiển P1/P2/gamepad, đòn, state machine | ✅ |
| M4 | Hitbox/hurtbox, tính điểm, luật WT, hiệp, gam-jeom | ✅ |
| M5 | AI đối kháng, chế độ 2 người | ✅ |
| M6 | UI tiếng Việt, âm thanh Web Audio, hiệu ứng | ✅ |
| M7 | 62 unit test Vitest, CI Pages, deploy → https://tien2114988.github.io/taekwondo-arena/ | ✅ |

Chi tiết từng mục xem lịch sử git (commit `3ba87c5`…`30e5f7e`).
