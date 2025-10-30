/**
 * courseContext.jsx ~ Context quản lí danh sách khóa học, CRUD courses, xuất báo cáo
 * 
 * Trạng thái:
 * - courses: Danh sách tất cả khóa học
 * - loading: Loading state khi fetch
 * 
 * Các hàm:
 * - fetchCourses() ~ Lấy danh sách khóa học từ /courses
 * - createCourse() ~ Tạo khóa học mới
 * - updateCourse() ~ Cập nhật thông tin khóa học
 * - deleteCourse() ~ Xóa khóa học
 * - exportAttendance() ~ Xuất báo cáo điểm danh dạng Excel
 * - downloadReport() ~ Tải báo cáo khóa học dạng Excel
 * - regenerateReport() ~ Ghi lại báo cáo phiên hiện tại
 * - uploadReportTemplate() ~ Tải lên template báo cáo tùy chỉnh
 * - fetchReportTemplate() ~ Kiểm tra xem có template báo cáo không
 */
import React, { createContext, useContext, useEffect, useState } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'

const CourseContext = createContext(null)

export const useCourses = () => useContext(CourseContext)

export const CourseProvider = ({ children }) => {
    const [courses, setCourses] = useState([])
    const [loading, setLoading] = useState(false)

    const fetchCourses = async () => {
        setLoading(true)
        try {
            const res = await api.get('courses')
            setCourses(res.data || [])
        } catch (e) {
            toast.error('Không thể tải danh sách khoá học')
        } finally {
            setLoading(false)
        }
    }

    const createCourse = async (payload) => {
        return toast.promise(
            api.post('courses', payload),
            {
                loading: 'Đang tạo khoá học...',
                success: (res) => {
                    fetchCourses()
                    return 'Tạo thành công'
                },
                error: (err) => err?.response?.data?.detail || 'Tạo thất bại',
            }
        )
    }

    const updateCourse = async (course_id, payload) => {
        return toast.promise(
            api.put(`courses/${course_id}`, payload),
            {
                loading: 'Đang cập nhật...',
                success: () => {
                    fetchCourses()
                    return 'Cập nhật thành công'
                },
                error: (err) => err?.response?.data?.detail || 'Cập nhật thất bại',
            }
        )
    }

    const deleteCourse = async (course_id) => {
        return toast.promise(
            api.delete(`courses/${course_id}`),
            {
                loading: 'Đang xoá...',
                success: () => {
                    fetchCourses()
                    return 'Xoá thành công'
                },
                error: (err) => err?.response?.data?.detail || 'Xoá thất bại',
            }
        )
    }

    const exportAttendance = async (course_id) => {
        const toastId = toast.loading('Đang tạo file điểm danh...')
        try {
            const resp = await api.get(`courses/${course_id}/export-attendance`, { responseType: 'blob' })
            const blob = new Blob([resp.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `${course_id}_attendance_report.xlsx`
            document.body.appendChild(a)
            a.click()
            a.remove()
            window.URL.revokeObjectURL(url)
            toast.success('Tải xuống hoàn tất', { id: toastId })
            return true
        } catch (e) {
            toast.error('Không thể tạo báo cáo điểm danh', { id: toastId })
            return false
        }
    }

    const downloadReport = async (course_id) => {
        const toastId = toast.loading('Đang tải báo cáo...')
        try {
            const resp = await api.get(`courses/${course_id}/export-report`, { responseType: 'blob' })
            const blob = new Blob([resp.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
            const url = window.URL.createObjectURL(blob)
            const a = document.createElement('a')
            a.href = url
            a.download = `${course_id}_report.xlsx`
            document.body.appendChild(a)
            a.click()
            a.remove()
            window.URL.revokeObjectURL(url)
            toast.success('Tải xuống hoàn tất', { id: toastId })
            return true
        } catch (e) {
            toast.error('Không thể tải báo cáo', { id: toastId })
            return false
        }
    }

    const regenerateReport = async (course_id, sessionNumber) => {
        if (!sessionNumber || sessionNumber <= 0) {
            toast.error('Không có buổi hiện tại để ghi lại báo cáo')
            return false
        }
        const toastId = toast.loading('Đang ghi lại báo cáo...')
        try {
            await api.post(`courses/${course_id}/sessions/${sessionNumber}/save-report`)
            toast.success('Ghi báo cáo thành công', { id: toastId })
            return true
        } catch (e) {
            toast.error('Không thể ghi lại báo cáo', { id: toastId })
            return false
        }
    }

    const uploadReportTemplate = async (course_id, file) => {
        const toastId = toast.loading('Đang tải file mẫu...')
        try {
            const fd = new FormData()
            fd.append('file', file, file.name)
            await api.post(`courses/${course_id}/upload-report-template`, fd, { headers: { 'Content-Type': 'multipart/form-data' } })
            toast.success('Upload thành công', { id: toastId })
            return true
        } catch (err) {
            console.error(err)
            toast.error('Upload thất bại', { id: toastId })
            return false
        }
    }

    const fetchReportTemplate = async (course_id) => {
        try {
            const resp = await api.get(`courses/${course_id}/report-template`)
            return resp?.data?.exists || false
        } catch (e) {
            return false
        }
    }

    useEffect(() => {
        fetchCourses()
    }, [])

    return (
        <CourseContext.Provider value={{ courses, loading, fetchCourses, createCourse, updateCourse, deleteCourse, exportAttendance, downloadReport, regenerateReport, uploadReportTemplate, fetchReportTemplate }}>
            {children}
        </CourseContext.Provider>
    )
}

export default CourseContext
