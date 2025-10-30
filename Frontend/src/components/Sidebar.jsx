/**
 * Sidebar.jsx ~ Component sidebar navigation cho desktop, collapsible menu cho tablet/mobile
 * 
 * Chức năng:
 * - Hiển thị menu chính với icons
 * - Menu khác nhau theo vai trò:
 *   - Giáo viên: Điểm danh, Quản lí, Khóa học, Lịch sử
 *   - Sinh viên: Sinh viên, Điểm danh, Thông báo
 * - Toggle collapse/expand trên desktop (< 1024px)
 * - Mobile menu (hamburger) cho < 768px
 * - Nút đăng xuất
 * - Highlight link hiện tại
 * - Auto-close menu khi chuyển route (mobile)
 * 
 * Được sử dụng: App.jsx (desktop layout khi không phải Login)
 */
import React, { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { CheckSquare, Users, Clock, LogOut, BookOpen, ChevronLeft, ChevronRight, ScanFace, Menu, X } from 'lucide-react'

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

export default function Sidebar() {
    const [collapsed, setCollapsed] = useState(window.innerWidth < 1024)
    const [mobileOpen, setMobileOpen] = useState(false)
    const { pathname } = useLocation()
    const navigate = useNavigate()

    React.useEffect(() => {
        const handleResize = () => {
            setCollapsed(window.innerWidth < 1024)
            if (window.innerWidth >= 768) {
                setMobileOpen(false)
            }
        }
        window.addEventListener('resize', handleResize)
        return () => window.removeEventListener('resize', handleResize)
    }, [])

    // Close mobile menu when route changes
    React.useEffect(() => {
        setMobileOpen(false)
    }, [pathname])

    let token = null
    try {
        token = localStorage.getItem('token')
    } catch (e) {
        token = null
    }

    const payload = token ? parseJwt(token) : null
    const isTeacher = Boolean(payload && payload.is_teacher)
    // Lấy tên từ JWT payload, nếu không có sử dụng user_id
    const userName = payload?.name || payload?.full_name || payload?.user_id || 'Người dùng'

    const teacherItems = [
        { to: '/', label: 'Điểm danh', icon: <CheckSquare size={18} /> },
        { to: '/management', label: 'Quản lý', icon: <Users size={18} /> },
        { to: '/courses', label: 'Khóa học', icon: <BookOpen size={18} /> },
        { to: '/history', label: 'Lịch sử', icon: <Clock size={18} /> },
    ]

    const studentItems = [
        { to: '/student', label: 'Hồ sơ', icon: <Users size={18} /> },
        { to: '/student/attendance', label: 'Điểm danh', icon: <CheckSquare size={18} /> },
    ]

    const menuItems = isTeacher ? teacherItems : studentItems

    function handleLogout() {
        try {
            localStorage.removeItem('token')
            sessionStorage.clear()
        } catch (e) {
            // ignore
        }
        navigate('/login')
    }

    // Render menu items (reusable component)
    const renderMenuItems = (fullText = true) => {
        return menuItems.map((item) => {
            const isActive = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to))
            return (
                <NavLink
                    key={item.to}
                    to={item.to}
                    end
                    className={`group relative flex items-center ${collapsed && fullText ? 'justify-center' : 'gap-3'} w-full px-3 py-2.5 rounded-lg transition-all duration-200 ${isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                        : 'text-gray-700 hover:text-indigo-600 hover:bg-indigo-50'
                        }`}
                    title={collapsed && fullText ? item.label : ''}
                    onClick={() => setMobileOpen(false)}
                >
                    <div className={`flex items-center justify-center flex-shrink-0 transition-colors duration-200 ${isActive ? 'text-white' : 'text-gray-500 group-hover:text-indigo-600'}`}>
                        {item.icon}
                    </div>

                    {fullText && !collapsed && (
                        <span className="text-sm font-medium truncate">{item.label}</span>
                    )}

                    {/* Tooltip for collapsed state */}
                    {fullText && collapsed && (
                        <span className="absolute left-full ml-3 px-2 py-1 rounded-md bg-gray-900 text-white text-xs whitespace-nowrap opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                            {item.label}
                        </span>
                    )}
                </NavLink>
            )
        })
    }

    // Desktop Sidebar
    return (
        <>
            {/* Desktop Sidebar - lg+ */}
            <aside className={`hidden lg:flex flex-col h-screen bg-gradient-to-b from-slate-50 to-gray-50 rounded-tr-2xl rounded-br-2xl border-r border-gray-200 transition-all duration-300 ${collapsed ? 'w-20' : 'w-64'}`}
                style={{
                    boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                }}
            >
                {/* Header */}
                <div className="flex-shrink-0 px-4 py-5 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className={`flex items-center justify-center rounded-xl flex-shrink-0 transition-all duration-200 ${collapsed ? 'w-10 h-10' : 'w-12 h-12'}`}
                                style={{
                                    background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                                    boxShadow: '0 4px 15px rgba(99, 102, 241, 0.3)'
                                }}
                            >
                                <ScanFace className={`text-white ${collapsed ? 'w-5 h-5' : 'w-6 h-6'}`} />
                            </div>

                            {!collapsed && (
                                <div>
                                    <div className="text-sm font-bold text-gray-900">Face Track</div>
                                    <div className="text-xs text-gray-500">Điểm danh</div>
                                </div>
                            )}
                        </div>

                        <button
                            onClick={() => setCollapsed(!collapsed)}
                            className="p-1.5 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-200 transition-colors"
                            title={collapsed ? 'Mở rộng' : 'Thu gọn'}
                        >
                            {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                        </button>
                    </div>
                </div>

                {/* Menu Items */}
                <nav className={`flex-1 overflow-y-auto py-4 ${collapsed ? 'flex flex-col items-center gap-1 px-2' : 'px-3 space-y-1'}`}>
                    {renderMenuItems(true)}
                </nav>

                {/* Footer */}
                <div className="flex-shrink-0 border-t border-gray-200 px-3 py-4">
                    {collapsed ? (
                        <div className="flex flex-col items-center gap-2">
                            <button
                                onClick={handleLogout}
                                title="Đăng xuất"
                                className="w-10 h-10 flex items-center justify-center rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                            >
                                <LogOut size={18} />
                            </button>
                            <div className="text-[9px] text-gray-400 font-semibold">v1.0</div>
                        </div>
                    ) : (
                        <div>
                            <div className="mb-3 p-3 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl text-white shadow-lg shadow-indigo-500/20">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                                        <span className="font-bold text-lg">{userName.charAt(0).toUpperCase()}</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="text-sm font-bold truncate">{userName}</div>
                                        <div className="text-xs opacity-90">{isTeacher ? 'Giáo viên' : 'Học viên'}</div>
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors text-sm font-medium"
                                title="Đăng xuất"
                            >
                                <LogOut size={16} />
                                <span>Đăng xuất</span>
                            </button>
                        </div>
                    )}
                </div>
            </aside>

            {/* Tablet Sidebar - md:lg (icon only) */}
            <aside className="hidden md:flex lg:hidden flex-col h-screen w-20 bg-gradient-to-b from-slate-50 to-gray-50 border-r border-gray-200"
                style={{
                    boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
                }}
            >
                <div className="flex-shrink-0 flex items-center justify-center py-5 border-b border-gray-200">
                    <div className="w-12 h-12 flex items-center justify-center rounded-xl flex-shrink-0"
                        style={{
                            background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                            boxShadow: '0 4px 15px rgba(99, 102, 241, 0.3)'
                        }}
                    >
                        <ScanFace className="text-white w-6 h-6" />
                    </div>
                </div>

                <nav className="flex-1 flex flex-col items-center gap-1 px-2 py-4 overflow-y-auto">
                    {renderMenuItems(true)}
                </nav>

                <div className="flex-shrink-0 flex flex-col items-center gap-2 border-t border-gray-200 px-3 py-4">
                    <button
                        onClick={handleLogout}
                        title="Đăng xuất"
                        className="w-10 h-10 flex items-center justify-center rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors"
                    >
                        <LogOut size={18} />
                    </button>
                    <div className="text-[9px] text-gray-400 font-semibold">v1.0</div>
                </div>
            </aside>

            {/* Mobile Menu Toggle Button - sm:md (fixed) */}
            <div className="fixed top-4 left-4 z-50 md:hidden">
                <button
                    onClick={() => setMobileOpen(!mobileOpen)}
                    className="w-11 h-11 flex items-center justify-center rounded-lg bg-white text-gray-700 hover:text-indigo-600 transition-colors"
                    style={{ boxShadow: '0 2px 12px rgba(0,0,0,0.12)' }}
                    aria-label="Menu"
                >
                    {mobileOpen ? <X size={20} /> : <Menu size={20} />}
                </button>
            </div>

            {/* Mobile Sidebar */}
            {mobileOpen && (
                <div className="fixed inset-0 z-40 md:hidden">
                    {/* Backdrop */}
                    <div
                        className="absolute inset-0 bg-black/40 backdrop-blur-sm transition-opacity"
                        onClick={() => setMobileOpen(false)}
                    />

                    {/* Sidebar */}
                    <aside className="absolute inset-y-0 left-0 w-72 bg-gradient-to-b from-slate-50 to-gray-50 shadow-2xl overflow-y-auto"
                        style={{
                            boxShadow: '0 20px 60px rgba(0,0,0,0.2)',
                        }}
                    >
                        {/* Header */}
                        <div className="px-6 py-5 border-b border-gray-200">
                            <div className="flex items-center gap-3">
                                <div className="w-12 h-12 flex items-center justify-center rounded-xl"
                                    style={{
                                        background: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)',
                                        boxShadow: '0 4px 15px rgba(99, 102, 241, 0.3)'
                                    }}
                                >
                                    <ScanFace className="text-white w-6 h-6" />
                                </div>
                                <div>
                                    <div className="text-sm font-bold text-gray-900">Face Track</div>
                                    <div className="text-xs text-gray-500">Quản lí điểm danh</div>
                                </div>
                            </div>
                        </div>

                        {/* Menu Items */}
                        <nav className="px-3 py-4 space-y-2">
                            {menuItems.map((item) => {
                                const isActive = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to))
                                return (
                                    <NavLink
                                        key={item.to}
                                        to={item.to}
                                        end
                                        className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg transition-all duration-200 ${isActive
                                            ? 'bg-gradient-to-r from-indigo-600 to-indigo-500 text-white shadow-lg shadow-indigo-500/20'
                                            : 'text-gray-700 hover:text-indigo-600 hover:bg-indigo-50'
                                            }`}
                                        onClick={() => setMobileOpen(false)}
                                    >
                                        <div className={`flex items-center justify-center flex-shrink-0 transition-colors duration-200 ${isActive ? 'text-white' : 'text-gray-500'}`}>
                                            {item.icon}
                                        </div>
                                        <span className="text-base font-medium">{item.label}</span>
                                    </NavLink>
                                )
                            })}
                        </nav>

                        {/* Footer */}
                        <div className="border-t border-gray-200 px-6 py-5 mt-auto">
                            <div className="mb-4 p-4 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-xl text-white shadow-lg shadow-indigo-500/20">
                                <div className="flex items-center gap-3">
                                    <div className="w-11 h-11 rounded-lg bg-white/20 flex items-center justify-center flex-shrink-0 backdrop-blur-sm">
                                        <span className="text-white font-bold text-lg">{userName.charAt(0).toUpperCase()}</span>
                                    </div>
                                    <div className="flex-1">
                                        <div className="text-sm font-bold truncate">{userName}</div>
                                        <div className="text-xs opacity-90 mt-0.5">{isTeacher ? 'Giáo viên' : 'Học viên'}</div>
                                    </div>
                                </div>
                            </div>
                            <button
                                onClick={handleLogout}
                                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg text-red-600 hover:text-red-700 hover:bg-red-50 transition-colors font-medium text-sm"
                            >
                                <LogOut size={18} />
                                <span>Đăng xuất</span>
                            </button>
                        </div>
                    </aside>
                </div>
            )}

            {/* Bottom Navigation - sm (mobile phone) */}
            <nav className="fixed bottom-0 left-0 right-0 z-40 sm:hidden bg-gradient-to-t from-white to-white/95 border-t border-gray-200"
                style={{
                    boxShadow: '0 -4px 20px rgba(0,0,0,0.08)',
                }}
            >
                <div className="px-1 py-2 flex justify-between items-center h-24 max-w-md mx-auto">
                    {menuItems.map((item) => {
                        const isActive = pathname === item.to || (item.to !== '/' && pathname.startsWith(item.to))
                        return (
                            <NavLink
                                key={item.to}
                                to={item.to}
                                end
                                className={`flex flex-col items-center justify-center flex-1 py-2 px-1 rounded-lg transition-all duration-200 ${isActive
                                    ? 'text-indigo-600'
                                    : 'text-gray-600'
                                    }`}
                                title={item.label}
                            >
                                <div className={`flex items-center justify-center mb-1 transition-all ${isActive ? 'text-indigo-600' : 'text-gray-500'}`}>
                                    {item.icon}
                                </div>
                                <span className={`text-[11px] font-semibold truncate px-0.5 ${isActive ? 'text-indigo-600' : 'text-gray-600'}`}>{item.label}</span>
                            </NavLink>
                        )
                    })}

                    <button
                        onClick={handleLogout}
                        className="flex flex-col items-center justify-center flex-1 py-2 px-1 rounded-lg text-gray-600 hover:text-red-600 transition-all duration-200"
                        title="Đăng xuất"
                    >
                        <div className="flex items-center justify-center mb-1 text-red-600">
                            <LogOut size={18} />
                        </div>
                        <span className="text-[11px] font-semibold text-red-600">Thoát</span>
                    </button>
                </div>
            </nav>
        </>
    )
}
