/**
 * historyContext.jsx ~ Context quản lí lịch sử điểm danh, tìm kiếm phiên, danh sách sinh viên
 * 
 * Trạng thái:
 * - sessions: Danh sách tất cả phiên điểm danh của khóa học
 * - attendance: Danh sách sinh viên điểm danh cho phiên được chọn
 * - studentsMap: Map user_id -> thông tin sinh viên
 * - loadingSessions: Loading state khi fetch sessions
 * - loadingAttendance: Loading state khi fetch attendance
 * 
 * Các hàm:
 * - fetchSessions() ~ Lấy danh sách phiên điểm danh của khóa học
 * - fetchStudents() ~ Lấy danh sách sinh viên của khóa học
 * - fetchAttendance() ~ Lấy lịch sử điểm danh của phiên cụ thể
 * - clear() ~ Xóa tất cả dữ liệu lịch sử
 */
import React, { createContext, useContext, useState } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'

const HistoryContext = createContext(null)
export const useHistory = () => useContext(HistoryContext)

export const HistoryProvider = ({ children }) => {
    const [sessions, setSessions] = useState([])
    const [studentsMap, setStudentsMap] = useState({}) // user_id -> user object
    const [attendance, setAttendance] = useState([])
    const [loadingSessions, setLoadingSessions] = useState(false)
    const [loadingAttendance, setLoadingAttendance] = useState(false)

    const fetchSessions = async (course_id) => {
        if (!course_id) return []
        setLoadingSessions(true)
        try {
            const res = await api.get(`attendance/${course_id}`)
            const data = res?.data || {}
            let list = data.sessions || []

            // Only show sessions that actually exist (have id)
            list = list.filter((s) => s.id !== null)

            // Sort by session_number descending (newest first)
            list.sort((a, b) => Number(b.session_number) - Number(a.session_number))

            setSessions(list)
            return list
        } catch (e) {
            toast.error('Không thể tải danh sách buổi điểm danh')
            return []
        } finally {
            setLoadingSessions(false)
        }
    }

    const fetchStudents = async (course_id) => {
        if (!course_id) return {}
        try {
            const res = await api.get(`courses/${course_id}/students`)
            const arr = res?.data || []
            const map = {}
            for (const u of arr) {
                // user schema may have user_id and name/display fields
                map[u.user_id] = u
            }
            setStudentsMap(map)
            return map
        } catch (e) {
            toast.error('Không thể tải danh sách sinh viên của khoá học')
            return {}
        }
    }

    const fetchAttendance = async (course_id, session_number) => {
        if (!course_id || session_number === undefined || session_number === null) return []
        setLoadingAttendance(true)
        try {
            const res = await api.get(`attendance/${course_id}/${session_number}`)
            const data = res?.data || {}
            const list = Array.isArray(data) ? data : (data.attendance || [])

            // attach student info when available
            const out = list.map((it) => {
                const user = it.user_id ? studentsMap[it.user_id] : null
                return {
                    ...it,
                    name: user?.name || user?.full_name || user?.display_name || null,
                }
            })
            setAttendance(out)
            return out
        } catch (e) {
            toast.error('Không thể tải lịch sử điểm danh')
            return []
        } finally {
            setLoadingAttendance(false)
        }
    }

    const clear = () => {
        setSessions([])
        setAttendance([])
        setStudentsMap({})
    }

    return (
        <HistoryContext.Provider value={{ sessions, attendance, studentsMap, loadingSessions, loadingAttendance, fetchSessions, fetchStudents, fetchAttendance, clear }}>
            {children}
        </HistoryContext.Provider>
    )
}

export default HistoryContext
