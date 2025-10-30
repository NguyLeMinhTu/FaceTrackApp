/**
 * App.jsx ~ Component chính, cấu hình routing, layout (Sidebar + main), xác thực
 * 
 * Chức năng:
 * - Phân tích JWT token để xác định vai trò (teacher/student)
 * - Cấu hình các routes (Attendance, Management, Courses, History, Student, StudentAttendance, Notifications, Login)
 * - Kiểm tra quyền truy cập qua ProtectedRoute
 * - Hiển thị Sidebar cho teacher, navbar cho mobile
 * - Cấp toast notifications
 */
import React from 'react'
import Sidebar from './components/Sidebar'
import Navbar from './components/Navbar'
import { Route, Routes, useLocation } from 'react-router-dom'
// import Dashboard from './pages/Dashboard'
import Attendance from './pages/Attendance'
import Management from './pages/Management'
import History from './pages/History'
import Login from './pages/Login'
import Student from './pages/Student'
import StudentAttendance from './pages/StudentAttendance'
import Notifications from './pages/Notifications'
import Course from './pages/Course'
import ProtectedRoute from './components/ProtectedRoute'

const App = () => {
  const { pathname } = useLocation()

  // parse JWT to detect role (teacher vs student) so we can hide Sidebar for students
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

  let token = null
  try { token = localStorage.getItem('token') } catch (e) { token = null }
  const payload = token ? parseJwt(token) : null
  const isTeacher = Boolean(payload && payload.is_teacher)
  const isLoggedIn = Boolean(payload)

  const renderRoutes = () => (
    <Routes>
      <Route
        path="/"
        element={
          <ProtectedRoute requiredRole="teacher">
            <Attendance />
          </ProtectedRoute>
        }
      />
      <Route
        path="/management"
        element={
          <ProtectedRoute requiredRole="teacher">
            <Management />
          </ProtectedRoute>
        }
      />
      <Route
        path="/courses"
        element={
          <ProtectedRoute requiredRole="teacher">
            <Course />
          </ProtectedRoute>
        }
      />
      <Route
        path="/history"
        element={
          <ProtectedRoute requiredRole="teacher">
            <History />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student"
        element={
          <ProtectedRoute requiredRole="student">
            <Student />
          </ProtectedRoute>
        }
      />

      <Route
        path="/student/attendance"
        element={
          <ProtectedRoute requiredRole="student">
            <StudentAttendance />
          </ProtectedRoute>
        }
      />

      <Route
        path="/notifications"
        element={
          <ProtectedRoute requiredRole="student">
            <Notifications />
          </ProtectedRoute>
        }
      />

      <Route path="/login" element={<Login />} />
    </Routes>
  )

  return (
    <div className="min-h-screen bg-gray-50">
      {pathname !== '/login' && isLoggedIn ? (
        <div className="flex">
          <Sidebar />
          {/* Main content area with responsive padding */}
          <main className="flex-1 transition-all duration-300">
            <div className="px-3 sm:px-4 md:px-6 lg:px-8 pt-4 md:pt-6 pb-28 sm:pb-6 md:pb-8">
              {renderRoutes()}
            </div>
          </main>
        </div>
      ) : (
        <main className="px-3 sm:px-4 pt-4">
          {renderRoutes()}
        </main>
      )}
    </div>
  )
}

export default App
