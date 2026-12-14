-- Giai đoạn 6: AES-256-GCM
-- Lưu địa chỉ giao hàng và số điện thoại dưới dạng bản mã.

ALTER TABLE orders
ADD COLUMN IF NOT EXISTS shipping_address_ciphertext TEXT,
ADD COLUMN IF NOT EXISTS shipping_address_iv TEXT,
ADD COLUMN IF NOT EXISTS shipping_address_auth_tag TEXT,
ADD COLUMN IF NOT EXISTS phone_ciphertext TEXT,
ADD COLUMN IF NOT EXISTS phone_iv TEXT,
ADD COLUMN IF NOT EXISTS phone_auth_tag TEXT;