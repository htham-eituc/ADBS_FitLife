const { sql, poolPromise } = require('../config/database');
const { transaction } = require('./transaction');

const PRODUCT_SELECT = `
  SELECT
    p.product_id, p.name, p.category, p.price, p.status, p.image_url,
    (SELECT COUNT(*) FROM dbo.STOCK s WHERE s.product_id = p.product_id) AS stock_count,
    (SELECT COALESCE(SUM(CONVERT(BIGINT, s.quantity)), 0)
      FROM dbo.STOCK s WHERE s.product_id = p.product_id) AS stock_quantity_total,
    (SELECT COUNT(*) FROM dbo.PRODUCT_LINE l WHERE l.product_id = p.product_id) AS invoice_count,
    (SELECT COUNT(*) FROM dbo.STOCK_RECEIPT_LINE r WHERE r.product_id = p.product_id) AS receipt_count,
    (SELECT s.quantity FROM dbo.STOCK s
      WHERE s.product_id = p.product_id AND s.branch_id = @branch_id) AS stock_quantity,
    (SELECT status FROM dbo.BRANCH WHERE branch_id = @branch_id) AS branch_status,
    CAST(CASE WHEN @branch_id IS NULL THEN NULL
      WHEN p.status = N'Đang bán'
        AND EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id = @branch_id AND status = N'Mở cửa')
        AND EXISTS (SELECT 1 FROM dbo.STOCK WHERE branch_id = @branch_id AND product_id = p.product_id AND quantity > 0)
      THEN 1 ELSE 0 END AS BIT) AS available
  FROM dbo.PRODUCT p
`;

function mapProduct(row) {
  if (!row) return undefined;
  return { ...row, stock_quantity_total: Number(row.stock_quantity_total) };
}

function bindProduct(request, product) {
  return request
    .input('name', sql.NVarChar(150), product.name.trim())
    .input('category', sql.NVarChar(100), product.category.trim())
    .input('price', sql.Decimal(19, 2), product.price)
    .input('status', sql.NVarChar(20), product.status)
    .input('image_url', sql.NVarChar(2048), product.image_url || null);
}

async function getProducts(branchId = null) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branch_id', sql.Int, branchId)
    .query(`
      IF @branch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id = @branch_id)
        THROW 50004, N'Không tìm thấy chi nhánh.', 1;

      ${PRODUCT_SELECT}
      ORDER BY p.product_id DESC;
    `);

  return result.recordset.map(mapProduct);
}

async function getProduct(productId) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('product_id', sql.Int, productId)
    .input('branch_id', sql.Int, null)
    .query(`
      ${PRODUCT_SELECT}
      WHERE p.product_id = @product_id;
    `);

  return mapProduct(result.recordset[0]);
}

async function createProduct(product) {
  const productId = await transaction(async (databaseTransaction) => {
    const result = await bindProduct(new sql.Request(databaseTransaction), product)
      .query(`
        INSERT INTO dbo.PRODUCT (name, category, price, status, image_url)
        OUTPUT INSERTED.product_id
        VALUES (@name, @category, @price, @status, @image_url);
      `);

    const createdId = result.recordset[0].product_id;
    await new sql.Request(databaseTransaction)
      .input('product_id', sql.Int, createdId)
      .query(`
        INSERT INTO dbo.STOCK (branch_id, product_id, quantity)
        SELECT branch_id, @product_id, 0
        FROM dbo.BRANCH WITH (HOLDLOCK);
      `);

    return createdId;
  });

  return getProduct(productId);
}

async function updateProduct(productId, product) {
  const pool = await poolPromise;
  const result = await bindProduct(pool.request(), product)
    .input('product_id', sql.Int, productId)
    .query(`
      UPDATE dbo.PRODUCT
      SET name = @name, category = @category, price = @price,
          status = @status, image_url = @image_url
      OUTPUT INSERTED.product_id
      WHERE product_id = @product_id;
    `);

  if (!result.recordset[0]) {
    return undefined;
  }

  return getProduct(result.recordset[0].product_id);
}

async function deleteProduct(productId) {
  return transaction(async (databaseTransaction) => {
    const result = await new sql.Request(databaseTransaction)
      .input('product_id', sql.Int, productId)
      .query(`
        IF EXISTS (
          SELECT 1 FROM dbo.STOCK WITH (UPDLOCK, HOLDLOCK)
          WHERE product_id = @product_id AND quantity > 0
        )
          THROW 50002, N'Sản phẩm còn hàng trong kho. Hãy dùng Ngừng bán.', 1;

        DELETE FROM dbo.STOCK WHERE product_id = @product_id AND quantity = 0;

        DELETE FROM dbo.PRODUCT
        OUTPUT DELETED.product_id
        WHERE product_id = @product_id;
      `);

    return result.recordset[0];
  });
}

module.exports = { getProducts, getProduct, createProduct, updateProduct, deleteProduct };
