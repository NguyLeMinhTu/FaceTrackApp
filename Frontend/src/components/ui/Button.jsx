import React from 'react'

const VARIANTS = {
    primary: 'bg-blue-600 text-white border-transparent hover:bg-blue-700',
    secondary: 'bg-white text-gray-800 border hover:bg-gray-50',
    danger: 'bg-red-50 text-red-700 border hover:bg-red-100',
    success: 'bg-green-500 text-white border-transparent hover:bg-green-600',
    ghost: 'bg-transparent text-gray-700 border-transparent',
}

const SIZES = {
    sm: 'px-2 py-1 text-sm',
    md: 'px-3 py-1.5 text-sm',
    lg: 'px-4 py-2 text-sm',
}

export default function Button({ children, className, variant = 'primary', size = 'md', ...props }) {
    const base = 'inline-flex items-center justify-center gap-2 rounded shadow-sm focus:outline-none'
    const variantClass = VARIANTS[variant] || VARIANTS.primary
    const sizeClass = SIZES[size] || SIZES.md
    const classString = [base, variantClass, sizeClass, className].filter(Boolean).join(' ')

    return (
        <button
            {...props}
            className={classString}
        >
            {children}
        </button>
    )
}
