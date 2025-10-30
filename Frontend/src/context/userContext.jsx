/**
 * userContext.jsx ~ Context quản lí danh sách người dùng (users), CRUD users, enrollment
 * 
 * Trạng thái:
 * - users: Danh sách tất cả người dùng (sinh viên)
 * - loading: Loading state khi fetch
 * 
 * Các hàm:
 * - fetchUsers() ~ Lấy danh sách người dùng từ /users (chỉ giáo viên)
 * - createUser() ~ Tạo người dùng mới
 * - updateUser() ~ Cập nhật thông tin người dùng
 * - deleteUser() ~ Xóa người dùng
 * - enrollUser() ~ Đăng ký sinh viên vào khóa học
 * - fetchStudentsForCourse() ~ Lấy danh sách sinh viên của khóa học
 * - toggleUserActive() ~ Bật/Tắt trạng thái kích hoạt người dùng
 */
import React, { createContext, useContext, useEffect, useState } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'

const UserContext = createContext(null)
export const useUsers = () => useContext(UserContext)

export const UserProvider = ({ children }) => {
    const [users, setUsers] = useState([])
    const [loading, setLoading] = useState(false)

    const fetchUsers = async () => {
        setLoading(true)
        try {
            const res = await api.get('users')
            setUsers(res.data || [])
        } catch (e) {
            toast.error('Không thể tải danh sách người dùng')
        } finally {
            setLoading(false)
        }
    }

    const createUser = async (payload) => {
        return toast.promise(
            api.post('users', payload),
            {
                loading: 'Đang tạo người dùng...',
                success: () => {
                    fetchUsers()
                    return 'Tạo user thành công'
                },
                error: (err) => err?.response?.data?.detail || 'Tạo user thất bại',
            }
        )
    }

    const updateUser = async (user_id, payload, options = { silent: false }) => {
        // If silent is true, perform the request without showing the built-in toast so callers
        // can display a custom toast and avoid duplicates.
        if (options && options.silent) {
            try {
                const res = await api.put(`users/${user_id}`, payload)
                fetchUsers()
                return res
            } catch (err) {
                // rethrow so callers can handle/show errors
                throw err
            }
        }

        return toast.promise(
            api.put(`users/${user_id}`, payload),
            {
                loading: 'Đang cập nhật...',
                success: () => {
                    fetchUsers()
                    return 'Cập nhật thành công'
                },
                error: (err) => err?.response?.data?.detail || 'Cập nhật thất bại',
            }
        )
    }

    const deleteUser = async (user_id) => {
        return toast.promise(
            api.delete(`users/${user_id}`),
            {
                loading: 'Đang xoá...',
                success: () => {
                    fetchUsers()
                    return 'Xoá thành công'
                },
                error: (err) => err?.response?.data?.detail || 'Xoá thất bại',
            }
        )
    }

    const enrollUser = async (course_id, user_id, options = { silent: false }) => {
        if (options.silent) {
            // perform enroll without toast; throw on error for caller to handle
            try {
                const res = await api.post(`courses/${course_id}/enroll`, { user_id })
                setUsers((prev) => prev.map((u) => (u.user_id === user_id ? { ...u, class_id: course_id } : u)))
                return res
            } catch (err) {
                throw err
            }
        }

        return toast.promise(
            api.post(`courses/${course_id}/enroll`, { user_id }),
            {
                loading: 'Đang ghi danh...',
                success: (res) => {
                    // backend writes to enrollments table but may not update users.class_id.
                    // Optimistically update local users list so the UI reflects the enrollment immediately.
                    setUsers((prev) => prev.map((u) => (u.user_id === user_id ? { ...u, class_id: course_id } : u)))
                    return res?.data?.message || 'Ghi danh thành công'
                },
                error: (err) => err?.response?.data?.detail || 'Ghi danh thất bại',
            }
        )
    }

    const fetchStudentsForCourse = async (course_id) => {
        if (!course_id) return []
        try {
            const res = await api.get(`courses/${course_id}/students`)
            return res.data || []
        } catch (e) {
            toast.error('Không thể tải danh sách sinh viên của khoá')
            return []
        }
    }

    const toggleUserActive = async (user_id, currentStatus) => {
        const newVal = !currentStatus
        try {
            await updateUser(user_id, { is_active: newVal }, { silent: true })
            const displayName = users.find(u => u.user_id === user_id)?.name || user_id
            if (newVal) {
                toast.success(`Đã kích hoạt ${displayName}`)
            } else {
                toast.success(`Đã khóa ${displayName}`)
            }
            return true
        } catch (e) {
            toast.error('Cập nhật trạng thái thất bại')
            return false
        }
    }

    useEffect(() => {
        // Only fetch the full users list when the current token belongs to a teacher.
        // This avoids students calling the teacher-only `/users` endpoint which returns 403.
        try {
            const token = localStorage.getItem('token')
            if (!token) return
            const base64Url = token.split('.')[1]
            if (!base64Url) return
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
            const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
            }).join(''))
            const payload = JSON.parse(jsonPayload)
            if (payload && payload.is_teacher) {
                fetchUsers()
            }
        } catch (e) {
            // if parsing fails, do not attempt to fetch users to avoid 403
        }
    }, [])

    useEffect(() => {
        const onAuth = () => {
            try {
                const token = localStorage.getItem('token')
                if (!token) return
                const base64Url = token.split('.')[1]
                if (!base64Url) return
                const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
                const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
                    return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
                }).join(''))
                const payload = JSON.parse(jsonPayload)
                if (payload && payload.is_teacher) fetchUsers()
            } catch (e) { }
        }
        window.addEventListener('authChanged', onAuth)
        return () => window.removeEventListener('authChanged', onAuth)
    }, [])

    return (
        <UserContext.Provider value={{ users, loading, fetchUsers, createUser, updateUser, deleteUser, enrollUser, fetchStudentsForCourse, toggleUserActive }}>
            {children}
        </UserContext.Provider>
    )
}

export default UserContext
