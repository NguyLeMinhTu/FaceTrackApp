/**
 * ModalAddUser.jsx ~ Modal thêm/sửa người dùng (sinh viên)
 * 
 * Chức năng:
 * - Form tạo người dùng mới (user_id, tên, email, mật khẩu)
 * - Form sửa thông tin người dùng (tên, email)
 * - Dropdown chọn khóa học để đăng ký sinh viên
 * - Hiển thị trạng thái đăng ký của từng khóa (checked = đã đăng ký)
 * - Nút đăng ký/hủy đăng ký sinh viên vào từng khóa
 * - Gọi createUser hoặc updateUser từ UserContext
 * 
 * Props:
 * - open: Trạng thái mở/đóng modal
 * - onClose: Callback đóng modal
 * - initial: User object để sửa (null = tạo mới)
 * - defaultClassId: Khóa học mặc định khi tạo
 * - onSaved: Callback sau khi save thành công
 * 
 * Được sử dụng: Management.jsx
 */
import React, { useEffect, useState } from 'react'
import { X, Plus } from 'lucide-react'
import { useUsers } from '../context/userContext'
import { useCourses } from '../context/courseContext'

const empty = { user_id: '', name: '', email: '', password: '' }

const ModalAddUser = ({ open, onClose, initial, defaultClassId = null, onSaved = null }) => {
    const { createUser, updateUser, enrollUser, fetchStudentsForCourse } = useUsers()
    const { courses } = useCourses()
    const [form, setForm] = useState(empty)
    const [isEditing, setIsEditing] = useState(false)
    const [enrolledSet, setEnrolledSet] = useState(new Set())
    const [checking, setChecking] = useState(false)
    const [enrollingIds, setEnrollingIds] = useState(new Set())
    const [selectedCourseForNew, setSelectedCourseForNew] = useState(defaultClassId || '')
    const [submitting, setSubmitting] = useState(false)

    useEffect(() => {
        if (initial) {
            setForm({ ...initial, password: '' })
            setIsEditing(true)
            // when editing, check which courses the user is enrolled in
            if (courses && courses.length > 0) {
                setChecking(true)
                    ; (async () => {
                        const s = new Set()
                        for (const c of courses) {
                            try {
                                const students = await fetchStudentsForCourse(c.course_id)
                                if (students.find((u) => u.user_id === initial.user_id)) {
                                    s.add(c.course_id)
                                }
                            } catch (e) {
                                // ignore per-course errors
                            }
                        }
                        setEnrolledSet(s)
                        setChecking(false)
                    })()
            }
        } else {
            setForm((s) => ({ ...empty, class_id: defaultClassId || '' }))
            setSelectedCourseForNew(defaultClassId || '')
            setIsEditing(false)
        }
    }, [initial, open])

    const handleChange = (e) => {
        const { name, value } = e.target
        setForm((s) => ({ ...s, [name]: value }))
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!form.user_id || !form.name || !form.email) return
        if (submitting) return
        setSubmitting(true)
        if (isEditing) {
            const payload = { name: form.name, email: form.email }
            await updateUser(form.user_id, payload)
            if (onSaved) {
                try { onSaved(form.user_id, null) } catch (e) { /* ignore */ }
            }
        } else {
            // Send only allowed fields to create endpoint to avoid accidental class_id injection
            const createPayload = { user_id: form.user_id, name: form.name, email: form.email, password: form.password, is_teacher: false }
            const res = await createUser(createPayload)
            // try enrolling the newly created user into defaultClassId if provided
            let enrolledCourseId = null
            try {
                const courseToEnroll = selectedCourseForNew || defaultClassId
                if (courseToEnroll) {
                    const userId = form.user_id
                    try {
                        await enrollUser(courseToEnroll, userId, { silent: true })
                        enrolledCourseId = courseToEnroll
                    } catch (err) {
                        // handle enroll errors locally: don't show global toast (server error responses will be handled here)
                        console.debug('Enroll failed (silent):', err?.response?.data || err?.message || err)
                        enrolledCourseId = null
                    }
                }
            } catch (e) {
                // enrollment errors already shown by toast in context
            }

            if (onSaved) {
                try { onSaved(form.user_id, enrolledCourseId) } catch (e) { /* ignore */ }
            }
        }
        setSubmitting(false)
        onClose()
    }

    const handleEnrollCourse = async (course_id) => {
        if (!form.user_id) return
        setEnrollingIds((s) => new Set([...s, course_id]))
        try {
            await enrollUser(course_id, form.user_id)
            setEnrolledSet((s) => new Set(s).add(course_id))
        } catch (e) {
            // toast handled in context
        } finally {
            setEnrollingIds((s) => {
                const n = new Set(s)
                n.delete(course_id)
                return n
            })
        }
    }

    if (!open) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
            <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">{isEditing ? 'Sửa người dùng' : 'Thêm người dùng'}</h3>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 text-gray-600"><X size={18} /></button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                    {!isEditing && (
                        <div>
                            <label className="block text-sm text-gray-600">User ID</label>
                            <input name="user_id" value={form.user_id} onChange={handleChange} required className="mt-1 w-full rounded-lg border-gray-200 p-2" />
                        </div>
                    )}

                    <div>
                        <label className="block text-sm text-gray-600">Tên</label>
                        <input name="name" value={form.name} onChange={handleChange} required className="mt-1 w-full rounded-lg border-gray-200 p-2" />
                    </div>

                    <div>
                        <label className="block text-sm text-gray-600">Email</label>
                        <input name="email" type="email" value={form.email} onChange={handleChange} required className="mt-1 w-full rounded-lg border-gray-200 p-2" />
                    </div>

                    {!isEditing && (
                        <div>
                            <label className="block text-sm text-gray-600">Mật khẩu</label>
                            <input name="password" type="password" value={form.password} onChange={handleChange} required className="mt-1 w-full rounded-lg border-gray-200 p-2" />
                        </div>
                    )}

                    {!isEditing && (
                        <div>
                            <label className="block text-sm text-gray-600">Ghi danh vào khoá (tuỳ chọn)</label>
                            <select name="class_id" value={selectedCourseForNew} onChange={(e) => setSelectedCourseForNew(e.target.value)} className="mt-1 w-full rounded-lg border-gray-200 p-2 text-sm">
                                <option value="">-- Không ghi danh --</option>
                                {courses.map(c => <option key={c.course_id} value={c.course_id}>{c.name}</option>)}
                            </select>
                        </div>
                    )}

                    <div className="flex justify-end gap-3 mt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border">Huỷ</button>
                        <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white">
                            <Plus size={14} /> {isEditing ? 'Lưu' : 'Thêm'}
                        </button>
                    </div>
                </form>

                {isEditing && (
                    <div className="mt-6">
                        <h4 className="text-sm font-medium mb-2">Các khoá học</h4>
                        {checking ? (
                            <div className="text-sm text-gray-500">Đang kiểm tra...</div>
                        ) : (
                            <div className="space-y-2">
                                {courses.map((c) => (
                                    <div key={c.course_id} className="flex items-center justify-between p-2 rounded-md border">
                                        <div>
                                            <div className="font-medium">{c.name}</div>
                                            <div className="text-xs text-gray-500">{c.course_id}</div>
                                        </div>
                                        <div>
                                            {enrolledSet.has(c.course_id) ? (
                                                <div className="text-xs text-green-600">Đã ghi danh</div>
                                            ) : (
                                                <button disabled={enrollingIds.has(c.course_id)} onClick={() => handleEnrollCourse(c.course_id)} className="px-3 py-1 rounded-md bg-indigo-600 text-white text-sm">
                                                    {enrollingIds.has(c.course_id) ? 'Đang...' : 'Ghi danh'}
                                                </button>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    )
}

export default ModalAddUser
