# PLAN — Game đối kháng Taekwondo 3D (Three.js + Vite) — PHIÊN MỚI (ưu tiên điện thoại)

Xem `PROMPT.md` cho spec đầy đủ. Bản cũ (M1–M7 theo spec trước) đã deploy tại
https://tien2114988.github.io/taekwondo-arena/ — dùng làm nền tảng, mở rộng theo spec mới.

## Milestones

| M | Nội dung | Trạng thái |
|---|----------|-----------|
| M0 | Nghiên cứu WT: luật chính thức + ≥3 trận YouTube + bài phản đòn → `RESEARCH.md` | ✅ |
| M1 | Scaffold/điều chỉnh: cấu trúc `src/input`, PWA (manifest/SW/icon), ép ngang, camera, sàn | ⬜ |
| M2 | Nhân vật (Phương án A: HF Spaces → Blender headless → Mixamo Auto-Rigger, DỪNG cho marker; fail ×3 → Phương án B) + animation GLB chung skeleton | ⬜ |
| M3 | NHỊP, lùi 1 nhịp, đòn, giáp/mặt, điều khiển **cảm ứng + bàn phím** | ⬜ |
| M4 | Hitbox, luật, hiệp, né theo khoảng cách thật, cửa sổ phản đòn, né hoàn hảo, `config.js` + `COMBAT.md` | ⬜ |
| M5 | AI dùng cơ chế lùi nhịp–phản đòn, 2 người (mỗi người nửa màn hình) | ⬜ |
| M6 | UI + chế độ Tập luyện 5 bài + âm thanh + hiệu ứng | ⬜ |
| M7 | Tối ưu điện thoại, test desktop + giả lập (iPhone 14/Pixel 7), deploy, báo cáo | ⬜ |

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

### M1 — Scaffold + PWA ⬜
### M2 — Nhân vật + animation GLB ⬜
### M3 — Nhịp, đòn, cảm ứng + bàn phím ⬜
### M4 — Hitbox, luật, né/phản đòn, config + COMBAT.md ⬜
### M5 — AI lùi nhịp–phản đòn, 2 người ⬜
### M6 — UI, Tập luyện, âm thanh, hiệu ứng ⬜
### M7 — Tối ưu điện thoại, test, deploy, báo cáo ⬜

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
