/**
 * AttendanceContext.jsx ~ Context quản lí điểm danh, nhận diện khuôn mặt, camera streaming
 * 
 * Trạng thái:
 * - attendanceList: Danh sách sinh viên điểm danh cho phiên hiện tại
 * - loading: Loading state
 * - streaming: Trạng thái camera đang chạy
 * - scanning: Trạng thái scan liveface đang chạy
 * - recognized: Danh sách nhận diện từ camera
 * - attendanceSessionList: Danh sách phiên điểm danh trong phòng học
 * 
 * Các hàm:
 * - requestAttendance() ~ Gửi yêu cầu điểm danh (tạo phiên)
 * - fetchAttendance() ~ Lấy danh sách điểm danh của phiên
 * - clear() ~ Xóa danh sách điểm danh
 * - startStream() ~ Khởi động camera stream
 * - stopStream() ~ Dừng camera stream
 * - captureFrame() ~ Chụp frame từ camera
 * - sendFrameToClass() ~ Gửi frame tới server nhận diện
 * - startLiveScan() ~ Bắt đầu scan liên tục từ camera
 * - stopLiveScan() ~ Dừng scan liên tục
 * - clearRecognition() ~ Xóa kết quả nhận diện
 * - markLate() ~ Đánh dấu sinh viên trễ
 * - confirmRecognition() ~ Xác nhận nhận diện sinh viên
 * - toggleSession() ~ Kết thúc phiên hiện tại, tạo phiên tiếp theo
 */
import React, { createContext, useContext, useState, useRef } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'

const AttendanceContext = createContext(null)
export const useAttendance = () => useContext(AttendanceContext)

