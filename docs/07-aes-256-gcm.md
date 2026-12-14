# 07 - AES-256-GCM: Mã hóa dữ liệu nhạy cảm

## 1. Mục tiêu

Sử dụng AES-256-GCM để bảo vệ dữ liệu nhạy cảm của đơn hàng khi lưu trữ trong PostgreSQL.

Các dữ liệu ví dụ:
- Địa chỉ giao hàng.
- Số điện thoại của đơn hàng.

Dữ liệu chỉ được giải mã khi trả về cho đúng chủ sở hữu đơn hàng.

## 2. Công nghệ sử dụng

- Ngôn ngữ: TypeScript.
- Môi trường: Node.js.
- Thư viện: `node:crypto` (thư viện có sẵn của Node.js).
- Thuật toán: AES-256-GCM.
- Khóa mã hóa: 32 byte, đọc từ biến môi trường `DATA_ENCRYPTION_KEY` dưới dạng Base64.
- Nonce (IV): 12 byte, được sinh ngẫu nhiên cho mỗi lần mã hóa.
- Authentication Tag: 16 byte.

## 3. Nguyên lý AES-256-GCM

AES-256-GCM là chế độ mã hóa đối xứng, vừa bảo vệ tính bí mật vừa cung cấp khả năng xác thực tính toàn vẹn dữ liệu.

Quá trình mã hóa:
1. Đọc khóa mã hóa từ biến môi trường.
2. Sinh nonce ngẫu nhiên 12 byte.
3. Khởi tạo bộ mã hóa AES-256-GCM.
4. Mã hóa dữ liệu bản rõ.
5. Lấy Authentication Tag.
6. Trả về nonce, ciphertext và Authentication Tag.

Quá trình giải mã:
1. Đọc khóa mã hóa.
2. Khởi tạo bộ giải mã với nonce tương ứng.
3. Thiết lập Authentication Tag.
4. Giải mã ciphertext.
5. Xác thực dữ liệu. Nếu dữ liệu hoặc tag bị thay đổi, quá trình giải mã thất bại.

## 4. Vì sao chọn GCM thay vì CBC?

AES-CBC chủ yếu cung cấp khả năng mã hóa để bảo vệ tính bí mật. Muốn phát hiện dữ liệu bị chỉnh sửa, cần kết hợp thêm cơ chế xác thực phù hợp.

AES-GCM cung cấp cả mã hóa và xác thực trong cùng một chế độ hoạt động:
- Bảo vệ tính bí mật của dữ liệu.
- Phát hiện ciphertext hoặc Authentication Tag bị thay đổi.
- Không cần tự xây dựng thêm cơ chế xác thực riêng cho ciphertext.

Vì vậy, AES-256-GCM phù hợp với yêu cầu bảo vệ dữ liệu nhạy cảm của SecureMart.

## 5. Nonce và vấn đề sử dụng lại nonce

Nonce là giá trị được sử dụng trong quá trình mã hóa.

Trong dự án:
- Nonce có độ dài 12 byte.
- Nonce được sinh ngẫu nhiên bằng `randomBytes(12)`.
- Mỗi lần mã hóa đều tạo nonce mới.

Không được sử dụng lại cùng một nonce với cùng một khóa AES-GCM. Việc tái sử dụng nonce có thể làm lộ thông tin về bản rõ và phá vỡ tính bảo mật cũng như khả năng xác thực của GCM.

## 6. Vai trò của Authentication Tag

Authentication Tag được tạo ra trong quá trình mã hóa.

Nó giúp xác minh ciphertext và dữ liệu xác thực đi kèm chưa bị thay đổi.

Khi giải mã:
- Tag hợp lệ: quá trình giải mã có thể hoàn tất.
- Tag không hợp lệ: Node.js báo lỗi và từ chối giải mã.

Điều này giúp phát hiện việc chỉnh sửa dữ liệu được mã hóa.

## 7. Quản lý khóa mã hóa

Khóa AES-256 có độ dài 32 byte và được lưu trong biến môi trường:

`DATA_ENCRYPTION_KEY`

