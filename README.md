# 🥋 Đấu Trường Taekwondo 3D

Game đối kháng Taekwondo 3D chạy trên trình duyệt — **Three.js + Vite**, JS thuần,
animation nhân vật từ Mixamo, âm thanh tổng hợp bằng Web Audio API.

🎮 **[Chơi ngay](https://tien2114988.github.io/taekwondo-arena/)** · Luật WT rút gọn · 3 hiệp × 60 giây

## Tính năng

- Sàn đấu bát giác WT 8×8m, đèn sân khấu, khán đài ~700 người, bảng điểm trực tiếp.
- 2 võ sĩ (CHUNG giáp xanh vs HONG giáp đỏ), võ phục trắng + đai đen, 16 animation Mixamo.
- 6 đòn: đấm thân (1), đá tống/đá vòng cầu thân (2), đá vòng cầu đầu/đá chẻ (3), đá xoay sau (4), đá xoay đầu (5).
- Hitbox theo xương bàn chân/nắm tay, hurtbox thân + đầu; điểm chỉ tính trong khung frame hoạt động.
- Hiệu ứng: hit-stop, slow-mo + rung camera khi trúng đầu, hạt tia sáng, số điểm bay lên.
- Luật WT: gam-jeom (ra khỏi sàn, thụ động >10s, ngã không do đòn) → đối thủ +1 điểm;
  thắng sớm chênh 20 điểm hoặc 10 gam-jeom; hòa → **hiệp vàng** (điểm đầu tiên quyết định).
- Chế độ: **1 người vs máy** (Dễ / Trung bình / Khó) hoặc **2 người** trên bàn phím; hỗ trợ Gamepad.
- AI state machine: truy cận → giữ khoảng cách → ra đòn → đỡ → phản đòn.
- Âm thanh tổng hợp Web Audio: bịch, chát, gió hụt, còi trọng tài, hô “kiap”.
- Giao diện tiếng Việt: menu, hướng dẫn & luật, cài đặt âm lượng, màn hình kết quả + thống kê.

## Điều khiển

| CHUNG (P1) | Phím | | HONG (P2) | Phím |
|---|---|---|---|---|
| Di chuyển | `A` / `D` | | Di chuyển | `←` / `→` |
| Nhảy bước | `W` | | Nhảy bước | `↑` |
| Đỡ | `S` | | Đỡ | `↓` |
| Đấm | `J` | | Đấm | `Numpad1` |
| Đá vòng cầu | `K` | | Đá vòng cầu | `Numpad2` |
| Đá tống | `L` | | Đá tống | `Numpad3` |
| Đá chẻ | `I` | | Đá chẻ | `Numpad4` |
| Đá xoay | `U` | | Đá xoay | `Numpad5` |
| Đá vòng cầu đầu | `K` + `W` | | Đá vòng cầu đầu | `Numpad2` + `↑` |

Gamepad: stick trái di chuyển, D-pad lên = bước, D-pad xuống = đỡ, A/B/X/Y/LB/RB = các đòn.

## Chạy locally

```bash
npm ci
npm run dev      # http://127.0.0.1:5173/
npm test         # unit test Vitest (luật WT, hình học, hitbox, AI)
npm run build    # build vào dist/
```

## Cấu trúc code

```
src/
  core/      engine, arena, cameraRig, input, controllers (P1/P2/gamepad)
  fighters/  assetStore (FBX Mixamo), fighter (state machine), appearance
  combat/    scoring (luật WT thuần), moves, geometry, hitbox, fx, combat
  ai/        aiController — state machine 3 mức khó
  ui/        hud, menu (tiếng Việt)
  audio/     sfx — âm thanh tổng hợp Web Audio
```

## Tài nguyên

- Nhân vật & animation: Mixamo (Y Bot) — xem `ASSETS.md` cho bảng file và animation thay thế.
- Âm thanh: tổng hợp hoàn toàn bằng Web Audio API (không có file âm thanh bên thứ ba).
