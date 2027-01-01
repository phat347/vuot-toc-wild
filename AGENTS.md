# Hướng dẫn cho agent • Vuốt Tóc Wild

Trao đổi với người dùng bằng tiếng Việt. Đây là game web vui nhộn tiễn Wild về Úc. Mỗi ván kéo dài 30 giây. Người chơi vuốt tóc bằng chuột, cảm ứng hoặc phím A/W/D (trái, đỉnh đầu, phải), nối combo và săn sao. Giữ giọng văn dí dỏm, hình ảnh Wild tóc dài và khả năng chơi trên điện thoại lẫn máy tính.

## Khi bắt đầu công việc

- Làm việc trong thư mục dự án đang mở. Kiểm tra `git status -sb`, nhánh hiện tại và `git remote -v` trước khi đồng bộ. Kho GitHub là `phat347/vuot-toc-wild`. Không đưa thông tin xác thực trong URL vào báo cáo.
- Khi cần cập nhật từ GitHub, chạy `git fetch origin` và đối chiếu với `origin/main`. Giữ các chỉnh sửa chưa commit của người dùng. Nếu có xung đột, báo rõ tệp liên quan. Tránh reset cứng và force push.
- Với tính năng mới, tạo nhánh riêng từ `origin/main` mới nhất hoặc tiếp tục đúng nhánh đang làm. Chỉ commit tệp liên quan. Kiểm thử và cho người dùng chơi thử trước khi đưa vào `main`. Khi người dùng đã duyệt và yêu cầu đưa vào `main`, thực hiện và xác minh commit trên GitHub.
- Phân biệt bản trên máy, nhánh GitHub và [web demo](https://vuot-toc-wild-bay-ve-uc.coolcustard256.chatgpt.site/). Chỉ triển khai web khi được yêu cầu. Giữ nguyên quyền truy cập và bảng điểm trừ khi người dùng yêu cầu thay đổi. Báo rõ bản nào đã cập nhật, đã kiểm tra gì và phần nào chưa xác minh.

## Các mốc đã phát hành

- V1 có nhân vật 3D, thành tựu và bảng điểm trên trình duyệt.
- V2 dùng ảnh Wild tóc dài và thêm bảng điểm online dùng chung.
- V3 có 14 thành tựu và thử thách gió Sydney trong 10 giây cuối.
- V4 có 17 thành tựu. Ba mục mới là Đỉnh của chóp, Salon ba miền và Nhanh hơn gió Sydney. Mốc GitHub là `fb7a5ab`.

`HUONG-DAN.md` được viết khi xuất V3. Tên thư mục V3 hay tên tệp `wild3.js` không xác định phiên bản. Đọc mã hiện tại trước khi sửa. Kho này đã có Git, bỏ qua bước khởi tạo kho trong hướng dẫn cũ.

## Sửa đúng tệp

- `app/route.ts` phục vụ `game.html`. Sửa giao diện ở `game.html`, thao tác và vòng chơi ở `play.mjs`, chuyển động và hiển thị ở `model.mjs`. Giữ cả WebGL và phương án dự phòng CPU. Tài nguyên nằm trong `public/`. Không cần Blender để chạy game.
- `lib/medals.mjs` quản lý thành tựu. Chỉ thêm vào cuối mảng `medals` vì chỉ số là ID lưu trong `localStorage` với khóa `WildTrip1`. Giữ ID cũ, cập nhật tiến độ, mô tả trong `game.html`, danh sách trong `play.mjs` và kiểm thử trong `verify-wind.mjs`.
- `lib/score.mjs` dùng chung cho trình duyệt và máy chủ. API `app/api/scores/route.ts` cấp vé khi bắt đầu ván, tính lại điểm từ sự kiện và trả về top 10. Giữ kiểm tra vé và chống ghi điểm trùng.
- `worker/index.ts` là điểm vào Worker. D1 dùng liên kết `DB`, bảng `wild_rounds`. Xem `db/` và `drizzle/` khi sửa dữ liệu. Không commit khóa, tệp môi trường, dữ liệu người chơi hoặc thư mục `.wrangler/`.

## Chạy và kiểm thử

Dùng Node.js từ 22.13 và npm tại thư mục gốc. Chạy `npm ci` khi cài mới hoặc khi tệp khóa thay đổi. Sau khi sửa logic trình duyệt, tạo lại và commit `public/wild3.js` cùng mã nguồn. Không sửa tay tệp đã đóng gói.

```sh
npx --no-install esbuild play.mjs --bundle --minify --target=safari15,chrome96 --outfile=public/wild3.js
```

Khi thay đổi game, chạy các bước kiểm tra và build sau.

```sh
node verify-wind.mjs
node verify.mjs
npm run build
```

Sau khi build, chỉ chạy lệnh dưới đây khi khởi tạo D1 cục bộ chưa có bảng `wild_rounds`. Với cơ sở dữ liệu đã có, kiểm tra các migration còn thiếu trước khi áp dụng.

```sh
node node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_petite_shiva.sql
```

Chạy `npm start -- --port 8787`. Mở [game cục bộ](http://127.0.0.1:8787/) và [API điểm](http://127.0.0.1:8787/api/scores). Khi sửa thành tựu, thử với tiến độ cũ, chơi hết một ván rồi tải lại để kiểm tra lưu tiến độ. Khi sửa bảng điểm, thử hai phiên trình duyệt trên cùng máy chủ cục bộ. Tránh gửi điểm thử lên web thật.
