/**
 * Course.jsx ~ Trang quản lí khóa học cho giáo viên
 * 
 * Chức năng:
 * - CRUD khóa học (Create, Read, Update, Delete)
 * - Hiển thị danh sách khóa học với số lượng sinh viên
 * - Tìm kiếm và lọc khóa học
 * - Xuất báo cáo điểm danh (Excel)
 * - Tải báo cáo khóa học
 * - Ghi lại báo cáo phiên hiện tại
 * - Tải lên/tải xuống template báo cáo
 * - Modal thêm/sửa khóa học
 */
import React, { useState } from 'react'
import { Plus, Eye, Edit2, Trash2, BookOpen, Download, RotateCw, Upload, FileSpreadsheet, FilePen, FileUp, User, Calendar, Search, ListFilter, TrendingUp, TrendingDown, Users } from 'lucide-react'
import api from '../api/axios'
import ModalAddCourse from '../components/ModalAddCourse'
import { useCourses } from '../context/courseContext'
import { useUsers } from '../context/userContext'
import toast from 'react-hot-toast'

const Course = () => {
    const { courses, loading, deleteCourse, updateCourse, exportAttendance, downloadReport, regenerateReport, uploadReportTemplate, fetchReportTemplate } = useCourses()
    const { fetchStudentsForCourse } = useUsers()
    const [studentCounts, setStudentCounts] = useState({})
    const [modalOpen, setModalOpen] = useState(false)
    const [editingCourse, setEditingCourse] = useState(null)

    const openAdd = () => {
        setEditingCourse(null)
        setModalOpen(true)
    }

    const openEdit = (course) => {
        setEditingCourse(course)
        setModalOpen(true)
    }

    const showConfirm = (message) => {
        return new Promise((resolve) => {
            toast((t) => (
                <div className="p-3">
                    <div className="mb-3 text-sm">{message}</div>
                    <div className="flex items-center justify-end gap-2">
                        <button className="px-3 py-1 rounded bg-gray-200 text-sm" onClick={() => { toast.dismiss(t.id); resolve(false) }}>Huỷ</button>
                        <button className="px-3 py-1 rounded bg-blue-600 text-white text-sm" onClick={() => { toast.dismiss(t.id); resolve(true) }}>Xác nhận</button>
                    </div>
                </div>
            ), { duration: 8000 })
        })
    }

    const handleDelete = async (course) => {
        const ok = await showConfirm('Bạn có chắc muốn xoá khoá học này?')
        if (!ok) return
        const courseId = course.course_id || course.id
        deleteCourse(courseId)
    }

    const handleExportAttendance = async (course) => {
        const courseId = course.course_id || course.id
        await exportAttendance(courseId)
    }

    const handleDownloadReport = async (course) => {
        const courseId = course.course_id || course.id
        await downloadReport(courseId)
    }

    const handleRegenerateReport = async (course) => {
        const courseId = course.course_id || course.id
        const sessionNumber = Number(course.current_session || 0)
        await regenerateReport(courseId, sessionNumber)
    }

    const handleUploadTemplate = async (course) => {
        const courseId = course.course_id || course.id
        const templateUrl = 'https://res.cloudinary.com/dororczwq/raw/upload/v1761837680/M%E1%BA%ABu_iaaewo.xlsx'

        try {
            toast.loading('Đang tải mẫu từ cloud...')

            // Fetch file từ URL
            const response = await fetch(templateUrl)
            if (!response.ok) {
                throw new Error(`Failed to fetch template: ${response.status}`)
            }

            // Convert blob to File
            const blob = await response.blob()
            const file = new File([blob], 'Mẫu.xlsx', { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })

            // Upload lên backend
            const success = await uploadReportTemplate(courseId, file)
            if (success) {
                setTemplateMap((m) => ({ ...m, [courseId]: true }))
                toast.dismiss()
                toast.success('Tải mẫu thành công!')
            } else {
                toast.dismiss()
                toast.error('Lỗi khi upload mẫu')
            }
        } catch (err) {
            toast.dismiss()
            console.error('Error downloading template:', err)
            toast.error('Lỗi tải mẫu từ cloud')
        }
    }

    // no stepper/expanded UI required per new design
    const [searchQuery, setSearchQuery] = useState('')
    const [statusFilter, setStatusFilter] = useState('all') // 'all' | 'teaching' | 'completed'
    const [sortOrder, setSortOrder] = useState('desc') // 'desc' = most current_session first, 'asc' = least first
    const [templateMap, setTemplateMap] = useState({})

    // removed toggleExpanded/expanded

    // load student counts when courses change
    React.useEffect(() => {
        let mounted = true
        const loadCounts = async () => {
            const map = {}
            await Promise.all((courses || []).map(async (c) => {
                try {
                    const students = await fetchStudentsForCourse(c.course_id || c.id)
                    if (!mounted) return
                    map[c.course_id || c.id] = (students && students.length) || 0
                } catch (e) {
                    map[c.course_id || c.id] = 0
                }
            }))
            const tmap = {}
            await Promise.all((courses || []).map(async (c) => {
                try {
                    const exists = await fetchReportTemplate(c.course_id || c.id)
                    tmap[c.course_id || c.id] = exists
                } catch (e) {
                    tmap[c.course_id || c.id] = false
                }
            }))
            if (mounted) setTemplateMap(tmap)
            if (mounted) setStudentCounts(map)
        }
        if ((courses || []).length > 0) loadCounts()
        return () => { mounted = false }
    }, [courses])

    // derive filtered + sorted list for rendering
    const filteredCourses = (courses || []).filter((c) => {
        const q = (searchQuery || '').trim().toLowerCase()
        if (q) {
            const name = (c.name || '').toString().toLowerCase()
            const id = (c.course_id || c.id || '').toString().toLowerCase()
            if (!name.includes(q) && !id.includes(q)) return false
        }

        const n = Number(c.num_sessions) || 0
        const cur = Math.max(0, Number(c.current_session) || 0)
        if (statusFilter === 'teaching') {
            // currently in-progress (has started but not completed)
            if (!(cur > 0 && (n === 0 || cur < n))) return false
        } else if (statusFilter === 'completed') {
            if (!(n > 0 && cur >= n)) return false
        }

        return true
    }).sort((a, b) => {
        const va = Number(a.current_session) || 0
        const vb = Number(b.current_session) || 0
        if (sortOrder === 'asc') return va - vb
        return vb - va
    })

    return (
        <div className="p-3 sm:p-6 max-w-7xl mx-auto">
            <header className="mb-6 sm:mb-8">
                {/* Top section: Title + Count */}
                <div className="flex items-center justify-between gap-4 mb-4">
                    <div className="flex items-center gap-3">
                        <div className="p-2.5 sm:p-3 rounded-lg text-white" style={{ background: 'linear-gradient(145deg,#5b21b6,#3b82f6)', boxShadow: '6px 6px 12px rgba(59,82,246,0.12), -6px -6px 12px rgba(255,255,255,0.95)' }}>
                            <BookOpen size={20} className="sm:w-5 sm:h-5" />
                        </div>
                        <div>
                            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Quản lý khoá học</h1>
                            <p className="text-xs sm:text-sm text-gray-500 mt-0.5">Tổng: <span className="font-bold text-indigo-600">{courses.length}</span> khoá</p>
                        </div>
                    </div>
                    <button onClick={openAdd} className="flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-3 sm:px-4 py-2 sm:py-2.5 rounded-lg font-medium text-sm transition-colors" style={{ boxShadow: '6px 6px 12px rgba(79,70,229,0.15), -6px -6px 12px rgba(255,255,255,0.95)' }}>
                        <Plus size={18} /> <span className="hidden sm:inline">Tạo mới</span>
                    </button>
                </div>

                {/* Filter section */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 bg-white/60 backdrop-blur-sm rounded-lg p-3 border border-gray-200/50">
                    <div className="flex items-center gap-2 text-gray-500 sm:hidden">
                        <Search size={18} />
                    </div>
                    <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm khoá học..."
                        className="flex-1 rounded-md px-3 py-2 text-sm bg-white border border-gray-300 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-all"
                    />

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="rounded-md px-3 py-2 text-sm bg-white border border-gray-300 focus:border-indigo-500 focus:outline-none transition-colors"
                    >
                        <option value="all">📋 Tất cả</option>
                        <option value="teaching">▶️ Đang dạy</option>
                        <option value="completed">✅ Hoàn thành</option>
                    </select>

                    <select
                        value={sortOrder}
                        onChange={(e) => setSortOrder(e.target.value)}
                        className="rounded-md px-3 py-2 text-sm bg-white border border-gray-300 focus:border-indigo-500 focus:outline-none transition-colors"
                    >
                        <option value="desc">📈 Buổi: nhiều nhất</option>
                        <option value="asc">📉 Buổi: ít nhất</option>
                    </select>
                </div>
            </header>

            <section className="rounded-2xl p-2 sm:p-4" style={{ background: '#eef4fb', boxShadow: '12px 12px 24px rgba(163,177,198,0.12), -12px -12px 24px rgba(255,255,255,0.95)' }}>
                <div>
                    {loading ? (
                        <div className="p-6 text-center text-gray-500">Đang tải...</div>
                    ) : (courses || []).length === 0 ? (
                        <div className="p-8 text-center text-gray-400">Chưa có khoá học. Nhấn Tạo mới để tạo.</div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-4">
                            {filteredCourses.map((c) => {
                                const n = Number(c.num_sessions) || 0
                                const cur = Math.max(0, Number(c.current_session) || 0)
                                const completed = n > 0 && cur >= n
                                const percent = n > 0 ? Math.min(100, Math.round((cur / n) * 100)) : 0
                                const studentCount = studentCounts[c.course_id || c.id] ?? '—'

                                return (
                                    <div key={c.id || c.course_id} className="bg-white rounded-lg shadow-sm hover:shadow-md transition-shadow p-4 sm:p-5 flex flex-col h-full border border-gray-100">
                                        {/* Header: Code and template indicator */}
                                        <div className="flex items-start justify-between mb-2">
                                            <div className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-md">{c.course_id}</div>
                                            {templateMap[c.course_id || c.id] && (
                                                <div className="text-xs font-medium text-green-600 bg-green-50 px-2.5 py-1 rounded-md flex items-center gap-1">
                                                    <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span>
                                                    Template
                                                </div>
                                            )}
                                        </div>

                                        {/* Title and info */}
                                        <div className="mb-3">
                                            <h3 className="text-base sm:text-lg font-bold text-gray-900 truncate leading-tight">{c.name}</h3>
                                            <div className="flex items-center gap-3 mt-2 text-sm text-gray-600">
                                                <span className="flex items-center gap-1"><Users size={14} /> {studentCount}</span>
                                                <span className="text-gray-300">·</span>
                                                <span className="flex items-center gap-1"><ListFilter size={14} /> {cur}/{n}</span>
                                            </div>
                                        </div>

                                        {/* Progress bar */}
                                        <div className="mb-4">
                                            <div className="flex items-center justify-between mb-1.5">
                                                <span className="text-xs font-medium text-gray-600">Tiến độ</span>
                                                <span className="text-xs font-bold text-indigo-600">{percent}%</span>
                                            </div>
                                            <div className="h-2.5 bg-gray-200 rounded-full overflow-hidden">
                                                <div
                                                    className="h-full bg-gradient-to-r from-indigo-400 to-indigo-600 rounded-full transition-all duration-300"
                                                    style={{ width: `${percent}%` }}
                                                />
                                            </div>
                                        </div>

                                        {/* Action buttons - organized in two rows */}
                                        <div className="mt-auto pt-2">
                                            {/* Primary actions */}
                                            <div className="flex items-center gap-1.5 mb-2">
                                                <button
                                                    onClick={() => openEdit(c)}
                                                    className="flex-1 flex items-center justify-center gap-1.5 px-2.5 py-1.5 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors text-xs font-medium"
                                                    title="Chi tiết"
                                                >
                                                    <Eye size={14} /> <span className="hidden sm:inline">Chi tiết</span>
                                                </button>
                                                <button
                                                    onClick={() => handleExportAttendance(c)}
                                                    className="flex items-center justify-center p-1.5 text-green-600 hover:bg-green-50 rounded-md transition-colors"
                                                    title="Xuất điểm danh"
                                                >
                                                    <Download size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleUploadTemplate(c)}
                                                    className="relative flex items-center justify-center p-1.5 text-amber-600 hover:bg-amber-50 rounded-md transition-colors"
                                                    title="Upload mẫu"
                                                >
                                                    <FileUp size={16} />
                                                    {templateMap[c.course_id || c.id] && (
                                                        <span className="absolute top-0 right-0 w-2 h-2 bg-green-500 rounded-full"></span>
                                                    )}
                                                </button>
                                            </div>

                                            {/* Secondary actions */}
                                            <div className="flex items-center gap-1.5 text-gray-500">
                                                <button
                                                    onClick={() => openEdit(c)}
                                                    className="flex items-center justify-center p-1.5 text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                                                    title="Sửa"
                                                >
                                                    <Edit2 size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDelete(c)}
                                                    className="flex items-center justify-center p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                                                    title="Xoá"
                                                >
                                                    <Trash2 size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleDownloadReport(c)}
                                                    className="flex items-center justify-center p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
                                                    title="Tải báo cáo"
                                                >
                                                    <FileSpreadsheet size={16} />
                                                </button>
                                                <button
                                                    onClick={() => handleRegenerateReport(c)}
                                                    className="flex items-center justify-center p-1.5 text-purple-600 hover:bg-purple-50 rounded-md transition-colors"
                                                    title="Ghi báo cáo"
                                                >
                                                    <FilePen size={16} />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )
                            })}
                        </div>
                    )}
                </div>
            </section>

            <ModalAddCourse open={modalOpen} onClose={() => setModalOpen(false)} initial={editingCourse} />
        </div>
    )
}

export default Course
