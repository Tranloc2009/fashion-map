# Kết nối Scout Desktop với LOCALFIT

Dùng cấu hình cục bộ hoặc production trong [kiến trúc đồng bộ Scout](./DECOUPLED_SCOUT_ARCHITECTURE.md). Đặt cả tệp hộp thư và thư mục ảnh trên bộ nhớ bền vững của máy chủ website. Đặt khóa nhập và thông tin đăng nhập nhân viên trong phần bí mật của máy chủ.

Trong ứng dụng Windows, mở **Scout → Cài đặt LOCALFIT**, nhập địa chỉ gốc HTTPS và khóa nhập của website. Mở **Kiểm tra dữ liệu → Đã xác minh → Kiểm tra kết nối**. Sau đó gửi một chi nhánh từ hồ sơ hoặc chọn tối đa 10 shop đã duyệt để gửi theo lô.

Trên website, mở **Quản trị → Cửa hàng → Scout Draft Inbox** và đăng nhập bằng tài khoản nhân viên. Ảnh Shop gửi từ Scout Desktop được giữ riêng trong hộp thư cho đến khi nhân viên đăng shop. Nếu gửi lại cùng chi nhánh, website dùng bản nháp hiện có hoặc trả về mục đã đăng.

Khi dùng proxy HTTPS, nếu proxy nằm ở một IP hoặc dải mạng cố định, đặt `LOCALFIT_SCOUT_TRUST_PROXY` thành IP hoặc dải mạng đó. Khi bỏ trống, cấu hình mặc định tin cậy một proxy phía trước Express. Giới hạn truy cập cổng Express từ proxy tin cậy và để proxy ghi đè các header chuyển tiếp.
