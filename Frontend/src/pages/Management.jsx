/**
 * Management.jsx ~ Trang quản lí người dùng (sinh viên) cho giáo viên
 * 
 * Chức năng:
 * - Chọn khóa học, lấy danh sách sinh viên của khóa
 * - CRUD người dùng (Create, Read, Update, Delete)
 * - Tải lên hàng loạt người dùng từ file (CSV/Excel)
 * - Đăng ký sinh viên vào khóa học
 * - Lọc sinh viên theo trạng thái khuôn mặt (có/không)
 * - Lọc sinh viên theo trạng thái tài khoản (hoạt động/bị khóa)
 * - Tìm kiếm sinh viên theo tên
 * - Xem ảnh khuôn mặt đã đăng ký
 * - Bật/Tắt tài khoản sinh viên
 * - Modal thêm/sửa sinh viên
 */
import React, { useEffect, useMemo, useState } from 'react'
import { useCourses } from '../context/courseContext'
import { useUsers } from '../context/userContext'
import ModalAddUser from '../components/ModalAddUser'
import BulkImportStudents from '../components/BulkImportStudents'
import { Edit2, Trash2, FilePlus, UserPlus, Search, Users, CheckCircle2, AlertCircle, Lock, Upload, Eye, RotateCw } from 'lucide-react'
import toast from 'react-hot-toast'

const Avatar = ({ name, size = 40 }) => {
    const initials = (name || '')
        .split(' ')
        .filter(Boolean)
        .slice(0, 2)
        .map(s => s[0].toUpperCase())
        .join('') || '?'
    return (
        <div style={{ width: size, height: size }} className="flex items-center justify-center rounded-full bg-indigo-100 text-indigo-700 font-semibold">
            {initials}
        </div>
    )
}

