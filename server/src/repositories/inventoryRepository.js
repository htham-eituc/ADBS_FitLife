const { sql, poolPromise } = require('../config/database');
const { transaction } = require('./transaction');

async function getOptions() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT branch_id, name, street, ward, city, open_time, close_time, capacity, status
    FROM dbo.BRANCH
    ORDER BY branch_id;

    SELECT DISTINCT s.staff_id, s.full_name, w.branch_id, w.position
    FROM dbo.STAFF s
    JOIN dbo.WORK_ASSIGNMENT w ON w.staff_id = s.staff_id
    WHERE w.start_date <= CAST(GETDATE() AS date)
      AND (w.end_date IS NULL OR w.end_date >= CAST(GETDATE() AS date))
      AND w.position IN (N'Nhân viên bán hàng', N'Quản lý chi nhánh', N'Lễ tân')
    ORDER BY s.staff_id;
  `);

  return { branches: result.recordsets[0], staff: result.recordsets[1] };
}

// Receipt lines and their branch stock updates share one transaction.
async function createReceiptInTransaction(databaseTransaction, receipt) {
  const staff = await new sql.Request(databaseTransaction)
    .input('branch', sql.Int, receipt.branch_id)
    .input('staff', sql.Int, receipt.staff_id)
    .query(`
      SELECT 1
      FROM dbo.WORK_ASSIGNMENT
      WHERE branch_id = @branch AND staff_id = @staff
        AND start_date <= CAST(GETDATE() AS date)
        AND (end_date IS NULL OR end_date >= CAST(GETDATE() AS date))
        AND position IN (N'Nhân viên bán hàng', N'Quản lý chi nhánh', N'Lễ tân');
    `);

  if (!staff.recordset.length) {
    const error = new Error('Nhân viên không có phân công phù hợp tại chi nhánh nhập hàng.');
    error.number = 50001;
    throw error;
  }

  const result = await new sql.Request(databaseTransaction)
    .input('branch', sql.Int, receipt.branch_id)
    .input('staff', sql.Int, receipt.staff_id)
    .query(`
      DECLARE @ids TABLE (id INT);
      INSERT INTO dbo.STOCK_RECEIPT (branch_id, staff_id, received_at)
      OUTPUT INSERTED.receipt_id INTO @ids
      VALUES (@branch, @staff, SYSDATETIME());
      SELECT id AS receipt_id FROM @ids;
    `);

  const receiptId = result.recordset[0].receipt_id;
  const lines = [...receipt.lines].sort((first, second) => first.product_id - second.product_id);
  for (let index = 0; index < lines.length; index++) {
    const line = lines[index];
    await new sql.Request(databaseTransaction)
      .input('id', sql.Int, receiptId)
      .input('line', sql.Int, index + 1)
      .input('branch', sql.Int, receipt.branch_id)
      .input('product', sql.Int, line.product_id)
      .input('qty', sql.Int, line.quantity)
      .input('cost', sql.Decimal(19, 2), line.import_price)
      .query(`
        INSERT INTO dbo.STOCK_RECEIPT_LINE (receipt_id, line_no, product_id, quantity, import_price)
        VALUES (@id, @line, @product, @qty, @cost);

        IF EXISTS (
          SELECT 1 FROM dbo.STOCK WITH (UPDLOCK, HOLDLOCK)
          WHERE branch_id = @branch AND product_id = @product
            AND CONVERT(BIGINT, quantity) + @qty > 2147483647
        )
          THROW 50001, N'Số lượng tồn kho vượt giới hạn cho phép.', 1;

        UPDATE dbo.STOCK WITH (UPDLOCK, HOLDLOCK)
        SET quantity = CONVERT(INT, CONVERT(BIGINT, quantity) + @qty)
        WHERE branch_id = @branch AND product_id = @product;

        IF @@ROWCOUNT = 0
          INSERT INTO dbo.STOCK (branch_id, product_id, quantity)
          VALUES (@branch, @product, @qty);
      `);
  }

  return receiptId;
}

async function getReceipts(branchId = null, receiptId = null) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branch', sql.Int, branchId)
    .input('receipt', sql.Int, receiptId)
    .query(`
      SELECT TOP (100)
        h.receipt_id, h.branch_id, b.name AS branch_name,
        h.staff_id, s.full_name AS staff_name,
        CONVERT(VARCHAR(19), h.received_at, 126) AS received_at
      FROM dbo.STOCK_RECEIPT h
      JOIN dbo.BRANCH b ON b.branch_id = h.branch_id
      JOIN dbo.STAFF s ON s.staff_id = h.staff_id
      WHERE (@branch IS NULL OR h.branch_id = @branch)
        AND (@receipt IS NULL OR h.receipt_id = @receipt)
      ORDER BY h.receipt_id DESC;

      SELECT
        l.receipt_id, l.line_no, l.product_id, p.name AS product_name,
        l.quantity, l.import_price
      FROM dbo.STOCK_RECEIPT_LINE l
      JOIN dbo.PRODUCT p ON p.product_id = l.product_id
      JOIN dbo.STOCK_RECEIPT h ON h.receipt_id = l.receipt_id
      WHERE (@branch IS NULL OR h.branch_id = @branch)
        AND (@receipt IS NULL OR h.receipt_id = @receipt)
      ORDER BY l.line_no;
    `);

  const receipts = result.recordsets[0];
  const lines = result.recordsets[1];
  return receipts.map((receipt) => ({
    ...receipt,
    lines: lines.filter((line) => line.receipt_id === receipt.receipt_id),
  }));
}

async function createReceipt(receipt) {
  const receiptId = await transaction(async (databaseTransaction) => {
    return createReceiptInTransaction(databaseTransaction, receipt);
  });
  const receipts = await getReceipts(receipt.branch_id, receiptId);
  return receipts.find((item) => item.receipt_id === receiptId);
}

async function getInventory(branchId) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branch', sql.Int, branchId)
    .query(`
      IF NOT EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id = @branch)
        THROW 50004, N'Không tìm thấy chi nhánh.', 1;

      SELECT
        p.product_id, p.name, p.category, p.price, p.status, p.image_url,
        @branch AS branch_id,
        s.quantity,
        CAST(1 AS BIT) AS has_stock
      FROM dbo.STOCK s
      JOIN dbo.PRODUCT p ON p.product_id = s.product_id
      WHERE s.branch_id = @branch
      ORDER BY p.product_id DESC;
    `);

  return result.recordset;
}

async function adjustStock(branchId, productId, adjustment) {
  await transaction(async (databaseTransaction) => {
    await new sql.Request(databaseTransaction)
      .input('branch', sql.Int, branchId)
      .input('product', sql.Int, productId)
      .input('expected', sql.Int, adjustment.expected_quantity)
      .input('qty', sql.Int, adjustment.quantity)
      .query(`
        DECLARE @old INT;
        SELECT @old = quantity
        FROM dbo.STOCK WITH (UPDLOCK, HOLDLOCK)
        WHERE branch_id = @branch AND product_id = @product;

        IF @old IS NULL
          THROW 50004, N'Chưa có bản ghi tồn kho. Hãy lập phiếu nhập trước.', 1;

        IF @old <> @expected
          THROW 50002, N'Tồn kho đã thay đổi. Hãy tải lại trước khi điều chỉnh.', 1;

        UPDATE dbo.STOCK SET quantity = @qty
        WHERE branch_id = @branch AND product_id = @product;
      `);
  });
}

async function getProductForSale(databaseTransaction, branchId, productId) {
  const result = await new sql.Request(databaseTransaction)
    .input('branch', sql.Int, branchId)
    .input('product', sql.Int, productId)
    .query(`
      SELECT p.price, p.status, p.name, s.quantity AS stock
      FROM dbo.PRODUCT p WITH (HOLDLOCK)
      LEFT JOIN dbo.STOCK s WITH (UPDLOCK, HOLDLOCK)
        ON s.product_id = p.product_id AND s.branch_id = @branch
      WHERE p.product_id = @product;
    `);

  return result.recordset[0];
}

// The caller owns the invoice transaction, including its payment/status update.
async function deductStockInTransaction(databaseTransaction, branchId, productId, quantity) {
  await new sql.Request(databaseTransaction)
    .input('branch', sql.Int, branchId)
    .input('product', sql.Int, productId)
    .input('quantity', sql.Int, quantity)
    .query(`
      UPDATE dbo.STOCK
      SET quantity = quantity - @quantity
      WHERE branch_id = @branch AND product_id = @product AND quantity >= @quantity;

      IF @@ROWCOUNT <> 1
        THROW 50002, N'Tồn kho đã thay đổi. Hãy tải lại.', 1;
    `);
}

module.exports = {
  getOptions,
  createReceiptInTransaction,
  createReceipt,
  getReceipts,
  getInventory,
  adjustStock,
  getProductForSale,
  deductStockInTransaction,
};
