# Kết nối Scout Desktop với LOCALFIT

Scout chạy trên máy người dùng. Website tiếp nhận cửa hàng vào hộp thư bản nháp, lưu ảnh đã được phép sử dụng và chỉ công khai hồ sơ sau khi người duyệt bấm **Duyệt và đăng**. Website phục vụ shop đã đăng từ dữ liệu của mình.

## Cấu hình máy chủ

- Cấu hình `LOCALFIT_SCOUT_DATA_FILE` thành đường dẫn trên ổ đĩa bền vững của tiến trình Express. Thư mục ảnh được tạo cạnh tệp này với hậu tố `.media`. Sao lưu cả hai cùng nhau. Hộp thư sử dụng một tiến trình ghi. Khi dùng nhiều bản sao Express hoặc hosting có ổ đĩa tạm, cần chuyển hộp thư sang hệ lưu trữ dùng chung trước.
- Tạo hai khóa ngẫu nhiên khác nhau, mỗi khóa dài tối thiểu 24 ký tự. Đặt `LOCALFIT_SCOUT_IMPORT_KEY` trên máy chủ và trong cửa sổ **Cài đặt LOCALFIT** của Scout. Cấp `LOCALFIT_SCOUT_REVIEW_KEY` cho người có quyền duyệt. Khóa gửi chỉ cho phép chuyển bản nháp. Khóa duyệt mở hộp thư và cho phép đăng shop.
- Chạy cục bộ với cấu hình mặc định `LOCALFIT_SCOUT_PUBLIC=false`. Để kết nối qua Internet, chạy bản build Express sau proxy HTTPS với `NODE_ENV=production` và `LOCALFIT_SCOUT_PUBLIC=true`. Proxy phải ghi đè `X-Forwarded-Proto` và cổng Express chỉ nên nhận lưu lượng từ proxy. Giá trị `LOCALFIT_SCOUT_TRUST_PROXY` mặc định là `loopback`. Nếu proxy ở máy khác, đặt biến này thành địa chỉ IP hoặc dải mạng của proxy tin cậy.
- Trong Scout, nhập địa chỉ gốc HTTPS của website rồi chọn **Kiểm tra kết nối** trong tab **Đã xác minh**. Mở `/admin/shops#scout-drafts`, nhập khóa duyệt và tải hộp thư.

Khi gửi lại cùng chi nhánh, website cập nhật bản nháp hiện có hoặc trả về hồ sơ đã đăng. Dữ liệu thiếu giá có nguồn được ghi là chưa có giá. Ảnh bản nháp chỉ xem được bằng khóa duyệt, còn ảnh đã đăng được phục vụ từ website. Bộ nhận bản nháp hiện nhận các chi nhánh TP.HCM.
