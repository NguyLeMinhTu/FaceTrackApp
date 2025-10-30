/**
 * StudentAttendance.jsx ~ Trang xem danh sách phiên điểm danh và trao bài tập cho sinh viên
 * 
 * Chức năng:
 * - Lấy danh sách phiên điểm danh của khóa học sinh viên
 * - Hiển thị trạng thái điểm danh cho mỗi phiên (on_time/late/absent/not_started)
 * - Cho phép sinh viên tải ảnh/camera để điểm danh
 * - Hiển thị kết quả nhận diện
 * - Sắp xếp phiên theo số hiệu (mới nhất trước)
 * - Auto-select khóa học của sinh viên
 */
import React, { useEffect, useState } from 'react'
import { useStudent } from '../context/StudentContext'
import api from '../api/axios'
import { useCourses } from '../context/courseContext'
import AttendanceCard from '../components/AttendanceCard'
import { Clock, RefreshCw } from 'lucide-react'

const StudentAttendance = () => {
    const { profile } = useStudent()
    const { courses = [] } = useCourses()
    const [sessions, setSessions] = useState([])
    const [loading, setLoading] = useState(false)
    const [selectedCourse, setSelectedCourse] = useState(null)

    useEffect(() => {
        // determine course automatically from profile.class_id if present, otherwise pick first course
        const cid = profile?.class_id
        const matched = cid ? courses.find(c => String(c.course_id || c.id) === String(cid)) : null
        setSelectedCourse(matched?.course_id || (courses[0] && (courses[0].course_id || courses[0].id)) || null)
    }, [courses, profile])

    const fetchSessions = async (course_id) => {
        if (!course_id) return
        setLoading(true)
        try {
            const res = await api.get(`me/attendance/${course_id}`)
            let incoming = res.data.sessions || []

            // Only show sessions that actually exist (have id)
            incoming = incoming.filter((s) => s.id !== null)

            // Get current session from courses
            const courseObj = courses.find((c) => String(c.course_id || c.id) === String(course_id))
            const currentSession = courseObj?.current_session || 0

            // Only show sessions up to current session (current and past sessions)
            incoming = incoming.filter((s) => Number(s.session_number) <= currentSession)

            // Sort by session_number descending (newest first)
            const sorted = incoming.sort((a, b) => Number(b.session_number || 0) - Number(a.session_number || 0))
            setSessions(sorted)
        } catch (e) {
            console.error(e)
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => {
        if (selectedCourse) fetchSessions(selectedCourse)
    }, [selectedCourse])

    return (
        <div className="p-2 sm:p-3 md:p-6 pb-24 sm:pb-6 max-w-7xl mx-auto">

            {/* Header Section */}
            <div className="mb-4 sm:mb-6">
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 sm:gap-3 mb-3 sm:mb-4">
                    <div>
                        <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-1">Buổi điểm danh</h1>
                        <p className="text-xs sm:text-sm text-gray-600">Xem danh sách buổi học và nộp bài tập</p>
                    </div>
                    <div className="flex items-center gap-1 sm:gap-2 bg-blue-50 px-2 sm:px-3 py-1.5 rounded-lg border border-blue-200">
                        <Clock size={14} className="sm:w-4 sm:h-4 text-blue-600" />
                        <span className="text-xs sm:text-sm font-semibold text-blue-900">{sessions?.length || 0}</span>
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                <div className="p-3 sm:p-4 md:p-6 border-b border-gray-200">
                    <h2 className="text-base sm:text-lg md:text-xl font-semibold text-gray-900">Danh sách buổi</h2>
                </div>

                <div className="p-3 sm:p-4 md:p-6">
                    {loading ? (
                        <div className="py-12 text-center text-gray-500 text-sm">
                            <div className="inline-block">
                                <div className="w-8 h-8 border-4 border-gray-300 border-t-blue-600 rounded-full animate-spin mx-auto mb-3"></div>
                                Đang tải...
                            </div>
                        </div>
                    ) : sessions.length === 0 ? (
                        <div className="py-12 text-center text-gray-500">
                            <Clock size={32} className="mx-auto mb-3 text-gray-300 opacity-50" />
                            <p className="text-sm">Chưa có buổi điểm danh nào.</p>
                            <p className="text-xs text-gray-400 mt-1">Hãy yêu cầu giảng viên tạo buổi hoặc nhấn "Làm mới" để kiểm tra lại.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
                            {sessions.map(s => (
                                <AttendanceCard
                                    key={s.session_number}
                                    session={s}
                                    courseId={selectedCourse}
                                    onUploaded={() => fetchSessions(selectedCourse)}
                                />
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    )
}

export default StudentAttendance
