CYCLECARE FULL-STACK WEBSITE

REQUIREMENTS
- Install Node.js LTS (https://nodejs.org/)
- VS Code or another code editor

RUN THE PROJECT
1. Extract this ZIP file.
2. Open the CycleCare_FullStack folder in VS Code.
3. Open Terminal > New Terminal.
4. Run: npm install
5. Run: npm start
6. Open: http://localhost:3000

DEMO ACCOUNTS
Admin:
  Email: admin@cyclecare.com
  Password: admin123

Customer:
  Email: customer@cyclecare.com
  Password: user123

DATABASE
The SQLite database is automatically created at data/cyclecare.sqlite on first run.
Tables: users, jobs, parts.
Customer passwords are hashed with bcrypt.
Admin-only API routes are protected by role checks.
Customer repair requests are restricted to the signed-in customer's own records.

IMPORTANT SECURITY NOTES
- This is a school-project starter, not a production deployment.
- Change JWT_SECRET before deployment and keep it private.
- Change the demo admin password before using outside local testing.
- Use HTTPS, stronger validation, rate limiting, backups, and a proper production secret manager before public deployment.
- The database is local to the computer/server running Node. To share data across devices, deploy this backend and database to a suitable hosted server.
