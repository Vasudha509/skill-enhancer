import { forwardRef } from 'react'

const Button = forwardRef(({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  fullWidth = false,
  loading = false,
  disabled = false,
  className = '',
  icon: Icon,
  iconPosition = 'left',
  ...props 
}, ref) => {
  
  // Base styles
  const baseStyles = 'inline-flex items-center justify-center font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed'
  
  // Variant styles
  const variants = {
    primary: 'bg-primary-500 hover:bg-primary-600 active:bg-primary-700 text-white shadow-soft hover:shadow-soft-lg focus:ring-primary-500',
    secondary: 'bg-neutral-100 hover:bg-neutral-200 active:bg-neutral-300 dark:bg-neutral-800 dark:hover:bg-neutral-700 dark:active:bg-neutral-600 text-neutral-900 dark:text-neutral-50 shadow-soft hover:shadow-soft-lg focus:ring-neutral-500',
    ghost: 'bg-transparent hover:bg-neutral-100 dark:hover:bg-neutral-800 text-neutral-700 dark:text-neutral-300 focus:ring-neutral-500',
    success: 'bg-success-500 hover:bg-success-600 active:bg-success-700 text-white shadow-soft hover:shadow-soft-lg focus:ring-success-500',
    accent: 'bg-accent-500 hover:bg-accent-600 active:bg-accent-700 text-white shadow-soft hover:shadow-soft-lg focus:ring-accent-500',
    outline: 'bg-transparent border-2 border-primary-500 hover:bg-primary-50 dark:hover:bg-primary-900/20 text-primary-600 dark:text-primary-400 focus:ring-primary-500',
  }
  
  // Size styles
  const sizes = {
    sm: 'px-4 py-2 text-sm rounded-soft',
    md: 'px-6 py-3 text-base rounded-soft',
    lg: 'px-8 py-4 text-lg rounded-softer',
  }
  
  const classes = `
    ${baseStyles}
    ${variants[variant]}
    ${sizes[size]}
    ${fullWidth ? 'w-full' : ''}
    ${className}
  `.trim().replace(/\s+/g, ' ')

  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={classes}
      {...props}
    >
      {loading ? (
        <>
          <svg 
            className="animate-spin -ml-1 mr-2 h-4 w-4" 
            xmlns="http://www.w3.org/2000/svg" 
            fill="none" 
            viewBox="0 0 24 24"
          >
            <circle 
              className="opacity-25" 
              cx="12" 
              cy="12" 
              r="10" 
              stroke="currentColor" 
              strokeWidth="4"
            />
            <path 
              className="opacity-75" 
              fill="currentColor" 
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            />
          </svg>
          Loading...
        </>
      ) : (
        <>
          {Icon && iconPosition === 'left' && (
            <Icon className="h-5 w-5 mr-2" />
          )}
          {children}
          {Icon && iconPosition === 'right' && (
            <Icon className="h-5 w-5 ml-2" />
          )}
        </>
      )}
    </button>
  )
})

Button.displayName = 'Button'

export default Button