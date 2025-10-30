/**
 * BulkImportStudents.jsx ~ Component tải lên hàng loạt sinh viên từ file Excel/CSV
 * 
 * Chức năng:
 * - Drag & drop hoặc chọn file Excel/CSV
 * - Preview dữ liệu từ file
 * - Mapping cột: user_id, ten_dem (middle name), ten (first name), email
 * - Chọn khóa học để đăng ký hàng loạt
 * - Tải lên file qua form-data
 * - Hiển thị kết quả (created/errors)
 * - Hỗ trợ chọn sheet name và header row
 * 
 * Props:
 * - previewUrl: URL endpoint xem preview file
 * - uploadUrl: URL endpoint tải lên file
 * - apiUrl: Legacy alias cho uploadUrl
 * - courses: Danh sách khóa học
 * - defaultClassId: Khóa học mặc định
 * - onUploaded: Callback sau khi upload thành công
 * 
 * Được sử dụng: Management.jsx
 */
import React, { useState, useEffect, useRef } from 'react'

export default function BulkImportStudents({ previewUrl = '/api/v1/users/bulk-preview', uploadUrl = '/api/v1/users/bulk-upload', apiUrl = undefined, courses = [], defaultClassId = '', onUploaded = null }) {
    // support legacy prop name `apiUrl` as alias for uploadUrl
    const _uploadUrl = uploadUrl || apiUrl || '/api/v1/users/bulk-upload'
    const [file, setFile] = useState(null)
    const [fileName, setFileName] = useState(null)
    const [preview, setPreview] = useState(null)
    const [mapping, setMapping] = useState({ user_id: '', ten_dem: '', ten: '', email: '' })
    const [classId, setClassId] = useState(defaultClassId || '')
    const [uploading, setUploading] = useState(false)
    const [result, setResult] = useState(null)
    const [showModal, setShowModal] = useState(false)
    const [headerRow, setHeaderRow] = useState('')
    const [sheetName, setSheetName] = useState('')

    const dropRef = useRef(null)

    function clearStateForNewFile() {
        setPreview(null)
        setMapping({ user_id: '', ten_dem: '', ten: '', email: '' })
        setResult(null)
    }

    async function fetchPreviewForFile(f) {
        // call preview endpoint with file to get columns and sample rows
        try {
            const form = new FormData()
            form.append('file', f)
            if (headerRow) form.append('header_row', headerRow)
            if (sheetName) form.append('sheet_name', sheetName)
            const token = (() => { try { return localStorage.getItem('token') } catch (e) { return null } })()
            const headers = token ? { Authorization: `Bearer ${token}` } : undefined

            const resp = await fetch(previewUrl, { method: 'POST', headers, body: form })
            if (!resp.ok) {
                const txt = await resp.text()
                let parsed = null
                try { parsed = JSON.parse(txt) } catch (_) { parsed = txt }
                setPreview({ error: parsed })
                return
            }
            const data = await resp.json()
            // try to set sensible defaults for mapping by matching common column names
            const cols = data.columns || []
            const lower = (s) => (s || '').toLowerCase()
            const pick = (candidates) => {
                for (let cand of candidates) {
                    for (let col of cols) {
                        if (lower(col) === lower(cand)) return col
                    }
                }
                return ''
            }

            // prefer server-suggested mapping when provided, fallback to heuristic pick
            const suggested = (data && data.suggested_mapping) ? data.suggested_mapping : {}
            const defaults = {
                user_id: suggested.user_id || pick(['Mã sinh viên', 'ma_sinh_vien', 'mã sinh viên', 'mssv', 'id', 'user_id']),
                ten_dem: suggested.ten_dem || pick(['Họ đệm', 'ten_dem', 'tên đệm', 'tên_đệm', 'middle_name']),
                ten: suggested.ten || pick(['Tên', 'ten', 'tên', 'last_name', 'given_name']),
                email: suggested.email || pick(['email', 'e-mail', 'mail'])
            }

            setMapping(prev => ({ ...prev, ...defaults }))
            setPreview(data)
        } catch (e) {
            setPreview({ error: String(e) })
        }
    }

    async function handleFileInput(e) {
        const f = e.target.files[0]
        if (!f) return
        setFile(f)
        setFileName(f.name)
        clearStateForNewFile()
        await fetchPreviewForFile(f)
        // auto-open modal to allow mapping
        setShowModal(true)
    }

    async function handleDrop(e) {
        e.preventDefault()
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            const f = e.dataTransfer.files[0]
            setFile(f)
            setFileName(f.name)
            clearStateForNewFile()
            await fetchPreviewForFile(f)
            setShowModal(true)
            e.dataTransfer.clearData()
        }
    }

    function handleDragOver(e) {
        e.preventDefault()
    }

    // keep classId in sync when parent changes defaultClassId
    useEffect(() => {
        setClassId(defaultClassId || '')
    }, [defaultClassId])

    function renderPreviewTable() {
        if (!preview) return null
        if (preview.error) return <div className="text-sm text-red-600">Preview error: {typeof preview.error === 'object' ? JSON.stringify(preview.error) : String(preview.error)}</div>
        const cols = preview.columns || []
        const rows = preview.rows || []
        return (
            <div className="mt-3">
                <div className="text-sm text-gray-700 mb-2">Xem trước: {rows.length} hàng</div>
                <div className="overflow-auto max-h-48 border rounded p-2 bg-gray-50">
                    <table className="text-sm w-full">
                        <thead>
                            <tr>
                                {cols.map((c) => <th key={c} className="text-left pr-2">{c}</th>)}
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map((r, i) => (
                                <tr key={i} className="odd:bg-white even:bg-gray-100">
                                    {cols.map((c, j) => <td key={j} className="pr-2">{String(r[c] ?? '')}</td>)}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        )
    }

    async function handleUpload() {
        if (!file) return alert('Chọn file trước')
        if (!mapping.user_id) return alert('Phải chọn cột mã sinh viên')
        setUploading(true)
        setResult(null)
        try {
            const form = new FormData()
            form.append('file', file)
            if (mapping.user_id) form.append('col_user_id', mapping.user_id)
            if (mapping.ten_dem) form.append('col_ten_dem', mapping.ten_dem)
            if (mapping.ten) form.append('col_ten', mapping.ten)
            if (mapping.email) form.append('col_email', mapping.email)
            if (classId) form.append('class_id', classId)

            const token = (() => { try { return localStorage.getItem('token') } catch (e) { return null } })()
            const headers = token ? { Authorization: `Bearer ${token}` } : undefined

            const resp = await fetch(_uploadUrl, { method: 'POST', headers, body: form })
            if (!resp.ok) {
                const txt = await resp.text()
                let parsed = null
                try { parsed = JSON.parse(txt) } catch (_) { parsed = txt }
                setResult({ ok: false, status: resp.status, text: parsed })
                return
            }
            const data = await resp.json()

            // backend now returns { created: [...], errors: [...] }
            if (data && typeof data === 'object' && Array.isArray(data.created)) {
                setResult({ ok: true, created: data.created, errors: data.errors || [] })
                try {
                    if (typeof onUploaded === 'function') onUploaded(Array.isArray(data.created) ? data.created.length : data.created)
                } catch (e) {
                    // swallow errors from parent callback
                }
            } else {
                // fallback: if backend still returns array
                setResult({ ok: true, created: Array.isArray(data) ? data : [], errors: [] })
                try {
                    if (typeof onUploaded === 'function') onUploaded(Array.isArray(data) ? data.length : data)
                } catch (e) {
                }
            }
        } catch (e) {
            setResult({ ok: false, error: String(e) })
        } finally {
            setUploading(false)
        }
    }

    return (
        <div className="p-4 bg-white rounded shadow">
            <h3 className="text-lg font-semibold mb-2">Import danh sách sinh viên (Excel/CSV)</h3>

            {/* Dropzone / upload area */}
            <div
                ref={dropRef}
                onDrop={handleDrop}
                onDragOver={handleDragOver}
                className="w-full border-2 border-dashed border-gray-200 rounded p-6 text-center cursor-pointer hover:border-indigo-300 transition"
                onClick={() => dropRef.current && dropRef.current.querySelector('input[type=file]').click()}
            >
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileInput} className="hidden" />
                <div className="text-sm text-gray-600">Kéo thả file Excel/CSV vào đây hoặc nhấp để chọn file</div>
                {fileName && <div className="text-sm text-gray-700 mt-2 font-medium">{fileName}</div>}
            </div>

            <div className="mt-3 flex items-center gap-2">
                <button onClick={() => setShowModal(true)} disabled={!preview && !file} className="px-3 py-1 rounded bg-indigo-600 text-white">
                    {preview ? 'Tùy chỉnh cột & xem trước' : 'Cấu hình cột'}
                </button>
                <div className="text-sm text-gray-600">Mật khẩu mặc định = Mã sinh viên</div>
            </div>

            {/* Modal for mapping and preview */}
            {showModal && (
                <div className="fixed inset-0 z-40 flex items-center justify-center">
                    <div className="absolute inset-0 bg-black/40" onClick={() => setShowModal(false)}></div>
                    <div className="bg-white rounded-lg shadow-lg w-full max-w-3xl z-50 p-4">
                        <div className="flex items-center justify-between mb-3">
                            <h4 className="text-lg font-semibold">Cấu hình cột & xem trước</h4>
                            <button onClick={() => setShowModal(false)} className="text-sm text-gray-500">Đóng</button>
                        </div>

                        {renderPreviewTable()}

                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div>
                                <label className="text-xs text-gray-600">Header row (số hàng chứa tên cột, 1-based)</label>
                                <input value={headerRow} onChange={(e) => setHeaderRow(e.target.value)} type="number" min={1} placeholder="Ví dụ: 7" className="w-full p-2 rounded border bg-white" />
                            </div>
                            <div>
                                <label className="text-xs text-gray-600">Sheet name (tùy chọn)</label>
                                <input value={sheetName} onChange={(e) => setSheetName(e.target.value)} placeholder="Tên sheet (ví dụ: Sheet1)" className="w-full p-2 rounded border bg-white" />
                            </div>
                        </div>

                        <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
                            <div>
                                <label className="text-xs text-gray-600">Cột mã sinh viên (bắt buộc)</label>
                                <select value={mapping.user_id} onChange={(e) => setMapping({ ...mapping, user_id: e.target.value })} className="w-full p-2 rounded border bg-white">
                                    <option value="">-- chọn cột --</option>
                                    {(preview && preview.columns ? preview.columns : []).map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="text-xs text-gray-600">Cột tên đệm</label>
                                <select value={mapping.ten_dem} onChange={(e) => setMapping({ ...mapping, ten_dem: e.target.value })} className="w-full p-2 rounded border bg-white">
                                    <option value="">-- không dùng --</option>
                                    {(preview && preview.columns ? preview.columns : []).map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="text-xs text-gray-600">Cột tên</label>
                                <select value={mapping.ten} onChange={(e) => setMapping({ ...mapping, ten: e.target.value })} className="w-full p-2 rounded border bg-white">
                                    <option value="">-- không dùng --</option>
                                    {(preview && preview.columns ? preview.columns : []).map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>

                            <div>
                                <label className="text-xs text-gray-600">Cột email</label>
                                <select value={mapping.email} onChange={(e) => setMapping({ ...mapping, email: e.target.value })} className="w-full p-2 rounded border bg-white">
                                    <option value="">-- không dùng --</option>
                                    {(preview && preview.columns ? preview.columns : []).map((c) => <option key={c} value={c}>{c}</option>)}
                                </select>
                            </div>
                        </div>

                        <div className="mt-4 flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                <label className="text-sm text-gray-600">Gán vào khoá:</label>
                                <select value={classId} onChange={(e) => setClassId(e.target.value)} className="p-2 rounded border bg-white">
                                    <option value="">-- không gán --</option>
                                    {courses.map(c => <option key={c.course_id} value={c.course_id}>{c.name}</option>)}
                                </select>
                            </div>

                            <div className="flex items-center gap-2">
                                <button onClick={async () => { await handleUpload(); }} disabled={uploading || !preview || !!(preview && preview.error)} className="px-3 py-1 rounded bg-blue-600 text-white">
                                    {uploading ? 'Đang tải lên...' : 'Tải lên & tạo người dùng'}
                                </button>
                                <button onClick={() => { setShowModal(false) }} className="px-3 py-1 rounded border">Huỷ</button>
                            </div>
                        </div>

                        {result && (
                            <div className="mt-3 p-2 border rounded bg-gray-50 text-sm">
                                {result.ok ? (
                                    <div>
                                        <div className="font-medium">Tạo thành công: {Array.isArray(result.created) ? result.created.length : '-'} người</div>
                                        {Array.isArray(result.errors) && result.errors.length > 0 && (
                                            <div className="mt-2 text-sm text-red-700">
                                                <div className="font-medium">Lỗi hàng:</div>
                                                <ul className="list-disc list-inside text-xs">
                                                    {result.errors.slice(0, 20).map((err, i) => (
                                                        <li key={i}><strong>row {err.index ?? i}:</strong> {err.error || JSON.stringify(err)}</li>
                                                    ))}
                                                    {result.errors.length > 20 && <li>... {result.errors.length - 20} more errors</li>}
                                                </ul>
                                            </div>
                                        )}
                                        <pre className="text-xs mt-2">{JSON.stringify(result.created || [], null, 2)}</pre>
                                    </div>
                                ) : (
                                    <div>
                                        <div className="font-medium text-red-600">Lỗi: {result.status || result.error}</div>
                                        <pre className="text-xs mt-2 whitespace-pre-wrap">{typeof result.text === 'object' ? JSON.stringify(result.text, null, 2) : String(result.text || result.error)}</pre>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    )
}
