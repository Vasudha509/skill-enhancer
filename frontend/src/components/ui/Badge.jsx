import { forwardRef } from 'react'

const Badge = forwardRef(({ 
  children, 
  variant = 'default',
  size = 'md',
  dot = false,
  className = '',
  ...props 
}, ref) => {
  
  // Base styles
  const baseStyles = 'inline-flex items-center font-medium rounded-full transition-colors'
  
  // Variant styles
  const variants = {
    default: 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300',
    primary: 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300',
    success: 'bg-success-50 dark:bg-success-900/20 text-success-700 dark:text-success-300',
    accent: 'bg-accent-50 dark:bg-accent-900/20 text-accent-700 dark:text-accent-300',
    outline: 'bg-transparent border border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300',
  }
  
  // Size styles
  const sizes = {
    sm: 'px-2 py-0.5 text-xs',
    md: 'px-3 py-1 text-xs',
    lg: 'px-4 py-1.5 text-sm',
  }
  
  const classes = `
    ${baseStyles}
    ${variants[variant]}
    ${sizes[size]}
    ${className}
  `.trim().replace(/\s+/g, ' ')

  return (
    <span ref={ref} className={classes} {...props}>
      {dot && (
        <span className="mr-1.5 h-1.5 w-1.5 rounded-full bg-current" />
      )}
      {children}
    </span>
  )
})

Badge.displayName = 'Badge'

export default Badge