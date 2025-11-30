import { forwardRef } from 'react'

const Card = forwardRef(({ 
  children, 
  variant = 'default',
  hover = false,
  padding = 'default',
  className = '',
  ...props 
}, ref) => {
  
  // Base styles
  const baseStyles = 'rounded-softer transition-all duration-200'
  
  // Variant styles
  const variants = {
    default: 'bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 shadow-soft',
    glass: 'bg-white/70 dark:bg-neutral-800/70 backdrop-blur-glass border border-white/20 dark:border-neutral-700/50 shadow-glass',
    gradient: 'bg-gradient-to-br from-primary-50 to-accent-50 dark:from-primary-900/10 dark:to-accent-900/10 border border-neutral-200 dark:border-neutral-700 shadow-soft',
    outline: 'bg-transparent border-2 border-neutral-200 dark:border-neutral-700',
  }
  
  // Padding styles
  const paddings = {
    none: '',
    sm: 'p-4',
    default: 'p-6',
    lg: 'p-8',
  }
  
  // Hover effect
  const hoverStyles = hover ? 'hover:shadow-soft-lg hover:border-neutral-300 dark:hover:border-neutral-600 cursor-pointer' : ''
  
  const classes = `
    ${baseStyles}
    ${variants[variant]}
    ${paddings[padding]}
    ${hoverStyles}
    ${className}
  `.trim().replace(/\s+/g, ' ')

  return (
    <div ref={ref} className={classes} {...props}>
      {children}
    </div>
  )
})

Card.displayName = 'Card'

// Card Header Component
export const CardHeader = ({ children, className = '', ...props }) => (
  <div 
    className={`mb-4 ${className}`} 
    {...props}
  >
    {children}
  </div>
)

// Card Title Component
export const CardTitle = ({ children, className = '', ...props }) => (
  <h3 
    className={`text-xl font-semibold text-neutral-900 dark:text-neutral-50 ${className}`} 
    {...props}
  >
    {children}
  </h3>
)

// Card Description Component
export const CardDescription = ({ children, className = '', ...props }) => (
  <p 
    className={`text-sm text-neutral-500 dark:text-neutral-400 ${className}`} 
    {...props}
  >
    {children}
  </p>
)

// Card Content Component
export const CardContent = ({ children, className = '', ...props }) => (
  <div className={className} {...props}>
    {children}
  </div>
)

// Card Footer Component
export const CardFooter = ({ children, className = '', ...props }) => (
  <div 
    className={`mt-6 pt-4 border-t border-neutral-200 dark:border-neutral-700 ${className}`} 
    {...props}
  >
    {children}
  </div>
)

export default Card