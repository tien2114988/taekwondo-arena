# COMBAT — frame data và thông số cảm giác chơi

Nguồn duy nhất là [`src/combat/config.js`](src/combat/config.js): sửa ở đó, bảng này chỉ để đọc.
Thời gian tính bằng giây, khoảng cách bằng mét. Mô phỏng chạy bước cố định 1/120 giây.

## Nút và đòn

| Nút | Bụng | Mặt (kéo cần lên) |
|---|---|---|
| 1 TRƯỚC | Vòng cầu chân trước | Vòng cầu chân trước |
| 2 SAU | Vòng cầu chân sau | Vòng cầu chân sau |
| 3 ĐẠP / CHẺ | Đạp (gần hơn 1,75 m: chân trước, xa hơn: chân sau) | Chẻ (chọn chân như bên) |
| 4 TUÝT | Tuýt | Tuýt |
| 5 ĐẤM | Đấm bụng | luật cấm đấm mặt |
| 6 ÁP SÁT / ĐẨY | xa hơn 1,05 m: lao vào áp sát; gần hơn: đẩy | |
| 7 LÁI | Lái | Lái |
| 8 360 | Xoay 360 | Xoay 360 |
| 9 ĐỠ | giữ để đỡ; bấm ngay sau khi nhấc chân = giả đòn | |
| 1 hoặc 2 khi áp sát | Tạt bụng | Tạt mặt |
| 1, 2 liên tiếp | vòng cầu đổi chân, tối đa 3 cú | vòng cầu mặt đổi chân |

Đẩy xong bấm đòn khác ngay thì đòn đó nối luôn.
Cự ly đổi chân nằm ở `PICK`, luật chọn đòn ở `moveFor()`.

## Bảng đòn

| Đòn | Tên Hàn | Điểm | Khởi động | Va chạm | Hồi đòn | Hồi khi hụt | Hồi khi bị né hoàn hảo | Tầm trúng | Tầm kể cả lướt |
|---|---|---|---|---|---|---|---|---|---|
| Đấm bụng | Momtong jireugi | 1 | 0,20 | 0,06 | 0,24 | 0,42 | 0,57 | 1,04 | 1,49 |
| Đẩy | Milgi | – | 0,15 | 0,07 | 0,24 | 0,42 | 0,57 | 0,94 | 1,09 |
| Vòng cầu chân trước | Ap-bal dollyo chagi | 2 | 0,26 | 0,07 | 0,30 | 0,48 | 0,63 | 1,36 | 2,16 |
| Vòng cầu mặt chân trước | Ap-bal eolgul dollyo chagi | 3 | 0,31 | 0,07 | 0,34 | 0,52 | 0,67 | 1,19 | 2,09 |
| Vòng cầu chân sau | Dollyo chagi | 2 | 0,34 | 0,08 | 0,38 | 0,56 | 0,71 | 1,42 | 2,37 |
| Vòng cầu mặt chân sau | Eolgul dollyo chagi | 3 | 0,39 | 0,08 | 0,44 | 0,62 | 0,77 | 1,21 | 2,21 |
| Tạt bụng khi áp sát | Geunjeop dollyo chagi | 2 | 0,26 | 0,07 | 0,32 | 0,50 | 0,65 | 1,08 | 1,28 |
| Tạt mặt khi áp sát | Geunjeop eolgul chagi | 3 | 0,34 | 0,08 | 0,38 | 0,56 | 0,71 | 0,91 | 1,11 |
| Chẻ chân trước | Ap-bal naeryo chagi | 3 | 0,38 | 0,10 | 0,42 | 0,60 | 0,75 | 1,09 | 1,89 |
| Chẻ chân sau | Naeryo chagi | 3 | 0,42 | 0,10 | 0,46 | 0,64 | 0,79 | 1,11 | 2,11 |
| Đạp bụng chân trước | Ap-bal mireo chagi | 2 | 0,28 | 0,08 | 0,34 | 0,52 | 0,67 | 1,44 | 2,14 |
| Đạp bụng chân sau | Mireo chagi | 2 | 0,36 | 0,08 | 0,42 | 0,60 | 0,75 | 1,44 | 2,39 |
| Tuýt bụng | Biteureo chagi | 2 | 0,38 | 0,08 | 0,40 | 0,58 | 0,73 | 1,34 | 2,19 |
| Tuýt mặt | Eolgul biteureo chagi | 3 | 0,42 | 0,08 | 0,44 | 0,62 | 0,77 | 1,15 | 2,00 |
| Lái bụng | Dwi chagi | 4 | 0,46 | 0,08 | 0,46 | 0,64 | 0,79 | 1,42 | 2,27 |
| Lái mặt | Eolgul dwi chagi | 6 | 0,52 | 0,08 | 0,50 | 0,68 | 0,83 | 1,23 | 2,13 |
| Xoay 360 bụng | Dolgae chagi | 4 | 0,58 | 0,08 | 0,50 | 0,68 | 0,83 | 1,38 | 2,58 |
| Xoay 360 mặt | Eolgul dolgae chagi | 6 | 0,64 | 0,08 | 0,54 | 0,72 | 0,87 | 1,21 | 2,41 |

"Hồi khi hụt" chính là cửa sổ phản đòn: đòn trả phải **chạm** trong lúc đó mới tính là PHẢN ĐÒN.
Ví dụ đối thủ đá vòng cầu chân sau hụt (0,56), bạn đá chân trước lại mất 0,26 → còn 0,30 giây để bấm; né hoàn hảo thì còn 0,45.

