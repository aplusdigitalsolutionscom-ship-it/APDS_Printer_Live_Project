const express = require("express");
const cors = require("cors");
const sql = require("mssql/msnodesqlv8");

const app = express();
app.use(cors());
app.use(express.json());

// --- DATABASE CONFIGURATION ---
// ⚠️ CHANGE THIS: Your SQL Server Name
// Examples: "." or "localhost" or "DESKTOP-XYZ\\SQLEXPRESS" or "(localdb)\\MSSQLLocalDB"
const SERVER_NAME = process.env.DB_SERVER || "APDS-SERVER\\SQLEXPRESS";

// ⚠️ CHANGE THIS: Your Database Name
const DATABASE_NAME = process.env.DB_NAME || "InventoryDB";

// DB auth mode: 'sql' (username/password) or 'trusted' (Windows Integrated)
// Set `process.env.DB_AUTH = 'trusted'` to use Integrated Security like your .NET projects.
const DB_AUTH = (process.env.DB_AUTH || 'sql').toLowerCase();

let connectionString;
if (DB_AUTH === 'trusted') {
  // Use Windows Integrated authentication and trust server certificate (parity with .NET `TrustServerCertificate=true`).
  connectionString = `Driver={ODBC Driver 17 for SQL Server};Server=${SERVER_NAME};Database=${DATABASE_NAME};Trusted_Connection=Yes;TrustServerCertificate=Yes;`;
} else {
  // Default: SQL Server authentication. Credentials can be provided via env vars.
  const DB_USER = process.env.DB_USER || 'apds';
  const DB_PASS = process.env.DB_PASS || 'ZXasqw123!@#';
  connectionString = `Driver={ODBC Driver 17 for SQL Server};Server=${SERVER_NAME};Database=${DATABASE_NAME};Uid=${DB_USER};Pwd=${DB_PASS};TrustServerCertificate=Yes;`;
}

// Config object required by mssql for pool
const config = {
  connectionString: connectionString,
  // Optional: Add pool settings for High Load
  pool: {
    max: 50,
    min: 0,
    idleTimeoutMillis: 30000
  }
};

// --- STEP 1: GLOBAL CONNECTION POOL ---
const poolPromise = new sql.ConnectionPool(config)
  .connect()
  .then(pool => {
    console.log(`✅ Connected to SQL Server: ${DATABASE_NAME}`);
    return pool;
  })
  .catch(err => {
    console.error("❌ Database Connection Failed!", err);
    // Stop the process when DB is unavailable, preventing 500 storms.
    process.exit(1);
  });


// =============================================
// =============== ROUTES ======================
// =============================================

