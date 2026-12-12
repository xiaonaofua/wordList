import { createContext, useContext, useState, useEffect, ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import type {
  AuthContextType,
  User,
  Session,
  AuthResponse,
  DeleteAccountResult
} from '../types'

// 创建认证上下文
const AuthContext = createContext<AuthContextType | undefined>(undefined)

interface AuthProviderProps {
  children: ReactNode
}

// 认证提供者组件
export const AuthProvider = ({ children }: AuthProviderProps) => {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    // 获取初始会话
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    // 监听认证状态变化
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session)
      setUser(session?.user ?? null)
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  // 注册函数 - 使用 Supabase 内置邮箱验证
  const signUp = async (email: string, password: string): Promise<AuthResponse> => {
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: window.location.origin + '/wordList/'
        }
      })

      if (error) throw error
      return { data, error: null }
    } catch (error) {
      console.error('Sign up error:', error)
      return { data: null, error: error as { message: string } }
    }
  }

  // 登录函数
  const signIn = async (email: string, password: string): Promise<AuthResponse> => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password
      })

      if (error) throw error

      // 检查用户是否已被标记为删除
      const user = data.user
      if (user?.user_metadata?.deleted || user?.user_metadata?.status === 'deleted') {
        await supabase.auth.signOut()
        throw new Error('此账户已被删除，无法登录。')
      }

      return { data, error: null }
    } catch (error) {
      console.error('Sign in error:', error)
      return { data: null, error: error as { message: string } }
    }
  }

  // 登出函数
  const signOut = async (): Promise<{ error: { message: string } | null }> => {
    try {
      const { error } = await supabase.auth.signOut()
      if (error) throw error
      return { error: null }
    } catch (error) {
      console.error('Sign out error:', error)
      return { error: error as { message: string } }
    }
  }

  // 删除账户函数
  const deleteAccount = async (): Promise<DeleteAccountResult> => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        throw new Error('用户未登录')
      }

      // 删除用户的所有词汇数据
      const { error: deleteWordsError } = await supabase
        .from('words')
        .delete()
        .eq('user_id', user.id)

      if (deleteWordsError) {
        console.error('删除词汇数据失败:', deleteWordsError)
        throw new Error('删除词汇数据失败：' + deleteWordsError.message)
      }

      // 尝试使用数据库函数删除账户
      try {
        const { data: deleteResult, error: rpcError } = await supabase.rpc('delete_user_account', {
          user_id: user.id
        })

        if (!rpcError && deleteResult?.success) {
          await signOut()
          return {
            success: true,
            message: deleteResult.message || '账户删除成功',
            deleted_words: deleteResult.deleted_words
          }
        }
      } catch (rpcError) {
        console.log('完全删除方法失败，尝试标记删除:', rpcError)
      }

      // 备用：标记删除
      try {
        const { data: markResult, error: markError } = await supabase.rpc('mark_user_deleted')

        if (!markError && markResult?.success) {
          await signOut()
          return {
            success: true,
            message: markResult.message || '账户已标记为删除',
            requiresAdminAction: markResult.requires_admin,
            deleted_words: markResult.deleted_words
          }
        }
      } catch (markError) {
        console.log('标记删除方法失败:', markError)
      }

      // 最后备用：客户端标记
      const { error: updateError } = await supabase.auth.updateUser({
        data: {
          deleted: true,
          deleted_at: new Date().toISOString(),
          status: 'deleted'
        }
      })

      if (updateError) {
        throw new Error('无法标记账户删除状态：' + updateError.message)
      }

      await signOut()

      return {
        success: true,
        message: '账户数据已清理并标记为删除。',
        requiresAdminAction: true
      }

    } catch (error) {
      console.error('Delete account error:', error)
      return {
        success: false,
        error: (error as Error).message || '删除账户失败'
      }
    }
  }

  const value: AuthContextType = {
    user,
    session,
    loading,
    signUp,
    signIn,
    signOut,
    deleteAccount
  }

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  )
}

// 使用认证的 Hook
export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
