import { useState, FormEvent, ChangeEvent } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { useLanguage } from '../contexts/LanguageContext'
import './Auth.css'

type AuthMode = 'login' | 'register'

interface FormData {
  email: string
  password: string
  confirmPassword: string
}

const Auth: React.FC = () => {
  const { signUp, signIn } = useAuth()
  const { t } = useLanguage()
  const [mode, setMode] = useState<AuthMode>('login')
  const [loading, setLoading] = useState<boolean>(false)
  const [error, setError] = useState<string>('')
  const [success, setSuccess] = useState<string>('')

  const [formData, setFormData] = useState<FormData>({
    email: '',
    password: '',
    confirmPassword: ''
  })

  const handleInputChange = (e: ChangeEvent<HTMLInputElement>): void => {
    const { name, value } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: value
    }))
    setError('')
    setSuccess('')
  }

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const validatePassword = (password: string): boolean => {
    return password.length >= 6
  }

  const handleRegister = async (): Promise<void> => {
    if (!validateEmail(formData.email)) {
      setError(t('invalidEmail'))
      return
    }

    if (!validatePassword(formData.password)) {
      setError(t('passwordTooShort'))
      return
    }

    if (formData.password !== formData.confirmPassword) {
      setError(t('passwordMismatch'))
      return
    }

    setLoading(true)
    setError('')

    const { error } = await signUp(formData.email, formData.password)

    if (error) {
      setError(error.message || t('registerError'))
    } else {
      setSuccess(t('registerSuccess'))
    }

    setLoading(false)
  }

  const handleLogin = async (): Promise<void> => {
    if (!validateEmail(formData.email)) {
      setError(t('invalidEmail'))
      return
    }

    if (!formData.password) {
      setError(t('enterPassword'))
      return
    }

    setLoading(true)
    setError('')

    const { error } = await signIn(formData.email, formData.password)

    if (error) {
      // 友好化错误消息
      if (error.message.includes('Invalid login credentials')) {
        setError(t('invalidCredentials'))
      } else if (error.message.includes('Email not confirmed')) {
        setError(t('emailNotConfirmed'))
      } else {
        setError(error.message || t('loginError'))
      }
    }

    setLoading(false)
  }

  const handleSubmit = (e: FormEvent<HTMLFormElement>): void => {
    e.preventDefault()

    if (mode === 'login') {
      handleLogin()
    } else {
      handleRegister()
    }
  }

  const switchMode = (): void => {
    setMode(mode === 'login' ? 'register' : 'login')
    setError('')
    setSuccess('')
    setFormData({
      email: '',
      password: '',
      confirmPassword: ''
    })
  }

  return (
    <div className="auth-container">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-logo">
            <span className="auth-logo-icon">📚</span>
          </div>
          <h2>{mode === 'login' ? t('login') : t('register')}</h2>
          <p>{mode === 'login' ? t('loginSubtitle') : t('registerSubtitle')}</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="email">{t('email')}</label>
            <input
              type="email"
              id="email"
              name="email"
              value={formData.email}
              onChange={handleInputChange}
              placeholder={t('emailPlaceholder')}
              required
              disabled={loading}
              autoComplete="email"
            />
          </div>

          <div className="form-group">
            <label htmlFor="password">{t('password')}</label>
            <input
              type="password"
              id="password"
              name="password"
              value={formData.password}
              onChange={handleInputChange}
              placeholder={t('passwordPlaceholder')}
              required
              disabled={loading}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          {mode === 'register' && (
            <div className="form-group">
              <label htmlFor="confirmPassword">{t('confirmPassword')}</label>
              <input
                type="password"
                id="confirmPassword"
                name="confirmPassword"
                value={formData.confirmPassword}
                onChange={handleInputChange}
                placeholder={t('confirmPasswordPlaceholder')}
                required
                disabled={loading}
                autoComplete="new-password"
              />
            </div>
          )}

          {error && (
            <div className="error-message">
              {error}
            </div>
          )}

          {success && (
            <div className="success-message">
              {success}
            </div>
          )}

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={loading}
          >
            {loading ? t('loading') : (mode === 'login' ? t('loginButton') : t('registerButton'))}
          </button>
        </form>

        <div className="auth-footer">
          <p>
            {mode === 'login' ? t('noAccount') : t('hasAccount')}{' '}
            <button
              type="button"
              className="link-btn"
              onClick={switchMode}
              disabled={loading}
            >
              {mode === 'login' ? t('registerNow') : t('loginNow')}
            </button>
          </p>
        </div>
      </div>
    </div>
  )
}

export default Auth
