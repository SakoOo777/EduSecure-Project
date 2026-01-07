# EduSecure - Secure Educational Management Platform

A robust Full-Stack educational platform designed with a "Security-First" approach, focusing on protecting Student PII (Personally Identifiable Information) and ensuring data integrity.

## 🛡️ Security Features

- **Advanced Authentication:** Passwords are never stored in plain text. We use `SHA2_512` hashing with a unique random `Salt` for every user.
- **Audit Logging:** Every critical action (Login, Grade View, Certificate Issuance) is tracked in an `AuditLog` table with IP and User-Agent details.
- **Digital Signatures:** Certificates are issued with a unique hash and digital signature to prevent forgery.
- **Database Integrity:** Foreign keys are optimized with `ON DELETE CASCADE` and `NO ACTION` to maintain relational integrity.

## 🚀 Tech Stack

- **Frontend:** HTML5, CSS3, JavaScript (Vanilla).
- **Backend:** Python (Flask/FastAPI) and Node.js components.
- **Database:** Microsoft SQL Server.

## 📂 Project Structure

- `/front-end`: Contains the UI logic and styling.
- `/edusecure-api`: Backend logic and API endpoints.
- `database_setup.sql`: Complete database schema, stored procedures, and security configurations.

## 🛠️ Setup & Installation

> **Note:** The live preview (Netlify link) showcases the Frontend UI only. To experience the full functionality including database operations, security hashing, and API responses, please follow the **Local Setup** instructions below.
1. **Database:** Execute the `database_setup.sql` script in SQL Server to create the schema and demo data.
2. **Backend:** - Navigate to `/edusecure-api`.
   - Install dependencies: `pip install -r requirements.txt`.
   - Run: `python app.py`.
3. **Frontend:** Open `front-end/index.html` in your browser.

## 👤 Author

**[Your Name Here]** - Informatics Engineering Student
