/**
 * Attendance.jsx ~ Trang điểm danh chính cho giáo viên, hỗ trợ nhận diện khuôn mặt real-time
 * 
 * Chức năng:
 * - Chọn khóa học, lấy danh sách sinh viên
 * - Tạo phiên điểm danh mới (request-attendance)
 * - Hiển thị danh sách phiên đã tạo
 * - Tìm kiếm sinh viên theo tên/ID
 * - Nhận diện khuôn mặt liveface từ camera (streaming)
 * - Xác nhận/đánh dấu trễ sinh viên
 * - Lưu báo cáo phiên (thêm feedback, nội dung bài giảng)
 * - Xem chi tiết phiên
 * - Chuyển sang phiên tiếp theo
 * - Hiển thị trạng thái: on_time, late, absent
 */
import React, { useEffect, useMemo, useState, useRef } from 'react'
import { useCourses } from '../context/courseContext'
import { useUsers } from '../context/userContext'
import { useAttendance } from '../context/AttendanceContext'
import { Search, Users, CheckCircle2, AlertCircle, Clock, Play, Square, Eye, Plus, Loader2, Image } from 'lucide-react'
import api from '../api/axios'
import toast from 'react-hot-toast'
import Button from '../components/ui/Button'
import AlbumModal from '../components/AlbumModal'

const statusColor = (status) => {
    if (!status) return 'bg-gray-100 text-gray-800'
    const s = status.toLowerCase()
    if (s.includes('on_time') || s.includes('present') || s.includes('on time') || s.includes('on_time')) return 'bg-green-100 text-green-800'
    if (s.includes('late')) return 'bg-yellow-100 text-yellow-800'
    if (s.includes('absent')) return 'bg-red-100 text-red-800'
    return 'bg-gray-100 text-gray-800'
}

