/**
 * FilterBar.jsx ~ Component filter checkboxes để lọc danh sách sinh viên
 * 
 * Chức năng:
 * - 4 filter options: All | Active + Registered | Active + No Face | Inactive
 * - Chỉ cho phép chọn 1 nhóm filter tại một lần
 * - Nếu chọn "All" sẽ uncheck các filter khác
 * - Nếu chọn filter cụ thể sẽ uncheck "All"
 * - Gọi callback onChange khi filter thay đổi
 * 
 * Props:
 * - filters: { all, activeRegistered, activeNoFace, inactive }
 * - onChange: Callback function khi filter thay đổi
 * 
 * Được sử dụng: Management.jsx
 */
import React from 'react'

export default function FilterBar({ filters, onChange }) {
    // filters is an object: { all: bool, activeRegistered: bool, activeNoFace: bool, inactive: bool }
    const toggle = (key) => {
        const next = { ...filters, [key]: !filters[key] }
        // If user toggles any specific filter on while 'all' is on, turn off 'all'
        if (key !== 'all' && next[key]) next.all = false
        // If toggling 'all' on, set others to false
        if (key === 'all' && next.all) next = { all: true, activeRegistered: false, activeNoFace: false, inactive: false }
        onChange(next)
    }

    return (
        <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={filters.all} onChange={() => onChange({ all: !filters.all, activeRegistered: false, activeNoFace: false, inactive: false })} />
                <span>All</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={filters.activeRegistered} onChange={() => onChange({ ...filters, activeRegistered: !filters.activeRegistered, all: false })} />
                <span className="text-sm">Active + Registered</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={filters.activeNoFace} onChange={() => onChange({ ...filters, activeNoFace: !filters.activeNoFace, all: false })} />
                <span className="text-sm">Active, No Face</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm">
                <input type="checkbox" checked={filters.inactive} onChange={() => onChange({ ...filters, inactive: !filters.inactive, all: false })} />
                <span className="text-sm">Inactive</span>
            </label>
        </div>
    )
}
