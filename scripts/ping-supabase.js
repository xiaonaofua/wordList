#!/usr/bin/env node

/**
 * Supabase 心跳检测脚本
 * 用于定期 ping Supabase 以保持项目活跃
 * 
 * 使用方式:
 *   node scripts/ping-supabase.js
 */

import { createClient } from '@supabase/supabase-js'
import fs from 'node:fs'
import path from 'node:path'

let supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
let supabaseKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY

// 本地備援：若未提供環境變量，從 src/lib/supabase.ts 讀取預設配置（僅本地使用）
if (!supabaseUrl || !supabaseKey) {
  try {
    const supabaseTsPath = path.resolve(process.cwd(), 'src', 'lib', 'supabase.ts')
    const content = fs.readFileSync(supabaseTsPath, 'utf-8')
    const urlMatch = content.match(/const\s+supabaseUrl\s*=\s*'([^']+)'/)
    const keyMatch = content.match(/const\s+supabaseAnonKey\s*=\s*'([^']+)'/)
    if (urlMatch && keyMatch) {
      supabaseUrl = supabaseUrl || urlMatch[1]
      supabaseKey = supabaseKey || keyMatch[1]
      console.log('ℹ️ 本地加載 Supabase 配置（僅用於手動測試）')
    }
  } catch {
    // 忽略讀取錯誤，保留後續校驗
  }
}

if (!supabaseUrl || !supabaseKey) {
  console.error('缺少環境變量: SUPABASE_URL 或 SUPABASE_ANON_KEY')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

async function pingSupabase() {
  try {
    console.log('🔄 正在连接 Supabase...')
    console.log(`📍 URL: ${supabaseUrl}`)
    
    // 1. 检查数据库连接
    const { error: dbError, count } = await supabase
      .from('words')
      .select('id', { count: 'exact', head: true })
    
    if (dbError) {
      throw new Error(`数据库查询失败: ${dbError.message}`)
    }
    
    console.log('✅ 数据库连接正常')
    console.log(`📊 词汇表记录数: ${count || 0}`)
    
    // 2. 检查认证服务
    const { error: authError } = await supabase.auth.getSession()
    
    if (authError) {
      console.warn(`⚠️  认证检查警告: ${authError.message}`)
    } else {
      console.log('✅ 认证服务正常')
    }
    
    // 3. 报告成功
    const timestamp = new Date().toISOString()
    console.log(`\n✨ Supabase 项目活跃状态已刷新`)
    console.log(`⏰ 时间: ${timestamp}`)
    console.log(`📅 下次建议 ping: ${new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()}`)
    
    return {
      success: true,
      timestamp,
      recordCount: count || 0
    }
    
  } catch (error) {
    console.error('❌ Ping 失败:', error.message)
    throw error
  }
}

// 执行 ping
pingSupabase()
  .then(() => {
    console.log('\n✅ 任务完成')
    process.exit(0)
  })
  .catch((error) => {
    console.error('\n❌ 任务失败:', error)
    process.exit(1)
  })
