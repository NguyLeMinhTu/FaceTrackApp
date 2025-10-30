/**
 * StudentContext.jsx ~ Context quản lí thông tin sinh viên, đăng ký khuôn mặt, webcam/file upload
 * 
 * Trạng thái:
 * - profile: Thông tin hồ sơ sinh viên hiện tại
 * - loading: Loading state khi fetch profile
 * - uploading: Loading state khi tải lên ảnh
 * - file: File ảnh đã chọn
 * - preview: URL preview ảnh
 * - showCamera: Trạng thái mở camera modal
 * 
 * Các hàm:
 * - fetchProfile() ~ Lấy thông tin sinh viên hiện tại
 * - registerFace() ~ Đăng ký khuôn mặt từ ảnh file
 * - onFileChange() ~ Xử lý khi chọn file ảnh
 * - removeFile() ~ Xóa file ảnh đã chọn
 * - openCamera() ~ Mở camera
 * - attachStream() ~ Gắn stream camera vào video element
 * - closeCamera() ~ Đóng camera
 * - capturePhoto() ~ Chụp ảnh từ camera
 */
import React, { createContext, useContext, useEffect, useRef, useState } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'

const StudentContext = createContext(null)
export const useStudent = () => useContext(StudentContext)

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

export const StudentProvider = ({ children }) => {
    const [profile, setProfile] = useState(null)
    const [loading, setLoading] = useState(false)
    const [uploading, setUploading] = useState(false)
    const [file, setFile] = useState(null)
    const [preview, setPreview] = useState(null)
    const [showCamera, setShowCamera] = useState(false)

    const streamRef = useRef(null)
    const canvasRef = useRef(null)

    const getCurrentUserId = () => {
        try {
            const token = localStorage.getItem('token')
            if (!token) return null
            const payload = parseJwt(token)
            return payload?.user_id || payload?.sub || null
        } catch (e) {
            return null
        }
    }

    const fetchProfile = async () => {
        const userId = getCurrentUserId()
        if (!userId) return
        setLoading(true)
        try {
            const res = await api.get(`users/${userId}`)
            const p = res.data || null
            setProfile(p)
            // also fetch face info
            try {
                const fi = await api.get(`users/${userId}/face-info`)
                setProfile(prev => ({ ...(prev || {}), has_face: fi.data?.has_face, face_count: fi.data?.count, last_face_image: fi.data?.last_image_url }))
            } catch (e) {
                // ignore
            }
        } catch (e) {
            toast.error('Không thể tải thông tin sinh viên')
        } finally {
            setLoading(false)
        }
    }

    const registerFace = async (file) => {
        const userId = getCurrentUserId()
        if (!userId) {
            toast.error('Không tìm thấy user. Vui lòng đăng nhập lại.')
            return
        }
        if (!file) {
            toast.error('Vui lòng chọn ảnh để đăng ký')
            return
        }

        const fd = new FormData()
        fd.append('file', file)

        setUploading(true)
        try {
            const res = await toast.promise(
                api.post(`users/${userId}/register-face`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }),
                {
                    loading: 'Đang tải ảnh lên...',
                    success: (r) => {
                        // refresh profile after success
                        fetchProfile()
                        return r?.data?.message || 'Đăng ký khuôn mặt thành công'
                    },
                    error: (err) => err?.response?.data?.detail || 'Đăng ký khuôn mặt thất bại'
                }
            )
            return res
        } catch (e) {
            // toast handled by toast.promise
            return null
        } finally {
            setUploading(false)
        }
    }

    // file / webcam helpers
    const onFileChange = (e) => {
        const f = e?.target?.files && e.target.files[0]
        setFile(f || null)
        if (f) setPreview(URL.createObjectURL(f))
        else setPreview(null)
    }

    const removeFile = () => {
        setFile(null)
        if (preview) URL.revokeObjectURL(preview)
        setPreview(null)
    }

    const openCamera = async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
            streamRef.current = stream
            setShowCamera(true)
            return stream
        } catch (err) {
            console.error('Camera error', err)
            throw err
        }
    }

    const attachStream = async (videoEl) => {
        if (!videoEl) return
        if (!streamRef.current) return
        try {
            videoEl.srcObject = streamRef.current
            videoEl.muted = true
            const p = videoEl.play()
            if (p && p.catch) p.catch(() => { })
        } catch (err) {
            console.error('attachStream', err)
        }
    }

    const closeCamera = () => {
        setShowCamera(false)
        if (streamRef.current) {
            streamRef.current.getTracks().forEach(t => t.stop())
            streamRef.current = null
        }
    }

    const capturePhoto = async (videoEl) => {
        if (!videoEl) return null
        const v = videoEl
        const canvas = canvasRef.current || document.createElement('canvas')
        canvas.width = v.videoWidth || 640
        canvas.height = v.videoHeight || 480
        const ctx = canvas.getContext('2d')
        ctx.drawImage(v, 0, 0, canvas.width, canvas.height)
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.92))
        if (!blob) return null
        const capturedFile = new File([blob], `webcam_${Date.now()}.jpg`, { type: 'image/jpeg' })

        if (preview) URL.revokeObjectURL(preview)
        const objectUrl = URL.createObjectURL(capturedFile)
        setFile(capturedFile)
        setPreview(objectUrl)

        closeCamera()
        return capturedFile
    }

    useEffect(() => {
        fetchProfile()
    }, [])

    useEffect(() => {
        const onAuth = () => {
            fetchProfile()
        }
        window.addEventListener('authChanged', onAuth)
        return () => window.removeEventListener('authChanged', onAuth)
    }, [])

    return (
        <StudentContext.Provider value={{
            profile,
            loading,
            fetchProfile,
            registerFace,
            uploading,
            // file/webcam
            file,
            preview,
            setFile,
            onFileChange,
            removeFile,
            openCamera,
            attachStream,
            closeCamera,
            capturePhoto,
            showCamera,
            setShowCamera
        }}>
            {children}
        </StudentContext.Provider>
    )
}

export default StudentContext
