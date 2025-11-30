import { forwardRef } from 'react'

const Input = forwardRef(({ 
  label,
  error,
  helperText,
  leftIcon: LeftIcon,
  rightIcon: RightIcon,
  className = '',
  ...props 
}, ref) => {
  
  const baseStyles = `
    w-full px-4 py-3 rounded-soft
    bg-white dark:bg-neutral-800
    border border-neutral-200 dark:border-neutral-700
    text-neutral-900 dark:text-neutral-50
    placeholder:text-neutral-400 dark:placeholder:text-neutral-500
    focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20
    disabled:opacity-50 disabled:cursor-not-allowed
    transition-all duration-200
  `.trim().replace(/\s+/g, ' ')
  
  const errorStyles = error ? 'border-red-500 focus:border-red-500 focus:ring-red-500/20' : ''
  
  const inputClasses = `
    ${baseStyles}
    ${errorStyles}
    ${LeftIcon ? 'pl-11' : ''}
    ${RightIcon ? 'pr-11' : ''}
    ${className}
  `.trim().replace(/\s+/g, ' ')

  return (
    <div className="w-full">
      {label && (
        <label className="block text-sm font-medium text-neutral-700 dark:text-neutral-300 mb-2">
          {label}
        </label>
      )}
      
      <div className="relative">
        {LeftIcon && (
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500">
            <LeftIcon className="h-5 w-5" />
          </div>
        )}
        
        <input
          ref={ref}
          className={inputClasses}
          {...props}
        />
        
        {RightIcon && (
          <div className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 dark:text-neutral-500">
            <RightIcon className="h-5 w-5" />
          </div>
        )}
      </div>
      
      {(error || helperText) && (
        <p className={`mt-2 text-sm ${error ? 'text-red-600 dark:text-red-400' : 'text-neutral-500 dark:text-neutral-400'}`}>
          {error || helperText}
        </p>
      )}
    </div>
  )
})

Input.displayName = 'Input'

export default Input