/**
 * main.jsx ~ Entry point React, cấu hình React DOM, BrowserRouter, Context Providers
 * 
 * Chức năng:
 * - Khởi tạo React DOM root
 * - Cấu hình BrowserRouter để routing
 * - Bao quanh App với các Providers: CourseProvider, UserProvider, AttendanceProvider, StudentProvider, HistoryProvider
 * - Xử lý global error handler cho unhandled rejections và runtime errors
 */
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import { CourseProvider } from './context/courseContext'
import { UserProvider } from './context/userContext'
import { AttendanceProvider } from './context/AttendanceContext'
import { StudentProvider } from './context/StudentContext'
import { HistoryProvider } from './context/historyContext'
import App from './App.jsx'
import './index.css'

// Global handler for unhandled promise rejections
window.addEventListener('unhandledrejection', (event) => {
  console.error('❌ Unhandled promise rejection:', event.reason)
})

// Global handler for runtime errors
window.addEventListener('error', (event) => {
  console.error('❌ Runtime error:', event.message, event.error)
})

const root = createRoot(document.getElementById('root'))

// Render main app
root.render(
  <BrowserRouter>
    <CourseProvider>
      <UserProvider>
        <AttendanceProvider>
          <HistoryProvider>
            <StudentProvider>
              <App />
            </StudentProvider>
          </HistoryProvider>
        </AttendanceProvider>
      </UserProvider>
    </CourseProvider>
  </BrowserRouter>
)

// Render Toaster separately after short delay to avoid portal conflicts
setTimeout(() => {
  const toasterRoot = createRoot(document.createElement('div'))
  toasterRoot.render(
    <Toaster
      position="top-right"
      reverseOrder={false}
      gutter={8}
      toastOptions={{
        success: { duration: 3000 },
        error: { duration: 4000 },
        loading: { duration: Infinity },
      }}
    />
  )
}, 50)
