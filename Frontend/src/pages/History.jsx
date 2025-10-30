/**
 * History.jsx ~ Trang xem lịch sử điểm danh cho giáo viên
 * 
 * Chức năng:
 * - Chọn khóa học từ dropdown
 * - Chọn phiên điểm danh để xem chi tiết
 * - Hiển thị danh sách sinh viên và trạng thái điểm danh (on_time/late/absent)
 * - Tìm kiếm sinh viên theo tên
 * - Phân trang danh sách
 * - Hiển thị thông tin phiên (ngày/giờ bắt đầu-kết thúc, số người)
 */
import React, { useEffect, useState } from 'react'
import { useCourses } from '../context/courseContext'
import { useHistory } from '../context/historyContext'
import { Search, Users, Clock, AlertCircle } from 'lucide-react'

const History = () => {
    const { courses } = useCourses()
    const { sessions, attendance, studentsMap, loadingSessions, loadingAttendance, fetchSessions, fetchStudents, fetchAttendance } = useHistory()

    const [selectedCourse, setSelectedCourse] = useState('')
    const [selectedSession, setSelectedSession] = useState(null)
    const [searchTerm, setSearchTerm] = useState('')
    const [visibleCount, setVisibleCount] = useState(20)
    const [showAll, setShowAll] = useState(true)  // Hiển thị tất cả logs ngay khi mở trang

    useEffect(() => {
        if (selectedCourse) {
            fetchSessions(selectedCourse)
            fetchStudents(selectedCourse)
            setSelectedSession(null)
        }
    }, [selectedCourse])

    useEffect(() => {
        if (selectedCourse && selectedSession !== null) {
            fetchAttendance(selectedCourse, selectedSession)
        }
    }, [selectedSession])

    return (
        <div className="p-2 sm:p-3 md:p-6 pb-24 sm:pb-6 max-w-7xl mx-auto">
            {/* Header Section */}
            <div className="mb-4 sm:mb-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 mb-3 sm:mb-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-1">Lịch sử điểm danh</h1>
                        <p className="text-xs sm:text-sm text-gray-600">Xem lại toàn bộ lịch sử điểm danh sinh viên</p>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                        <div className="flex items-center gap-1 sm:gap-2 bg-blue-50 px-2 sm:px-3 py-1.5 rounded-lg border border-blue-200">
                            <Clock size={14} className="sm:w-4 sm:h-4 text-blue-600" />
                            <span className="text-xs sm:text-sm font-semibold text-blue-900">
                                {selectedSession !== null ? `${selectedSession}` : `${sessions?.length || 0}`} buổi
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            {/* Control Panel */}
            <div className="mb-4 sm:mb-6 rounded-xl p-3 sm:p-6 bg-white border border-gray-200 shadow-sm hover:shadow-md transition-all duration-300">
                {/* Row 1: Course & Session */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                    <div className="flex-1">
                        <label className="text-xs sm:text-sm font-medium text-gray-700 mb-1 block">Khoá học</label>
                        <select
                            className="w-full rounded-lg px-3 py-2 text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-blue-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-colors"
                            value={selectedCourse}
                            onChange={(e) => setSelectedCourse(e.target.value)}
                        >
                            <option value="">-- Chọn khoá học --</option>
                            {courses.map((c) => (
                                <option key={c.course_id} value={c.course_id}>{c.name || c.course_id}</option>
                            ))}
                        </select>
                    </div>

                    <div className="flex-1">
                        <label className="text-xs sm:text-sm font-medium text-gray-700 mb-1 block">Buổi</label>
                        <select
                            className="w-full rounded-lg px-3 py-2 text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-blue-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-colors disabled:bg-gray-50 disabled:text-gray-500"
                            value={selectedSession ?? ''}
                            onChange={(e) => setSelectedSession(e.target.value ? Number(e.target.value) : null)}
                            disabled={!sessions || sessions.length === 0}
                        >
                            <option value="">-- Chọn buổi --</option>
                            {/* Sort sessions in ascending order for better UX */}
                            {sessions && sessions.length > 0 && sessions.slice().sort((a, b) => a.session_number - b.session_number).map((s) => (
                                <option key={s.session_number} value={s.session_number}>Buổi {s.session_number}</option>
                            ))}
                        </select>
                    </div>
                </div>

                {/* Row 2: Search */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                    <div className="flex-1 relative">
                        <label className="text-xs sm:text-sm font-medium text-gray-700 mb-1 block">Tìm kiếm</label>
                        <div className="relative">
                            <div className="absolute inset-y-0 left-0 pl-2 sm:pl-3 flex items-center pointer-events-none text-gray-400">
                                <Search size={16} className="sm:w-5 sm:h-5" />
                            </div>
                            <input
                                type="text"
                                className="w-full rounded-lg pl-8 sm:pl-10 pr-3 sm:pr-4 py-2 text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-blue-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200 transition-colors"
                                placeholder="Mã SV hoặc tên..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                            />
                        </div>
                    </div>
                    <div className="flex gap-2 sm:mt-6">
                        <button
                            className="flex-1 sm:flex-initial px-3 py-2 rounded-lg text-xs sm:text-sm font-medium bg-gray-100 text-gray-700 hover:bg-gray-200 transition"
                            onClick={() => setSearchTerm('')}
                        >
                            Xóa
                        </button>
                    </div>
                </div>
            </div>

            {/* Main Table Section */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-3 sm:p-4 md:p-6 border-b border-gray-200">
                    <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-900">Danh sách điểm danh</h2>
                </div>

                {loadingAttendance ? (
                    <div className="p-6 text-center text-gray-500 text-sm flex items-center justify-center gap-2">
                        <div className="animate-spin w-4 h-4 border-2 border-blue-400 border-t-transparent rounded-full"></div>
                        <span>Đang tải...</span>
                    </div>
                ) : !selectedCourse ? (
                    <div className="p-6 text-center text-gray-500 text-sm flex items-center justify-center gap-2">
                        <AlertCircle size={16} />
                        <span>Vui lòng chọn khoá học để xem lịch sử điểm danh.</span>
                    </div>
                ) : !selectedSession && selectedSession !== 0 ? (
                    <div className="p-6 text-center text-gray-500 text-sm flex items-center justify-center gap-2">
                        <AlertCircle size={16} />
                        <span>Vui lòng chọn buổi để xem lịch sử điểm danh.</span>
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <div className="overflow-auto max-h-[70vh] scroll-smooth" style={{ WebkitOverflowScrolling: 'touch', willChange: 'transform' }}>
                            {/* Desktop Table */}
                            <table className="w-full divide-y divide-gray-200 hidden sm:table text-sm">
                                <thead className="sticky top-0 z-40 shadow-sm">
                                    <tr>
                                        <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-blue-50">Mã SV</th>
                                        <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-indigo-50">Tên</th>
                                        <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-green-50 hidden md:table-cell">Trạng thái</th>
                                        <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-yellow-50 hidden md:table-cell">Độ tin cậy</th>
                                        <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-gray-50">Log ID</th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-100">
                                    {(() => {
                                        const sorted = (attendance || []).slice().sort((a, b) => {
                                            const ta = Date.parse(a.created_at || a.createdAt || a.timestamp || '') || 0
                                            const tb = Date.parse(b.created_at || b.createdAt || b.timestamp || '') || 0
                                            return tb - ta
                                        })

                                        const filtered = sorted.filter((a) => {
                                            if (!searchTerm) return true
                                            const term = searchTerm.toLowerCase()
                                            const uid = (a.user_id || '').toLowerCase()
                                            const name = (a.name || '').toLowerCase()
                                            return uid.includes(term) || name.includes(term)
                                        })

                                        if (!filtered || filtered.length === 0) return (<tr><td className="px-3 sm:px-6 py-4 text-center text-gray-500 text-sm" colSpan={5}>Không có dữ liệu</td></tr>)

                                        return filtered.map((a) => (
                                            <tr key={a.log_id || `${a.user_id}-${a.session_number}`} className="hover:bg-gray-50">
                                                <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-blue-700 font-medium bg-blue-50">{a.user_id || '-'}</td>
                                                <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-indigo-900 font-medium bg-indigo-50">{a.name || (a.user_id ? (studentsMap[a.user_id]?.name || studentsMap[a.user_id]?.full_name || '-') : '-')}</td>
                                                <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm bg-green-50 hidden md:table-cell">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${a.status?.toLowerCase().includes('present') ? 'bg-green-100 text-green-800' : a.status?.toLowerCase().includes('late') ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                                                        {a.status || '—'}
                                                    </span>
                                                </td>
                                                <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-yellow-800 bg-yellow-50 hidden md:table-cell">
                                                    {a.confidence ? `${Math.round((a.confidence || 0) * 100)}%` : '—'}
                                                </td>
                                                <td className="px-3 sm:px-6 py-2 sm:py-4 text-xs sm:text-sm text-gray-700 break-all max-w-xs">{a.log_id ?? '—'}</td>
                                            </tr>
                                        ))
                                    })()}
                                </tbody>
                            </table>

                            {/* Mobile Stacked Cards */}
                            <div className="space-y-2 sm:hidden px-3 py-2">
                                {(() => {
                                    const sorted = (attendance || []).slice().sort((a, b) => {
                                        const ta = Date.parse(a.created_at || a.createdAt || a.timestamp || '') || 0
                                        const tb = Date.parse(b.created_at || b.createdAt || b.timestamp || '') || 0
                                        return tb - ta
                                    })

                                    const filtered = sorted.filter((a) => {
                                        if (!searchTerm) return true
                                        const term = searchTerm.toLowerCase()
                                        const uid = (a.user_id || '').toLowerCase()
                                        const name = (a.name || '').toLowerCase()
                                        return uid.includes(term) || name.includes(term)
                                    })

                                    if (!filtered || filtered.length === 0) return (<div className="px-3 py-6 text-center text-gray-500 text-sm">Không có dữ liệu</div>)

                                    return filtered.map((a) => (
                                        <div key={a.log_id || `${a.user_id}-${a.session_number}`} className="p-2 bg-white rounded-lg border border-gray-100 shadow-sm">
                                            <div className="flex items-start justify-between mb-2">
                                                <div>
                                                    <div className="text-xs text-blue-700 font-medium">{a.user_id || '—'}</div>
                                                    <div className="text-sm text-indigo-900 font-semibold">{a.name || (a.user_id ? (studentsMap[a.user_id]?.name || studentsMap[a.user_id]?.full_name || '—') : '—')}</div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="mb-1">
                                                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${a.status?.toLowerCase().includes('present') ? 'bg-green-100 text-green-800' : a.status?.toLowerCase().includes('late') ? 'bg-yellow-100 text-yellow-800' : 'bg-red-100 text-red-800'}`}>
                                                            {a.status || '—'}
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-yellow-700">{a.confidence ? `${Math.round((a.confidence || 0) * 100)}%` : '—'}</div>
                                                </div>
                                            </div>
                                            <div className="text-xs text-gray-600 break-all">
                                                <span className="font-medium">Log:</span> {a.log_id ?? '—'}
                                            </div>
                                        </div>
                                    ))
                                })()}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    )
}

export default History
