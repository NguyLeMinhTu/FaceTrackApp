/**
 * ModalAddCourse.jsx ~ Modal thêm/sửa khóa học
 * 
 * Chức năng:
 * - Form tạo khóa học mới (course_id, tên, ngày bắt đầu, ngày kết thúc, số buổi)
 * - Form sửa thông tin khóa học
 * - Validation: current_session không được > num_sessions
 * - Gọi createCourse hoặc updateCourse từ CourseContext
 * 
 * Props:
 * - open: Trạng thái mở/đóng modal
 * - onClose: Callback đóng modal
 * - initial: Course object để sửa (null = tạo mới)
 * 
 * Được sử dụng: Course.jsx
 */
import React, { useEffect, useState } from 'react'
import { X, Plus } from 'lucide-react'
import { useCourses } from '../context/courseContext'

const empty = { course_id: '', name: '', start_date: '', end_date: '', num_sessions: '', current_session: '' }

const ModalAddCourse = ({ open, onClose, initial }) => {
    const { createCourse, updateCourse } = useCourses()
    const [form, setForm] = useState(empty)
    const [isEditing, setIsEditing] = useState(false)
    const [error, setError] = useState('')

    useEffect(() => {
        if (initial) {
            setForm({
                course_id: initial.course_id || '',
                name: initial.name || '',
                start_date: initial.start_date || '',
                end_date: initial.end_date || '',
                num_sessions: initial.num_sessions != null ? String(initial.num_sessions) : '',
                current_session: initial.current_session != null ? String(initial.current_session) : ''
            })
            setIsEditing(true)
        } else {
            setForm(empty)
            setIsEditing(false)
            setError('')
        }
    }, [initial, open])

    const handleChange = (e) => {
        const { name, value } = e.target
        setForm((s) => ({ ...s, [name]: value }))
        if (error) setError('')
    }

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!form.course_id || !form.name) return

        const parsedNum = form.num_sessions !== '' ? parseInt(form.num_sessions, 10) : undefined
        const parsedCurrent = form.current_session !== '' ? parseInt(form.current_session, 10) : undefined

        // validation: if num_sessions > 0 enforce current_session <= num_sessions
        if (parsedNum !== undefined && parsedNum > 0 && parsedCurrent !== undefined) {
            if (parsedCurrent > parsedNum) {
                setError('Buổi hiện tại không thể lớn hơn số buổi')
                return
            }
        }

        if (isEditing) {
            await updateCourse(form.course_id, {
                name: form.name,
                start_date: form.start_date || null,
                end_date: form.end_date || null,
                ...(parsedNum !== undefined ? { num_sessions: parsedNum } : {}),
                ...(parsedCurrent !== undefined ? { current_session: parsedCurrent } : {}),
            })
        } else {
            await createCourse({
                course_id: form.course_id,
                name: form.name,
                start_date: form.start_date || null,
                end_date: form.end_date || null,
                num_sessions: parsedNum != null ? parsedNum : 0,
            })
        }

        onClose()
    }

    if (!open) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
            <div className="absolute inset-0 bg-black/40" onClick={onClose}></div>
            <div className="relative z-10 w-full max-w-md bg-white rounded-2xl shadow-2xl p-6">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">{isEditing ? 'Sửa khoá học' : 'Thêm khoá học'}</h3>
                    <button onClick={onClose} className="p-2 rounded-full hover:bg-gray-100 text-gray-600"><X size={18} /></button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                    <div>
                        <label className="block text-sm text-gray-600">Mã khoá học</label>
                        <input name="course_id" value={form.course_id} onChange={handleChange} required readOnly={isEditing} className="mt-1 w-full rounded-lg border-gray-200 p-2 bg-white disabled:opacity-80" />
                        {isEditing && <div className="text-xs text-gray-400 mt-1">Mã khoá học không thể thay đổi</div>}
                    </div>
                    <div>
                        <label className="block text-sm text-gray-600">Tên khoá học</label>
                        <input name="name" value={form.name} onChange={handleChange} required className="mt-1 w-full rounded-lg border-gray-200 p-2" />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-sm text-gray-600">Bắt đầu</label>
                            <input type="date" name="start_date" value={form.start_date} onChange={handleChange} className="mt-1 w-full rounded-lg border-gray-200 p-2" />
                        </div>
                        <div>
                            <label className="block text-sm text-gray-600">Kết thúc</label>
                            <input type="date" name="end_date" value={form.end_date} onChange={handleChange} className="mt-1 w-full rounded-lg border-gray-200 p-2" />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm text-gray-600">Số buổi (num_sessions)</label>
                        <input type="number" min={0} name="num_sessions" value={form.num_sessions} onChange={handleChange} className="mt-1 w-full rounded-lg border-gray-200 p-2" placeholder="0 = không giới hạn" />
                    </div>
                    <div>
                        <label className="block text-sm text-gray-600">Buổi hiện tại (current_session)</label>
                        <input type="number" min={0} name="current_session" value={form.current_session} onChange={handleChange} className="mt-1 w-full rounded-lg border-gray-200 p-2" placeholder="0 = chưa bắt đầu" />
                        <div className="text-xs text-gray-400 mt-1">Chỉ dùng khi chỉnh sửa để chỉnh buổi hiện tại</div>
                        {error && <div className="text-sm text-red-600 mt-1">{error}</div>}
                    </div>

                    <div className="flex justify-end gap-3 mt-4">
                        <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg border">Huỷ</button>
                        <button type="submit" className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white">
                            <Plus size={14} /> {isEditing ? 'Lưu' : 'Thêm'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    )
}

export default ModalAddCourse
