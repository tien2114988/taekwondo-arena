# PLAN — Game đối kháng Taekwondo 3D (Three.js + Vite)

Mục tiêu: game TKD 3D chạy trên trình duyệt, luật WT rút gọn, deploy GitHub Pages.

## Milestones

| M | Nội dung | Trạng thái |
|---|----------|-----------|
| M1 | Scaffold Vite + Three.js, sàn đấu bát giác, camera 2.5D, ánh sáng, khán đài, bảng điểm | ⏳ đang làm |
| M2 | Tải animation Mixamo (FBX), load nhân vật + AnimationMixer + crossFade | ⬜ chờ đăng nhập Adobe |
| M3 | Di chuyển, điều khiển (P1/P2/gamepad), đòn đánh, state machine võ sĩ | ⬜ |
| M4 | Hitbox/hurtbox, tính điểm, luật WT, hiệp đấu, gam-jeom | ⬜ |
| M5 | AI đối kháng, chế độ 2 người | ⬜ |
| M6 | UI tiếng Việt, âm thanh Web Audio, hiệu ứng (hit-stop, slow-mo, hạt) | ⬜ |
| M7 | Unit test Vitest, tối ưu 60fps, git, GitHub Pages deploy | ⬜ |

## Quy ước kỹ thuật
- JS ES modules thuần, không framework.
- Three.js `^0.187`, Vite `^8`, Vitest `^4`.
- Cấu trúc: `src/core`, `src/fighters`, `src/combat`, `src/ai`, `src/ui`, `src/audio`.
- Asset: `public/assets/animations/*.fbx`, âm thanh tổng hợp bằng Web Audio API.
- Fallback: nếu không tải được Mixamo → mô hình nhân vật dựng procedural trong code
  (nhân vật có xương + animation tự viết) để game luôn chạy được.

## Tiến độ
- [x] M1.1 Scaffold Vite + cấu trúc thư mục
- [x] M1.2 Sân khấu: sàn bát giác WT, viền, đèn, khán đài, bảng điểm
- [x] M1.3 Camera side 2.5D tự zoom
- [x] M1.4 Build + mở trên Chrome, không lỗi console

## M2 — Mixamo
- [ ] Trạng thái: Mixamo **chưa đăng nhập** → cần người dùng đăng nhập Adobe
- [ ] Chọn nhân vật Y Bot, tải "With Skin" → character.fbx
- [ ] Tải 15 animation "Without Skin" → đổi tên → public/assets/animations/
- [ ] Ghi chú animation thiếu vào ASSETS.md