export const AttendanceProvider = ({ children }) => {
    const [attendanceList, setAttendanceList] = useState([])
    const [loading, setLoading] = useState(false)

    // Recognition / camera related state
    const streamRef = useRef(null)
    const scanIntervalRef = useRef(null)
    const [streaming, setStreaming] = useState(false)
    const [scanning, setScanning] = useState(false)
    const [recognized, setRecognized] = useState([])
    const [attendanceSessionList, setAttendanceSessionList] = useState([])

    // Request teacher-triggered attendance for a course
    const requestAttendance = async (course_id, debug = false) => {
        if (!course_id) return toast.error('Chưa chọn khoá học')
        return toast.promise(
            (async () => {
                const url = `courses/${course_id}/request-attendance${debug ? '?debug=true' : ''}`
                const res = await api.post(url)
                // backend may return session_number or message
                const sessionNumber = res?.data?.session_number || res?.data?.session || null
                if (sessionNumber) {
                    // try to fetch attendance for the created session
                    try { await fetchAttendance(course_id, sessionNumber) } catch (e) { }
                }
                if (debug) {
                    try {
                        const notified = res?.data?.notified ?? res?.data?.created ?? null
                        if (notified !== null) {
                            toast.success(`Đã thông báo cho ${notified} người`)
                        }
                        console.info('request-attendance debug:', res?.data)
                    } catch (e) { /* ignore */ }
                }
                return res
            })(),
            {
                loading: 'Đang gửi thông báo điểm danh...',
                success: (res) => res?.data?.message || 'Đã gửi yêu cầu điểm danh',
                error: (err) => err?.response?.data?.detail || 'Yêu cầu thất bại',
            }
        )
    }

    // Fetch attendance list for a course session
    const fetchAttendance = async (course_id, session_number = 1) => {
        // default session_number to 1 when not provided
        if (!course_id) {
            throw new Error('course_id là bắt buộc')
        }
        setLoading(true)
        try {
            const res = await api.get(`attendance/${course_id}/${session_number}`)
            // Backend returns { attendance: [...] } or directly an array
            const data = res?.data
            const list = Array.isArray(data) ? data : (data?.attendance || [])
            // Ensure attendanceList is always an array of items
            setAttendanceList(list)
            return list
        } catch (e) {
            // If backend returns 403 Forbidden, user may be a student — try /me/ endpoints as fallback
            try {
                const status = e?.response?.status
                if (status === 403) {
                    // try student endpoint for a single user's status
                    try {
                        const res2 = await api.get(`me/attendance/${course_id}/${session_number}`)
                        const data2 = res2?.data || {}
                        // convert to attendance-like array with single entry
                        const userId = (function () {
                            try {
                                const token = localStorage.getItem('token')
                                if (!token) return null
                                const base64Url = token.split('.')[1]
                                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
                                const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
                                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
                                }).join(''))
                                const payload = JSON.parse(jsonPayload)
                                return payload?.user_id || payload?.sub || null
                            } catch (err) { return null }
                        })()

                        const item = {
                            user_id: userId || 'me',
                            status: data2?.my_status || 'absent',
                            confidence: data2?.confidence ?? null,
                            log_id: data2?.log_id ?? null,
                        }
                        setAttendanceList([item])
                        return [item]
                    } catch (inner) {
                        // If student endpoint also fails, fall through
                    }
                }
            } catch (ignore) { }

            toast.error('Không thể tải dữ liệu điểm danh')
            throw e
        } finally {
            setLoading(false)
        }
    }

    const clear = () => setAttendanceList([])

    // --- Recognition helpers ---
    const startStream = async (videoEl = null) => {
        // Check for camera support - handle multiple APIs for different browsers
        const hasGetUserMedia =
            navigator?.mediaDevices?.getUserMedia ||
            navigator?.getUserMedia ||
            navigator?.webkitGetUserMedia ||
            navigator?.mozGetUserMedia

        if (!hasGetUserMedia) {
            const errorMsg = 'Trình duyệt không hỗ trợ camera. Vui lòng sử dụng Chrome, Firefox, Safari hoặc Edge.'
            toast.error(errorMsg)
            throw new Error(errorMsg)
        }

        try {
            // Prepare constraints - start simple, then try with preferences
            let stream = null

            try {
                // Try with ideal constraints first
                const constraints = {
                    video: {
                        facingMode: 'user',
                        width: { ideal: 1280 },
                        height: { ideal: 720 }
                    },
                    audio: false
                }

                if (navigator?.mediaDevices?.getUserMedia) {
                    stream = await navigator.mediaDevices.getUserMedia(constraints)
                } else if (navigator?.getUserMedia) {
                    // Fallback for older browsers
                    stream = await new Promise((resolve, reject) => {
                        navigator.getUserMedia(constraints, resolve, reject)
                    })
                }
            } catch (e) {
                // If constraints fail, try with minimal constraints
                console.warn('Detailed constraints failed, trying minimal:', e)
                const minimalConstraints = { video: true, audio: false }

                if (navigator?.mediaDevices?.getUserMedia) {
                    stream = await navigator.mediaDevices.getUserMedia(minimalConstraints)
                } else if (navigator?.getUserMedia) {
                    stream = await new Promise((resolve, reject) => {
                        navigator.getUserMedia(minimalConstraints, resolve, reject)
                    })
                }
            }

            if (!stream) {
                throw new Error('Failed to get media stream')
            }

            streamRef.current = stream
            setStreaming(true)

            if (videoEl) {
                try {
                    videoEl.srcObject = stream
                    videoEl.muted = true
                    const p = videoEl.play()
                    if (p && p.catch) p.catch(() => { })
                } catch (e) {
                    console.warn('Error playing video:', e)
                }
            }

            return stream
        } catch (err) {
            let errorMsg = 'Không thể khởi động camera'

            if (err.name === 'NotAllowedError' || err.name === 'PermissionDenied' || err.message?.includes('Permission')) {
                errorMsg = 'Bạn đã từ chối quyền truy cập camera. Vui lòng cấp quyền trong cài đặt trình duyệt.'
                toast.error(errorMsg)
            } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError' || err.message?.includes('requested device not found')) {
                errorMsg = 'Không tìm thấy camera trên thiết bị này. Hãy dùng Upload ảnh thay vì camera.'
                toast.error(errorMsg)
            } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError' || err.message?.includes('in use')) {
                errorMsg = 'Camera đang được sử dụng bởi ứng dụng khác. Vui lòng đóng chúng.'
                toast.error(errorMsg)
            } else if (err.message?.includes('HTTPS') || err.message?.includes('secure')) {
                errorMsg = 'Camera chỉ hoạt động trên HTTPS. Vui lòng sử dụng HTTPS hoặc Upload ảnh.'
                toast.error(errorMsg)
            } else if (err.message?.includes('undefined') || err.message?.includes('not an object')) {
                errorMsg = 'Thiết bị của bạn không hỗ trợ camera hoặc chưa cho phép quyền. Hãy dùng Upload ảnh.'
                toast.error(errorMsg)
            } else {
                toast.error(errorMsg + ': ' + err.message)
            }

            console.error('startStream error:', err)
            throw err
        }
    }

    const stopStream = (videoEl = null) => {
        if (scanIntervalRef.current) {
            clearInterval(scanIntervalRef.current)
            scanIntervalRef.current = null
            setScanning(false)
        }
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop())
            streamRef.current = null
        }
        if (videoEl) {
            try { videoEl.srcObject = null } catch (e) { }
        }
        setStreaming(false)
    }

    const captureFrame = async (videoEl) => {
        if (!videoEl) return null
        const v = videoEl
        const canvas = document.createElement('canvas')
        canvas.width = v.videoWidth || 640
        canvas.height = v.videoHeight || 480
        const ctx = canvas.getContext('2d')
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92))
        return blob
    }

    const sendFrameToClass = async ({ videoEl, course_id, session_number }) => {
        if (!course_id) throw new Error('course_id required')
        // ensure camera stream is running; if not, start it so captureFrame can grab pixels
        try {
            if (videoEl && (!videoEl.srcObject || (videoEl.srcObject && videoEl.srcObject.getTracks && videoEl.srcObject.getTracks().length === 0))) {
                await startStream(videoEl)
            }
        } catch (startErr) {
            console.error('Failed to start stream for single capture', startErr)
            // continue, captureFrame will fail and we handle below
        }

        const blob = await captureFrame(videoEl)
        if (!blob) { toast.error('Không thể chụp ảnh'); return null }
        const fd = new FormData(); fd.append('file', blob, 'frame.jpg'); fd.append('course_id', course_id); if (session_number !== undefined && session_number !== null) fd.append('session_number', String(session_number))
        try {
            const res = await api.post('recognize/class', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
            const data = res?.data || {}
            setRecognized(data.matches || [])
            if (data.attendance) setAttendanceSessionList(data.attendance)
            return data
        } catch (e) {
            console.error('sendFrameToClass', e)
            toast.error('Lỗi khi gửi ảnh đến server')
            throw e
        }
    }

    const startLiveScan = async ({ videoEl, course_id, session_number, intervalMs = 5000 }) => {
        if (!videoEl) throw new Error('videoEl required')
        try {
            await startStream(videoEl)
        } catch (e) {
            toast.error('Không thể mở camera')
            return
        }
        setScanning(true)
        if (scanIntervalRef.current) clearInterval(scanIntervalRef.current)
        scanIntervalRef.current = setInterval(() => {
            // fire and forget
            sendFrameToClass({ videoEl, course_id, session_number }).catch(() => { })
        }, intervalMs)
    }

    const stopLiveScan = () => {
        if (scanIntervalRef.current) { clearInterval(scanIntervalRef.current); scanIntervalRef.current = null }
        setScanning(false)
        // keep stream open, caller may explicitly stopStream(videoEl)
    }

    const clearRecognition = () => {
        setRecognized([])
        setAttendanceSessionList([])
        if (scanIntervalRef.current) { clearInterval(scanIntervalRef.current); scanIntervalRef.current = null }
        setScanning(false)
    }

    const markLate = async (userId, course_id, session_number) => {
        if (!course_id) return
        try {
            const fd = new FormData(); fd.append('user_id', userId); fd.append('course_id', course_id); fd.append('session_number', String(session_number))
            await api.post('recognize/late', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
            try { await fetchAttendance(course_id, session_number) } catch (e) { }
            try { const res = await api.get(`attendance/${course_id}/${session_number}`); setAttendanceSessionList(res.data?.attendance || res.data || []) } catch (e) { }
        } catch (e) {
            console.error(e)
            const msg = e?.response?.data?.detail || e?.response?.data?.message || (e?.message) || 'Lỗi khi cập nhật trạng thái'
            toast.error(msg)
            throw e
        }
    }

    const confirmRecognition = async (userId, course_id, session_number, logId = null) => {
        if (!course_id) return
        try {
            const fd = new FormData()
            if (logId) fd.append('log_id', String(logId))
            else { fd.append('user_id', userId); fd.append('course_id', course_id); fd.append('session_number', String(session_number)) }
            await api.post('recognize/confirm', fd, { headers: { 'Content-Type': 'multipart/form-data' } })
            try { await fetchAttendance(course_id, session_number) } catch (e) { }
            try { const res = await api.get(`attendance/${course_id}/${session_number}`); setAttendanceSessionList(res.data?.attendance || res.data || []) } catch (e) { }
            setRecognized((prev) => prev.map(r => r.user_id === userId || (logId && r.log_id === logId) ? { ...r, attendance_status: 'on_time' } : r))
        } catch (e) {
            console.error(e)
            const status = e?.response?.status
            const msg = e?.response?.data?.detail || e?.response?.data?.message || (e?.message) || 'Lỗi khi xác nhận nhận diện'
            if (status === 400 || (msg && String(msg).toLowerCase().includes('recognition log not found'))) {
                try {
                    const fd2 = new FormData(); fd2.append('course_id', course_id); fd2.append('user_id', userId)
                    const createRes = await api.post('manual-recognize', fd2, { headers: { 'Content-Type': 'multipart/form-data' } })
                    const newLogId = createRes?.data?.log_id
                    if (newLogId) {
                        const fd3 = new FormData(); fd3.append('log_id', String(newLogId))
                        await api.post('recognize/confirm', fd3, { headers: { 'Content-Type': 'multipart/form-data' } })
                        try { await fetchAttendance(course_id, session_number) } catch (ee) { }
                        try { const res = await api.get(`attendance/${course_id}/${session_number}`); setAttendanceSessionList(res.data?.attendance || res.data || []) } catch (ee) { }
                        setRecognized((prev) => prev.map(r => r.user_id === userId || (logId && r.log_id === logId) ? { ...r, attendance_status: 'on_time' } : r))
                        toast.success('Đã ghi nhận và xác nhận điểm danh')
                        return
                    }
                } catch (inner) {
                    console.error('Failed to create/confirm manual log', inner)
                }
            }
            toast.error(msg)
            throw e
        }
    }

    // Toggle session: end ongoing session and create next (no notifications)
    const toggleSession = async (course_id) => {
        if (!course_id) return toast.error('Chưa chọn khoá học')
        return toast.promise(
            (async () => {
                const res = await api.post(`courses/${course_id}/sessions/toggle`)
                return res
            })(),
            {
                loading: 'Đang xử lý...',
                success: (res) => res?.data?.action ? `Done: ${res.data.action}` : 'Hoàn tất',
                error: (err) => err?.response?.data?.detail || 'Thao tác thất bại'
            }
        )
    }

    return (
        <AttendanceContext.Provider value={{
            attendanceList,
            loading,
            requestAttendance,
            fetchAttendance,
            clear,
            // recognition API
            startStream,
            stopStream,
            sendFrameToClass,
            startLiveScan,
            stopLiveScan,
            streaming,
            scanning,
            recognized,
            attendanceSessionList,
            clearRecognition,
            markLate,
            confirmRecognition,
            toggleSession,
        }}>
            {children}
        </AttendanceContext.Provider>
    )
}

export default AttendanceContext