// === AUTH ROUTES ===
app.post("/api/auth/signup", async (req, res) => {
  try {
    const { username, password } = req.body;
    const pool = await poolPromise; 
    
    const check = await pool.request()
      .input("username", sql.NVarChar, username)
      .query("SELECT * FROM Users WHERE username = @username");
      
    if (check.recordset.length > 0) return res.status(400).json({ message: "User exists" });

    await pool.request()
      .input("username", sql.NVarChar, username)
      .input("password", sql.NVarChar, password)
      .query("INSERT INTO Users (username, password) VALUES (@username, @password)");
      
    res.json({ message: "User created" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// === DEBUG routes ---
app.get("/debug", (req, res) => {
  res.json({ status: 'OK', env: process.env.NODE_ENV || 'development' });
});

app.get("/api/auth/check", async (req, res) => {
  try {
    const pool = await poolPromise;
    const result = await pool.request().query("SELECT TOP 20 * FROM Users");
    res.json({ total: result.recordset.length, users: result.recordset });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post("/api/auth/seed", async (req, res) => {
  try {
    const pool = await poolPromise;
    const { username, password } = req.body;
    if (!username || !password) return res.status(400).json({ message: "username and password are required" });

    const exists = await pool.request().input("username", sql.NVarChar, username).query("SELECT * FROM Users WHERE username = @username");
    if (exists.recordset.length > 0) return res.json({ message: "User already exists" });

    await pool.request().input("username", sql.NVarChar, username).input("password", sql.NVarChar, password).query("INSERT INTO Users (username, password) VALUES (@username, @password)");
    res.json({ message: "Seed user added" });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { username, password } = req.body;
    const pool = await poolPromise; 
    const result = await pool.request()
      .input("username", sql.NVarChar, username)
      .input("password", sql.NVarChar, password)
      .query("SELECT * FROM Users WHERE username = @username AND password = @password");

    if (result.recordset.length > 0) {
      res.json(result.recordset[0]);
    } else {
      res.status(401).json({ message: "Invalid credentials" });
    }
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// === MODEL ROUTES (Soft Delete Implemented) ===
app.get("/api/models", async (req, res) => {
  try {
    const pool = await poolPromise; 
    // Filter out deleted models
    const result = await pool.request().query(`
      SELECT m.*, 
      (SELECT COUNT(*) FROM Serials s WHERE s.modelId = m.id AND s.status = 'Available' AND s.isDeleted = 0) as stockCount
      FROM Models m
      WHERE m.isDeleted = 0
    `);
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

app.post("/api/models", async (req, res) => {
  try {
    const { name, company, category, description, mrp } = req.body;
    const pool = await poolPromise; 
    await pool.request()
      .input("name", sql.NVarChar, name)
      .input("company", sql.NVarChar, company)
      .input("category", sql.NVarChar, category)
      .input("description", sql.NVarChar, description)
      .input("mrp", sql.Int, mrp || 0)
      .query("INSERT INTO Models (name, company, category, description, mrp, isDeleted) VALUES (@name, @company, @category, @description, @mrp, 0)");
    
    res.json({ message: "Model added" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

app.delete("/api/models/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await poolPromise; 
    
    // Check if model has active serials before soft deleting
    const check = await pool.request().input("id", sql.Int, id).query("SELECT COUNT(*) as count FROM Serials WHERE modelId = @id AND isDeleted = 0");
    if (check.recordset[0].count > 0) return res.status(400).json({ message: "Cannot delete: Model has active serials." });

    // Soft Delete
    await pool.request().input("id", sql.Int, id).query("UPDATE Models SET isDeleted = 1 WHERE id = @id");
    res.json({ message: "Model deleted (soft)" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// === SERIAL ROUTES (Soft Delete Implemented) ===
app.get("/api/serials", async (req, res) => {
  try {
    const pool = await poolPromise; 
    // Filter out deleted serials
    const result = await pool.request().query("SELECT * FROM Serials WHERE isDeleted = 0 ORDER BY createdAt DESC");
    res.json(result.recordset);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

app.post("/api/serials", async (req, res) => {
  try {
    const { modelId, value, landingPrice } = req.body;
    const pool = await poolPromise; 
    
    const check = await pool.request().input("value", sql.NVarChar, value).query("SELECT * FROM Serials WHERE value = @value");
    if (check.recordset.length > 0) return res.status(400).json({ message: "Serial exists!" });

    await pool.request()
      .input("modelId", sql.Int, modelId)
      .input("value", sql.NVarChar, value)
      .input("landingPrice", sql.Int, landingPrice || 0)
      .query("INSERT INTO Serials (modelId, value, landingPrice, isDeleted) VALUES (@modelId, @value, @landingPrice, 0)");

    res.json({ message: "Serial added" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

app.delete("/api/serials/:id", async (req, res) => {
  try {
    const pool = await poolPromise; 
    // Soft Delete
    await pool.request().input("id", sql.Int, req.params.id).query("UPDATE Serials SET isDeleted = 1 WHERE id = @id");
    res.json({ message: "Deleted (soft)" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// =============================================
// === DISPATCH ROUTES (WITH SOFT DELETE & BULK) ===
// =============================================

// GET ALL DISPATCHES
app.get("/api/dispatches", async (req, res) => {
  try {
    const pool = await poolPromise; 
    const { includeDeleted } = req.query;
    
    let query = `
      SELECT 
        d.*,
        s.value as serialValue,
        s.modelId,
        m.name as modelName,
        m.company as companyName
      FROM Dispatches d
      LEFT JOIN Serials s ON d.serialNumberId = s.id
      LEFT JOIN Models m ON s.modelId = m.id
    `;
    
    if (includeDeleted === 'false') {
      query += " WHERE d.isDeleted = 0";
    }
    
    query += " ORDER BY d.dispatchDate DESC";
    
    const result = await pool.request().query(query);
    res.json(result.recordset);
  } catch (err) { 
    res.status(500).json({ message: err.message }); 
  }
});

// GET DISPATCH STATISTICS
app.get("/api/dispatches/stats", async (req, res) => {
  try {
    const pool = await poolPromise; 
    const result = await pool.request().query(`
      SELECT 
        COUNT(*) as totalDispatches,
        SUM(CASE WHEN isDeleted = 0 THEN 1 ELSE 0 END) as activeDispatches,
        SUM(CASE WHEN isDeleted = 1 THEN 1 ELSE 0 END) as cancelledDispatches,
        SUM(CASE WHEN isDeleted = 0 THEN sellingPrice ELSE 0 END) as totalRevenue,
        SUM(CASE WHEN isDeleted = 1 THEN sellingPrice ELSE 0 END) as cancelledRevenue
      FROM Dispatches
    `);
    res.json(result.recordset[0]);
  } catch (err) { 
    res.status(500).json({ message: err.message }); 
  }
});

// --- BULK DISPATCH API (TRANSACTIONAL) ---
app.post("/api/dispatches/bulk", async (req, res) => {
  const { items } = req.body; 
  const pool = await poolPromise;
  const transaction = new sql.Transaction(pool);

  try {
    await transaction.begin();
    
    for (const item of items) {
      const request = new sql.Request(transaction);
      
      await request
        .input("sId", sql.Int, item.serialId)
        .query("UPDATE Serials SET status = 'Dispatched' WHERE id = @sId");

      await request
        .input("serialId", sql.Int, item.serialId)
        .input("firmName", sql.NVarChar, item.firmName)
        .input("customer", sql.NVarChar, item.customer)
        .input("address", sql.NVarChar, item.address || "N/A")
        .input("user", sql.NVarChar, item.user)
        .input("sellingPrice", sql.Decimal(18, 2), item.sellingPrice || 0)
        .query(`
          INSERT INTO Dispatches 
            (serialNumberId, firmName, customerName, shippingAddress, dispatchedBy, sellingPrice, status, isDeleted) 
          VALUES 
            (@serialId, @firmName, @customer, @address, @user, @sellingPrice, 'Active', 0)
        `);
    }

    await transaction.commit();
    res.json({ message: "Bulk Dispatch Successful" });

  } catch (err) {
    if (transaction) await transaction.rollback();
    console.error("Bulk Dispatch Error:", err);
    res.status(500).json({ message: "Bulk dispatch failed. No changes were made.", error: err.message });
  }
});

// ADD NEW DISPATCH (SINGLE)
app.post("/api/dispatches", async (req, res) => {
  try {
    const { serialId, firmName, customer, address, user, sellingPrice } = req.body;
    const pool = await poolPromise; 

    const serialCheck = await pool.request()
      .input("id", sql.Int, serialId)
      .query("SELECT status FROM Serials WHERE id = @id");
    
    if (serialCheck.recordset.length === 0) return res.status(404).json({ message: "Serial not found" });
    if (serialCheck.recordset[0].status !== 'Available') return res.status(400).json({ message: "Serial is not available" });

    await pool.request().input("id", sql.Int, serialId).query("UPDATE Serials SET status = 'Dispatched' WHERE id = @id");

    await pool.request()
      .input("serialId", sql.Int, serialId)
      .input("firmName", sql.NVarChar, firmName)
      .input("customer", sql.NVarChar, customer)
      .input("address", sql.NVarChar, address)
      .input("user", sql.NVarChar, user)
      .input("sellingPrice", sql.Decimal(18, 2), sellingPrice || 0)
      .query(`
        INSERT INTO Dispatches 
          (serialNumberId, firmName, customerName, shippingAddress, dispatchedBy, sellingPrice, status, isDeleted) 
        VALUES 
          (@serialId, @firmName, @customer, @address, @user, @sellingPrice, 'Active', 0)
      `);

    res.json({ message: "Dispatched successfully" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// UPDATE DISPATCH
app.put("/api/dispatches/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { firmName, customerName, shippingAddress, sellingPrice, serialId } = req.body;
    const pool = await poolPromise; 

    const dispatchCheck = await pool.request().input("id", sql.Int, id).query("SELECT * FROM Dispatches WHERE id = @id AND isDeleted = 0");
    if (dispatchCheck.recordset.length === 0) return res.status(404).json({ message: "Dispatch not found" });

    const currentDispatch = dispatchCheck.recordset[0];

    if (serialId && serialId !== currentDispatch.serialNumberId) {
      await pool.request().input("oldId", sql.Int, currentDispatch.serialNumberId).query("UPDATE Serials SET status = 'Available' WHERE id = @oldId");
      await pool.request().input("newId", sql.Int, serialId).query("UPDATE Serials SET status = 'Dispatched' WHERE id = @newId");
    }

    await pool.request()
      .input("id", sql.Int, id)
      .input("firmName", sql.NVarChar, firmName || currentDispatch.firmName)
      .input("customerName", sql.NVarChar, customerName || currentDispatch.customerName)
      .input("shippingAddress", sql.NVarChar, shippingAddress || currentDispatch.shippingAddress)
      .input("sellingPrice", sql.Decimal(18, 2), sellingPrice ?? currentDispatch.sellingPrice)
      .input("serialId", sql.Int, serialId || currentDispatch.serialNumberId)
      .query(`UPDATE Dispatches SET firmName = @firmName, customerName = @customerName, shippingAddress = @shippingAddress, sellingPrice = @sellingPrice, serialNumberId = @serialId WHERE id = @id`);

    res.json({ message: "Updated successfully" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// BULK UPDATE
app.put("/api/dispatches", async (req, res) => {
  try {
    const { updates } = req.body;
    const pool = await poolPromise; 
    const items = Array.isArray(updates) ? updates : [updates];

    for (const item of items) {
      const dispatchCheck = await pool.request().input("id", sql.Int, item.id).query("SELECT * FROM Dispatches WHERE id = @id AND isDeleted = 0");
      if (dispatchCheck.recordset.length === 0) continue;

      const currentDispatch = dispatchCheck.recordset[0];

      if (item.serialId && item.serialId !== currentDispatch.serialNumberId) {
        await pool.request().input("oldId", sql.Int, currentDispatch.serialNumberId).query("UPDATE Serials SET status = 'Available' WHERE id = @oldId");
        await pool.request().input("newId", sql.Int, item.serialId).query("UPDATE Serials SET status = 'Dispatched' WHERE id = @newId");
      }

      await pool.request()
        .input("id", sql.Int, item.id)
        .input("firmName", sql.NVarChar, item.firmName || currentDispatch.firmName)
        .input("customerName", sql.NVarChar, item.customerName || currentDispatch.customerName)
        .input("serialId", sql.Int, item.serialId || currentDispatch.serialNumberId)
        .query(`UPDATE Dispatches SET firmName = @firmName, customerName = @customerName, serialNumberId = @serialId WHERE id = @id AND isDeleted = 0`);
    }
    
    res.json({ message: "Updated successfully" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// SOFT DELETE DISPATCHES
app.delete("/api/dispatches", async (req, res) => {
  try {
    const { ids, reason, cancelledBy } = req.body;
    const pool = await poolPromise; 

    if (!ids || ids.length === 0) return res.status(400).json({ message: "No IDs provided" });
    if (!reason || reason.trim() === '') return res.status(400).json({ message: "Reason required" });

    const results = { success: [], failed: [] };

    for (const id of ids) {
      try {
        const dispatch = await pool.request().input("id", sql.Int, id).query("SELECT * FROM Dispatches WHERE id = @id");
        if (dispatch.recordset.length === 0) { results.failed.push({ id, reason: "Not found" }); continue; }

        const currentDispatch = dispatch.recordset[0];
        if (currentDispatch.isDeleted) { results.failed.push({ id, reason: "Already deleted" }); continue; }

        await pool.request()
          .input("id", sql.Int, id)
          .input("reason", sql.NVarChar, reason)
          .input("cancelledBy", sql.NVarChar, cancelledBy || 'System')
          .input("cancelledAt", sql.DateTime, new Date())
          .query(`UPDATE Dispatches SET isDeleted = 1, status = 'Cancelled', cancellationReason = @reason, cancelledBy = @cancelledBy, cancelledAt = @cancelledAt WHERE id = @id`);

        await pool.request().input("serialId", sql.Int, currentDispatch.serialNumberId).query("UPDATE Serials SET status = 'Available' WHERE id = @serialId");
        results.success.push(id);
      } catch (itemErr) { results.failed.push({ id, reason: itemErr.message }); }
    }

    res.json({ message: `Soft deleted ${results.success.length}`, results });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// RESTORE DISPATCH
app.post("/api/dispatches/restore", async (req, res) => {
  try {
    const { ids } = req.body;
    const pool = await poolPromise; 

    if (!ids || ids.length === 0) return res.status(400).json({ message: "No IDs provided" });

    const results = { success: [], failed: [] };

    for (const id of ids) {
      try {
        const dispatch = await pool.request().input("id", sql.Int, id).query("SELECT * FROM Dispatches WHERE id = @id AND isDeleted = 1");
        if (dispatch.recordset.length === 0) { results.failed.push({ id, reason: "Not found/active" }); continue; }

        const currentDispatch = dispatch.recordset[0];
        const serialCheck = await pool.request().input("serialId", sql.Int, currentDispatch.serialNumberId).query("SELECT status FROM Serials WHERE id = @serialId");

        if (serialCheck.recordset.length === 0) { results.failed.push({ id, reason: "Serial missing" }); continue; }
        if (serialCheck.recordset[0].status !== 'Available') { results.failed.push({ id, reason: "Serial busy" }); continue; }

        await pool.request().input("id", sql.Int, id).query(`UPDATE Dispatches SET isDeleted = 0, status = 'Active', cancellationReason = NULL, cancelledBy = NULL, cancelledAt = NULL WHERE id = @id`);
        await pool.request().input("serialId", sql.Int, currentDispatch.serialNumberId).query("UPDATE Serials SET status = 'Dispatched' WHERE id = @serialId");

        results.success.push(id);
      } catch (itemErr) { results.failed.push({ id, reason: itemErr.message }); }
    }

    res.json({ message: `Restored ${results.success.length}`, results });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// PERMANENT DELETE
app.delete("/api/dispatches/permanent", async (req, res) => {
  try {
    const { ids } = req.body;
    const pool = await poolPromise; 

    if (!ids || ids.length === 0) return res.status(400).json({ message: "No IDs provided" });

    for (const id of ids) {
      const dispatch = await pool.request().input("id", sql.Int, id).query("SELECT * FROM Dispatches WHERE id = @id AND isDeleted = 1");
      if (dispatch.recordset.length > 0) {
        await pool.request().input("id", sql.Int, id).query("DELETE FROM Dispatches WHERE id = @id");
      }
    }
    res.json({ message: "Permanently deleted" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// === RETURN ROUTES (Soft Delete Implemented) ===
app.get("/api/returns", async (req, res) => {
  try {
    const pool = await poolPromise; 
    // Filter active
    const result = await pool.request().query(`
      SELECT r.*, s.value as serialVal, m.name as modelName 
      FROM Returns r
      JOIN Serials s ON r.serialNumberId = s.id
      JOIN Models m ON s.modelId = m.id
      WHERE r.isDeleted = 0
      ORDER BY r.returnDate DESC
    `);
    
    const formatted = result.recordset.map(r => ({
      ...r,
      serialNumberId: { modelId: { name: r.modelName } },
      serialValue: r.serialVal 
    }));
    res.json(formatted);
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// ✅ UPDATED RETURNS LOGIC: Soft-deletes the associated Dispatch record
app.post("/api/returns", async (req, res) => {
  try {
    const { serialValue, condition } = req.body;
    const pool = await poolPromise;

    // 1. Get Serial Details
    const s = await pool.request().input("val", sql.NVarChar, serialValue).query("SELECT * FROM Serials WHERE value = @val");
    if (s.recordset.length === 0) return res.status(404).json({ message: "Serial Not found" });
    const serial = s.recordset[0];

    // 2. Find Active Dispatch Record
    const d = await pool.request()
        .input("sid", sql.Int, serial.id)
        .query("SELECT TOP 1 * FROM Dispatches WHERE serialNumberId = @sid AND isDeleted = 0 ORDER BY dispatchDate DESC");
    
    const lastDispatch = d.recordset[0];

    // Optional: Validation - Check if it was actually dispatched
    // If not found, it might be already returned or never dispatched.
    // We can proceed but warn, or stop. Here we assume we want to record the return anyway.
    
    const finalCond = condition || "InStock";
    
    // 3. Create Return Record
    await pool.request()
      .input("sid", sql.Int, serial.id)
      .input("sval", sql.NVarChar, serial.value)
      .input("firm", sql.NVarChar, lastDispatch ? lastDispatch.firmName : "Unknown")
      .input("cust", sql.NVarChar, lastDispatch ? lastDispatch.customerName : "Unknown")
      .input("cond", sql.NVarChar, finalCond)
      .query("INSERT INTO Returns (serialNumberId, serialValue, firmName, customerName, condition, isDeleted) VALUES (@sid, @sval, @firm, @cust, @cond, 0)");

    // 4. Update Serial Status
    const newStatus = finalCond === "Damaged" ? "Damaged" : "Available";
    await pool.request().input("stat", sql.NVarChar, newStatus).input("id", sql.Int, serial.id).query("UPDATE Serials SET status = @stat WHERE id = @id");

    // ✅ 5. CRITICAL: Soft Delete the Dispatch Record to remove from active list/revenue
    if (lastDispatch) {
        await pool.request()
            .input("did", sql.Int, lastDispatch.id)
            .input("reason", sql.NVarChar, `Returned as ${finalCond}`)
            .input("cancelledBy", sql.NVarChar, "System (Return)")
            .input("cancelledAt", sql.DateTime, new Date())
            .query(`
                UPDATE Dispatches 
                SET isDeleted = 1, 
                    status = 'Returned', 
                    cancellationReason = @reason, 
                    cancelledBy = @cancelledBy, 
                    cancelledAt = @cancelledAt 
                WHERE id = @did
            `);
    }

    res.json({ message: "Returned & Dispatch Cancelled" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

app.delete("/api/returns/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const pool = await poolPromise; 
    
    // Soft Delete
    await pool.request().input("id", sql.Int, id).query("UPDATE Returns SET isDeleted = 1 WHERE id = @id");
    res.json({ message: "Deleted (soft)" });
  } catch (err) { res.status(500).json({ message: err.message }); }
});

// === REPORT ROUTES ===
app.get("/api/reports", async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const pool = await poolPromise; 

    if (!startDate || !endDate) {
      return res.status(400).json({ message: "Start date and end date are required" });
    }

    const result = await pool.request()
      .input("start", sql.DateTime, startDate)
      .input("end", sql.DateTime, endDate)
      .query(`
        SELECT 
          d.dispatchDate,
          d.sellingPrice,
          s.landingPrice,
          d.firmName,
          m.name as modelName
        FROM Dispatches d
        JOIN Serials s ON d.serialNumberId = s.id
        JOIN Models m ON s.modelId = m.id
        WHERE d.dispatchDate >= @start AND d.dispatchDate <= @end AND d.isDeleted = 0
      `);

    const transactions = result.recordset;

    let totalRevenue = 0;
    let totalCost = 0;
    let totalItems = 0;

    transactions.forEach(t => {
      totalRevenue += Number(t.sellingPrice) || 0;
      totalCost += Number(t.landingPrice) || 0;
      totalItems += 1;
    });

    const netProfit = totalRevenue - totalCost;

    res.json({
      summary: {
        totalRevenue,
        totalCost,
        netProfit,
        totalItems
      },
      transactions: transactions 
    });

  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`🚀 SQL Server running on port ${PORT} (NODE_ENV=${process.env.NODE_ENV || 'development'})`));