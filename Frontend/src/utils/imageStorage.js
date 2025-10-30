/**
 * imageStorage.js ~ Quản lý lưu trữ ảnh điểm danh sinh viên vào IndexedDB
 * 
 * Các hàm:
 * - initDB() ~ Khởi tạo IndexedDB
 * - saveImage() ~ Lưu ảnh với metadata
 * - getImages() ~ Lấy danh sách ảnh
 * - deleteImage() ~ Xóa ảnh
 * - clearAllImages() ~ Xóa tất cả ảnh
 */

const DB_NAME = 'AttendanceImageDB'
const STORE_NAME = 'attendanceImages'
const DB_VERSION = 1

let db = null

/**
 * Khởi tạo IndexedDB
 */
export const initDB = () => {
    return new Promise((resolve, reject) => {
        if (db) {
            resolve(db)
            return
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION)

        request.onerror = () => reject(new Error('Failed to open IndexedDB'))
        request.onsuccess = () => {
            db = request.result
            resolve(db)
        }

        request.onupgradeneeded = (event) => {
            const database = event.target.result
            if (!database.objectStoreNames.contains(STORE_NAME)) {
                const store = database.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true })
                store.createIndex('timestamp', 'timestamp', { unique: false })
                store.createIndex('courseId', 'courseId', { unique: false })
                store.createIndex('sessionNumber', 'sessionNumber', { unique: false })
            }
        }
    })
}

/**
 * Lưu ảnh với metadata
 * @param {Blob|File} imageBlob - Ảnh cần lưu
 * @param {string} courseId - ID khóa học
 * @param {number} sessionNumber - Số buổi
 * @param {string} imageName - Tên ảnh (không bắt buộc)
 * @returns {Promise<number>} ID của ảnh vừa lưu
 */
export const saveImage = async (imageBlob, courseId, sessionNumber, imageName = null) => {
    await initDB()

    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite')
        const store = transaction.objectStore(STORE_NAME)

        const imageData = {
            blob: imageBlob,
            courseId,
            sessionNumber,
            imageName: imageName || `attendance-${Date.now()}.jpg`,
            timestamp: new Date().toISOString(),
            size: imageBlob.size
        }

        const request = store.add(imageData)
        request.onsuccess = () => resolve(request.result)
        request.onerror = () => reject(new Error('Failed to save image'))
    })
}

/**
 * Lấy danh sách ảnh theo khóa học và buổi
 * @param {string} courseId - ID khóa học (tùy chọn)
 * @param {number} sessionNumber - Số buổi (tùy chọn)
 * @returns {Promise<Array>} Danh sách ảnh với metadata
 */
export const getImages = async (courseId = null, sessionNumber = null) => {
    await initDB()

    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readonly')
        const store = transaction.objectStore(STORE_NAME)

        let request
        if (courseId && sessionNumber) {
            request = store.getAll()
        } else if (courseId) {
            const index = store.index('courseId')
            request = index.getAll(courseId)
        } else {
            request = store.getAll()
        }

        request.onsuccess = () => {
            let results = request.result

            // Lọc thêm theo sessionNumber nếu cần
            if (sessionNumber !== null && courseId) {
                results = results.filter(img => img.sessionNumber === sessionNumber)
            }

            // Sắp xếp theo timestamp mới nhất trước
            results.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))

            resolve(results)
        }
        request.onerror = () => reject(new Error('Failed to fetch images'))
    })
}

/**
 * Xóa ảnh theo ID
 * @param {number} imageId - ID của ảnh cần xóa
 * @returns {Promise<void>}
 */
export const deleteImage = async (imageId) => {
    await initDB()

    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite')
        const store = transaction.objectStore(STORE_NAME)
        const request = store.delete(imageId)

        request.onsuccess = () => resolve()
        request.onerror = () => reject(new Error('Failed to delete image'))
    })
}

/**
 * Xóa tất cả ảnh
 * @returns {Promise<void>}
 */
export const clearAllImages = async () => {
    await initDB()

    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite')
        const store = transaction.objectStore(STORE_NAME)
        const request = store.clear()

        request.onsuccess = () => resolve()
        request.onerror = () => reject(new Error('Failed to clear images'))
    })
}

/**
 * Lấy URL blob từ ảnh để hiển thị
 * @param {Blob} blob - Blob ảnh
 * @returns {string} Object URL
 */
export const getBlobUrl = (blob) => {
    return URL.createObjectURL(blob)
}

/**
 * Giải phóng Object URL
 * @param {string} url - Object URL
 */
export const releaseBlobUrl = (url) => {
    URL.revokeObjectURL(url)
}

/**
 * Lấy kích thước ảnh trong cơ sở dữ liệu (MB)
 * @returns {Promise<number>} Kích thước (MB)
 */
export const getStorageSize = async () => {
    const images = await getImages()
    const totalBytes = images.reduce((sum, img) => sum + (img.size || 0), 0)
    return (totalBytes / (1024 * 1024)).toFixed(2)
}
