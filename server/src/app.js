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

const STAFF_POSITIONS = ['Quản lý chi nhánh', 'Lễ tân', 'Nhân viên bán hàng', 'HLV'];

// Nhân viên đang làm: chỗ làm hiện tại (end_date IS NULL), chi nhánh và lương mới nhất
const STAFF_SELECT = `
  SELECT
    s.staff_id, s.full_name, s.phone,
    w.position, w.branch_id, b.name AS branch_name,
    CONVERT(CHAR(10), w.start_date, 23) AS start_date,
    sal.base_salary
  FROM dbo.STAFF s
  JOIN dbo.WORK_ASSIGNMENT w ON w.staff_id = s.staff_id AND w.end_date IS NULL
  JOIN dbo.BRANCH b ON b.branch_id = w.branch_id
  OUTER APPLY (
    SELECT TOP 1 h.base_salary
    FROM dbo.SALARY_HISTORY h
    WHERE h.staff_id = s.staff_id
    ORDER BY h.effective_date DESC
  ) sal
`;

// ngay dang YYYY-MM-DD va co that (vd khong nhan 2026-02-30)
const isValidDate = (value) => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

app.get('/api/staff', async (req, res) => {
  // ?branch_id=1 de lay nhan vien cua mot chi nhanh, bo trong thi lay het
  const branchId = req.query.branch_id === undefined ? null : Number(req.query.branch_id);

  if (
    branchId !== null &&
    (!Number.isInteger(branchId) || branchId <= 0 || branchId > 2147483647)
  ) {
    return res.status(400).json({
      message: 'Mã chi nhánh không hợp lệ',
    });
  }

  try {
    const pool = await poolPromise;

    const result = await pool.request()
      .input('branch_id', sql.Int, branchId)
      .query(`
        ${STAFF_SELECT}
        WHERE @branch_id IS NULL OR w.branch_id = @branch_id
        ORDER BY s.staff_id
      `);

    return res.json(result.recordset);
  } catch (error) {
    console.error('Lỗi lấy nhân viên:', error);
    return res.status(500).json({
      message: 'Không thể lấy danh sách nhân viên',
    });
  }
});

app.post('/api/staff', async (req, res) => {
  const { staff_id, full_name, phone, position, branch_id, start_date, base_salary } = req.body || {};

  //ktra du lieu
  if (
    !Number.isInteger(staff_id) ||
    staff_id <= 0 ||
    staff_id > 2147483647 ||
    typeof full_name !== 'string' ||
    !full_name.trim() ||
    full_name.trim().length > 150 ||
    typeof phone !== 'string' ||
    !/^[0-9 ]{8,20}$/.test(phone.trim()) ||
    !STAFF_POSITIONS.includes(position) ||
    !Number.isInteger(branch_id) ||
    branch_id <= 0 ||
    branch_id > 2147483647 ||
    !isValidDate(start_date) ||
    typeof base_salary !== 'number' ||
    !Number.isFinite(base_salary) ||
    base_salary <= 0 ||
    base_salary >= 1e17
  ) {
    return res.status(400).json({
      message: 'Dữ liệu nhân viên không hợp lệ',
    });
  }

  try {
    const pool = await poolPromise;

    // Them nhan vien = STAFF + WORK_ASSIGNMENT + SALARY_HISTORY (+ TRAINER neu la HLV),
    // chay trong 1 transaction: loi o buoc nao thi rollback het
    const result = await pool.request()
      .input('staff_id', sql.Int, staff_id)
      .input('full_name', sql.NVarChar(150), full_name.trim())
      .input('phone', sql.VarChar(20), phone.trim())
      .input('position', sql.NVarChar(30), position)
      .input('branch_id', sql.Int, branch_id)
      .input('start_date', sql.Date, start_date)
      .input('base_salary', sql.Decimal(19, 2), base_salary)
      .query(`
        BEGIN TRY
          BEGIN TRANSACTION;

          -- moi chi nhanh chi co 1 quan ly tai mot thoi diem
          IF @position = N'Quản lý chi nhánh' AND EXISTS (
            SELECT 1
            FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
            WHERE branch_id = @branch_id
              AND position = N'Quản lý chi nhánh'
              AND end_date IS NULL
          )
            THROW 50001, N'Chi nhánh đã có quản lý', 1;

          INSERT INTO dbo.STAFF (staff_id, full_name, phone)
          VALUES (@staff_id, @full_name, @phone);

          INSERT INTO dbo.WORK_ASSIGNMENT (staff_id, start_date, branch_id, position)
          VALUES (@staff_id, @start_date, @branch_id, @position);

          INSERT INTO dbo.SALARY_HISTORY (staff_id, effective_date, base_salary)
          VALUES (@staff_id, @start_date, @base_salary);

          IF @position = N'HLV'
            INSERT INTO dbo.TRAINER (staff_id) VALUES (@staff_id);

          COMMIT TRANSACTION;
        END TRY
        BEGIN CATCH
          IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
          THROW;
        END CATCH;

        ${STAFF_SELECT}
        WHERE s.staff_id = @staff_id;
      `);

    return res.status(201).json(result.recordset[0]);
  } catch (error) {
    if ([2627, 2601].includes(error.number)) {
      return res.status(409).json({
        message: 'Mã nhân viên đã tồn tại',
      });
    }
    if (error.number === 50001) {
      return res.status(409).json({
        message: 'Chi nhánh đã có quản lý',
      });
    }
    if (error.number === 547) {
      return res.status(400).json({
        message: 'Chi nhánh không tồn tại',
      });
    }

    console.error('Lỗi thêm nhân viên:', error);
    return res.status(500).json({
      message: 'Không thể thêm nhân viên',
    });
  }
});

module.exports = app;