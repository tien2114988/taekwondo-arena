# 🥋 Đấu Trường Taekwondo 3D

Game đối kháng Taekwondo 3D trên trình duyệt, ưu tiên điện thoại cầm ngang. Three.js + Vite, JS thuần, chơi offline được (PWA).
Cốt lõi: **giữ nhịp → lùi nhịp cho đối thủ đá hụt → phản đòn**.

🎮 **[Chơi ngay](https://tien2114988.github.io/taekwondo-arena/)**

## Có gì

- **Đấu với máy** 3 mức, **2 người** chung máy, **Tập luyện** 5 bài lùi nhịp – phản đòn.
- 10 đòn trên 4 nút: đấm, tạt chân trước/sau (giáp hoặc mặt), chẻ, cắt, móc, xoay sau, móc xoay.
- Đi lại tự do trên cả sân: tới, lùi, vòng quanh đối thủ; máy quay đi vòng theo như truyền hình.
- Hai người đá cùng lúc thì cùng được điểm; chỉ đá cắt chặn được cú đá của đối thủ.
- Màn vào sân (vẫy tay, đi vào, chào, đội mũ), bảng điểm kiểu truyền hình, thống kê giữa hiệp và cuối trận.
- Né bằng khoảng cách thật, né hoàn hảo, đá liên hoàn 3 cú, giả đòn, đỡ.
- Luật WT 06/2026: thắng 2 trong 3 hiệp, điểm tính riêng từng hiệp, chênh 15 điểm dừng hiệp, 5 gam-jeom thua hiệp, ngã thì trọng tài đếm. Phạm lỗi thì trọng tài hô "Kal-yeo", dừng giờ, ra hiệu phạt rồi mới đấu tiếp.
- Cảm ứng (nút hoặc vuốt), bàn phím, tay cầm. Chất lượng đồ hoạ tự hạ khi máy yếu.

## Điều khiển

| | Người 1 | Người 2 | Cảm ứng |
|---|---|---|---|
| Di chuyển | `A` `D` | `←` `→` | Cần trái |
| Đi vòng quanh đối thủ | `W` `S` | `↑` `↓` | Giữ cần lên / xuống |
| Lùi 1 nhịp | chạm phím lùi | chạm phím lùi | Gạt nhanh cần ra sau |
| Nhảy bước tới | chạm hai lần phím tới | chạm hai lần phím tới | Gạt nhanh cần tới trước |
| Nhắm mặt | giữ `W` + đòn | giữ `↑` + đòn | Kéo cần lên + nút |
| Đỡ | `Space` / `I` | `Num0` / `7` | ĐỠ |
| Đá (gần: chân trước, xa: chân sau) | `J` | `Num1` / `8` | ĐÁ |
| Cắt (nhắm mặt: móc) | `K` | `Num2` / `9` | CẮT |
| Xoay | `L` | `Num3` / `0` | XOAY |
| Đấm | giữ đỡ + `J` | giữ đỡ + `Num1` | giữ ĐỠ + ĐÁ |

`Esc` tạm dừng, `Enter` bỏ qua màn vào sân và giờ nghỉ giữa hiệp.

## Chạy

```bash
npm ci
npm run dev                 # http://127.0.0.1:5173/
npm run dev -- --host       # mở thêm cho điện thoại cùng Wi-Fi
npm test
npm run build && npm run preview
```

## Cấu trúc

```
src/
  core/      engine (xoá phông), arena, màn vào sân, trọng tài, camera, cài đặt
  combat/    config (mọi thông số), combat (trọng tài), scoring (luật), fx
  fighters/  fighterCore (logic, không đồ hoạ), poses + rig (dáng, IK), fighter (hiển thị)
  ai/        aiController (3 mức), training (5 bài tập)
  input/     keyboard (+ tay cầm), touch
  ui/        hud, menu, shell (xoay ngang, PWA)
  audio/     sfx (tổng hợp Web Audio)
scripts/     dựng lại nhân vật từ raw/: human.mjs (đầu, tay, chân), bake-motion.mjs (mocap → motion.json), model.mjs (võ phục), sdf.mjs (tạo lưới), build-character.mjs (gắn xương, xuất GLB)
```

Thông số đòn: [COMBAT.md](COMBAT.md) · Nghiên cứu luật: [RESEARCH.md](RESEARCH.md) · Nguồn tài nguyên: [ASSETS.md](ASSETS.md)
