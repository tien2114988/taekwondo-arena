# 🥋 Đấu Trường Taekwondo 3D

Game đối kháng Taekwondo 3D trên trình duyệt, ưu tiên điện thoại cầm ngang. Three.js + Vite, JS thuần, chơi offline được (PWA).
Cốt lõi: **giữ nhịp → lùi nhịp cho đối thủ đá hụt → phản đòn**.

🎮 **[Chơi ngay](https://tien2114988.github.io/taekwondo-arena/)**

## Có gì

- **Đấu với máy** 3 mức, **2 người** chung máy, **Tập luyện** 8 bài: lùi nhịp – phản đòn và từng đòn.
- 8 nút đòn, bụng hoặc mặt: vòng cầu chân trước/sau, chẻ/đạp, tuýt, đấm, áp sát/đẩy, lái, xoay 360; áp sát thì có đá tạt.
- Đi lại tự do trên cả sân: tới, lùi, vòng quanh đối thủ; máy quay đi vòng theo như truyền hình.
- Hai người đá cùng lúc thì cùng được điểm; chỉ cú đạp chặn được cú đá của đối thủ.
- Màn vào sân (vẫy tay, đi vào, chào, đội mũ), bảng điểm kiểu truyền hình, thống kê giữa hiệp và cuối trận.
- Né bằng khoảng cách thật, né hoàn hảo, đá liên hoàn 3 cú, giả đòn, đỡ.
- Luật WT 06/2026: thắng 2 trong 3 hiệp, điểm tính riêng từng hiệp, chênh 15 điểm dừng hiệp, 5 gam-jeom thua hiệp, 5 giây không ra đòn là bị phạt, ngã thì trọng tài đếm. Phạm lỗi thì trọng tài hô "Kal-yeo", dừng giờ, ra hiệu phạt rồi mới đấu tiếp.
- Cảm ứng (nút hoặc vuốt), bàn phím, tay cầm. Chất lượng đồ hoạ tự hạ khi máy yếu.

## Điều khiển

| | Người 1 | Người 2 | Cảm ứng |
|---|---|---|---|
| Di chuyển | `A` `D` | `←` `→` | Cần trái |
| Đi vòng quanh đối thủ | `W` `S` | `↑` `↓` | Giữ cần lên / xuống |
| Lùi 1 nhịp | chạm phím lùi | chạm phím lùi | Gạt nhanh cần ra sau |
| Nhảy bước tới | chạm hai lần phím tới | chạm hai lần phím tới | Gạt nhanh cần tới trước |
| Nhắm mặt | giữ `W` + đòn | giữ `↑` + đòn | Kéo cần lên + nút |
| 1 Vòng cầu chân trước | `1` `J` | `Num1` `,` | TRƯỚC |
| 2 Vòng cầu chân sau | `2` `K` | `Num2` `.` | SAU |
| 3 Đạp (nhắm mặt: chẻ) | `3` `L` | `Num3` `/` | ĐẠP / CHẺ |
| 4 Tuýt | `4` `U` | `Num4` `;` | TUÝT |
| 5 Đấm bụng | `5` `I` | `Num5` `'` | ĐẤM |
| 6 Áp sát, đẩy | `6` `O` | `Num6` `Enter` | ÁP SÁT / ĐẨY |
| 7 Lái | `7` `P` | `Num7` `[` | LÁI |
| 8 Xoay 360 | `8` `Y` | `Num8` `]` | 360 |
| 9 Đỡ | `9` `Space` | `Num9` `Num0` `Shift` | ĐỠ |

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
  fighters/  fighterCore (logic, không đồ hoạ), poses + rig (dáng, IK), face (khuôn mặt, tóc), fighter (hiển thị)
  ai/        aiController (3 mức), training (8 bài tập)
  input/     keyboard (+ tay cầm), touch
  ui/        hud, menu, shell (xoay ngang, PWA)
  audio/     sfx (tổng hợp Web Audio)
scripts/     dựng lại nhân vật từ raw/: human.mjs (đầu, tay, chân), bake-motion.mjs (mocap → motion.json), model.mjs (võ phục), sdf.mjs (tạo lưới), build-character.mjs (gắn xương, xuất GLB)
```

Thông số đòn: [COMBAT.md](COMBAT.md) · Nghiên cứu luật: [RESEARCH.md](RESEARCH.md) · Nguồn tài nguyên: [ASSETS.md](ASSETS.md)
