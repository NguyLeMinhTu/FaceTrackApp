/**
 * axios.js ~ Cấu hình axios instance chung cho tất cả API requests
 * 
 * Chức năng:
 * - Tạo axios instance với baseURL từ environment hoặc mặc định
 * - Cấu hình headers: Content-Type: application/json
 * - Thêm interceptor để tự động thêm JWT token vào Authorization header
 * - Hỗ trợ CORS và lỗi network
 */
// Frontend/src/api/axios.js ~ cấu hình axios instance chung
import axios from 'axios'

// Use proxy for API calls (configured in vite.config.js)
// In development, requests to /api will be proxied to backend
// In production, this will be the actual backend URL
const apiBaseUrl = '/api/v1/'

console.log('API Base URL:', apiBaseUrl)

const api = axios.create({
    // Thiết lập cấu hình cho axios
    baseURL: apiBaseUrl,
    headers: {
        'Content-Type': 'application/json',
    },
    timeout: 10000, // 10 second timeout
})

// Thêm interceptor để tự động thêm token vào header của mỗi request
api.interceptors.request.use((config) => {
    try {
        const token = localStorage.getItem('token')
        if (token) config.headers.Authorization = `Bearer ${token}`
    } catch (e) {
        console.warn('localStorage not available:', e)
    }
    return config
})

// Thêm response interceptor để handle lỗi
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response) {
            // Server responded with error status
            console.error('❌ API Error:', error.response.status, error.response.data)
        } else if (error.request) {
            // Request made but no response
            console.error('❌ No response from server at:', apiBaseUrl)
        } else {
            // Error in request setup
            console.error('❌ Request error:', error.message)
        }
        return Promise.reject(error)
    }
)

export default api