Khóa được biểu diễn dưới dạng Base64.

Các nguyên tắc:
- Không ghi khóa trực tiếp vào mã nguồn.
- Không commit file `.env` lên Git.
- Không đưa khóa bí mật vào log hoặc chia sẻ trong nhóm công khai.
- Khi triển khai thực tế, nên sử dụng hệ thống quản lý bí mật hoặc KMS.

### Xoay vòng khóa

Khi cần thay đổi khóa:
1. Tạo khóa mới an toàn.
2. Xác định khóa đã dùng để mã hóa từng dữ liệu.
3. Giải mã dữ liệu bằng khóa cũ.
4. Mã hóa lại bằng khóa mới.
5. Cập nhật thông tin khóa tương ứng.

Có thể sử dụng `key_id` để nhận biết phiên bản khóa khi triển khai cơ chế xoay vòng.

## 8. Giới hạn bảo mật

Nếu khóa mã hóa được lưu cùng máy với ứng dụng, kẻ tấn công chiếm được quyền kiểm soát ứng dụng và truy cập được khóa vẫn có thể giải mã dữ liệu.

AES-256-GCM không tự bảo vệ dữ liệu khỏi người có quyền truy cập hợp pháp vào ứng dụng và khóa mã hóa.

Vì vậy, cần bảo vệ môi trường triển khai, giới hạn quyền truy cập khóa và cân nhắc sử dụng KMS trong hệ thống thực tế.

## 9. Kết quả kiểm thử

### 9.1. Kiểm thử AES-GCM độc lập

Các kiểm thử được thực hiện bằng lệnh `npm test`.

| STT | Nội dung kiểm thử | Kết quả |
|---|---|---|
| 1 | Mã hóa và giải mã, thu lại bản rõ ban đầu | PASS |
| 2 | Mã hóa cùng bản rõ hai lần, ciphertext khác nhau | PASS |
| 3 | Thay đổi ciphertext, giải mã thất bại | PASS |
| 4 | Thay đổi Authentication Tag, giải mã thất bại | PASS |
| 5 | Sử dụng sai khóa, giải mã thất bại | PASS |

**Kết quả: 5/5 kiểm thử AES-GCM độc lập đạt yêu cầu.**

### 9.2. Kiểm thử tích hợp API và PostgreSQL

| STT | Nội dung kiểm thử | Kết quả |
|---|---|---|
| 1 | TypeScript build bằng `npm run build` | PASS |
| 2 | API kết nối PostgreSQL và truy vấn sản phẩm | PASS |
| 3 | Tạo đơn hàng với địa chỉ và số điện thoại | PASS |
| 4 | Kiểm tra 6 trường ciphertext, IV và Authentication Tag trong database | PASS |
| 5 | Alice đọc đơn hàng của chính mình và nhận dữ liệu đã giải mã | PASS |
| 6 | Bob truy cập đơn hàng của Alice | PASS – API trả về 404 |

**Kết quả:** Các kiểm thử tích hợp đã thực hiện đều đạt kết quả mong đợi.

Bằng chứng kiểm thử được ghi tại `evidence/week6-aes-gcm.txt`.
## 10. Trạng thái hoàn thành

- [x] Tạo migration `database/004-encrypted-fields.sql`.
- [x] Tích hợp mã hóa vào luồng tạo đơn hàng.
- [x] Tích hợp giải mã vào luồng lấy thông tin đơn hàng.
- [x] Kiểm tra các trường ciphertext, IV và Authentication Tag trong PostgreSQL.
- [x] Kiểm thử mã hóa, giải mã và xác thực dữ liệu.
- [x] Kiểm thử quyền truy cập đơn hàng theo chủ sở hữu.
- [x] Hoàn thành TypeScript build.
- [x] Cập nhật tài liệu và bằng chứng kiểm thử.

**Trạng thái: Hoàn thành phần triển khai và các kiểm thử Week 6 đã thực hiện.**

Lưu ý: Cần tiếp tục kiểm tra khi tích hợp với hệ thống Identity Provider thực tế và triển khai cơ chế quản lý, xoay vòng khóa trong môi trường production.