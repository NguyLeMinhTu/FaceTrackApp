# Thư mục `alembic/versions/` — các file migration Alembic

- Thư mục này chứa các script Alembic revision (mỗi file tương ứng một migration). 
- Mỗi file biểu diễn một thay đổi schema cơ sở dữ liệu (tạo bảng, sửa cột, xoá bảng, v.v.) và nên được commit vào Git để các thành viên khác và CI/CD có thể áp dụng cùng một chuỗi thay đổi.

## Mục đích
- Ghi lại lịch sử thay đổi schema theo thứ tự thời gian, có thể kiểm tra và audit.
- Cho phép nâng cấp/hạ cấp schema an toàn bằng các lệnh Alembic.

Tên file và revision IDs
- Mỗi file chứa metadata Alembic ở đầu file: `revision` và `down_revision`.
- `down_revision` trỏ tới `revision` của migration trước đó. Không đổi tên revision đã đẩy lên remote nếu bạn không chắc về hệ thống nhánh của Alembic.

Quy trình làm việc (thông thường)
1. Tạo migration mới (khuyến nghị):
	- Từ thư mục gốc dự án (nơi có `alembic.ini`):
	  ```powershell
	  alembic revision -m "mô tả thay đổi" --autogenerate
	  ```
	- Kiểm tra file script được sinh và chỉnh sửa nếu cần.

2. Commit file migration mới vào git.

3. Áp dụng migration trên môi trường local hoặc CI:
	```powershell
	alembic upgrade head
	```

4. Áp dụng một revision cụ thể theo id:
	```powershell
	alembic upgrade <revision_id>
	```

5. Quay lại (downgrade) về revision trước đó:
	```powershell
	alembic downgrade <previous_revision_id>
	```

## Thực hành tốt
- Ưu tiên dùng `alembic revision --autogenerate` để migration khớp với model SQLAlchemy. Luôn review script trước khi commit.
- Giữ migration nhỏ, rõ ràng để việc rollback an toàn hơn.
- Không xóa hoặc viết lại migration đã được chia sẻ; nếu cần sửa, hãy tạo migration mới để sửa lỗi drift.
- Với các migration có tác động phá hủy (ví dụ DROP TABLE/COLUMN), đảm bảo có backup và kế hoạch rollback.

Ghi chú cho repo này
- Bạn sẽ thấy các file có tên dạng số (ví dụ `0013_drop_system_config.py`). Giá trị `revision` bên trong file mới là id thực tế mà Alembic dùng để xác định trình tự.
- Một số migration có thể tham chiếu tới bảng/model đã bị xóa khỏi code (ví dụ `system_config`) — điều này bình thường ở lịch sử schema. Nếu bạn xóa model khỏi code nhưng muốn xóa luôn bảng trong DB, tạo migration tương ứng (như `0013_drop_system_config.py`).

Nếu cần mình giúp tạo hoặc chạy migration trên môi trường cụ thể (local/CI), cho biết và mình sẽ cung cấp lệnh hoặc chạy giúp bạn.

