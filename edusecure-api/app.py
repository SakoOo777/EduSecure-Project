from flask import Flask, request, jsonify
from flask_cors import CORS
import pyodbc
import hashlib
import hmac
from datetime import datetime

app = Flask(__name__)
CORS(app, resources={r"/api/*": {"origins": "*"}})

SECRET_SIGNING_KEY = b'My_Super_Secret_Key_2024'

DB_CONFIG = {
    'server': r'.\SQLEXPRESS',
    'database': 'EducationalPlatform',
    'driver': '{SQL Server}'
}

def get_db_connection():
    """Create database connection"""
    conn_str = f"DRIVER={DB_CONFIG['driver']};SERVER={DB_CONFIG['server']};DATABASE={DB_CONFIG['database']};Trusted_Connection=yes;"
    return pyodbc.connect(conn_str)

def hash_password(password, salt):
    """Hash password with salt"""
    return hashlib.sha512((password + salt).encode('utf-16le')).hexdigest().upper()

def log_audit(conn, user_id, action_type, details):
    """Log action to audit log"""
    try:
        cursor = conn.cursor()
        cursor.execute(
            "INSERT INTO AuditLog (user_id, action_type, details) VALUES (?, ?, ?)",
            (user_id, action_type, details)
        )
        conn.commit()
    except Exception as e:
        print(f"Audit log error: {e}")

# ==================== Authentication ====================
@app.route('/api/auth/login', methods=['POST'])
def login():
    """User login endpoint"""
    data = request.json
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        query = """
            SELECT u.user_id, u.password_hash, u.salt, u.role, 
                   COALESCE(s.full_name, i.full_name) as name,
                   COALESCE(s.student_id, i.instructor_id) as profile_id
            FROM Users u 
            LEFT JOIN Students s ON u.user_id = s.user_id 
            LEFT JOIN Instructors i ON u.user_id = i.user_id 
            WHERE u.username = ?
        """
        cursor.execute(query, (data['username'],))
        user = cursor.fetchone()
        
        if user:
            computed_hash = hash_password(data['password'], user.salt)
            if computed_hash == user.password_hash.strip().upper():
                log_audit(conn, user.user_id, 'LOGIN', 'Successful login')
                
                return jsonify({
                    "success": True,
                    "id": user.profile_id,
                    "role": user.role,
                    "name": user.name,
                    "user_id": user.user_id
                })
        
        return jsonify({"success": False, "message": "Invalid credentials"}), 401
        
    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({"success": False, "message": str(e)}), 500
    finally:
        if conn:
            conn.close()

