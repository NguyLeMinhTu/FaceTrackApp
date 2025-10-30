/**
 * CourseStepper.jsx ~ Component hiển thị progress bar/stepper của khóa học
 * 
 * Chức năng:
 * - Hiển thị progress bar theo tiến độ buổi học (current_session / num_sessions)
 * - Hiển thị markers (circles) cho mỗi buổi
 * - Click vào buổi để chuyển sang buổi đó (nếu onSetCurrent callback được truyền)
 * - Highlight buổi hiện tại
 * - Hiển thị thông tin ngày bắt đầu/kết thúc khóa
 * - Hỗ trợ không giới hạn số buổi (nếu num_sessions = 0)
 * 
 * Props:
 * - numSessions: Tổng số buổi
 * - currentSession: Buổi hiện tại
 * - startDate: Ngày bắt đầu khóa
 * - endDate: Ngày kết thúc khóa
 * - onSetCurrent: Callback click vào buổi (optional)
 * - className: Class CSS tùy chỉnh
 * 
 * Được sử dụng: Attendance.jsx (phần top info)
 */
import React from 'react'

const CourseStepper = ({ className = '', numSessions = 0, currentSession = 0, startDate, endDate, onSetCurrent }) => {
    const n = Math.max(0, Number(numSessions) || 0)
    const cur = Math.max(0, Number(currentSession) || 0)

    // when sessions not set or zero
    if (n <= 0) {
        return (
            <div className={`p-4 bg-white rounded-lg ${className}`}>
                {startDate || endDate ? (
                    <div className="text-sm text-gray-700 mb-3">Thời gian: <span className="font-medium">{startDate || '-'}{endDate ? ` → ${endDate}` : ''}</span></div>
                ) : null}
                <div className="w-full relative h-3 bg-gray-200 rounded-full overflow-hidden mb-4">
                    <div className="absolute left-0 top-0 h-3 rounded-full" style={{ width: `${cur ? 60 : 0}%`, background: 'linear-gradient(90deg,#60a5fa,#06b6d4)', transition: 'width 300ms ease' }} />
                </div>
                <div className="flex items-center gap-4 text-sm text-gray-700">
                    <div>Buổi hiện tại: <span className="font-medium">{cur}</span></div>
                    <div>|</div>
                    <div>Tổng buổi: <span className="font-medium">Không giới hạn</span></div>
                </div>
            </div>
        )
    }

    // steps 1..n (user-facing)
    const steps = Array.from({ length: n }, (_, i) => i + 1)
    const percent = Math.max(0, Math.min(100, (cur / Math.max(1, n)) * 100))

    return (
        <div className={`p-2 ${className}`}>
            {startDate || endDate ? (
                <div className="text-sm text-gray-500 mb-2">Thời gian: <span className="font-medium text-gray-700">{startDate || '-'}{endDate ? ` → ${endDate}` : ''}</span></div>
            ) : null}

            <div className="bg-white rounded-xl p-4 shadow-sm">
                {/* progress bar area (inset with padding to align markers) */}
                <div className="px-4">
                    <div className="w-full relative bg-gray-100 rounded-full" style={{ height: 10 }}>
                        <div className="absolute left-0 top-0 h-full rounded-full" style={{ width: `${percent}%`, background: 'linear-gradient(90deg,#3b82f6,#06b6d4)', boxShadow: '0 4px 10px rgba(59,130,246,0.12)', transition: 'width 300ms ease' }} />
                    </div>

                    {/* markers - positioned over the bar */}
                    <div className="relative mt-6" style={{ height: 96 }}>
                        {steps.map((s) => {
                            const left = (s - 1) / Math.max(1, (n - 1)) * 100
                            const active = s <= cur
                            const isCurrent = s === cur
                            return (
                                <div key={s} style={{ left: `${left}%` }} className="absolute top-0 transform -translate-x-1/2">
                                    <div
                                        title={`Buổi ${s}`}
                                        onClick={() => onSetCurrent && onSetCurrent(s)}
                                        role={onSetCurrent ? 'button' : undefined}
                                        tabIndex={onSetCurrent ? 0 : undefined}
                                        onKeyDown={(e) => { if (onSetCurrent && (e.key === 'Enter' || e.key === ' ')) onSetCurrent(s) }}
                                        className={`flex flex-col items-center gap-2 ${onSetCurrent ? 'cursor-pointer' : ''}`}
                                    >
                                        <div className={`flex items-center justify-center rounded-full text-sm font-semibold transition-transform ${active ? 'bg-blue-500 text-white shadow-lg' : 'bg-white border border-gray-200 text-gray-700'}`}
                                            style={{ width: isCurrent ? 52 : 44, height: isCurrent ? 52 : 44, transform: isCurrent ? 'translateY(-10px)' : 'none' }}>
                                            <div className="select-none">{s}</div>
                                        </div>

                                        {/* small label */}
                                        <div className={`text-xs ${isCurrent ? 'text-gray-800 font-medium' : 'text-gray-500'}`}>
                                            Buổi {s}
                                        </div>
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                </div>

                <div className="mt-4 text-sm text-gray-600 flex items-center gap-4">
                    <div>Buổi hiện tại: <span className="font-medium text-gray-800">{cur}</span></div>
                    <div className="text-gray-300">|</div>
                    <div>Tổng buổi: <span className="font-medium text-gray-800">{n}</span></div>
                </div>
            </div>
        </div>
    )
}

export default CourseStepper
