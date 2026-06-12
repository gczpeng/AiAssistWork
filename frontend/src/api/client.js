/**
 * Axios 实例 — 统一请求/响应处理。
 */
import axios from 'axios'
import { message } from 'antd'

const client = axios.create({
  baseURL: '/api',
  timeout: 30000,
})

// 响应拦截：解包 ApiResponse，统一错误提示
client.interceptors.response.use(
  (response) => {
    // blob 类型直接返回（文件下载等场景）
    if (response.config.responseType === 'blob') {
      return response.data
    }
    const res = response.data
    if (res.code !== 0) {
      message.error(res.message || '请求失败')
      return Promise.reject(new Error(res.message))
    }
    return res.data
  },
  (error) => {
    const msg = error.response?.data?.detail || error.message || '网络错误'
    message.error(msg)
    return Promise.reject(error)
  },
)

export default client
