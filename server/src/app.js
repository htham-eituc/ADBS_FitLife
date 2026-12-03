const express = require('express');
const cors = require('cors');
const { sql, poolPromise } = require('./config/database');

const app = express();

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', async (req, res) => {
  try {
    const pool = await poolPromise;

    const result = await pool.request().query(`
      SELECT
        DB_NAME() AS databaseName,
        GETDATE() AS serverTime
    `);

    res.json({
      status: 'ok',
      database: result.recordset[0].databaseName,
      serverTime: result.recordset[0].serverTime,
    });
  } catch (error) {
    console.error('Database health check failed:', error);
    res.status(503).json({ status: 'error' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    const pool = await poolPromise;

    const result = await pool.request().query(`
      SELECT product_id, name, category, price, status
      FROM dbo.PRODUCT
      ORDER BY product_id
    `);

    res.json(result.recordset);
  } catch (error) {
    console.error('Lỗi lấy sản phẩm:', error);
    res.status(500).json({
      message: 'Không thể lấy danh sách sản phẩm',
    });
  }
});

app.post('/api/products', async (req, res) => {
  const { product_id, name, category, price, status } = req.body || {};

  //ktra du lieu
  if (
    !Number.isInteger(product_id) ||
    product_id <= 0 ||
    product_id > 2147483647 ||
    typeof name !== 'string' ||
    !name.trim() ||
    name.length > 150 ||
    typeof category !== 'string' ||
    !category.trim() ||
    category.length > 100 ||
    typeof price !== 'number' ||
    !Number.isFinite(price) ||
    price <= 0 ||
    price >= 1e17 ||
    !['Đang bán', 'Ngừng bán'].includes(status)
  ) {
    return res.status(400).json({
      message: 'Dữ liệu sản phẩm không hợp lệ',
    });
  }

  try {
    const pool = await poolPromise;

    const result = await pool.request()
      .input('product_id', sql.Int, product_id)
      .input('name', sql.NVarChar(150), name.trim())
      .input('category', sql.NVarChar(100), category.trim())
      .input('price', sql.Decimal(19, 2), price)
      .input('status', sql.NVarChar(20), status)
      .query(`
        INSERT INTO dbo.PRODUCT
          (product_id, name, category, price, status)
        OUTPUT INSERTED.*
        VALUES
          (@product_id, @name, @category, @price, @status)
      `);

    return res.status(201).json(result.recordset[0]);
  } catch (error) {
    if ([2627, 2601].includes(error.number)) {
      return res.status(409).json({
        message: 'Mã sản phẩm đã tồn tại',
      });
    }

    console.error('Lỗi thêm sản phẩm:', error);
    return res.status(500).json({
      message: 'Không thể thêm sản phẩm',
    });
  }
});
module.exports = app;