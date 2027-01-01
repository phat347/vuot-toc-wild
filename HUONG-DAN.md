# Vuốt Tóc Wild V3

Bản xuất của lần phát hành số 3 trên [Vuốt Tóc Wild · Bay về Úc](https://vuot-toc-wild-bay-ve-uc.coolcustard256.chatgpt.site/).

Commit gốc `2158865ba052addb63ffe18b21f1a3e06cea8ad5` có 138 tệp. Bản ZIP giữ nguyên nội dung 137 tệp. Trong `.openai/hosting.json`, trường `project_id` được đặt thành `null` để tách khỏi site gốc. Tên liên kết D1 vẫn là `DB`. Tệp hướng dẫn này được thêm khi xuất. ZIP không chứa lịch sử Git, thông tin đăng nhập, dữ liệu bảng điểm, thư mục thư viện đã cài hay kết quả build của máy cũ.

## Chạy game và bảng điểm trên máy

Cần Node.js từ 22.13 trở lên và npm. Đã thử với Node.js 24 trên Linux. Trên Windows có thể dùng WSL nếu công cụ build gặp lỗi đường dẫn. Giải nén đầy đủ và mở Terminal tại thư mục chứa `package.json`. Giữ cả các tệp và thư mục ẩn.

Cài thư viện và build. Mã JavaScript dành cho trình duyệt đã có sẵn trong `public/wild3.js`.

```sh
npm ci
npm run build
```

Chỉ chạy lệnh sau một lần khi tạo cơ sở dữ liệu cục bộ mới. Nếu đã có bảng `wild_rounds` thì bỏ qua. Lệnh sử dụng Wrangler được cài trong dự án và chỉ thao tác trên máy.

```sh
node node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_petite_shiva.sql
```

Khởi động máy chủ trong cùng thư mục.

```sh
npm start -- --port 8787
```

Mở [game](http://127.0.0.1:8787/) hoặc [API điểm](http://127.0.0.1:8787/api/scores). Với dữ liệu mới, API trả về `{"rows":[]}`. Nhấn Ctrl+C để dừng. Lần sau chỉ cần chạy lại lệnh khởi động nếu chưa sửa mã. Dữ liệu thử nằm trong `.wrangler/state`.

## Chỉnh sửa và kiểm tra

- `game.html` chứa giao diện. `play.mjs` xử lý thao tác và vòng chơi. `model.mjs` hiển thị nhân vật. `lib/medals.mjs` và `lib/score.mjs` quản lý thành tựu và tính điểm.
- `public/` chứa mô hình, hình Wild tóc dài, nền, logo, font, giấy phép font, biểu tượng và bản JavaScript đã đóng gói. Không cần Blender để chạy.
- `app/route.ts` phục vụ game. `app/api/scores/route.ts` triển khai GET và POST. `db/` và `drizzle/` chứa schema và migration. `worker/index.ts` là điểm vào của Worker.
- Thư mục `legacy/` và `examples/` có sẵn trong chính commit V3. Chúng không được dùng để khởi chạy game. Không cần chạy mã trong đó.
- `gift.py` là tiện ích tùy chọn xuất HTML offline vào `/mnt/data` trên môi trường có quyền ghi tại đó. Điểm offline chỉ lưu ở trình duyệt.

Khi sửa logic phía trình duyệt, tạo lại bundle rồi build lại. Lệnh đầu tương đương bước đóng gói trong `prepare.sh` và có thể dùng cả trong PowerShell.

```sh
npx --no-install esbuild play.mjs --bundle --minify --target=safari15,chrome96 --outfile=public/wild3.js
node verify-wind.mjs
node verify.mjs
npm run build
```

## Đưa lên GitHub

Tạo kho trống. Ảnh chân dung Wild có trong thư mục public, nên chọn kho riêng tư nếu chỉ muốn chia sẻ mã với cộng tác viên. Dùng Git từ thư mục đã giải nén để đưa cả tệp ẩn vào kho. Thay đường dẫn mẫu bằng địa chỉ kho của bạn.

```sh
git init
git add .
git status --short
git commit -m "Import Vuot Toc Wild V3"
git branch -M main
git remote add origin https://github.com/TEN_TAI_KHOAN/TEN_KHO.git
git push -u origin main
```

GitHub lưu mã nguồn. GitHub Pages chỉ phục vụ nội dung tĩnh, nên riêng Pages không chạy API của trò chơi. Để nhiều người cùng thấy một bảng điểm mới, cần triển khai Worker và tài nguyên web trên cùng tên miền, tạo cơ sở dữ liệu D1 riêng, chạy migration trên cơ sở đó và liên kết với Worker bằng tên `DB`. Cấu hình local dùng ID mẫu. Giữ thông tin xác thực trong môi trường triển khai. Đẩy mã lên GitHub không thay đổi website gốc và không chuyển điểm từ website gốc.
