CYCLECARE - CUSTOMER AND ADMIN LOGIN (FRONTEND DEMO)

FILES
- index.html
- style.css
- script.js

HOW TO RUN
1. Put all three files in the same folder.
2. Open the folder in VS Code.
3. Run index.html using Live Server.

DEMO ACCOUNTS
Admin:
Email: admin@cyclecare.com
Password: admin123

Customer:
Email: customer@cyclecare.com
Password: user123

CUSTOMER
- Can register a new customer account.
- Can log in and submit a repair request.
- Can see repair requests that match their account name.
- Cannot access admin dashboard, customer list, inventory, or admin repair controls.

ADMIN
- Can access dashboard, all repair jobs, customer list, and inventory.
- Can add/update/delete repair jobs and manage inventory.

IMPORTANT
This version uses browser localStorage/sessionStorage. It is for a school-project demonstration only.
It is NOT secure authentication: passwords are stored in browser localStorage and users can inspect/change browser data. For a real deployed system, use a server backend, hashed passwords, server-side role checks, HTTPS, and a database.