const Attendance = () => {
    const { courses } = useCourses()
    const { fetchStudentsForCourse } = useUsers()
    const { attendanceList, loading, requestAttendance, fetchAttendance, // recognition
        startStream, stopStream, sendFrameToClass, startLiveScan, stopLiveScan, streaming, scanning, recognized, attendanceSessionList, clearRecognition, markLate, confirmRecognition, toggleSession } = useAttendance()

    const [selectedCourse, setSelectedCourse] = useState('')
    const [students, setStudents] = useState([])
    const [query, setQuery] = useState('')
    const [showClassModal, setShowClassModal] = useState(false)
    const [showReportModal, setShowReportModal] = useState(false)
    const [showAddReportButton, setShowAddReportButton] = useState(false)
    const [reportPayload, setReportPayload] = useState({ period: '', room: '', lecture_content: '', teacher_feedback: '' })
    const [reportErrors, setReportErrors] = useState({})
    const [showViewReportModal, setShowViewReportModal] = useState(false)
    const [viewReportData, setViewReportData] = useState(null)
    const [viewReportLoading, setViewReportLoading] = useState(false)
    const [sessions, setSessions] = useState([])
    const [selectedSessionNumber, setSelectedSessionNumber] = useState(null)
    const [addingSession, setAddingSession] = useState(false) // Loading state for adding session
    const [showAlbum, setShowAlbum] = useState(false)
    // normalize sessions array: dedupe by session_number, prefer entries with id
    const normalizeSessions = (arr) => {
        const map = new Map()
        for (const s of (arr || [])) {
            const sn = Number(s.session_number)
            const prev = map.get(sn)
            if (!prev) { map.set(sn, s); continue }
            if ((!prev.id || prev.id === null) && s.id) map.set(sn, s)
        }
        // sort desc by session_number
        const out = Array.from(map.values())
        out.sort((a, b) => Number(b.session_number) - Number(a.session_number))
        return out
    }
    const [inspectUserId, setInspectUserId] = useState('')
    const [inspectResult, setInspectResult] = useState(null)
    const videoRef = useRef(null)
    const canvasRef = useRef(null)

    useEffect(() => {
        let mounted = true
        if (selectedCourse) {
            (async () => {
                try {
                    // Teacher-only endpoint: try to fetch session list
                    const res = await api.get(`attendance/${selectedCourse}`)
                    const data = res?.data
                    let list = data?.sessions || []

                    // Normalize: dedupe by session_number, prefer entries with id
                    const map = new Map()
                    for (const s of (list || [])) {
                        const sn = Number(s.session_number)
                        const prev = map.get(sn)
                        if (!prev) { map.set(sn, s); continue }
                        if ((!prev.id || prev.id === null) && s.id) map.set(sn, s)
                    }
                    list = Array.from(map.values())

                    // Only show sessions that actually exist (have id)
                    list = list.filter((s) => s.id !== null)

                    list.sort((a, b) => Number(b.session_number) - Number(a.session_number))
                    if (!mounted) return
                    setSessions(list)
                    // fetch students for the selected course so the list is populated
                    try { const s = await fetchStudentsForCourse(selectedCourse); if (mounted) setStudents(s) } catch (e) { }
                    if (list.length > 0) {
                        setSelectedSessionNumber(list[0].session_number)
                        try { await fetchAttendance(selectedCourse, list[0].session_number) } catch (e) { }
                    } else if (cs) {
                        setSelectedSessionNumber(cs)
                        try { await fetchAttendance(selectedCourse, cs) } catch (e) { }
                    } else {
                        setSelectedSessionNumber(null)
                    }
                } catch (err) {
                    // If teacher-only endpoint returns 403, try fetching sessions for current user (student)
                    const status = err?.response?.status
                    if (status === 403) {
                        try {
                            const res2 = await api.get(`me/attendance/${selectedCourse}`)
                            const list2 = res2?.data?.sessions || []
                            if (!mounted) return
                            setSessions(normalizeSessions(list2))
                            // fetch students for the selected course (student may not be teacher but we still want roster)
                            try { const s2 = await fetchStudentsForCourse(selectedCourse); if (mounted) setStudents(s2) } catch (e) { }
                            if (list2.length > 0) {
                                setSelectedSessionNumber(list2[0].session_number)
                                try { await fetchAttendance(selectedCourse, list2[0].session_number) } catch (e) { }
                            } else {
                                setSelectedSessionNumber(null)
                            }
                        } catch (e2) {
                            if (!mounted) return
                            setSessions([])
                        }
                    } else {
                        if (!mounted) return
                        setSessions([])
                    }
                }
            })()
        } else {
            setStudents([])
        }
        return () => { mounted = false }
    }, [selectedCourse])

    const courseObj = selectedCourse ? courses.find((c) => String(c.course_id || c.id) === String(selectedCourse)) : null
    const currentSession = courseObj?.current_session ?? 0
    const nextSession = currentSession + 1

    const filtered = useMemo(() => {
        const q = (query || '').toLowerCase()
        const base = students.filter((s) => {
            if (!q) return true
            return (s.full_name || s.name || s.email || '').toLowerCase().includes(q) || String(s.user_id || s.id).includes(q)
        })

        // nameParts: split name into given (last), family (first), middle (middle)
        const nameParts = (fullName = '') => {
            const parts = (fullName || '').split(/\s+/).filter(Boolean)
            const len = parts.length
            const given = len > 0 ? parts[len - 1].toLowerCase() : ''
            const family = len > 0 ? parts[0].toLowerCase() : ''
            const middle = len > 2 ? parts.slice(1, len - 1).join(' ').toLowerCase() : ''
            return { given, family, middle }
        }

        return base.slice().sort((a, b) => {
            const na = nameParts(a.full_name || a.name || '')
            const nb = nameParts(b.full_name || b.name || '')
            if (na.given !== nb.given) return na.given.localeCompare(nb.given)
            if (na.family !== nb.family) return na.family.localeCompare(nb.family)
            if (na.middle !== nb.middle) return na.middle.localeCompare(nb.middle)
            return String(a.user_id || a.id || '').localeCompare(String(b.user_id || b.id || ''))
        })
    }, [students, query])

    const handleRequest = async () => {
        if (!selectedCourse) { toast.error('Vui lòng chọn khóa'); return }
        setAddingSession(true)
        try {
            const courseObj = courses.find((c) => String(c.course_id || c.id) === String(selectedCourse))
            const nextSession = (courseObj?.current_session ?? 0) + 1
            const res = await requestAttendance(selectedCourse)
            try { const s = await fetchStudentsForCourse(selectedCourse); setStudents(s) } catch (e) { }
            // Refresh sessions list so the UI knows there is an ongoing session
            try {
                const sessRes = await api.get(`attendance/${selectedCourse}`)
                let list = sessRes?.data?.sessions || sessRes?.data || []

                // Normalize: dedupe by session_number, prefer entries with id
                const map = new Map()
                for (const s of (list || [])) {
                    const sn = Number(s.session_number)
                    const prev = map.get(sn)
                    if (!prev) { map.set(sn, s); continue }
                    if ((!prev.id || prev.id === null) && s.id) map.set(sn, s)
                }
                list = Array.from(map.values())

                // Only show sessions that actually exist (have id)
                list = list.filter((s) => s.id !== null)
                list.sort((a, b) => Number(b.session_number) - Number(a.session_number))
                setSessions(list)
                // select created session if backend returned session_number
                const createdSn = res?.data?.session_number || res?.data?.session || nextSession
                if (createdSn) {
                    setSelectedSessionNumber(createdSn)
                    try { await fetchAttendance(selectedCourse, createdSn) } catch (e) { }
                }
            } catch (e) {
                // fallback: try to fetch attendance for expected nextSession
                try { await fetchAttendance(selectedCourse, nextSession) } catch (ee) { }
            }
            try { const notified = res?.data?.notified ?? res?.data?.created ?? null; if (typeof notified === 'number') toast.success(`Đã gửi thông báo tới ${notified} sinh viên`) } catch (e) { }
        } finally {
            setAddingSession(false)
        }
    }

    const handleFetch = async () => {
        if (!selectedCourse) return
        const courseObj = courses.find((c) => String(c.course_id || c.id) === String(selectedCourse))
        const current = courseObj?.current_session
        if (!current) return
        // Ensure sessions list contains current session and select it in the top bar
        setSelectedSessionNumber(current)
        // If sessions does not include current, add a placeholder and sort
        setSessions((prev) => {
            try {
                const existing = Array.isArray(prev) ? prev.slice() : []
                const exists = existing.some(s => Number(s.session_number) === Number(current))
                if (!exists) {
                    existing.push({ id: null, session_number: current, started_at: null, ended_at: null, status: null })
                }
                existing.sort((a, b) => Number(b.session_number) - Number(a.session_number))
                return existing
            } catch (e) { return prev }
        })
        await fetchAttendance(selectedCourse, current)
    }

    const openClassModal = () => {
        if (!selectedCourse) { toast.error('Vui lòng chọn khóa trước khi quét tại lớp'); return }
        setShowClassModal(true)
    }

    const closeClassModal = () => {
        try { stopStream(videoRef.current) } catch (e) { }
        setShowClassModal(false)
        clearRecognition()
        try { const courseObj = courses.find((c) => String(c.course_id || c.id) === String(selectedCourse)); const sessionNumber = courseObj?.current_session ?? 0; if (selectedCourse && sessionNumber) fetchAttendance(selectedCourse, sessionNumber) } catch (e) { }
    }

    // Auto-start camera when modal opens so single-capture works immediately
    useEffect(() => {
        let mounted = true
        if (showClassModal) {
            (async () => {
                try {
                    await startStream(videoRef.current)
                } catch (err) {
                    if (!mounted) return
                    console.error('Failed to start camera for class modal', err)
                    toast.error('Không thể mở camera. Vui lòng kiểm tra quyền truy cập camera.')
                    // close modal to avoid stuck state
                    try { setShowClassModal(false) } catch (e) { }
                }
            })()
        }
        return () => { mounted = false }
    }, [showClassModal])

    // Helper: end session (toggle) and refresh sessions/attendance
    const doEndSession = async () => {
        if (!selectedCourse) { toast.error('Vui lòng chọn khóa'); return null }
        try {
            const resp = await toggleSession(selectedCourse)
            try {
                const msg = resp?.data?.message || (resp?.data?.action ? `Đã ${resp.data.action}` : 'Đã kết thúc')
                if (msg) toast.success(msg)
            } catch (e) { }

            try {
                const sessRes = await api.get(`attendance/${selectedCourse}`)
                let list = sessRes?.data?.sessions || sessRes?.data || []

                // Normalize: dedupe by session_number, prefer entries with id
                const map = new Map()
                for (const s of (list || [])) {
                    const sn = Number(s.session_number)
                    const prev = map.get(sn)
                    if (!prev) { map.set(sn, s); continue }
                    if ((!prev.id || prev.id === null) && s.id) map.set(sn, s)
                }
                list = Array.from(map.values())

                // Only show sessions that actually exist (have id)
                list = list.filter((s) => s.id !== null)
                list.sort((a, b) => Number(b.session_number) - Number(a.session_number))
                setSessions(list)
                const endedSn = resp?.data?.ended_session_number || resp?.data?.session_number || resp?.data?.session
                if (endedSn) {
                    setSelectedSessionNumber(endedSn)
                    try { await fetchAttendance(selectedCourse, endedSn) } catch (e) { }
                }
            } catch (e) { }
            return resp
        } catch (e) {
            toast.error('Kết thúc buổi thất bại')
            return null
        }
    }

    const handleSaveReport = async () => {
        if (!selectedCourse) { toast.error('Vui lòng chọn khóa'); return }
        const sn = selectedSessionNumber || (courses.find(c => String(c.course_id || c.id) === String(selectedCourse))?.current_session)

        // client-side validation
        const errors = {}
        // period required and is now a string (e.g., 'Tiết 1' or 'Sáng')
        if (!reportPayload.period || String(reportPayload.period).trim() === '') {
            errors.period = 'Thứ tự tiết là bắt buộc'
        }
        if (!reportPayload.room || String(reportPayload.room).trim() === '') errors.room = 'Phòng là bắt buộc'
        if (!reportPayload.lecture_content || String(reportPayload.lecture_content).trim() === '') errors.lecture_content = 'Nội dung bài giảng là bắt buộc'
        // started_at is handled by backend (session.started_at); frontend does not send it

        if (Object.keys(errors).length > 0) {
            setReportErrors(errors)
            toast.error('Vui lòng sửa các lỗi trong form')
            return
        }

        setReportErrors({})
        try {
            const payload = { ...reportPayload }
            // send to backend
            await api.put(`courses/${selectedCourse}/sessions/${sn}/metadata`, payload)
            toast.success('Đã lưu báo cáo buổi học')
            setShowReportModal(false)
            setShowAddReportButton(false)
            setReportPayload({ period: '', room: '', lecture_content: '', teacher_feedback: '' })
            // refresh sessions and attendance
            try { const sessRes = await api.get(`attendance/${selectedCourse}`); const list = sessRes?.data?.sessions || sessRes?.data || []; setSessions(normalizeSessions(list)); if (sn) { setSelectedSessionNumber(sn); await fetchAttendance(selectedCourse, sn) } } catch (e) { }
        } catch (e) {
            toast.error('Lưu báo cáo thất bại')
        }
    }

    const openViewReport = async (sessionNumber) => {
        if (!selectedCourse) { toast.error('Vui lòng chọn khóa'); return }
        setViewReportLoading(true)
        setShowViewReportModal(true)
        try {
            const res = await api.get(`courses/${selectedCourse}/sessions/${sessionNumber}/details`)
            setViewReportData(res?.data || null)
        } catch (e) {
            toast.error('Không thể tải báo cáo')
            setViewReportData(null)
        } finally {
            setViewReportLoading(false)
        }
    }



    const toggleLiveScan = (enable) => {
        if (enable) {
            startLiveScan({ videoEl: videoRef.current, course_id: selectedCourse, session_number: courseObj?.current_session ?? 0 }).catch(() => { })
        } else {
            try {
                // stop interval scanning and also stop the camera stream
                stopLiveScan()
                stopStream(videoRef.current)
            } catch (e) {
                console.error('Error stopping live scan/stream', e)
            }
        }
    }

    const markLateLocal = async (userId) => {
        if (!selectedCourse) return
        const courseObjL = courses.find((c) => String(c.course_id || c.id) === String(selectedCourse))
        const sessionNumber = selectedSessionNumber ?? courseObjL?.current_session ?? 0
        return markLate(userId, selectedCourse, sessionNumber)
    }

    const confirmRecognitionLocal = async (userId, logId = null) => {
        if (!selectedCourse) return
        const courseObjL = courses.find((c) => String(c.course_id || c.id) === String(selectedCourse))
        const sessionNumber = selectedSessionNumber ?? courseObjL?.current_session ?? 0
        return confirmRecognition(userId, selectedCourse, sessionNumber, logId)
    }



    return (
        <div className="p-2 sm:p-3 md:p-6 pb-24 sm:pb-6 max-w-7xl mx-auto">

            {inspectResult && (
                <div className="mb-4 p-3 bg-white rounded shadow-sm">
                    <div className="text-xs sm:text-sm font-medium mb-2">Inspect result for {inspectResult.user_id}</div>
                    <pre className="text-xs max-h-40 overflow-auto bg-gray-50 p-2 rounded">{JSON.stringify(inspectResult.notifications || inspectResult, null, 2)}</pre>
                </div>
            )}

            {/* Header Section */}
            <div className="mb-4 sm:mb-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 mb-3 sm:mb-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-1">Điểm danh sinh viên</h1>
                        <p className="text-xs sm:text-sm text-gray-600">Quản lý điểm danh và nhận diện khuôn mặt</p>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 flex-wrap">
                        <div className="flex items-center gap-1 sm:gap-2 bg-indigo-50 px-2 sm:px-3 py-1.5 rounded-lg border border-indigo-200">
                            <Users size={14} className="sm:w-4 sm:h-4 text-indigo-600" />
                            <span className="text-xs sm:text-sm font-semibold text-indigo-900">{students.length}</span>
                        </div>
                        <div className="flex items-center gap-1 sm:gap-2 bg-green-50 px-2 sm:px-3 py-1.5 rounded-lg border border-green-200">
                            <CheckCircle2 size={14} className="sm:w-4 sm:h-4 text-green-600" />
                            <span className="text-xs sm:text-sm font-semibold text-green-900">{sessions.length}</span>
                        </div>
                    </div>
                </div>
            </div>

            <section className="mt-4 sm:mt-6">
                {/* Session selector bar */}
                <div className="mb-4 sm:mb-6 bg-white rounded-xl p-2 sm:p-4 shadow-sm border border-gray-200 overflow-x-auto">
                    <div className="flex items-center gap-1 sm:gap-2 whitespace-nowrap">
                        <span className="text-xs font-medium text-gray-600 hidden sm:inline">Buổi:</span>
                        {sessions.length === 0 ? (
                            <div className="text-xs text-gray-400">Chưa có buổi</div>
                        ) : sessions.map((s) => (
                            <button
                                key={s.session_number}
                                onClick={async () => { setSelectedSessionNumber(s.session_number); try { await fetchAttendance(selectedCourse, s.session_number) } catch (e) { } }}
                                className={`px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors ${selectedSessionNumber === s.session_number ? 'bg-indigo-600 text-white shadow-md' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                            >
                                <span className="hidden sm:inline">Buổi {s.session_number}</span>
                                <span className="sm:hidden">{s.session_number}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:gap-6">
                    {/* Control Panel */}
                    <div className="rounded-xl p-3 sm:p-6 bg-white border border-gray-200 shadow-sm hover:shadow-md transition-all duration-300">
                        {/* Course Selection Row */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3 mb-3 sm:mb-4">
                            <label className="text-xs sm:text-sm font-medium text-gray-700 whitespace-nowrap flex items-center">Khoá học:</label>
                            <select
                                value={selectedCourse}
                                onChange={(e) => setSelectedCourse(e.target.value)}
                                className="flex-1 rounded-lg px-2 sm:px-3 py-1.5 sm:py-2 text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                            >
                                <option value="">-- Chọn khoá --</option>
                                {courses.map((c) => (
                                    <option key={c.course_id || c.id} value={c.course_id || c.id}>{c.name || c.title || `Khoá ${c.course_id || c.id}`}</option>
                                ))}
                            </select>
                            <div className="text-xs text-gray-600 whitespace-nowrap">Buổi: <span className="font-semibold text-gray-900">{currentSession}</span></div>
                        </div>

                        {/* Search Row */}
                        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 sm:gap-3">
                            <div className="flex-1 relative">
                                <div className="absolute inset-y-0 left-0 pl-2 sm:pl-3 flex items-center pointer-events-none text-gray-400">
                                    <Search size={16} className="sm:w-5 sm:h-5" />
                                </div>
                                <input
                                    placeholder="Tìm sinh viên..."
                                    value={query}
                                    onChange={(e) => setQuery(e.target.value)}
                                    className="w-full rounded-lg pl-8 sm:pl-10 pr-3 sm:pr-4 py-1.5 sm:py-2.5 text-xs sm:text-sm bg-white border border-gray-300 text-gray-900 hover:border-indigo-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200 transition-colors"
                                />
                            </div>
                            <div className="flex items-center gap-1 sm:gap-2 px-2 sm:px-3 py-1.5 rounded-lg bg-amber-50 border border-amber-200 flex-shrink-0">
                                <AlertCircle size={14} className="sm:w-4 sm:h-4 text-amber-600" />
                                <span className="text-xs font-medium text-amber-900">{filtered.length}</span>
                            </div>
                        </div>
                    </div>

                    {/* Main Attendance Section */}
                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 sm:p-4 md:p-6 border-b border-gray-200">
                            <div>
                                <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-900">Danh sách sinh viên</h2>
                                <p className="text-xs sm:text-sm text-gray-600 mt-0.5 sm:mt-1">Tổng cộng: {students.length} sinh viên</p>
                            </div>
                            <div className="flex flex-wrap items-center gap-1 sm:gap-2 w-full sm:w-auto">
                                {(() => {
                                    const latest = sessions && sessions.length > 0 ? sessions[0] : null
                                    const hasSessions = sessions && sessions.length > 0
                                    const latestIsOngoing = latest && latest.status === 'ongoing'
                                    const latestSessionNumber = latest ? Number(latest.session_number) : null
                                    const viewingLatest = selectedSessionNumber && latestSessionNumber && Number(selectedSessionNumber) === latestSessionNumber

                                    return (
                                        <>
                                            <Button onClick={() => handleFetch()} variant="secondary" size="sm" className="text-xs sm:text-sm">
                                                <Clock size={14} className="sm:w-4 sm:h-4" />
                                                <span className="hidden sm:inline">Tải buổi</span>
                                                <span className="sm:hidden">Tải</span>
                                            </Button>
                                            <Button onClick={openClassModal} variant="success" size="sm" className="text-xs sm:text-sm">
                                                <Play size={14} className="sm:w-4 sm:h-4" />
                                                <span className="hidden sm:inline">Quét</span>
                                                <span className="sm:hidden">⏹</span>
                                            </Button>
                                            <Button onClick={() => setShowAlbum(true)} variant="secondary" size="sm" className="text-xs sm:text-sm">
                                                <Image size={14} className="sm:w-4 sm:h-4" />
                                                <span className="hidden sm:inline">Album</span>
                                                <span className="sm:hidden">📷</span>
                                            </Button>

                                            {!hasSessions && (
                                                <Button onClick={async () => { await handleRequest() }} variant="primary" size="sm" className="text-xs sm:text-sm" disabled={addingSession}>
                                                    {addingSession ? <Loader2 size={14} className="sm:w-4 sm:h-4 animate-spin" /> : <Plus size={14} className="sm:w-4 sm:h-4" />} Thêm buổi
                                                </Button>
                                            )}

                                            {!viewingLatest && hasSessions && (
                                                <>
                                                    <Button
                                                        onClick={async () => {
                                                            try { setReportPayload(p => ({ ...p, period: selectedSessionNumber || '' })) } catch (e) { }
                                                            setShowReportModal(true)
                                                        }}
                                                        variant="secondary"
                                                        size="sm"
                                                        className="text-xs sm:text-sm"
                                                    >
                                                        📝 Báo cáo
                                                    </Button>
                                                    {selectedSessionNumber && (
                                                        <Button
                                                            onClick={() => openViewReport(selectedSessionNumber)}
                                                            variant="secondary"
                                                            size="sm"
                                                            className="text-xs sm:text-sm"
                                                        >
                                                            <Eye size={14} className="sm:w-4 sm:h-4" />
                                                        </Button>
                                                    )}
                                                </>
                                            )}

                                            {latestIsOngoing && viewingLatest && (
                                                <>
                                                    <Button
                                                        onClick={async () => {
                                                            const resp = await doEndSession()
                                                            if (!resp) return
                                                            const sessionLabel = `buổi ${latestSessionNumber}`
                                                            toast((t) => (
                                                                <div className="flex items-center gap-4">
                                                                    <div>Điền báo cáo?</div>
                                                                    <div className="flex gap-2">
                                                                        <button onClick={() => { toast.dismiss(t.id); setShowAddReportButton(true) }} className="px-3 py-1 rounded bg-gray-100 text-sm">Không</button>
                                                                        <button onClick={() => { toast.dismiss(t.id); setShowReportModal(true) }} className="px-3 py-1 rounded bg-indigo-600 text-white text-sm">Có</button>
                                                                    </div>
                                                                </div>
                                                            ), { duration: 8000 })
                                                        }}
                                                        variant="danger"
                                                        size="sm"
                                                        className="text-xs sm:text-sm"
                                                    >
                                                        <Square size={14} className="sm:w-4 sm:h-4" />
                                                        <span className="sm:inline">Kết thúc</span>
                                                    </Button>

                                                    {showAddReportButton && (
                                                        <Button
                                                            onClick={() => setShowReportModal(true)}
                                                            variant="secondary"
                                                            size="sm"
                                                            className="text-xs sm:text-sm"
                                                        >
                                                            📝 Báo cáo
                                                        </Button>
                                                    )}
                                                    {selectedSessionNumber && (
                                                        <Button
                                                            onClick={() => openViewReport(selectedSessionNumber)}
                                                            variant="secondary"
                                                            size="sm"
                                                            className="text-xs sm:text-sm"
                                                        >
                                                            <Eye size={14} className="sm:w-4 sm:h-4" />
                                                        </Button>
                                                    )}
                                                </>
                                            )}

                                            {!latestIsOngoing && hasSessions && viewingLatest && (
                                                <>
                                                    <Button onClick={async () => { await handleRequest() }} variant="primary" size="sm" className="text-xs sm:text-sm" disabled={addingSession}>
                                                        {addingSession ? <Loader2 size={14} className="sm:w-4 sm:h-4 animate-spin" /> : <Plus size={14} className="sm:w-4 sm:h-4" />} Thêm buổi
                                                    </Button>
                                                    {selectedSessionNumber && (
                                                        <Button
                                                            onClick={() => openViewReport(selectedSessionNumber)}
                                                            variant="secondary"
                                                            size="sm"
                                                            className="text-xs sm:text-sm"
                                                        >
                                                            <Eye size={14} className="sm:w-4 sm:h-4" />
                                                        </Button>
                                                    )}
                                                </>
                                            )}

                                            {selectedSessionNumber && Number(selectedSessionNumber) < Number(currentSession) && (
                                                <Button
                                                    onClick={() => openViewReport(selectedSessionNumber)}
                                                    variant="secondary"
                                                    size="sm"
                                                    className="text-xs sm:text-sm"
                                                >
                                                    <Eye size={14} className="sm:w-4 sm:h-4" />
                                                </Button>
                                            )}
                                        </>
                                    )
                                })()}
                            </div>
                        </div>

                        {/* Attendance Table */}
                        <div className="overflow-x-auto">
                            <div className="overflow-auto max-h-[60vh] scroll-smooth" style={{ WebkitOverflowScrolling: 'touch', willChange: 'transform' }}>
                                {/* Desktop table (hidden on small screens) */}
                                <table className="w-full divide-y divide-gray-200 hidden sm:table text-sm">
                                    <thead className="sticky top-0 z-40 shadow-sm">
                                        <tr>
                                            <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-blue-50">ID</th>
                                            <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-indigo-50">Tên</th>
                                            <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-green-50 hidden md:table-cell">Trạng thái</th>
                                            <th className="px-3 sm:px-6 py-2 sm:py-3 text-left text-xs font-semibold text-gray-600 bg-yellow-50 hidden md:table-cell">Độ tin cậy</th>
                                            <th className="px-3 sm:px-6 py-2 sm:py-3 text-right text-xs font-semibold text-gray-600 bg-gray-50">Hành động</th>
                                        </tr>
                                    </thead>
                                    <tbody className="bg-white divide-y divide-gray-100">
                                        {loading ? (
                                            <tr>
                                                <td colSpan={5} className="px-3 sm:px-6 py-4 sm:py-8 text-center text-gray-500 text-sm">Đang tải...</td>
                                            </tr>
                                        ) : filtered.length === 0 ? (
                                            <tr>
                                                <td colSpan={5} className="px-3 sm:px-6 py-6 sm:py-12 text-center text-gray-400 text-sm">Chưa có sinh viên. Chọn khoá hoặc tải buổi.</td>
                                            </tr>
                                        ) : (
                                            filtered.map((s) => {
                                                const id = s.user_id || s.id
                                                const name = s.full_name || s.name || s.email || '-'
                                                let a
                                                if (Array.isArray(attendanceList)) a = attendanceList.find((x) => String(x.user_id) === String(id))
                                                else if (attendanceList && typeof attendanceList === 'object') a = Object.values(attendanceList).find((x) => String(x.user_id) === String(id))
                                                else a = undefined
                                                return (
                                                    <tr key={id} className="hover:bg-gray-50">
                                                        <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-blue-700 font-medium bg-blue-50">{id}</td>
                                                        <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-indigo-900 font-medium bg-indigo-50">{name}</td>
                                                        <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm bg-green-50 hidden md:table-cell">
                                                            <span className={`inline-flex items-center px-2 sm:px-3 py-0.5 sm:py-1 rounded-full text-xs font-medium ${statusColor(a?.status)}`}>
                                                                {a?.status ? a.status : <Loader2 size={12} className="animate-spin" />}
                                                            </span>
                                                        </td>
                                                        <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-yellow-800 bg-yellow-50 hidden md:table-cell">{a?.confidence ? `${Math.round(a.confidence * 100)}%` : '—'}</td>
                                                        <td className="px-3 sm:px-6 py-2 sm:py-4 whitespace-nowrap text-xs sm:text-sm text-right bg-gray-50">
                                                            <div className="inline-flex items-center gap-1 sm:gap-2 justify-end">
                                                                <button onClick={() => confirmRecognitionLocal(id)} className="px-2 py-1 rounded-md bg-green-50 text-green-700 text-xs hover:bg-green-100 transition">✓</button>
                                                                <button onClick={() => markLateLocal(id)} className="px-2 py-1 rounded-md bg-yellow-50 text-yellow-700 text-xs hover:bg-yellow-100 transition">⏱</button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                )
                                            })
                                        )}
                                    </tbody>
                                </table>

                                {/* Mobile stacked cards (visible on small screens) */}
                                <div className="space-y-2 sm:hidden px-3 py-2">
                                    {loading ? (
                                        <div className="px-3 py-6 text-center text-gray-500 text-sm">Đang tải...</div>
                                    ) : filtered.length === 0 ? (
                                        <div className="px-3 py-6 text-center text-gray-400 text-sm">Chưa có sinh viên. Chọn khoá hoặc tải buổi.</div>
                                    ) : (
                                        filtered.map((s) => {
                                            const id = s.user_id || s.id
                                            const name = s.full_name || s.name || s.email || '-'
                                            let a
                                            if (Array.isArray(attendanceList)) a = attendanceList.find((x) => String(x.user_id) === String(id))
                                            else if (attendanceList && typeof attendanceList === 'object') a = Object.values(attendanceList).find((x) => String(x.user_id) === String(id))
                                            else a = undefined
                                            return (
                                                <div key={id} className="p-2 bg-white rounded-lg border border-gray-100 shadow-sm">
                                                    <div className="flex items-start justify-between mb-2">
                                                        <div>
                                                            <div className="text-xs text-blue-700 font-medium">{id}</div>
                                                            <div className="text-sm text-indigo-900 font-semibold">{name}</div>
                                                        </div>
                                                        <div className="text-right">
                                                            <div className="mb-1"><span className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-xs font-medium ${statusColor(a?.status)}`}>{a?.status ? a.status : <Loader2 size={12} className="animate-spin" />}</span></div>
                                                            <div className="text-xs text-yellow-700">{a?.confidence ? `${Math.round(a.confidence * 100)}%` : '—'}</div>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <button onClick={() => confirmRecognitionLocal(id)} className="flex-1 px-2 py-1.5 rounded-md bg-green-50 text-green-700 text-xs hover:bg-green-100 transition">Xác nhận</button>
                                                        <button onClick={() => markLateLocal(id)} className="flex-1 px-2 py-1.5 rounded-md bg-yellow-50 text-yellow-700 text-xs hover:bg-yellow-100 transition">Đánh trễ</button>
                                                    </div>
                                                </div>
                                            )
                                        })
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* Classroom recognition modal */}
            {showClassModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
                    <div className="absolute inset-0 bg-black/40" onClick={closeClassModal}></div>
                    <div className="relative w-full max-w-5xl rounded-xl sm:rounded-2xl p-3 sm:p-4 md:p-6 bg-white shadow-lg">
                        <div className="flex items-center justify-between mb-3 sm:mb-4">
                            <h3 className="text-base sm:text-lg md:text-xl font-bold text-gray-900">Điểm danh tại lớp</h3>
                            <div className="flex items-center gap-2">
                                <button onClick={() => toggleLiveScan(!streaming)} className={`px-2 sm:px-3 py-1 rounded-md text-xs sm:text-sm font-medium transition-colors ${streaming ? 'bg-red-100 text-red-700 hover:bg-red-200' : 'bg-green-100 text-green-700 hover:bg-green-200'}`}>
                                    {streaming ? '⏹ Dừng' : '▶ Quét'}
                                </button>
                                <button onClick={() => sendFrameToClass({ videoEl: videoRef.current, course_id: selectedCourse, session_number: courseObj?.current_session ?? 0 })} className="px-2 sm:px-3 py-1 rounded-md bg-blue-600 text-white text-xs sm:text-sm font-medium hover:bg-blue-700 transition">📷</button>
                                <button onClick={closeClassModal} className="px-2 sm:px-3 py-1 rounded-md text-xs sm:text-sm font-medium text-gray-700 hover:bg-gray-100 transition">✕</button>
                            </div>
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                            <div className="flex-1">
                                <div className="w-full bg-black/5 rounded-lg overflow-hidden" style={{ minHeight: '250px', maxHeight: '450px' }}>
                                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                                    <canvas ref={canvasRef} style={{ display: 'none' }} />
                                </div>
                                <div className="mt-2 text-xs text-gray-500">Hệ thống sẽ gửi ảnh đến server để nhận diện</div>
                            </div>

                            <div className="w-full sm:w-72">
                                <div className="text-xs sm:text-sm font-bold text-gray-900 mb-2">Đã nhận diện</div>
                                <div className="space-y-1 max-h-80 overflow-y-auto">
                                    {recognized.length === 0 ? (
                                        <div className="text-xs text-gray-400 text-center py-4">Chưa có kết quả</div>
                                    ) : recognized.map((r) => (
                                        <div key={r.user_id || r.log_id} className="flex items-center justify-between p-2 rounded-lg bg-gradient-to-r from-indigo-50 to-blue-50 border border-indigo-100">
                                            <div className="flex-1 min-w-0">
                                                <div className="font-medium text-xs sm:text-sm text-gray-900 truncate">{r.name || r.user_id}</div>
                                                <div className="text-xs text-gray-600">{Math.round((r.confidence || 0) * 100)}% • {r.attendance_status || '—'}</div>
                                            </div>
                                            <div className="flex flex-col items-end gap-0.5 ml-2 flex-shrink-0">
                                                <button onClick={() => markLateLocal(r.user_id)} className="text-xs text-yellow-700 hover:text-yellow-900 font-medium">⏱</button>
                                                <button onClick={() => confirmRecognitionLocal(r.user_id, r.log_id)} className="text-xs text-green-700 hover:text-green-900 font-medium">✓</button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-3">
                                    <div className="text-xs sm:text-sm font-bold text-gray-900 mb-2">Danh sách buổi</div>
                                    <div className="max-h-40 overflow-y-auto text-xs space-y-1">
                                        {attendanceSessionList.length === 0 ? <div className="text-gray-400 text-center py-2">Không có dữ liệu</div> : attendanceSessionList.map((a) => (
                                            <div key={`${a.user_id}`} className="flex items-center justify-between py-0.5 px-2 bg-gray-50 rounded">
                                                <div className="truncate">{a.name || a.user_id}</div>
                                                <div className="text-gray-500 flex-shrink-0 ml-2">{a.attendance_status}</div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Session report modal */}
            {showReportModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
                    <div className="absolute inset-0 bg-black/40" onClick={() => setShowReportModal(false)}></div>
                    <div className="relative w-full max-w-2xl rounded-xl sm:rounded-2xl p-3 sm:p-6 bg-white shadow-lg max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4 sticky top-0 bg-white pb-2">
                            <h3 className="text-base sm:text-lg md:text-xl font-bold text-gray-900">Báo cáo buổi học</h3>
                            <button onClick={() => setShowReportModal(false)} className="px-2 py-1 rounded-md text-gray-500 hover:text-gray-700 text-xl">✕</button>
                        </div>

                        <div className="space-y-3">
                            <div>
                                <label className="text-xs sm:text-sm font-semibold text-gray-700">Thứ tự tiết</label>
                                <input
                                    value={reportPayload.period}
                                    onChange={(e) => setReportPayload(p => ({ ...p, period: e.target.value }))}
                                    className="w-full mt-1 px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition"
                                    placeholder="vd: Tiết 1 hoặc Sáng"
                                />
                                {reportErrors.period && <div className="text-xs text-red-600 mt-1">{reportErrors.period}</div>}
                            </div>

                            <div>
                                <label className="text-xs sm:text-sm font-semibold text-gray-700">Phòng</label>
                                <input
                                    value={reportPayload.room}
                                    onChange={(e) => setReportPayload(p => ({ ...p, room: e.target.value }))}
                                    className="w-full mt-1 px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition"
                                    placeholder="vd: A101"
                                />
                                {reportErrors.room && <div className="text-xs text-red-600 mt-1">{reportErrors.room}</div>}
                            </div>

                            <div>
                                <label className="text-xs sm:text-sm font-semibold text-gray-700">Nội dung bài giảng</label>
                                <textarea
                                    value={reportPayload.lecture_content}
                                    onChange={(e) => setReportPayload(p => ({ ...p, lecture_content: e.target.value }))}
                                    className="w-full mt-1 px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition resize-none"
                                    rows={3}
                                    placeholder="Mô tả nội dung bài giảng trong buổi học này"
                                />
                                {reportErrors.lecture_content && <div className="text-xs text-red-600 mt-1">{reportErrors.lecture_content}</div>}
                            </div>

                            <div>
                                <label className="text-xs sm:text-sm font-semibold text-gray-700">Phản ánh giảng viên</label>
                                <textarea
                                    value={reportPayload.teacher_feedback}
                                    onChange={(e) => setReportPayload(p => ({ ...p, teacher_feedback: e.target.value }))}
                                    className="w-full mt-1 px-3 py-2 rounded-lg border border-gray-300 text-sm focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition resize-none"
                                    rows={2}
                                    placeholder="Nhận xét về buổi học (tùy chọn)"
                                />
                            </div>

                            <div className="flex items-center justify-end gap-2 mt-4 pt-3 border-t border-gray-100">
                                <button onClick={() => setShowReportModal(false)} className="px-4 py-2 rounded-lg border border-gray-300 text-sm font-medium text-gray-700 hover:bg-gray-50 transition">Huỷ</button>
                                <button onClick={() => handleSaveReport()} className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 transition">Lưu báo cáo</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* View report modal (read-only) */}
            {showViewReportModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
                    <div className="absolute inset-0 bg-black/40" onClick={() => setShowViewReportModal(false)}></div>
                    <div className="relative w-full max-w-3xl rounded-xl sm:rounded-2xl p-3 sm:p-6 bg-white shadow-lg max-h-[90vh] overflow-y-auto">
                        <div className="flex items-center justify-between mb-4 sticky top-0 bg-white pb-2">
                            <h3 className="text-base sm:text-lg md:text-xl font-bold text-gray-900">Báo cáo buổi học</h3>
                            <button onClick={() => setShowViewReportModal(false)} className="px-2 py-1 rounded-md text-gray-500 hover:text-gray-700 text-xl">✕</button>
                        </div>

                        {viewReportLoading ? (
                            <div className="py-8 text-center text-gray-500">Đang tải...</div>
                        ) : viewReportData ? (
                            <div className="space-y-3">
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                                    <div className="bg-blue-50 p-3 rounded-lg">
                                        <div className="text-xs text-blue-600 font-semibold">Số buổi</div>
                                        <div className="text-lg sm:text-xl font-bold text-blue-900">{viewReportData.session_number}</div>
                                    </div>
                                    <div className="bg-indigo-50 p-3 rounded-lg">
                                        <div className="text-xs text-indigo-600 font-semibold">Tiết</div>
                                        <div className="text-sm font-bold text-indigo-900">{viewReportData.period_order || '—'}</div>
                                    </div>
                                    <div className="bg-green-50 p-3 rounded-lg">
                                        <div className="text-xs text-green-600 font-semibold">Phòng</div>
                                        <div className="text-sm font-bold text-green-900">{viewReportData.room || '—'}</div>
                                    </div>
                                </div>

                                <div>
                                    <label className="text-xs sm:text-sm font-semibold text-gray-700">Nội dung bài giảng</label>
                                    <div className="mt-1 p-3 bg-gray-50 rounded-lg text-sm text-gray-700 border border-gray-200">{viewReportData.lecture_content || '—'}</div>
                                </div>

                                <div className="grid grid-cols-2 gap-3">
                                    <div className="bg-yellow-50 p-3 rounded-lg border border-yellow-200">
                                        <div className="text-xs text-yellow-600 font-semibold">Sinh viên có mặt</div>
                                        <div className="text-2xl font-bold text-yellow-900">{viewReportData.present_count ?? '—'}</div>
                                    </div>
                                    <div className="bg-red-50 p-3 rounded-lg border border-red-200">
                                        <div className="text-xs text-red-600 font-semibold">Sinh viên vắng</div>
                                        <div className="text-2xl font-bold text-red-900">{viewReportData.absent_count ?? '—'}</div>
                                    </div>
                                </div>

                                {(viewReportData.absent_students || []).length > 0 && (
                                    <div>
                                        <label className="text-xs sm:text-sm font-semibold text-gray-700">Danh sách vắng</label>
                                        <div className="mt-1 max-h-48 overflow-y-auto">
                                            <ul className="space-y-1">
                                                {(viewReportData.absent_students || []).map((n) => (
                                                    <li key={n} className="flex items-center text-sm text-gray-700 p-2 bg-red-50 rounded-lg border border-red-100">
                                                        <span className="text-red-600 mr-2">✗</span> {n}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>
                                )}

                                {viewReportData.teacher_feedback && (
                                    <div>
                                        <label className="text-xs sm:text-sm font-semibold text-gray-700">Phản ánh giảng viên</label>
                                        <div className="mt-1 p-3 bg-indigo-50 rounded-lg text-sm text-gray-700 border border-indigo-200">{viewReportData.teacher_feedback}</div>
                                    </div>
                                )}

                                <div className="text-xs text-gray-500 pt-2 border-t border-gray-100">
                                    Ngày tạo: {viewReportData.created_at || '—'}
                                </div>
                            </div>
                        ) : (
                            <div className="py-8 text-center text-gray-500">Không có dữ liệu</div>
                        )}
                    </div>
                </div>
            )}

            {/* Album Modal */}
            <AlbumModal
                isOpen={showAlbum}
                onClose={() => setShowAlbum(false)}
                courseId={selectedCourse}
                sessionNumber={selectedSessionNumber}
            />
        </div>
    )
}

export default Attendance
