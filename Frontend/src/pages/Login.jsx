/**
 * Login.jsx ~ Trang đăng nhập, hỗ trợ cả giáo viên (username/password) và sinh viên (user_id + chọn khóa)
 * 
 * Chức năng:
 * - Form đăng nhập sinh viên (mặc định): nhập user_id, tự động dùng user_id làm password, chọn khóa học
 * - Form đăng nhập giáo viên (bổ sung): nhập user_id và password
 * - Gửi request POST /api/v1/login
 * - Lưu JWT token vào localStorage
 * - Điều hướng theo vai trò (teacher -> /, student -> /student)
 * - Kiểm tra token sẵn có khi load trang
 */
import React, { useState } from 'react'
import api from '../api/axios'
import { useNavigate } from 'react-router-dom'
import { useEffect } from 'react'
import toast from 'react-hot-toast'
import { useCourses } from '../context/courseContext'
import { ScanFace } from 'lucide-react'

function parseJwt(token) {
    try {
        const base64Url = token.split('.')[1]
        const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
        const jsonPayload = decodeURIComponent(atob(base64).split('').map(function (c) {
            return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)
        }).join(''))

        return JSON.parse(jsonPayload)
    } catch (e) {
        return null
    }
}

const Login = () => {
    const [userId, setUserId] = useState('')
    const [password, setPassword] = useState('')
    // default to student mode
    const [isTeacher, setIsTeacher] = useState(false)
    const { courses } = useCourses()
    const [selectedCourse, setSelectedCourse] = useState('')
    const [showTeacherForm, setShowTeacherForm] = useState(false)
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState(null)
    const navigate = useNavigate()

    useEffect(() => {
        try {
            const t = localStorage.getItem('token')
            if (t) {
                const payload = parseJwt(t)
                const isT = Boolean(payload && payload.is_teacher)
                if (isT) navigate('/')
                else navigate('/student')
            }
        } catch (e) { }
    }, [])

    async function onSubmit(e) {
        e.preventDefault()
        setLoading(true)
        setError(null)
        try {
            // For student flow (default), use student id as password and require a course selection
            let payload
            if (!showTeacherForm) {
                if (!selectedCourse) {
                    toast.error('Vui lòng chọn khoá trước khi đăng nhập');
                    setLoading(false)
                    return
                }
                payload = { user_id: userId, password: userId, is_teacher: false }
            } else {
                payload = { user_id: userId, password, is_teacher: isTeacher }
            }
            console.debug('Login payload', payload)
            const res = await api.post('login', payload)
            console.log(res)
            const token = res?.data?.access_token
            if (token) {
                localStorage.setItem('token', token)
                // notify other parts of the app that auth changed (so contexts can refresh)
                try { window.dispatchEvent(new Event('authChanged')) } catch (e) { }
                // redirect based on selected role (server also enforces role)
                if (payload.is_teacher) navigate('/')
                else navigate('/student')
                toast.success('Đăng nhập thành công')
            } else {
                toast.error('Không nhận được token từ server')
            }
        } catch (err) {
            console.error('Login error', err?.response || err)
            toast.error(err?.response?.data?.detail || 'Đăng nhập thất bại')
        } finally {
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-slate-50 to-sky-50 py-6">
            <div className="w-full max-w-md mx-4 px-2">
                <div className="bg-white rounded-3xl overflow-hidden shadow-2xl p-6">
                    <div className="flex flex-col items-center mb-4">
                        <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-lg bg-gradient-to-br from-indigo-600 to-indigo-700 flex items-center justify-center mb-3 shadow-lg">
                            <ScanFace size={32} className="sm:w-10 sm:h-10 text-white" />
                        </div>
                        <h2 className="text-lg sm:text-2xl font-bold text-gray-900">DeepFaceApp</h2>
                        <p className="text-xs sm:text-sm text-gray-500 mt-1">Hệ thống điểm danh bằng nhận diện khuôn mặt</p>
                    </div>

                    {error && <div className="mb-3 text-sm sm:text-base text-red-600">{error}</div>}

                    <form onSubmit={onSubmit} className="space-y-4" autoComplete='off'>
                        {!showTeacherForm ? (
                            <>
                                <div>
                                    <label className="block text-xs sm:text-sm font-medium text-slate-600 mb-1">Khoá học</label>
                                    <select value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-300 text-sm sm:text-base">
                                        <option value="">-- Chọn khoá --</option>
                                        {courses.map(c => <option key={c.course_id || c.id} value={c.course_id || c.id}>{c.name || c.title || `Khoá ${c.course_id || c.id}`}</option>)}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-xs sm:text-sm font-medium text-slate-600 mb-1">Mã sinh viên</label>
                                    <input value={userId} autoComplete='username' onChange={(e) => setUserId(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300 text-sm sm:text-base" placeholder="Mã sinh viên" />
                                    <div className="text-xs sm:text-sm text-slate-400 mt-1">Sử dụng mã sinh viên làm mật khẩu.</div>
                                </div>

                                <div className="flex items-center justify-between">
                                    <button type="button" onClick={() => { setShowTeacherForm(true); setIsTeacher(true) }} className="text-sm text-indigo-600 hover:underline">Cho giảng viên</button>
                                    <div className="text-sm text-slate-500">Cho sinh viên</div>
                                </div>
                            </>
                        ) : (
                            <>
                                <div>
                                    <label className="block text-xs sm:text-sm font-medium text-slate-600 mb-1">ID Người Dùng</label>
                                    <input value={userId} autoComplete='username' onChange={(e) => setUserId(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300 text-sm sm:text-base" placeholder="ID" />
                                </div>

                                <div>
                                    <label className="block text-xs sm:text-sm font-medium text-slate-600 mb-1">Mật khẩu</label>
                                    <input type="password" value={password} autoComplete='current-password' onChange={(e) => setPassword(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300 text-sm sm:text-base" placeholder="Mật khẩu của bạn" />
                                </div>

                                <div className="flex items-center justify-between">
                                    <div className="text-sm text-slate-500">Giảng viên</div>
                                    <button type="button" className="text-sm text-gray-500" onClick={() => setShowTeacherForm(false)}>Dành cho sinh viên</button>
                                </div>
                            </>
                        )}

                        <div>
                            <button disabled={loading} type="submit" className="w-full inline-flex items-center justify-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium py-3 sm:py-4 rounded-lg shadow text-sm sm:text-base">
                                {loading ? 'Đang xác nhận...' : 'Xác nhận'}
                            </button>
                        </div>
                    </form>
                </div>
                {/* spacer to avoid fixed bottom nav overlapping content on mobile */}
                <div className="h-20 sm:hidden" aria-hidden />
            </div>
        </div>
    )
}

export default Login
