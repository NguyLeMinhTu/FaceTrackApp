/**
 * Notifications.jsx ~ Trang thông báo cho sinh viên (hiện tại disabled, chuyển hướng về home)
 * 
 * Chức năng (disabled):
 * - Lấy danh sách thông báo từ server
 * - Hiển thị thông báo sắp xếp theo ngày
 * - Đánh dấu thông báo đã đọc
 * - Xóa thông báo
 * - Lưu trạng thái đã đọc vào localStorage
 * 
 * Ghi chú: Hiện tại tất cả request tới trang này sẽ redirect về home page
 */
import React, { useEffect, useState, useMemo } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'
import { useCourses } from '../context/courseContext'
import { Bell, Check, Trash2, AlertCircle } from 'lucide-react'
import { Navigate } from 'react-router-dom'

const Notifications = () => {
    // role guard: only students should access this page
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

    // Notifications UI has been removed. Redirect all users to home.
    return <Navigate to="/" replace />

    const { courses } = useCourses()
    const [notifications, setNotifications] = useState([])
    const [loading, setLoading] = useState(false)
    const [selectedCourse, setSelectedCourse] = useState('')
    const [modalNotif, setModalNotif] = useState(null)
    const [showRaw, setShowRaw] = useState(false)

    const fetchNotifications = async () => {
        setLoading(true)
        try {
            const res = await api.get('notifications')
            const data = res?.data?.notifications ?? res?.data ?? []
            // merge with locally stored read ids so 'Đã đọc' state survives refresh
            const local = localStorage.getItem('readNotifications')
            let localSet = new Set()
            try { const arr = JSON.parse(local || '[]'); if (Array.isArray(arr)) arr.forEach((id) => localSet.add(String(id))) } catch (e) { localSet = new Set() }
            const items = Array.isArray(data) ? data : []
            const merged = items.map((n) => {
                const id = n.id || n.notification_id
                const already = localSet.has(String(id))
                return { ...n, read: Boolean(n.read) || already }
            })
            setNotifications(merged)
        } catch (e) {
            toast.error('Không thể tải thông báo')
        } finally {
            setLoading(false)
        }
    }

    useEffect(() => { fetchNotifications() }, [])

    const markRead = async (id) => {
        // mark as read locally first so UI reflects immediately and survives refresh
        try {
            const sid = String(id)
            setNotifications((prev) => prev.map((n) => {
                const nid = n.id || n.notification_id
                if (String(nid) === sid) return { ...n, read: true }
                return n
            }))
            // persist in localStorage
            try {
                const raw = localStorage.getItem('readNotifications') || '[]'
                const arr = JSON.parse(raw)
                if (Array.isArray(arr)) {
                    if (!arr.map(String).includes(sid)) arr.push(sid)
                    localStorage.setItem('readNotifications', JSON.stringify(arr))
                } else {
                    localStorage.setItem('readNotifications', JSON.stringify([sid]))
                }
            } catch (e) {
                localStorage.setItem('readNotifications', JSON.stringify([sid]))
            }
            // attempt to notify server (best-effort)
            try { await api.patch(`notifications/${id}/read`) } catch (e) { console.warn('Server markRead failed', e) }
            toast.success('Đã đánh dấu là đã đọc')
        } catch (e) {
            toast.error('Không thể đánh dấu đã đọc')
        }
    }

    const remove = async (id) => {
        if (!confirm('Bạn có chắc muốn xoá thông báo này?')) return
        try {
            await api.delete(`notifications/${id}`)
            setNotifications((prev) => prev.filter((n) => !(n.id === id || n.notification_id === id)))
            // also remove from local read list if present
            try {
                const raw = localStorage.getItem('readNotifications') || '[]'
                const arr = JSON.parse(raw)
                if (Array.isArray(arr)) {
                    const sid = String(id)
                    const filtered = arr.filter((x) => String(x) !== sid)
                    localStorage.setItem('readNotifications', JSON.stringify(filtered))
                }
            } catch (e) { }
        } catch (e) {
            toast.error('Xoá thông báo thất bại')
        }
    }

    const filtered = selectedCourse ? notifications.filter((n) => String(n.course_id) === String(selectedCourse) || String(n.class_id) === String(selectedCourse)) : notifications

    const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications])

    const grouped = useMemo(() => {
        // group by courseName -> session and sort sessions so newest (largest numeric) comes first
        const g = {}
        filtered.forEach((n) => {
            const courseKey = (courses.find((c) => String(c.course_id || c.id) === String(n.course_id || n.class_id)) || {}).name || n.course_name || 'Khác'
            const sessionKey = n.session_number ?? n.session ?? '—'
            if (!g[courseKey]) g[courseKey] = {}
            if (!g[courseKey][sessionKey]) g[courseKey][sessionKey] = []
            g[courseKey][sessionKey].push(n)
        })

        // helper to detect numeric keys
        const isNumeric = (k) => {
            if (k === null || k === undefined) return false
            if (String(k) === '—') return false
            const n = Number(k)
            return !Number.isNaN(n)
        }

        // produce a new object where session keys are inserted in desired sorted order
        const sortedGroup = {}
        Object.keys(g).forEach((courseKey) => {
            const sessionsObj = g[courseKey]
            const keys = Object.keys(sessionsObj)
            keys.sort((a, b) => {
                const aNum = Number(a)
                const bNum = Number(b)
                const aIsNum = isNumeric(a)
                const bIsNum = isNumeric(b)
                if (aIsNum && bIsNum) return bNum - aNum // numeric desc
                if (aIsNum && !bIsNum) return -1 // numeric first
                if (!aIsNum && bIsNum) return 1
                // fallback: string descending
                if (a < b) return 1
                if (a > b) return -1
                return 0
            })
            sortedGroup[courseKey] = {}
            keys.forEach((k) => { sortedGroup[courseKey][k] = sessionsObj[k] })
        })

        return sortedGroup
    }, [filtered, courses])

    // derive the set of course ids that the current student actually has notifications for
    const availableCourseIds = useMemo(() => {
        const s = new Set()
        notifications.forEach((n) => {
            if (n.course_id) s.add(String(n.course_id))
            if (n.class_id) s.add(String(n.class_id))
        })
        return s
    }, [notifications])

    const courseOptions = useMemo(() => {
        // include only courses that the student has notifications for
        return courses.filter((c) => availableCourseIds.has(String(c.course_id || c.id)))
    }, [courses, availableCourseIds])

    return (
        <div className="p-8 max-w-7xl mx-auto">
            <header className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                    <div className="p-2 bg-gradient-to-br from-orange-500 to-amber-600 rounded-md text-white shadow"><Bell size={18} /></div>
                    <div>
                        <h1 className="text-2xl font-semibold">Thông báo</h1>
                        <p className="text-sm text-gray-500">Danh sách thông báo dành cho sinh viên theo khoá học.</p>
                    </div>
                </div>
                <div className="text-sm text-gray-600">Tổng: <span className="font-medium">{notifications.length}</span> · <span className="ml-3 text-xs inline-flex items-center px-2 py-1 rounded bg-red-50 text-red-700">Chưa đọc: {unreadCount}</span></div>
            </header>

            <section className="bg-white rounded-2xl p-3 shadow-md">
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <label className="text-sm text-gray-500">Khoá:</label>
                        <select className="text-sm border rounded px-3 py-2" value={selectedCourse} onChange={(e) => setSelectedCourse(e.target.value)}>
                            <option value="">-- Tất cả khoá --</option>
                            {courseOptions.map((c) => (
                                <option key={c.course_id || c.id} value={c.course_id || c.id}>{c.name || c.title}</option>
                            ))}
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        <button onClick={fetchNotifications} className="text-sm bg-white border px-3 py-2 rounded hover:shadow">Làm mới</button>
                        <button onClick={() => setShowRaw((s) => !s)} className="text-sm bg-white border px-3 py-2 rounded hover:shadow">Raw</button>
                    </div>
                </div>

                {showRaw && (
                    <div className="mb-4 p-3 bg-gray-50 rounded text-xs max-h-48 overflow-auto">
                        <pre>{JSON.stringify(notifications, null, 2)}</pre>
                    </div>
                )}

                <div>
                    {loading ? (
                        <div className="py-8 text-center text-gray-500">Đang tải...</div>
                    ) : Object.keys(grouped).length === 0 ? (
                        <div className="py-8 text-center text-gray-400">Không có thông báo</div>
                    ) : (
                        Object.entries(grouped).map(([courseName, sessions]) => (
                            <div key={courseName} className="mb-6">
                                <div className="text-sm text-indigo-600 font-medium mb-2">{courseName}</div>
                                {Object.entries(sessions).map(([sessionKey, items]) => (
                                    <div key={sessionKey} className="mb-2 bg-white border rounded-md p-2">
                                        <div className="text-xs text-gray-500 mb-1">Buổi: <span className="font-medium text-gray-700">{sessionKey}</span></div>
                                        <ul className="space-y-2">
                                            {items.map((n) => {
                                                const id = n.id || n.notification_id
                                                const time = n.created_at ? new Date(n.created_at).toLocaleString() : (n.timestamp ? new Date(n.timestamp).toLocaleString() : '-')
                                                return (
                                                    <li key={id} className={`px-2 py-1.5 rounded flex items-start justify-between text-sm ${n.read ? '' : 'bg-slate-50'}`}>
                                                        <div>
                                                            <div className="font-medium text-gray-800 cursor-pointer text-sm" onClick={async () => {
                                                                setModalNotif(n)
                                                                if (!n.read) await markRead(id)
                                                            }}>{n.title || n.message || n.text || 'Thông báo'}</div>
                                                            {n.subtitle && <div className="text-[11px] text-gray-500 mt-1">{n.subtitle}</div>}
                                                            <div className="text-[11px] text-gray-400 mt-1">{time}</div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {!n.read && <button onClick={() => markRead(id)} className="text-[11px] text-green-700 bg-green-50 px-2 py-0.5 rounded">Đã đọc</button>}
                                                            <button onClick={() => remove(id)} className="text-[11px] text-red-600 bg-red-50 px-2 py-0.5 rounded">Xoá</button>
                                                        </div>
                                                    </li>
                                                )
                                            })}
                                        </ul>
                                    </div>
                                ))}
                            </div>
                        ))
                    )}
                </div>
            </section>

            {/* modal detail */}
            {modalNotif && (
                <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setModalNotif(null)}>
                    <div className="bg-white rounded-lg shadow-lg max-w-2xl w-full p-6" onClick={(e) => e.stopPropagation()}>
                        <div className="flex justify-between items-start">
                            <div>
                                <h3 className="text-lg font-semibold">{modalNotif.title || modalNotif.message || 'Thông báo'}</h3>
                                <div className="text-xs text-gray-500 mt-1">{modalNotif.subtitle || ''}</div>
                            </div>
                            <div className="text-xs text-gray-400">{modalNotif.created_at ? new Date(modalNotif.created_at).toLocaleString() : ''}</div>
                        </div>
                        <div className="mt-4 text-sm text-gray-700">{modalNotif.body || modalNotif.text || modalNotif.message || ''}</div>
                        <div className="mt-6 text-right">
                            <button onClick={() => setModalNotif(null)} className="px-4 py-2 rounded bg-gray-100">Đóng</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Notifications