# ==================== Grades ====================
@app.route('/api/grades', methods=['GET'])
def get_grades():
    """Get grades - filtered by student_id if provided"""
    student_id = request.args.get('student_id')
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        if student_id:
            query = """
                SELECT g.grade_id, c.course_name, g.score, g.grade_letter, 
                       g.semester, g.academic_year, g.course_id
                FROM Grades g 
                JOIN Courses c ON g.course_id = c.course_id 
                WHERE g.student_id = ?
                ORDER BY g.issued_date DESC
            """
            cursor.execute(query, (student_id,))
        else:
            query = """
                SELECT g.grade_id, s.full_name as student_name, c.course_name, 
                       g.score, g.grade_letter, g.semester, g.academic_year,
                       g.student_id, g.course_id
                FROM Grades g 
                JOIN Students s ON g.student_id = s.student_id 
                JOIN Courses c ON g.course_id = c.course_id
                ORDER BY g.issued_date DESC
            """
            cursor.execute(query)
        
        columns = [column[0] for column in cursor.description]
        results = [dict(zip(columns, row)) for row in cursor.fetchall()]
        
        return jsonify(results)
        
    except Exception as e:
        print(f"Get grades error: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

@app.route('/api/grades', methods=['POST'])
def add_grade():
    """Add new grade"""
    data = request.json
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Calculate grade letter
        score = float(data['score'])
        if score >= 95:
            grade_letter = 'A+'
        elif score >= 90:
            grade_letter = 'A'
        elif score >= 85:
            grade_letter = 'B+'
        elif score >= 80:
            grade_letter = 'B'
        elif score >= 75:
            grade_letter = 'C+'
        elif score >= 70:
            grade_letter = 'C'
        elif score >= 65:
            grade_letter = 'D+'
        elif score >= 60:
            grade_letter = 'D'
        else:
            grade_letter = 'F'
        
        query = """
            INSERT INTO Grades (student_id, course_id, instructor_id, score, 
                              grade_letter, semester, academic_year)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """
        cursor.execute(query, (
            data['student_id'],
            data['course_id'],
            data['instructor_id'],
            data['score'],
            grade_letter,
            data['semester'],
            data['academic_year']
        ))
        
        grade_id = cursor.execute("SELECT @@IDENTITY").fetchone()[0]
        
        log_audit(conn, data.get('instructor_id'), 'ADD_GRADE', 
                 f"Added grade for student {data['student_id']}")
        
        conn.commit()
        
        return jsonify({
            "success": True,
            "grade_id": grade_id,
            "message": "Grade added successfully"
        })
        
    except Exception as e:
        print(f"Add grade error: {e}")
        if conn:
            conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

@app.route('/api/grades/<int:grade_id>', methods=['PUT'])
def update_grade(grade_id):
    """Update existing grade"""
    data = request.json
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Calculate grade letter
        score = float(data['score'])
        if score >= 95:
            grade_letter = 'A+'
        elif score >= 90:
            grade_letter = 'A'
        elif score >= 85:
            grade_letter = 'B+'
        elif score >= 80:
            grade_letter = 'B'
        elif score >= 75:
            grade_letter = 'C+'
        elif score >= 70:
            grade_letter = 'C'
        elif score >= 65:
            grade_letter = 'D+'
        elif score >= 60:
            grade_letter = 'D'
        else:
            grade_letter = 'F'
        
        query = """
            UPDATE Grades 
            SET score = ?, grade_letter = ?, semester = ?, academic_year = ?
            WHERE grade_id = ?
        """
        cursor.execute(query, (
            data['score'],
            grade_letter,
            data['semester'],
            data['academic_year'],
            grade_id
        ))
        
        log_audit(conn, data.get('instructor_id'), 'UPDATE_GRADE', 
                 f"Updated grade {grade_id}")
        
        conn.commit()
        
        return jsonify({
            "success": True,
            "message": "Grade updated successfully"
        })
        
    except Exception as e:
        print(f"Update grade error: {e}")
        if conn:
            conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

# ==================== Students ====================
@app.route('/api/students', methods=['GET'])
def get_students():
    """Get all students"""
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        query = "SELECT student_id, full_name, email FROM Students ORDER BY full_name"
        cursor.execute(query)
        
        columns = [column[0] for column in cursor.description]
        results = [dict(zip(columns, row)) for row in cursor.fetchall()]
        
        return jsonify(results)
        
    except Exception as e:
        print(f"Get students error: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

# ==================== Courses ====================
@app.route('/api/courses', methods=['GET'])
def get_courses():
    """Get all courses"""
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        query = "SELECT course_id, course_code, course_name, credit_hours FROM Courses ORDER BY course_name"
        cursor.execute(query)
        
        columns = [column[0] for column in cursor.description]
        results = [dict(zip(columns, row)) for row in cursor.fetchall()]
        
        return jsonify(results)
        
    except Exception as e:
        print(f"Get courses error: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

# ==================== Certificates ====================
@app.route('/api/certificates', methods=['GET'])
def get_certificates():
    """Get certificates - filtered by student_id if provided"""
    student_id = request.args.get('student_id')
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        if student_id:
            query = """
                SELECT c.cert_id, co.course_name, c.issued_date, 
                       c.is_revoked, c.certificate_hash
                FROM Certificates c
                JOIN Courses co ON c.course_id = co.course_id
                WHERE c.student_id = ?
                ORDER BY c.issued_date DESC
            """
            cursor.execute(query, (student_id,))
        else:
            query = """
                SELECT c.cert_id, s.full_name as student_name, co.course_name, 
                       c.issued_date, c.is_revoked, c.certificate_hash
                FROM Certificates c
                JOIN Students s ON c.student_id = s.student_id
                JOIN Courses co ON c.course_id = co.course_id
                ORDER BY c.issued_date DESC
            """
            cursor.execute(query)
        
        columns = [column[0] for column in cursor.description]
        results = [dict(zip(columns, row)) for row in cursor.fetchall()]
        
        return jsonify(results)
        
    except Exception as e:
        print(f"Get certificates error: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

@app.route('/api/certificates/sign', methods=['POST'])
def sign_certificate():
    """Generate digital signature for certificate"""
    data = request.json
    
    try:
        cert_data = f"Student:{data['name']}|Course:{data['course']}|Grade:{data['score']}"
        signature = hmac.new(
            SECRET_SIGNING_KEY, 
            cert_data.encode(), 
            hashlib.sha256
        ).hexdigest().upper()
        
        return jsonify({"signature": signature})
        
    except Exception as e:
        print(f"Sign certificate error: {e}")
        return jsonify({"error": str(e)}), 500

@app.route('/api/certificates', methods=['POST'])
def issue_certificate():
    """Issue new certificate"""
    data = request.json
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        # Generate certificate hash
        cert_content = data['certificate_content']
        cert_hash = hashlib.sha256(cert_content.encode()).hexdigest().upper()
        
        # Generate signature
        cert_data = f"Student:{data['student_id']}|Course:{data['course_id']}"
        signature = hmac.new(
            SECRET_SIGNING_KEY, 
            cert_data.encode(), 
            hashlib.sha256
        ).digest()
        
        query = """
            INSERT INTO Certificates (student_id, course_id, instructor_id, 
                                    certificate_content, certificate_hash, 
                                    digital_signature)
            VALUES (?, ?, ?, ?, ?, ?)
        """
        cursor.execute(query, (
            data['student_id'],
            data['course_id'],
            data['instructor_id'],
            cert_content,
            cert_hash,
            signature
        ))
        
        cert_id = cursor.execute("SELECT @@IDENTITY").fetchone()[0]
        
        log_audit(conn, data.get('instructor_id'), 'ISSUE_CERT', 
                 f"Issued certificate {cert_id}")
        
        conn.commit()
        
        return jsonify({
            "success": True,
            "cert_id": cert_id,
            "certificate_hash": cert_hash
        })
        
    except Exception as e:
        print(f"Issue certificate error: {e}")
        if conn:
            conn.rollback()
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

# ==================== Audit Log ====================
@app.route('/api/audit', methods=['GET'])
def get_audit():
    """Get audit log"""
    conn = None
    
    try:
        conn = get_db_connection()
        cursor = conn.cursor()
        
        query = """
            SELECT a.action_timestamp, a.action_type, a.details, 
                   u.username
            FROM AuditLog a
            LEFT JOIN Users u ON a.user_id = u.user_id
            ORDER BY a.action_timestamp DESC
        """
        cursor.execute(query)
        
        logs = []
        for row in cursor.fetchall():
            logs.append({
                "action_date": row[0].isoformat() if row[0] else None,
                "action_type": row[1],
                "details": row[2],
                "username": row[3] if row[3] else 'System'
            })
        
        return jsonify(logs)
        
    except Exception as e:
        print(f"Get audit error: {e}")
        return jsonify({"error": str(e)}), 500
    finally:
        if conn:
            conn.close()

# ==================== Server ====================
if __name__ == '__main__':
    print("=" * 50)
    print("EduSecure API Server Starting...")
    print("=" * 50)
    print(f"Database: {DB_CONFIG['database']}")
    print(f"Server: {DB_CONFIG['server']}")
    print("API Endpoints:")
    print("  - POST /api/auth/login")
    print("  - GET  /api/grades")
    print("  - POST /api/grades")
    print("  - PUT  /api/grades/<id>")
    print("  - GET  /api/students")
    print("  - GET  /api/courses")
    print("  - GET  /api/certificates")
    print("  - POST /api/certificates/sign")
    print("  - GET  /api/audit")
    print("=" * 50)
    app.run(debug=True, port=5000)