const Management = () => {
    const { courses = [], loading: coursesLoading } = useCourses()
    const { users = [], loading: usersLoading, deleteUser, enrollUser, fetchStudentsForCourse, toggleUserActive } = useUsers()

    const [selectedCourseId, setSelectedCourseId] = useState(null)
    const [courseSearch, setCourseSearch] = useState('')
    const [modalOpen, setModalOpen] = useState(false)
    const [importModalOpen, setImportModalOpen] = useState(false)
    const [editingUser, setEditingUser] = useState(null)
    const [courseStudents, setCourseStudents] = useState([])
    const [studentSearch, setStudentSearch] = useState('')
    const [enrollCourseChoice, setEnrollCourseChoice] = useState('')
    const [faceFilter, setFaceFilter] = useState('all') // 'all' | 'has' | 'no'
    const [rowFilters, setRowFilters] = useState({ all: true, activeRegistered: false, activeNoFace: false, inactive: false })
    const [previewImage, setPreviewImage] = useState(null)

    useEffect(() => {
        if (courses && courses.length > 0 && !selectedCourseId) {
            setSelectedCourseId(courses[0].course_id)
        }
    }, [courses])

    useEffect(() => {
        let mounted = true
        const load = async () => {
            if (!selectedCourseId) {
                setCourseStudents([])
                return
            }
            const s = await fetchStudentsForCourse(selectedCourseId)
            if (mounted) setCourseStudents(s || [])
        }
        load()
        return () => { mounted = false }
    }, [selectedCourseId])

    // Auto-refresh student list every 10 seconds
    useEffect(() => {
        if (!selectedCourseId) return
        const interval = setInterval(async () => {
            const s = await fetchStudentsForCourse(selectedCourseId)
            setCourseStudents(s || [])
        }, 10000)
        return () => clearInterval(interval)
    }, [selectedCourseId])

    const refreshStudents = async () => {
        if (!selectedCourseId) return
        const s = await fetchStudentsForCourse(selectedCourseId)
        setCourseStudents(s || [])
        toast.success('Đã làm mới danh sách')
    }

    const openAddUser = () => {
        setEditingUser(null)
        setModalOpen(true)
    }

    const openEditUser = (u) => {
        setEditingUser(u)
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

    const handleDelete = async (u) => {
        const ok = await showConfirm('Bạn có chắc muốn xoá người dùng này?')
        if (!ok) return
        await deleteUser(u.user_id)
        if (selectedCourseId) {
            const s = await fetchStudentsForCourse(selectedCourseId)
            setCourseStudents(s || [])
        }
    }

    const handleEnroll = async (u) => {
        const target = selectedCourseId
        if (!target) {
            toast.error('Chưa chọn khoá để ghi danh')
            return
        }

        // if student already has a class, ask confirmation to move
        if (u.class_id && u.class_id === target) {
            toast.error('Sinh viên đã thuộc khoá này.')
            return
        }
        if (u.class_id && u.class_id !== target) {
            const currentName = courses.find(c => c.course_id === u.class_id)?.name || u.class_id
            const targetName = courses.find(c => c.course_id === target)?.name || target
            const ok = await showConfirm(`Sinh viên đang thuộc khoá "${currentName}". Bạn có muốn chuyển sang "${targetName}" không?`)
            if (!ok) return
        }

        await enrollUser(target, u.user_id)
        if (selectedCourseId) {
            const s = await fetchStudentsForCourse(selectedCourseId)
            setCourseStudents(s || [])
        }
    }

    // filtered lists
    const visibleCourses = useMemo(() => {
        return courses.filter(c => c.name.toLowerCase().includes(courseSearch.toLowerCase()))
    }, [courses, courseSearch])

    const visibleStudents = useMemo(() => {
        if (!courseStudents) return []
        const q = (studentSearch || '').toLowerCase()
        const filtered = courseStudents.filter(s => {
            if (q) {
                const matches = (s.name || '').toLowerCase().includes(q) || (s.email || '').toLowerCase().includes(q)
                if (!matches) return false
            }

            // row state
            const isActive = Boolean(s.is_active)
            const hasFace = Boolean(s.has_face || s.last_face_image)

            if (!rowFilters.all) {
                // if any filter selected, require the row to match at least one selected
                const matchesRow = (rowFilters.activeRegistered && isActive && hasFace) || (rowFilters.activeNoFace && isActive && !hasFace) || (rowFilters.inactive && !isActive)
                if (!matchesRow) return false
            }

            if (faceFilter === 'has') return Boolean(s.has_face || s.last_face_image)
            if (faceFilter === 'no') return !Boolean(s.has_face || s.last_face_image)
            return true
        })

        // Sort alphabetically by given name (Tên). If given names match, compare middle name (Tên đệm), then family name (Họ).
        const nameParts = (fullName = '') => {
            const parts = (fullName || '').split(/\s+/).filter(Boolean)
            const len = parts.length
            const given = len > 0 ? parts[len - 1].toLowerCase() : ''
            const family = len > 0 ? parts[0].toLowerCase() : ''
            const middle = len > 2 ? parts.slice(1, len - 1).join(' ').toLowerCase() : ''
            return { given, middle, family }
        }

        const sorted = filtered.slice().sort((a, b) => {
            const na = nameParts(a.name)
            const nb = nameParts(b.name)
            if (na.given !== nb.given) return na.given.localeCompare(nb.given)
            // tie on given name -> prefer family name first, then middle name
            if (na.family !== nb.family) return na.family.localeCompare(nb.family)
            if (na.middle !== nb.middle) return na.middle.localeCompare(nb.middle)
            // final tiebreaker: user_id
            return String(a.user_id || '').localeCompare(String(b.user_id || ''))
        })

        return sorted
    }, [courseStudents, studentSearch, faceFilter, rowFilters])

    // no bulk selection; single actions only

    const handleModalSaved = async (userId, enrolledCourseId) => {
        // refresh the currently selected course students list
        if (selectedCourseId) {
            const s = await fetchStudentsForCourse(selectedCourseId)
            setCourseStudents(s || [])
        }
        // if the saved user was enrolled into a different course, also refresh that course if it's selected elsewhere
        if (enrolledCourseId && enrolledCourseId !== selectedCourseId) {
            // nothing to do in this view, but we keep hook for extension
        }
    }

    return (
        <div className="p-2 sm:p-3 md:p-6 max-w-7xl mx-auto">
            {/* Header Section */}
            <div className="mb-4 sm:mb-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 mb-3 sm:mb-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-1">Quản lý sinh viên</h1>
                        <p className="text-xs sm:text-sm text-gray-600">Quản lý danh sách sinh viên, ghi danh và chỉnh sửa</p>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                        <div className="flex items-center gap-1 sm:gap-2 bg-indigo-50 px-2 sm:px-3 py-1.5 rounded-lg border border-indigo-200">
                            <Users size={14} className="sm:w-4 sm:h-4 text-indigo-600" />
                            <span className="text-xs sm:text-sm font-semibold text-indigo-900">{courses.length}</span>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2 bg-emerald-50 px-2 sm:px-3 py-1.5 rounded-lg border border-emerald-200">
                            <CheckCircle2 size={14} className="sm:w-4 sm:h-4 text-emerald-600" />
                            <span className="text-xs sm:text-sm font-semibold text-emerald-900">{visibleStudents.length}</span>
                        </div>
                        <button
                            onClick={refreshStudents}
                            className="flex items-center gap-1 sm:gap-2 bg-blue-50 px-2 sm:px-3 py-1.5 rounded-lg border border-blue-200 hover:bg-blue-100 transition-colors text-blue-600 font-medium text-xs sm:text-sm"
                            title="Làm mới danh sách"
                        >
                            <RotateCw size={14} className="sm:w-4 sm:h-4" />
                            <span className="hidden sm:inline">Làm mới</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Control Panel */}
            <div className="rounded-xl p-3 sm:p-6 mb-6 bg-white border border-gray-200 shadow-sm hover:shadow-md transition-all duration-300">
                {/* Top Row: Course Selection */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                    <label className="text-xs sm:text-sm font-medium text-gray-700 whitespace-nowrap flex items-center">Khoá học:</label>
                    <select
                        value={selectedCourseId || ''}
                        onChange={(e) => setSelectedCourseId(e.target.value)}
                        className="flex-1 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                    >
                        <option value="">-- Chọn khoá --</option>
                        {courses.map(c => <option key={c.course_id} value={c.course_id}>{c.name}</option>)}
                    </select>
                </div>

                {/* Action Buttons Row */}
                <div className="flex flex-col sm:flex-row items-stretch gap-2 mb-3 sm:mb-4">
                    <button
                        onClick={openAddUser}
                        className="flex items-center justify-center sm:justify-start gap-1 sm:gap-2 bg-indigo-600 text-white px-3 sm:px-4 py-2 rounded-lg font-medium text-xs sm:text-sm hover:bg-indigo-700 active:bg-indigo-800 transition-colors shadow-sm hover:shadow-md flex-1 sm:flex-initial"
                    >
                        <UserPlus size={16} className="sm:w-5 sm:h-5" />
                        <span className="hidden sm:inline">Thêm sinh viên</span>
                        <span className="sm:hidden">Thêm SV</span>
                    </button>

                    <button
                        onClick={() => setImportModalOpen(true)}
                        className="flex items-center justify-center sm:justify-start gap-1 sm:gap-2 bg-emerald-600 text-white px-3 sm:px-4 py-2 rounded-lg font-medium text-xs sm:text-sm hover:bg-emerald-700 active:bg-emerald-800 transition-colors shadow-sm hover:shadow-md flex-1 sm:flex-initial"
                        title="Import Excel/CSV"
                    >
                        <Upload size={16} className="sm:w-5 sm:h-5" />
                        <span className="hidden sm:inline">Import Excel </span>
                        <span className="sm:hidden">Import</span>
                    </button>
                </div>

                {/* Search and Filter Row */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                    <div className="flex-1 relative">
                        <div className="absolute inset-y-0 left-0 pl-2 sm:pl-3 flex items-center pointer-events-none text-gray-400">
                            <Search size={16} className="sm:w-5 sm:h-5" />
                        </div>
                        <input
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            placeholder="Tìm sinh viên..."
                            className="w-full rounded-lg pl-8 sm:pl-10 pr-3 sm:pr-4 py-1.5 sm:py-2.5 text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                        />
                    </div>
                    <select
                        value={faceFilter}
                        onChange={(e) => setFaceFilter(e.target.value)}
                        className="px-2 sm:px-4 py-1.5 sm:py-2.5 rounded-lg text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                    >
                        <option value="all">Tất cả</option>
                        <option value="has">Đã đăng ký</option>
                        <option value="no">Chưa đăng ký</option>
                    </select>
                </div>
            </div>

            {/* Modal wrapper for BulkImportStudents */}
            {importModalOpen && (
                <div className="fixed inset-0 z-40 flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/30" onClick={() => setImportModalOpen(false)}></div>
                    <div className="relative w-full max-w-3xl p-4">
                        <div className="bg-white rounded-lg shadow-lg">
                            <div className="flex items-center justify-between p-3 border-b">
                                <div className="text-lg font-semibold">Import danh sách sinh viên</div>
                                <button onClick={() => setImportModalOpen(false)} className="text-sm text-gray-500 px-3 py-1">Đóng</button>
                            </div>
                            <div className="p-4">
                                <BulkImportStudents apiUrl={'/api/v1/users/bulk-upload'} courses={courses} defaultClassId={selectedCourseId} onUploaded={async (createdCount) => {
                                    // refresh the currently selected course students list after upload
                                    if (selectedCourseId) {
                                        const s = await fetchStudentsForCourse(selectedCourseId)
                                        setCourseStudents(s || [])
                                    }
                                    setImportModalOpen(false)
                                }} />
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Students List Section */}
            <div className="rounded-xl bg-white border border-gray-200 shadow-sm overflow-hidden">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 p-2 sm:p-4 md:p-6 border-b border-gray-200">
                    <div>
                        <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-900">Danh sách sinh viên</h2>
                        <p className="text-xs sm:text-sm text-gray-600 mt-0.5 sm:mt-1 truncate">Khoá: <span className="font-medium text-indigo-600">{courses.find(c => c.course_id === selectedCourseId)?.name || selectedCourseId || '-'}</span></p>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                        <div className="inline-flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1 rounded-full bg-amber-50 border border-amber-200">
                            <AlertCircle size={12} className="sm:w-4 sm:h-4 text-amber-600" />
                            <span className="text-xs font-medium text-amber-900">{visibleStudents.length}</span>
                        </div>
                    </div>
                </div>

                {/* Row Filters */}
                <div className="px-3 sm:px-6 py-2 sm:py-3 bg-gray-50 border-b border-gray-200 overflow-x-auto">
                    <div className="flex items-center gap-1 sm:gap-2 whitespace-nowrap">
                        <span className="text-xs font-medium text-gray-600 hidden sm:inline">Lọc:</span>
                        <label className="inline-flex items-center gap-1 sm:gap-2 text-xs hover:bg-gray-100 px-2 py-1 rounded cursor-pointer transition-colors flex-shrink-0">
                            <input type="checkbox" checked={rowFilters.all} onChange={() => setRowFilters({ all: !rowFilters.all, activeRegistered: false, activeNoFace: false, inactive: false })} className="w-3 h-3 sm:w-4 sm:h-4" />
                            <span className="text-gray-700 hidden sm:inline">Tất cả</span>
                            <span className="text-gray-700 sm:hidden text-xs">A</span>
                        </label>

                        <label className="inline-flex items-center gap-1 text-xs hover:bg-emerald-50 px-1.5 sm:px-2 py-1 rounded cursor-pointer transition-colors flex-shrink-0">
                            <input type="checkbox" checked={rowFilters.activeRegistered} onChange={() => setRowFilters({ ...rowFilters, activeRegistered: !rowFilters.activeRegistered, all: false })} className="w-3 h-3 sm:w-4 sm:h-4" />
                            <CheckCircle2 size={10} className="sm:hidden text-emerald-600" />
                            <span className="text-emerald-700 font-medium hidden sm:inline">Đã đăng ký</span>
                            <span className="text-emerald-700 text-xs sm:hidden">✓</span>
                        </label>

                        <label className="inline-flex items-center gap-1 text-xs hover:bg-yellow-50 px-1.5 sm:px-2 py-1 rounded cursor-pointer transition-colors flex-shrink-0">
                            <input type="checkbox" checked={rowFilters.activeNoFace} onChange={() => setRowFilters({ ...rowFilters, activeNoFace: !rowFilters.activeNoFace, all: false })} className="w-3 h-3 sm:w-4 sm:h-4" />
                            <AlertCircle size={10} className="sm:hidden text-yellow-600" />
                            <span className="text-yellow-700 font-medium hidden sm:inline">Chưa đăng ký</span>
                            <span className="text-yellow-700 text-xs sm:hidden">!</span>
                        </label>

                        <label className="inline-flex items-center gap-1 text-xs hover:bg-red-50 px-1.5 sm:px-2 py-1 rounded cursor-pointer transition-colors flex-shrink-0">
                            <input type="checkbox" checked={rowFilters.inactive} onChange={() => setRowFilters({ ...rowFilters, inactive: !rowFilters.inactive, all: false })} className="w-3 h-3 sm:w-4 sm:h-4" />
                            <Lock size={10} className="sm:hidden text-red-600" />
                            <span className="text-red-700 font-medium hidden sm:inline">Đã khóa</span>
                            <span className="text-red-700 text-xs sm:hidden">🔒</span>
                        </label>
                    </div>
                </div>

                {/* Student Table */}
                <div className="overflow-x-auto">
                    {usersLoading ? (
                        <div className="p-6 text-center text-gray-500">
                            <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-indigo-600 mb-2"></div>
                            <div className="text-sm">Đang tải dữ liệu...</div>
                        </div>
                    ) : visibleStudents.length === 0 ? (
                        <div className="p-8 text-center text-gray-400">
                            <Users size={32} className="mx-auto mb-3 text-gray-300" />
                            <div className="text-base font-medium mb-1">Không có sinh viên</div>
                            <div className="text-sm text-gray-500">Chọn khoá khác hoặc thêm sinh viên mới</div>
                        </div>
                    ) : (
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
                                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600">ID</th>
                                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 hidden sm:table-cell">Tên</th>
                                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 hidden md:table-cell">Email</th>
                                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-center text-xs font-semibold text-gray-600 hidden sm:table-cell">Trạng thái</th>
                                    <th className="px-2 sm:px-4 py-2 sm:py-3 text-center text-xs font-semibold text-gray-600">Mặt</th>
                                    <th className="px-1 sm:px-4 py-2 sm:py-3 text-right text-xs font-semibold text-gray-600">Hành động</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-200">
                                {visibleStudents.map((u) => (
                                    <tr key={u.user_id} className={`hover:bg-gray-50 transition-colors text-xs sm:text-sm ${u.is_active ? (u.has_face || u.last_face_image ? 'bg-emerald-50' : 'bg-yellow-50') : 'bg-red-50'}`}>
                                        <td className="px-2 sm:px-4 py-2 sm:py-3 text-gray-700 font-medium">
                                            <div className="text-xs font-bold text-indigo-600">{u.user_id}</div>
                                        </td>
                                        <td className="px-2 sm:px-4 py-2 sm:py-3 hidden sm:table-cell">
                                            <div className="flex items-center gap-2">
                                                <Avatar name={u.name} size={32} />
                                                <div className="text-xs sm:text-sm font-medium text-gray-900 truncate max-w-[120px] sm:max-w-none">{u.name}</div>
                                            </div>
                                        </td>
                                        <td className="px-2 sm:px-4 py-2 sm:py-3 text-gray-700 truncate hidden md:table-cell text-xs">{u.email}</td>
                                        <td className="px-2 sm:px-4 py-2 sm:py-3 text-center hidden sm:table-cell">
                                            <button
                                                onClick={async () => {
                                                    const success = await toggleUserActive(u.user_id, u.is_active)
                                                    if (success && selectedCourseId) {
                                                        const s = await fetchStudentsForCourse(selectedCourseId)
                                                        setCourseStudents(s || [])
                                                    }
                                                }}
                                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full text-xs font-medium transition-colors ${u.is_active ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200' : 'bg-red-100 text-red-800 hover:bg-red-200'}`}
                                            >
                                                {u.is_active ? (
                                                    <>
                                                        <CheckCircle2 size={10} className="hidden sm:inline" />
                                                        <span className="hidden sm:inline">Kích</span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Lock size={10} className="hidden sm:inline" />
                                                        <span className="hidden sm:inline">Khóa</span>
                                                    </>
                                                )}
                                            </button>
                                        </td>
                                        <td className="px-2 sm:px-4 py-2 sm:py-3">
                                            <div className="flex items-center justify-center gap-1">
                                                {(() => {
                                                    const hasFace = u.has_face || u.last_face_image || false
                                                    return (
                                                        <div className={`inline-flex items-center gap-0.5 px-1.5 sm:px-2.5 py-0.5 sm:py-1 rounded-full text-xs font-medium ${hasFace ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-700'}`}>
                                                            {hasFace ? (
                                                                <>
                                                                    <CheckCircle2 size={10} className="hidden sm:inline" />
                                                                    <span className="hidden sm:inline">Đã</span>
                                                                    <span className="sm:hidden">✓</span>
                                                                </>
                                                            ) : (
                                                                <>
                                                                    <AlertCircle size={10} className="hidden sm:inline" />
                                                                    <span className="hidden sm:inline">Chưa</span>
                                                                    <span className="sm:hidden">✗</span>
                                                                </>
                                                            )}
                                                        </div>
                                                    )
                                                })()}
                                                {u.last_face_image ? (
                                                    <button onClick={() => setPreviewImage(u.last_face_image)} className="p-1 hover:bg-gray-300 rounded transition-colors" title="Xem ảnh">
                                                        <Eye size={12} className="text-gray-600" />
                                                    </button>
                                                ) : null}
                                            </div>
                                        </td>
                                        <td className="px-1 sm:px-4 py-2 sm:py-3 text-right">
                                            <div className="flex items-center justify-end gap-0.5 sm:gap-1">
                                                <button onClick={() => openEditUser(u)} className="p-1 sm:p-2 rounded-lg text-indigo-600 hover:bg-indigo-50 transition-colors" title="Sửa">
                                                    <Edit2 size={14} className="sm:w-4 sm:h-4" />
                                                </button>
                                                <button onClick={() => handleDelete(u)} className="p-1 sm:p-2 rounded-lg text-red-600 hover:bg-red-50 transition-colors" title="Xoá">
                                                    <Trash2 size={14} className="sm:w-4 sm:h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            <ModalAddUser open={modalOpen} onClose={() => setModalOpen(false)} initial={editingUser} defaultClassId={selectedCourseId} onSaved={handleModalSaved} />
            {/* Image preview modal */}
            {previewImage && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setPreviewImage(null)}></div>
                    <div className="relative bg-white rounded-lg p-4 max-w-lg w-full">
                        <div className="flex justify-end">
                            <button onClick={() => setPreviewImage(null)} className="text-sm px-3 py-1">Đóng</button>
                        </div>
                        <div className="mt-2">
                            <img src={previewImage} alt="preview" className="w-full h-auto rounded" />
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Management
