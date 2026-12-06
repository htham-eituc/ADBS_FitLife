const { sql, poolPromise } = require('../config/database');

async function getProducts() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT product_id, name, category, price, status
    FROM dbo.PRODUCT
    ORDER BY product_id
  `);

  return result.recordset;
}

async function createProduct(product) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('product_id', sql.Int, product.product_id)
    .input('name', sql.NVarChar(150), product.name.trim())
    .input('category', sql.NVarChar(100), product.category.trim())
    .input('price', sql.Decimal(19, 2), product.price)
    .input('status', sql.NVarChar(20), product.status)
    .query(`
      INSERT INTO dbo.PRODUCT
        (product_id, name, category, price, status)
      OUTPUT INSERTED.*
      VALUES
        (@product_id, @name, @category, @price, @status)
    `);

  return result.recordset[0];
}

module.exports = { getProducts, createProduct };
