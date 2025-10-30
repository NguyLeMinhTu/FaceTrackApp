/**
 * AttendanceCard.jsx ~ Card component hiển thị một phiên điểm danh cho sinh viên
 * 
 * Chức năng:
 * - Hiển thị thông tin phiên (số hiệu, thời gian bắt đầu/kết thúc)
 * - Hiển thị trạng thái phiên (ongoing/ended) và trạng thái sinh viên (on_time/late/absent)
 * - Nút tải ảnh từ file
 * - Nút mở camera để chụp ảnh
 * - Modal camera: preview, chụp, gửi ảnh
 * - Gửi ảnh lên server /recognize để điểm danh
 * - Hiển thị kết quả nhận diện
 * 
 * Props:
 * - session: Object phiên { session_number, started_at, ended_at, status, my_status }
 * - courseId: ID khóa học
 * - onUploaded: Callback sau khi upload thành công
 * 
 * Được sử dụng: StudentAttendance.jsx
 */
import React, { useRef, useState, useEffect } from 'react'
import api from '../api/axios'
import toast from 'react-hot-toast'
import { Camera, Clock, Check, XCircle } from 'lucide-react'
import { saveImage } from '../utils/imageStorage'

export default function AttendanceCard({ session, courseId, onUploaded = () => { } }) {
  const fileRef = useRef(null)
  const [uploading, setUploading] = useState(false)
  const [currentTime, setCurrentTime] = useState(new Date())

  const handlePick = () => {
    if (fileRef.current) fileRef.current.click()
  }

  // --- Camera capture ---
  const [showCamera, setShowCamera] = useState(false)
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const [stream, setStream] = useState(null)
  const [previewBlob, setPreviewBlob] = useState(null)
  const [capturing, setCapturing] = useState(false)

  const startCamera = async () => {
    try {
      // show modal first so <video> element mounts into DOM
      setShowCamera(true)

      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })
      setStream(s)

      // attach to video element after it's mounted
      setTimeout(async () => {
        try {
          if (videoRef.current) {
            videoRef.current.srcObject = s
            // ensure muted to allow autoplay
            try { videoRef.current.muted = true } catch (e) { }
            try { await videoRef.current.play() } catch (playErr) {
              console.warn('Video play failed', playErr)
              toast.error('Trình duyệt chặn autoplay camera. Vui lòng cho phép camera và thử lại.')
            }
          }
        } catch (inner) {
          console.error('Failed to attach stream to video', inner)
        }
      }, 120)
    } catch (err) {
      console.error('getUserMedia failed', err)
      const msg = err?.message || (err?.name ? String(err.name) : 'Lỗi khi mở camera')
      toast.error('Không thể mở camera: ' + msg)
      // ensure modal closed
      setShowCamera(false)
    }
  }

  const stopCamera = () => {
    try {
      if (stream) {
        stream.getTracks().forEach(t => t.stop())
        setStream(null)
      }
    } catch (e) { }
    setShowCamera(false)
    setPreviewBlob(null)
  }

  const handleCapturePhoto = () => {
    if (!videoRef.current) return
    const v = videoRef.current
    const w = v.videoWidth || 640
    const h = v.videoHeight || 480
    const canvas = canvasRef.current || document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    ctx.drawImage(v, 0, 0, w, h)

    // Add timestamp to image (bottom left corner)
    const timestamp = new Date().toLocaleTimeString('vi-VN')
    ctx.fillStyle = 'rgba(0, 0, 0, 0.6)'
    ctx.fillRect(10, h - 40, 150, 30)
    ctx.fillStyle = 'white'
    ctx.font = 'bold 14px monospace'
    ctx.fillText(timestamp, 15, h - 15)

    setCapturing(true)
    canvas.toBlob((blob) => {
      setPreviewBlob(blob)
      setCapturing(false)
    }, 'image/jpeg', 0.92)
  }

  const handleSendBlob = async (b) => {
    if (!b) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('course_id', String(courseId))
      if (session && session.session_number) fd.append('session_number', String(session.session_number))
      fd.append('file', b, 'capture.jpg')
      const res = await api.post('recognize', fd, { headers: { 'Content-Type': 'multipart/form-data' } })

      // Lưu ảnh vào IndexedDB
      try {
        await saveImage(b, courseId, session?.session_number || 0, `attendance-${Date.now()}.jpg`)
      } catch (storageErr) {
        console.warn('Failed to save image to IndexedDB', storageErr)
        // Không báo lỗi, tiếp tục
      }

      const match = res?.data?.match
      if (match && match.user_id) {
        toast.success('Gửi ảnh thành công. Kết quả: ' + (match.user_id || 'Không xác định'))
      } else {
        toast('Gửi ảnh thành công. Không tìm thấy khuôn mặt phù hợp', { icon: 'ℹ️' })
      }
      onUploaded()
      stopCamera()
    } catch (err) {
      // ✅ Enhanced error handling
      const status = err?.response?.status
      const detail = err?.response?.data?.detail || err?.message || 'Lỗi khi gửi ảnh'

      if (status === 403) {
        // Security: Face doesn't match current user
        toast.error('🚫 ' + detail + '\n(Chỉ có thể dùng gương mặt của chính bạn)', { duration: 4000 })
      } else if (status === 404) {
        // Face not found
        toast.error('Không tìm thấy khuôn mặt. Hãy chụp lại ảnh rõ ràng hơn.')
      } else {
        toast.error(detail)
      }
    } finally {
      setUploading(false)
    }
  }

  useEffect(() => {
    return () => {
      // cleanup camera on unmount
      try { if (stream) stream.getTracks().forEach(t => t.stop()) } catch (e) { }
    }
  }, [stream])

  // Update time every second when camera is active
  useEffect(() => {
    if (showCamera) {
      const interval = setInterval(() => setCurrentTime(new Date()), 1000)
      return () => clearInterval(interval)
    }
  }, [showCamera])

  const handleFile = async (e) => {
    const f = e.target.files && e.target.files[0]
    if (!f) return
    setUploading(true)
    try {
      const fd = new FormData()
      fd.append('course_id', String(courseId))
      if (session && session.session_number) fd.append('session_number', String(session.session_number))
      fd.append('file', f)
      const res = await api.post('recognize', fd, { headers: { 'Content-Type': 'multipart/form-data' } })

      // Lưu ảnh vào IndexedDB
      try {
        await saveImage(f, courseId, session?.session_number || 0, f.name)
      } catch (storageErr) {
        console.warn('Failed to save image to IndexedDB', storageErr)
        // Không báo lỗi, tiếp tục
      }

      const match = res?.data?.match
      if (match && match.user_id) {
        toast.success('Gửi ảnh thành công. Kết quả: ' + (match.user_id || 'Không xác định'))
      } else {
        toast.info('Gửi ảnh thành công. Không tìm thấy khuôn mặt phù hợp', { icon: 'ℹ️' })
      }
      onUploaded()
    } catch (err) {
      // ✅ Enhanced error handling
      const status = err?.response?.status
      const detail = err?.response?.data?.detail || err?.message || 'Lỗi khi gửi ảnh'

      if (status === 403) {
        // Security: Face doesn't match current user
        toast.error('🚫 ' + detail + '\n(Chỉ có thể dùng gương mặt của chính bạn)', { duration: 4000 })
      } else if (status === 404) {
        // Face not found
        toast.error('Không tìm thấy khuôn mặt. Hãy chọn ảnh rõ ràng hơn.')
      } else {
        toast.error(detail)
      }
    } finally {
      setUploading(false)
      // reset input
      try { e.target.value = '' } catch (e) { }
    }
  }

  const sn = session?.session_number || '-'
  const started = session?.started_at || null
  const ended = session?.ended_at || null
  const status = session?.session_status || session?.status || null
  const myStatus = session?.my_status || session?.myStatus || null

  const formatDate = (d) => {
    if (!d) return '-'
    try {
      const dt = new Date(d)
      if (isNaN(dt.getTime())) return String(d)
      // show compact date/time without seconds
      return dt.toLocaleString(undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
    } catch (e) { return String(d) }
  }

  const startedLabel = formatDate(started)
  const endedLabel = ended ? formatDate(ended) : '-'
  const myStatusLabel = (s) => {
    if (!s) return 'Chưa điểm danh'
    if (s === 'on_time' || s === 'on time' || s === 'present') return 'Đã điểm danh'
    if (s === 'late') return 'Điểm danh muộn'
    if (s === 'absent') return 'Vắng'
    return s
  }

  return (
    <article className="bg-white rounded-xl shadow-md p-5 flex flex-col sm:flex-row gap-4 items-start">

      {/* Middle: details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <h3 className="text-xl font-semibold text-slate-800 truncate">Buổi {sn}</h3>
            <div className="text-xs text-gray-500 mt-2">
              <div className="flex items-center gap-2 whitespace-nowrap text-sm text-gray-600"><Clock className="w-4 h-4 text-gray-400" /> <span className="truncate">Bắt đầu: {startedLabel}</span></div>
              <div className="flex items-center gap-2 mt-1 whitespace-nowrap text-sm text-gray-600"><Clock className="w-4 h-4 text-gray-400" /> <span className="truncate">Kết thúc: {endedLabel}</span></div>
            </div>
          </div>

          {/* Right column inside middle for small meta on wide screens */}
          <div className="flex-shrink-0 text-sm text-gray-400">#{sn}</div>
        </div>

        <div className="mt-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 flex-wrap w-full sm:w-auto justify-start sm:justify-start">
            <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${status === 'ongoing' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-700'}`}>
              {status === 'ongoing' ? <Check className="w-4 h-4 text-green-600" /> : <XCircle className="w-4 h-4 text-gray-400" />} {status ? (status === 'ongoing' ? 'Đang mở' : (status === 'ended' ? 'Đã kết thúc' : status)) : 'Chưa có trạng thái'}
            </span>

            {myStatus && (
              <span className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-medium ${myStatus === 'on_time' ? 'bg-green-50 text-green-700' : myStatus === 'late' ? 'bg-yellow-50 text-yellow-700' : myStatus === 'absent' ? 'bg-red-50 text-red-700' : 'bg-gray-50 text-gray-700'}`}>
                <span className="text-sm">{myStatusLabel(myStatus)}</span>
              </span>
            )}
          </div>

          <div className="flex-col flex items-center gap-2 w-full sm:w-auto">
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
            {status === 'ongoing' ? (
              <>
                <button onClick={startCamera} className="w-full sm:w-auto flex items-center gap-2 px-3 py-2 bg-white border rounded-md text-slate-700 min-w-[110px] justify-center">
                  <Camera className="w-4 h-4" /> Mở camera
                </button>
              </>
            ) : (
              <div className="text-md text-gray-400">Không thể điểm danh</div>
            )}
          </div>
        </div>
      </div>

      {/* Camera modal */}
      {showCamera && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 overflow-y-auto">
          <div className="bg-white rounded-t-lg sm:rounded-lg p-4 max-w-2xl w-full sm:m-4 mb-0 sm:mb-auto max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4 sticky top-0 bg-white z-10">
              <h4 className="text-lg font-medium">Chụp ảnh điểm danh - Buổi {sn}</h4>
              <button onClick={stopCamera} className="text-sm text-gray-600 font-semibold">✕</button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-6">
              <div>
                <div className="relative w-full rounded bg-black overflow-hidden">
                  <video ref={videoRef} className="w-full rounded" playsInline muted />
                  {/* Timestamp overlay - bottom left */}
                  <div className="absolute bottom-2 left-2 bg-black/70 text-white text-xs px-2 py-1 rounded font-mono">
                    {currentTime.toLocaleTimeString('vi-VN')}
                  </div>
                </div>
                <canvas ref={canvasRef} className="hidden" />
                <div className="mt-3 flex gap-2 w-full">
                  <button onClick={handleCapturePhoto} disabled={capturing} className="flex-1 px-3 py-2 bg-indigo-600 text-white rounded font-medium text-sm">{capturing ? 'Đang chụp...' : 'Chụp'}</button>
                  <button onClick={() => { setPreviewBlob(null) }} className="flex-1 px-3 py-2 bg-gray-200 rounded font-medium text-sm">Chụp lại</button>
                </div>
              </div>

              <div className="flex flex-col">
                <div className="text-sm text-gray-600 font-medium mb-2">Xem trước</div>
                {previewBlob ? (
                  <img src={URL.createObjectURL(previewBlob)} alt="preview" className="w-full rounded border flex-1 object-cover" />
                ) : (
                  <div className="w-full h-40 sm:flex-1 bg-gray-100 rounded flex items-center justify-center text-sm text-gray-400">Chưa có ảnh</div>
                )}

                <div className="mt-4 flex gap-2 flex-col sm:flex-row w-full">
                  <button onClick={() => handleSendBlob(previewBlob)} disabled={!previewBlob || uploading} className="flex-1 px-4 py-3 bg-green-600 text-white rounded font-medium text-base disabled:opacity-50">{uploading ? '⏳ Đang gửi...' : '✓ Gửi ảnh'}</button>
                  <button onClick={stopCamera} className="flex-1 px-4 py-3 bg-gray-200 rounded font-medium text-base">Hủy</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </article>
  )
}
