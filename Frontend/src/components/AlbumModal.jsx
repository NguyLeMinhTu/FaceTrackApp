/**
 * AlbumModal.jsx ~ Modal hiển thị danh sách ảnh điểm danh sinh viên
 * 
 * Chức năng:
 * - Hiển thị tất cả ảnh đã lưu từ IndexedDB
 * - Lọc ảnh theo khóa học (tùy chọn)
 * - Lọc ảnh theo buổi (tùy chọn)
 * - Xem ảnh chi tiết
 * - Xóa ảnh
 * - Hiển thị metadata (thời gian, tên, kích thước)
 * 
 * Props:
 * - isOpen: Boolean - modal có mở hay không
 * - onClose: Function - callback khi đóng modal
 * - courseId: String (tùy chọn) - lọc ảnh theo khóa học
 * - sessionNumber: Number (tùy chọn) - lọc ảnh theo buổi
 */
import React, { useState, useEffect } from 'react'
import { getImages, deleteImage, getBlobUrl, releaseBlobUrl, getStorageSize } from '../utils/imageStorage'
import { X, Trash2, ZoomIn, Calendar, HardDrive } from 'lucide-react'
import toast from 'react-hot-toast'
import api from '../api/axios'

export default function AlbumModal({ isOpen, onClose, courseId = null, sessionNumber = null }) {
    const [images, setImages] = useState([])
    const [loading, setLoading] = useState(false)
    const [selectedImage, setSelectedImage] = useState(null)
    const [storageSize, setStorageSize] = useState('0')

    // Load images when modal opens
    useEffect(() => {
        if (isOpen) {
            loadImages()
        }
    }, [isOpen, courseId, sessionNumber])

    const loadImages = async () => {
        setLoading(true)
        try {
            let filtered = []
            let size = '0'

            // Thử lấy từ backend trước (cho buổi cũ)
            if (courseId && sessionNumber !== null && sessionNumber !== undefined) {
                try {
                    const response = await api.get(`attendance/${courseId}/session/${sessionNumber}/photos`)

                    if (response.data?.photos) {
                        const photos = response.data.photos
                        if (Array.isArray(photos) && photos.length > 0) {
                            // Chuyển đổi từ backend format sang indexedDB format
                            filtered = photos.map(photo => ({
                                id: photo.id || photo.photo_id,
                                imageName: photo.photo_name || photo.filename || 'attendance.jpg',
                                timestamp: photo.uploaded_at || photo.timestamp || new Date().toISOString(),
                                size: photo.file_size || photo.size || 0,
                                courseId: courseId,
                                sessionNumber: sessionNumber,
                                blob: null,  // Remote ảnh không có blob
                                url: photo.photo_url || photo.url || null,
                                isRemote: true  // Mark as remote ảnh
                            }))
                            // Tính tổng kích thước
                            const totalBytes = filtered.reduce((sum, p) => sum + (p.size || 0), 0)
                            size = (totalBytes / (1024 * 1024)).toFixed(2)
                            console.log(`✅ Loaded ${filtered.length} photos from backend for session ${sessionNumber}`)
                        }
                    }
                } catch (err) {
                    console.warn(`⚠️ Failed to load photos from backend (${err.response?.status || 'unknown'}), falling back to IndexedDB:`, err.message)
                }
            }

            // Nếu không có ảnh từ backend, lấy từ IndexedDB
            if (filtered.length === 0) {
                filtered = await getImages(courseId, sessionNumber)
                const sizeStr = await getStorageSize()
                size = sizeStr
                if (filtered.length > 0) {
                    console.log(`✅ Loaded ${filtered.length} photos from IndexedDB`)
                }
            }

            setImages(filtered)
            setStorageSize(size)
        } catch (err) {
            console.error('Failed to load images', err)
            toast.error('Không thể tải danh sách ảnh')
        } finally {
            setLoading(false)
        }
    }

    const handleDelete = async (imageId) => {
        if (!window.confirm('Bạn có chắc muốn xóa ảnh này?')) return

        try {
            await deleteImage(imageId)
            setImages(images.filter(img => img.id !== imageId))
            setSelectedImage(null)
            toast.success('Đã xóa ảnh')

            // Reload storage size
            const size = await getStorageSize()
            setStorageSize(size)
        } catch (err) {
            console.error('Failed to delete image', err)
            toast.error('Không thể xóa ảnh')
        }
    }

    const handleSelectImage = (image) => {
        setSelectedImage(image)
    }

    const formatDate = (dateStr) => {
        try {
            const date = new Date(dateStr)
            return date.toLocaleString('vi-VN', {
                year: 'numeric',
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            })
        } catch (e) {
            return dateStr
        }
    }

    const formatSize = (bytes) => {
        if (bytes < 1024) return bytes + ' B'
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB'
        return (bytes / (1024 * 1024)).toFixed(1) + ' MB'
    }

    if (!isOpen) return null

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="bg-white rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col">
                {/* Header */}
                <div className="flex items-center justify-between p-4 sm:p-6 border-b border-gray-200 flex-shrink-0">
                    <div>
                        <h2 className="text-lg sm:text-2xl font-bold text-gray-900">Album điểm danh</h2>
                        <p className="text-xs sm:text-sm text-gray-600 mt-1">
                            Buổi {sessionNumber || '-'} • {images.length} ảnh • {storageSize} MB
                        </p>
                    </div>
                    <button
                        onClick={onClose}
                        className="p-1 hover:bg-gray-100 rounded-lg transition text-gray-500 hover:text-gray-700"
                    >
                        <X size={24} />
                    </button>
                </div>

                {/* Content */}
                <div className="flex-1 overflow-hidden flex flex-col sm:flex-row gap-4 p-4 sm:p-6">
                    {/* Left: Thumbnail list */}
                    <div className="w-full sm:w-48 border rounded-lg overflow-y-auto bg-gray-50">
                        {loading ? (
                            <div className="p-4 text-center text-gray-500 text-sm">
                                <div className="inline-block">
                                    <div className="w-6 h-6 border-2 border-gray-300 border-t-blue-600 rounded-full animate-spin"></div>
                                </div>
                            </div>
                        ) : images.length === 0 ? (
                            <div className="p-4 text-center text-gray-400 text-sm">Chưa có ảnh nào</div>
                        ) : (
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 p-2">
                                {images.map((img) => (
                                    <button
                                        key={img.id}
                                        onClick={() => handleSelectImage(img)}
                                        className={`relative w-full aspect-square rounded-lg overflow-hidden border-2 transition ${selectedImage?.id === img.id
                                            ? 'border-blue-500 shadow-md'
                                            : 'border-gray-200 hover:border-gray-300'
                                            }`}
                                    >
                                        <img
                                            src={img.isRemote && img.url ? img.url : getBlobUrl(img.blob)}
                                            alt={`Thumbnail ${img.id}`}
                                            className="w-full h-full object-cover"
                                        />
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Right: Image preview and details */}
                    <div className="flex-1 flex flex-col">
                        {selectedImage ? (
                            <>
                                {/* Preview */}
                                <div className="flex-1 flex items-center justify-center bg-gray-100 rounded-lg mb-4 min-h-64 sm:min-h-96">
                                    <img
                                        src={selectedImage.isRemote && selectedImage.url ? selectedImage.url : getBlobUrl(selectedImage.blob)}
                                        alt="Preview"
                                        className="max-w-full max-h-full object-contain"
                                    />
                                </div>

                                {/* Details */}
                                <div className="space-y-2 text-sm bg-gray-50 p-3 rounded-lg mb-4">
                                    <div className="flex items-center gap-2 text-gray-700">
                                        <span className="font-semibold">Tên:</span>
                                        <span className="truncate">{selectedImage.imageName}</span>
                                    </div>

                                    <div className="flex items-center gap-2 text-gray-700">
                                        <Calendar size={16} className="text-gray-500" />
                                        <span className="font-semibold">Thời gian:</span>
                                        <span>{formatDate(selectedImage.timestamp)}</span>
                                    </div>

                                    <div className="flex items-center gap-2 text-gray-700">
                                        <HardDrive size={16} className="text-gray-500" />
                                        <span className="font-semibold">Kích thước:</span>
                                        <span>{formatSize(selectedImage.size)}</span>
                                    </div>

                                    {selectedImage.courseId && (
                                        <div className="flex items-center gap-2 text-gray-700">
                                            <span className="font-semibold">Khóa:</span>
                                            <span>{selectedImage.courseId}</span>
                                        </div>
                                    )}

                                    {selectedImage.sessionNumber && (
                                        <div className="flex items-center gap-2 text-gray-700">
                                            <span className="font-semibold">Buổi:</span>
                                            <span>{selectedImage.sessionNumber}</span>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="flex gap-2">
                                    <button
                                        onClick={() => {
                                            // Open image in new tab
                                            if (selectedImage.isRemote && selectedImage.url) {
                                                window.open(selectedImage.url, '_blank')
                                            } else {
                                                const url = getBlobUrl(selectedImage.blob)
                                                window.open(url, '_blank')
                                            }
                                        }}
                                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition font-medium"
                                    >
                                        <ZoomIn size={16} /> Phóng to
                                    </button>

                                    {!selectedImage.isRemote && (
                                        <button
                                            onClick={() => handleDelete(selectedImage.id)}
                                            className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 transition font-medium"
                                        >
                                            <Trash2 size={16} /> Xóa
                                        </button>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="flex items-center justify-center h-full text-gray-400">
                                <div className="text-center">
                                    <ZoomIn size={48} className="mx-auto mb-2 opacity-30" />
                                    <p>Chọn ảnh để xem chi tiết</p>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer */}
                <div className="p-4 sm:p-6 border-t border-gray-200 flex justify-end gap-2 flex-shrink-0">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition font-medium"
                    >
                        Đóng
                    </button>
                </div>
            </div>
        </div>
    )
}
