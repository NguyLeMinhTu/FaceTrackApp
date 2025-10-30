/**
 * ProtectedRoute.jsx ~ Component bảo vệ route, kiểm tra xác thực token & vai trò
 * 
 * Chức năng:
 * - Kiểm tra JWT token có tồn tại không
 * - Giải mã token để lấy thông tin vai trò (is_teacher)
 * - Enforce vai trò yêu cầu (teacher hoặc student)
 * - Redirect tới /login nếu không có token
 * - Redirect tới /student nếu teacher cố gắng truy cập student-only route
 * - Redirect tới / nếu student cố gắng truy cập teacher-only route
 * 
 * Props:
 * - children: Component React sẽ hiển thị nếu authorized
 * - requiredRole: 'teacher' hoặc 'student' (optional)
 */
import React from 'react'
import { Navigate } from 'react-router-dom'

function parseJwt(token) {
    try {
        const base64Url = token.split('.')[1]
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
        }).join(''))

        return JSON.parse(jsonPayload)
    } catch (e) {
        return null
    }
}

// ProtectedRoute optionally enforces a role: 'teacher' or 'student'
export default function ProtectedRoute({ children, requiredRole }) {
    let token = null
    try {
        token = localStorage.getItem('token')
    } catch (e) {
        token = null
    }

    if (!token) {
        return <Navigate to="/login" replace />
    }

    const payload = parseJwt(token)
    if (!payload) return <Navigate to="/login" replace />

    const isTeacher = Boolean(payload.is_teacher)

    if (requiredRole === 'teacher' && !isTeacher) {
        // if user is not teacher, redirect to their landing (student)
        return <Navigate to="/student" replace />
    }

    if (requiredRole === 'student' && isTeacher) {
        // if a teacher tries to access student-only route, send to teacher landing
        return <Navigate to="/" replace />
    }

    return children
}
