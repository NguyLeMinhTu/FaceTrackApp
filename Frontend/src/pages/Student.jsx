/**
 * Student.jsx ~ Trang hồ sơ sinh viên, đăng ký khuôn mặt qua camera/file upload
 * 
 * Chức năng:
 * - Hiển thị thông tin hồ sơ sinh viên (ID, tên, email, khóa học)
 * - Hiển thị trạng thái đăng ký khuôn mặt (có/không)
 * - Tải ảnh khuôn mặt từ file
 * - Chụp ảnh khuôn mặt từ camera webcam
 * - Preview ảnh trước khi đăng ký
 * - Gửi ảnh lên server đăng ký khuôn mặt
 * - Đăng xuất
 * - Hiển thị thông báo khoá học đã đăng ký
 */
import React, { useRef, useEffect } from 'react'
import { useStudent } from '../context/StudentContext'
import { useCourses } from '../context/courseContext'
import { Camera, Upload, Trash2, LogOut } from 'lucide-react'

const Student = () => {
    const {
        profile,
        loading,
        registerFace,
        uploading,
        // file/webcam from context
        file,
        preview,
        onFileChange,
        removeFile,
        openCamera,
        attachStream,
        closeCamera,
        capturePhoto,
        showCamera,
        setShowCamera
    } = useStudent()

    const { courses = [] } = useCourses()

    const fileInputRef = useRef(null)
    const videoRef = useRef(null)

    const handleRegister = async () => {
        if (!file) return alert('Vui lòng chọn ảnh')
        await registerFace(file)
    }

    useEffect(() => {
        // attach stream to video when modal opens
        if (showCamera && videoRef.current) {
            attachStream(videoRef.current)
        }
        // cleanup video src when modal closes
        if (!showCamera && videoRef.current) {
            try { videoRef.current.srcObject = null } catch (e) { }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [showCamera])

    const handleLogout = () => {
        try {
            localStorage.removeItem('token')
            sessionStorage.clear()
        } catch (e) {
            // ignore
        }
        window.location.href = '/login'
    }

    return (
        <div className="p-2 sm:p-3 md:p-6 pb-24 sm:pb-6 max-w-4xl mx-auto">

            {/* Header Section */}
            <div className="mb-4 sm:mb-6">
                <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-gray-900 mb-1">Hồ sơ sinh viên</h1>
                <p className="text-xs sm:text-sm text-gray-600">Quản lý thông tin cá nhân và đăng ký khuôn mặt</p>
            </div>

            <section className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                {loading ? (
                    <div className="p-4 sm:p-6 md:p-8 animate-pulse space-y-4">
                        <div className="h-32 w-32 rounded-lg bg-gray-200 mx-auto sm:mx-0" />
                        <div className="h-4 bg-gray-200 rounded w-3/4" />
                        <div className="h-4 bg-gray-200 rounded w-1/2" />
                    </div>
                ) : (
                    <div className="p-3 sm:p-4 md:p-6">
                        <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                            {/* Avatar & File Input */}
                            <div className="flex flex-col items-center sm:items-start flex-shrink-0">
                                <div
                                    className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-xl overflow-hidden border-2 border-indigo-200 shadow-md cursor-pointer hover:shadow-lg transition-all hover:border-indigo-400"
                                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                                    title="Chọn hoặc chụp ảnh"
                                >
                                    {preview ? (
                                        <img src={preview} alt="preview" className="w-full h-full object-cover" />
                                    ) : profile?.has_face && profile?.last_face_image ? (
                                        <img src={profile.last_face_image} alt="registered face" className="w-full h-full object-cover" />
                                    ) : profile?.avatar_url ? (
                                        <img src={profile.avatar_url} alt="avatar" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full bg-gray-100 flex items-center justify-center text-gray-400 text-xs text-center px-2">Chưa có ảnh</div>
                                    )}

                                    <div className="absolute inset-0 bg-black/0 hover:bg-black/30 transition-colors flex items-center justify-center">
                                        <Camera size={20} className="text-white opacity-0 hover:opacity-100 transition-opacity" />
                                    </div>
                                </div>
                                <div className="mt-2 text-xs text-gray-500 text-center sm:text-left">Nhấn để thay đổi</div>
                                <input ref={fileInputRef} type="file" accept="image/*" onChange={onFileChange} className="hidden" />
                            </div>

                            {/* Info Block */}
                            <div className="flex-1 min-w-0">
                                <div className="grid grid-cols-1 gap-4">
                                    {/* Name */}
                                    <div>
                                        <div className="text-xs sm:text-sm text-gray-600 font-medium">Họ và tên</div>
                                        <div className="text-lg sm:text-xl font-bold text-gray-900">{profile?.name || profile?.full_name || '-'}</div>
                                    </div>

                                    {/* User ID & Email */}
                                    <div className="grid grid-cols-2 gap-2 sm:gap-4">
                                        <div>
                                            <div className="text-xs text-gray-600 font-medium">Mã sinh viên</div>
                                            <div className="text-sm sm:text-base font-semibold text-indigo-700">{profile?.user_id || '-'}</div>
                                        </div>
                                        <div>
                                            <div className="text-xs text-gray-600 font-medium">Email</div>
                                            <div className="text-xs sm:text-sm font-semibold text-gray-900 truncate">{profile?.email || '-'}</div>
                                        </div>
                                    </div>

                                    {/* Class & Face Status Cards */}
                                    <div className="grid grid-cols-2 gap-2 sm:gap-3 pt-2">
                                        <div className="bg-blue-50 rounded-lg p-2 sm:p-3 border border-blue-200">
                                            <div className="text-xs text-blue-600 font-semibold">Lớp / Khoa</div>
                                            <div className="text-sm sm:text-base font-bold text-blue-900 truncate">
                                                {(() => {
                                                    const cid = profile?.class_id
                                                    if (cid) {
                                                        const courseObj = courses.find(c => String(c.course_id || c.id) === String(cid))
                                                        return courseObj?.name || cid
                                                    }
                                                    return profile?.department || '-'
                                                })()}
                                            </div>
                                        </div>

                                        <div className={`rounded-lg p-2 sm:p-3 border ${profile?.has_face ? 'bg-green-50 border-green-200' : 'bg-yellow-50 border-yellow-200'}`}>
                                            <div className={`text-xs font-semibold ${profile?.has_face ? 'text-green-600' : 'text-yellow-600'}`}>Khuôn mặt</div>
                                            <div className={`text-sm sm:text-base font-bold ${profile?.has_face ? 'text-green-900' : 'text-yellow-900'}`}>
                                                {profile?.has_face ? '✓ Đã đăng ký' : '✗ Chưa đăng ký'}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="mt-6 pt-4 border-t border-gray-200">
                            <div className="flex flex-col sm:flex-row items-stretch gap-2 sm:gap-3">
                                <button
                                    onClick={openCamera}
                                    className="flex-1 px-4 py-2.5 sm:py-3 rounded-lg bg-blue-600 text-white font-semibold text-sm sm:text-base hover:bg-blue-700 transition flex items-center justify-center gap-2"
                                >
                                    <Camera size={16} className="sm:w-5 sm:h-5" />
                                    <span className="hidden sm:inline">Mở webcam</span>
                                    <span className="sm:hidden">Webcam</span>
                                </button>

                                <button
                                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                                    className="flex-1 px-4 py-2.5 sm:py-3 rounded-lg bg-indigo-600 text-white font-semibold text-sm sm:text-base hover:bg-indigo-700 transition flex items-center justify-center gap-2"
                                >
                                    <Upload size={16} className="sm:w-5 sm:h-5" />
                                    <span className="hidden sm:inline">Chọn ảnh</span>
                                    <span className="sm:hidden">Tải</span>
                                </button>

                                <button
                                    onClick={handleRegister}
                                    disabled={!file || uploading}
                                    className="flex-1 px-4 py-2.5 sm:py-3 rounded-lg bg-green-600 text-white font-semibold text-sm sm:text-base hover:bg-green-700 disabled:bg-gray-400 transition"
                                >
                                    {uploading ? '⏳ Đang tải...' : '✓ Xác nhận'}
                                </button>

                                {file && (
                                    <button
                                        onClick={removeFile}
                                        className="flex-1 sm:flex-initial px-4 py-2.5 sm:py-3 rounded-lg bg-red-50 text-red-600 font-semibold text-sm sm:text-base hover:bg-red-100 transition flex items-center justify-center gap-2"
                                    >
                                        <Trash2 size={16} className="sm:w-5 sm:h-5" />
                                        <span className="hidden sm:inline">Xoá</span>
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </section>

            {/* Camera modal */}
            {showCamera && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-2 sm:p-4">
                    <div className="bg-white rounded-xl w-full max-w-5xl max-h-[90vh] overflow-y-auto shadow-2xl">
                        <div className="flex items-center justify-between p-3 sm:p-4 md:p-6 border-b border-gray-200 sticky top-0 bg-white">
                            <h3 className="text-base sm:text-lg md:text-xl font-bold text-gray-900">Chụp ảnh từ webcam</h3>
                            <button onClick={closeCamera} className="text-gray-500 hover:text-gray-700 text-xl">✕</button>
                        </div>

                        <div className="p-3 sm:p-4 md:p-6 flex flex-col md:flex-row items-stretch md:items-center gap-3 md:gap-6">
                            {/* Video Section */}
                            <div className="flex-1 w-full bg-black rounded-lg overflow-hidden relative flex items-center justify-center" style={{ minHeight: '300px', maxHeight: '500px' }}>
                                <video ref={videoRef} className="w-full h-full object-cover" playsInline autoPlay muted />
                                {/* Alignment frame overlay */}
                                <div aria-hidden style={{
                                    position: 'absolute',
                                    left: '50%',
                                    top: '50%',
                                    transform: 'translate(-50%, -50%)',
                                    width: '72%',
                                    height: '78%',
                                    border: '3px solid rgba(16,185,129,0.95)',
                                    borderRadius: 12,
                                    boxSizing: 'border-box',
                                    pointerEvents: 'none',
                                    zIndex: 20,
                                    boxShadow: '0 0 0 2px rgba(16,185,129,0.04) inset'
                                }} />
                            </div>

                            {/* Preview & Controls Section */}
                            <div className="w-full md:w-64 flex flex-col gap-3">
                                {preview ? (
                                    <div className="rounded-lg overflow-hidden shadow-md border-2 border-green-200">
                                        <img src={preview} alt="preview-thumb" className="w-full h-48 object-cover" />
                                    </div>
                                ) : (
                                    <div className="h-48 bg-gray-100 rounded-lg flex items-center justify-center text-xs text-gray-400 border-2 border-dashed border-gray-300">Chưa chụp</div>
                                )}

                                <div className="flex flex-col gap-2">
                                    <button
                                        onClick={() => capturePhoto(videoRef.current)}
                                        className="flex-1 px-4 py-2.5 rounded-lg bg-blue-600 text-white font-semibold text-sm hover:bg-blue-700 transition"
                                    >
                                        📷 Chụp
                                    </button>
                                    <button
                                        onClick={closeCamera}
                                        className="flex-1 px-4 py-2.5 rounded-lg bg-gray-200 text-gray-700 font-semibold text-sm hover:bg-gray-300 transition"
                                    >
                                        Huỷ
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Student