## Lùi nhịp và phản đòn

| Tên trong `CFG` | Giá trị | Ý nghĩa |
|---|---|---|
| `backStep` | 1,0 m / 0,26 giây | "Lùi 1 nhịp", luôn cố định để đoán được |
| `stepCancel` | 0,55 | Sau 55% bước lùi thì ra đòn được |
| `perfectWindow` | 0,16 | Bắt đầu lùi trong khoảng này trước khi đòn chạm = NÉ HOÀN HẢO |
| `whiffExtra` | 0,18 | Đá hụt thì hồi đòn lâu thêm |
| `perfectExtra` | 0,15 | Né hoàn hảo thì cửa sổ dài thêm nữa |
| `commit` | 0,55 | Sau 55% khởi động, đòn hết đuổi theo mục tiêu → lùi sớm quá sẽ bị đuổi kịp |
| `overshoot` | 0,1 m | Đòn đi sâu quá mục tiêu; nhiều quá thì hai người dính nhau, chân đá bị co |
| `hopBack` | 0,3 m | Đứng sát quá thì vừa đá vừa nhảy lùi để có chỗ duỗi chân |
| `carry` | 0,3 m | Đá hụt thì mất đà lao thêm tới trước, đối thủ mới trả đòn được |
| `buffer` | 0,2 | Nhớ nút bấm sớm |
| `comboMax` | 3 | Số cú đá liên hoàn tối đa |

Không có bất tử khi né: trúng hay hụt chỉ do khoảng cách thật. Va chạm là quả cầu đặt tại điểm bàn chân/nắm tay
vươn tới theo `ext` và `y`; IK kéo chân tay của nhân vật tới đúng điểm đó nên hình và va chạm khớp nhau.

Trong bài tập, đối thủ ra đòn chậm hơn (×1,3) và hồi đòn lâu thêm 0,2 giây (`src/ai/training.js`).

## Hai người cùng đá

- Đang tung đòn mà trúng một cú đá thì đòn vẫn đi tiếp, hai bên cùng ghi điểm nếu cùng chạm.
- Ngoại lệ: trúng cú đạp thì đòn bị chặn (đang xoay thì ngã); trúng lái hoặc xoay 360 vào mặt thì ngã.

## Di chuyển

Vị trí là hai chiều `(x, z)`; hai người luôn quay mặt vào nhau cho tới khi đòn đã khoá hướng (`commit`). CHUNG luôn ở bên trái màn hình
vì máy quay đứng vuông góc với đường nối hai người. Đi vòng `walkSide` 1,45 m/giây; lùi không bị chặn ở mép sân.

## Luật trong game

Theo thể thức thắng 2 trong 3 hiệp của luật WT 06/2026; thông số ở `RULES` trong `config.js`, cài đặt ở `src/combat/scoring.js`.

| Tình huống | Xử lý |
|---|---|
| Điểm | Đấm bụng 1, đá bụng 2, đá mặt 3, đòn xoay (lái, 360) vào bụng 4, vào mặt 6. Về 0 khi sang hiệp mới |
| Chênh 15 điểm | Dừng hiệp, người dẫn thắng hiệp |
| Gam-jeom | Đối thủ +1; ra vạch, ngã, né tránh trong 10 giây cuối thì +2. Đủ 5 lần trong hiệp thì thua hiệp |
| Trình tự phạt | "Kal-yeo" → dừng giờ (`kalyeoTime` 0,7 giây) → trọng tài chỉ người phạm lỗi, bảng điểm mới đổi (`signalTime` 1,6 giây) → về vạch → "Kye-sok" |
| Ra vạch | Chân chạm ra ngoài hình bát giác (cạnh cách tâm 4 m), kể cả khi bị đá văng ra |
| Ngã | Ngã vì bị đạp lúc đang xoay: gam-jeom, trừ khi cú xoay vừa ăn điểm. Ngã vì trúng đòn vào đầu: đếm, không phạt |
| Lùi né | Lùi quá `evadeLimit` 2,7 m (nhịp thứ 3) mà không ra đòn. Bước lùi né trúng một cú đá thật thì không tính; đứng lại thì quên dần 0,3 m mỗi giây |
| Nhấc chân doạ | 4 lần liền (`feintLimit`) không đá thật |
| Luật 5 giây | Một người 5 giây (`passiveLimit`) không ra đòn: gam-jeom. Cả hai đứng im 3 giây thì "Gong-gyeok", đủ 5 giây thì phạt người lùi hoặc cả hai. Đẩy không tính là ra đòn |
| Đẩy | Gam-jeom nếu đẩy đối thủ ra vạch, đẩy lúc đối thủ đang đá, hoặc đẩy tiếp trong 2 giây |
| Hoà điểm hiệp | Xét lần lượt: điểm đá xoay, đá mặt, đá giáp, đấm, gam-jeom, số lần trúng, rồi trọng tài chọn |
| Áp sát 3 giây (`clinchTime`) không ai ra đòn | "Kal-yeo", tách hai người, không phạt |
| Ngã vì trúng đòn | "Kal-yeo", dừng giờ, đếm tới 8, "Kye-sok" |

Khác luật thật: hiệp 90 giây (luật mặc định 2 phút), nghỉ 10 giây, bỏ khiếu nại video và các lỗi ôm, đá dưới thắt lưng (game không có động tác đó).
