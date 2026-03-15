const sql = require('mssql/msnodesqlv8');
(async () => {
  const config = {
    connectionString: 'Driver={ODBC Driver 17 for SQL Server};Server=APDS-SERVER\\SQLEXPRESS;Database=InventoryDB;Uid=apds;Pwd=ZXasqw123!@#;TrustServerCertificate=Yes;'
  };
  try {
    const pool = await new sql.ConnectionPool(config).connect();
    const res = await pool.request().query('SELECT TOP 5 * FROM Users');
    console.log('DB OK users count', res.recordset.length);
    console.table(res.recordset);
    await pool.close();
  } catch (e) {
    console.error('DB error', e.message);
    process.exit(1);
  }
})();