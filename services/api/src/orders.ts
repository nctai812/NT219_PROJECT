
import type { FastifyInstance } from "fastify";
import { pool } from "./db.js";
import { requireAuth, requireRole } from "./auth.js";
import { encrypt, decrypt } from "./crypto/aes.js";

const MAX_INT = 2147483647;

const COLUMNS = `
  id,
  owner_id AS "ownerId",
  product_id AS "productId",
  quantity,
  total,
  status,
  shipping_address_ciphertext,
  shipping_address_iv,
  shipping_address_auth_tag,
  phone_ciphertext,
  phone_iv,
  phone_auth_tag
`;

function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 && id <= MAX_INT ? id : null;
}

function decryptOrder(row: any) {
  const {
    shipping_address_ciphertext,
    shipping_address_iv,
    shipping_address_auth_tag,
    phone_ciphertext,
    phone_iv,
    phone_auth_tag,
    ...order
  } = row;

  return {
    ...order,
    shippingAddress: decrypt({
      ciphertext: shipping_address_ciphertext,
      iv: shipping_address_iv,
      authTag: shipping_address_auth_tag,
    }),
    phone: decrypt({
      ciphertext: phone_ciphertext,
      iv: phone_iv,
      authTag: phone_auth_tag,
    }),
  };
}

export function registerOrderRoutes(app: FastifyInstance) {
  // Tạo đơn hàng
  app.post<{
    Body: {
      productId: number;
      quantity: number;
      shippingAddress: string;
      phone: string;
    };
  }>(
    "/orders",
    {
      onRequest: [requireAuth, requireRole("customer", "admin")],
      schema: {
        body: {
          type: "object",
          required: [
            "productId",
            "quantity",
            "shippingAddress",
            "phone",
          ],
          additionalProperties: false,
          properties: {
            productId: {
              type: "integer",
              minimum: 1,
              maximum: MAX_INT,
            },
            quantity: {
              type: "integer",
              minimum: 1,
              maximum: 1000,
            },
            shippingAddress: {
              type: "string",
              minLength: 1,
              maxLength: 500,
            },
            phone: {
              type: "string",
              minLength: 1,
              maxLength: 30,
            },
          },
        },
      },
    },
    async (request, reply) => {
      const {
        productId,
        quantity,
        shippingAddress,
        phone,
      } = request.body;

      const encryptedAddress = encrypt(shippingAddress);
      const encryptedPhone = encrypt(phone);

      const result = await pool.query(
        `INSERT INTO orders (
          owner_id,
          product_id,
          quantity,
          total,
          shipping_address_ciphertext,
          shipping_address_iv,
          shipping_address_auth_tag,
          phone_ciphertext,
          phone_iv,
          phone_auth_tag
        )
        SELECT
          $1::text,
          id,
          $3::int,
          price * $3::int,
          $4::text,
          $5::text,
          $6::text,
          $7::text,
          $8::text,
          $9::text
        FROM products
        WHERE id = $2::int
        RETURNING ${COLUMNS}`,
        [
          request.user!.sub,
          productId,
          quantity,
          encryptedAddress.ciphertext,
          encryptedAddress.iv,
          encryptedAddress.authTag,
          encryptedPhone.ciphertext,
          encryptedPhone.iv,
          encryptedPhone.authTag,
        ],
      );

      if (result.rowCount === 0) {
        return reply.code(404).send({
          error: "Product not found",
        });
      }

      return reply.code(201).send({
        data: decryptOrder(result.rows[0]),
      });
    },
  );

  // Danh sách đơn hàng
  app.get(
    "/orders",
    { onRequest: [requireAuth] },
    async (request) => {
      const user = request.user!;

      const result =
        user.role === "admin"
          ? await pool.query(
              `SELECT ${COLUMNS} FROM orders ORDER BY id`,
            )
          : await pool.query(
              `SELECT ${COLUMNS}
               FROM orders
               WHERE owner_id = $1
               ORDER BY id`,
              [user.sub],
            );

      return {
        data: result.rows.map(decryptOrder),
        total: result.rowCount,
      };
    },
  );

  // Xem một đơn hàng
  app.get<{ Params: { id: string } }>(
    "/orders/:id",
    { onRequest: [requireAuth] },
    async (request, reply) => {
      const id = parseId(request.params.id);

      if (id === null) {
        return reply.code(400).send({
          error: "Invalid order ID",
        });
      }

      const user = request.user!;

      const result =
        user.role === "admin"
          ? await pool.query(
              `SELECT ${COLUMNS}
               FROM orders
               WHERE id = $1`,
              [id],
            )
          : await pool.query(
              `SELECT ${COLUMNS}
               FROM orders
               WHERE id = $1 AND owner_id = $2`,
              [id, user.sub],
            );

      if (result.rowCount === 0) {
        return reply.code(404).send({
          error: "Order not found",
        });
      }

      return {
        data: decryptOrder(result.rows[0]),
      };
    },
  );
}
