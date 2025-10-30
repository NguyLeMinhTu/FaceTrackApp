/**
 * Navbar.jsx ~ Component header navigation bar (mobile + desktop)
 * 
 * Chức năng:
 * - Hiển thị logo FaceTrack
 * - Hiển thị menu links khác nhau theo vai trò:
 *   - Giáo viên: Điểm danh, Quản lí, Khóa học, Lịch sử
 *   - Sinh viên: Sinh viên, Điểm danh
 * - Nút đăng xuất
 * - Responsive design: desktop header + mobile navbar
 * 
 * Được sử dụng: App.jsx (desktop layout)
 */
import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { LogOut, Home, BookOpen, Users, ScanFace } from 'lucide-react'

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

export default function Navbar() {
    let token = null
    try { token = localStorage.getItem('token') } catch (e) { token = null }
    const payload = token ? parseJwt(token) : null
    const isTeacher = Boolean(payload && payload.is_teacher)
    const navigate = useNavigate()

    function handleLogout() {
        try { localStorage.removeItem('token'); sessionStorage.clear() } catch (e) { }
        navigate('/login')
    }

    const teacherItems = [
        { to: '/', label: 'Điểm danh' },
        { to: '/management', label: 'Quản lí' },
        { to: '/courses', label: 'Khóa học' },
    ]

    const studentItems = [
        { to: '/student', label: 'Sinh viên' },
        { to: '/student/attendance', label: 'Điểm danh' },
    ]

    const items = isTeacher ? teacherItems : studentItems

    return (
        <>
            {/* Top header for sm+ */}
            <header className="w-full bg-white shadow-sm hidden sm:block">
                <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-gradient-to-br from-indigo-600 to-indigo-700 flex items-center justify-center shadow-md">
                            <ScanFace size={20} className="text-white" />
                        </div>
                        <div>
                            <div className="text-lg font-bold text-gray-900">Face Track</div>
                            <div className="text-xs text-gray-500">Quản lí điểm danh</div>
                        </div>
                    </div>

                    <nav className="flex-1 px-6">
                        <ul className="flex gap-4">
                            {items.map(i => (
                                <li key={i.to}>
                                    <NavLink to={i.to} className={({ isActive }) => `text-sm px-3 py-2 rounded ${isActive ? 'text-indigo-700 bg-indigo-50' : 'text-gray-700 hover:text-gray-900'}`}>
                                        {i.label}
                                    </NavLink>
                                </li>
                            ))}
                        </ul>
                    </nav>

                    <div className="flex items-center gap-3">
                        <button onClick={handleLogout} className="flex items-center gap-2 text-sm text-red-600 hover:text-red-700">
                            <LogOut className="w-4 h-4" />
                            <span className="hidden sm:inline">Đăng xuất</span>
                        </button>
                    </div>
                </div>
            </header>

            {/* Bottom nav for mobile */}
            <nav className="fixed inset-x-0 bottom-0 z-40 bg-white border-t shadow-inner py-2 sm:hidden">
                <div className="max-w-3xl mx-auto px-4 flex justify-between items-center">
                    {items.map(i => {
                        // map route to icon
                        let Icon = Home
                        if (i.to.includes('courses') || i.to.includes('management')) Icon = BookOpen
                        if (i.to.includes('student')) Icon = Users
                        return (
                            <NavLink key={i.to} to={i.to} aria-label={i.label} className={({ isActive }) => `flex flex-col items-center text-xs ${isActive ? 'text-indigo-700' : 'text-gray-600'}`}>
                                <Icon className="w-6 h-6" />
                                <span className="sr-only">{i.label}</span>
                            </NavLink>
                        )
                    })}

                    <button onClick={handleLogout} aria-label="Đăng xuất" className="flex flex-col items-center text-xs text-red-600">
                        <LogOut className="w-6 h-6" />
                        <span className="sr-only">Thoát</span>
                    </button>
                </div>
            </nav>
        </>
    )
}
