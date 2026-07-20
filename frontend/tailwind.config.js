/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        // ============================================================
        // 语义色 Token — 企业级浅色主题
        // 背景:base(页面) / surface(卡片) / elevated(浮层)
        // ============================================================
        background: '#F8FAFC',      // slate-50 页面底色
        surface: '#FFFFFF',         // 卡片/面板
        elevated: '#FFFFFF',        // 浮层(配合 shadow)
        subtle: '#F1F5F9',          // slate-100 微差区块

        // 品牌主色(Indigo,企业工具通用)
        primary: {
          DEFAULT: '#4F46E5',       // indigo-600
          hover: '#4338CA',         // indigo-700
          subtle: '#EEF2FF',        // indigo-50
          border: '#C7D2FE',        // indigo-200
        },
        success: {
          DEFAULT: '#059669',       // emerald-600
          subtle: '#ECFDF5',        // emerald-50
          border: '#A7F3D0',        // emerald-200
        },
        warning: {
          DEFAULT: '#D97706',       // amber-600
          subtle: '#FFFBEB',        // amber-50
          border: '#FDE68A',        // amber-200
        },
        danger: {
          DEFAULT: '#DC2626',       // red-600
          subtle: '#FEF2F2',        // red-50
          border: '#FECACA',        // red-200
        },

        // 文字色阶(严格 4 级 + disabled)
        ink: {
          primary: '#0F172A',       // slate-900 标题/正文主色
          secondary: '#334155',     // slate-700 次要正文
          tertiary: '#64748B',      // slate-500 元信息
          quaternary: '#94A3B8',    // slate-400 占位/禁用文字
        },

        // 边框色阶
        border: {
          subtle: '#F1F5F9',        // slate-100 分隔线
          DEFAULT: '#E2E8F0',       // slate-200 卡片边框
          strong: '#CBD5E1',        // slate-300 输入框/hover
        },

        // 状态语义色(用于状态流转,与 type/priority 互不重叠)
        status: {
          pending: '#D97706',       // amber-600 待审核
          approved: '#2563EB',      // blue-600 已批准(改为蓝,避免与 feature 紫撞)
          inProgress: '#0891B2',    // cyan-600 开发中
          done: '#059669',          // emerald-600 已完成
          rejected: '#DC2626',      // red-600 已拒绝
          blocked: '#EA580C',       // orange-600 已阻塞
          cancelled: '#64748B',     // slate-500 已取消
        },

        // 优先级语义色
        priority: {
          p0: '#DC2626',            // red-600 P0
          p1: '#EA580C',            // orange-600 P1
          p2: '#2563EB',            // blue-600 P2
          p3: '#64748B',            // slate-500 P3
        },

        // 需求类型语义色(与 status 错开色系,使用 violet/rose/teal/slate/purple)
        storyType: {
          feature: '#7C3AED',       // violet-600
          bug: '#E11D48',           // rose-600
          optimization: '#0D9488',  // teal-600
          refactor: '#475569',      // slate-600
          security: '#9333EA',      // purple-600
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['JetBrains Mono', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      fontSize: {
        // 严格 5 级字号系统;xs 为最小,2xs 仅作兼容(11px)
        '2xs': ['0.6875rem', { lineHeight: '1rem' }],  // 11px 兼容用,逐步淘汰
        'xs': ['0.75rem', { lineHeight: '1.125rem' }],   // 12px 元信息
      },
      borderRadius: {
        'xl': '0.75rem',
        '2xl': '1rem',
      },
      boxShadow: {
        // 企业级克制阴影,取代 glow
        'card': '0 1px 2px 0 rgba(15, 23, 42, 0.04), 0 1px 3px 0 rgba(15, 23, 42, 0.06)',
        'card-hover': '0 4px 12px -2px rgba(15, 23, 42, 0.08), 0 2px 4px -2px rgba(15, 23, 42, 0.04)',
        'dropdown': '0 10px 30px -10px rgba(15, 23, 42, 0.18), 0 4px 8px -4px rgba(15, 23, 42, 0.06)',
        'modal': '0 20px 50px -12px rgba(15, 23, 42, 0.25), 0 8px 16px -8px rgba(15, 23, 42, 0.08)',
      },
      animation: {
        'fade-in': 'fadeIn 0.2s ease-out forwards',
        'fade-in-up': 'fadeInUp 0.25s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'scale-in': 'scaleIn 0.15s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        'shimmer': 'shimmer 1.5s linear infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        fadeInUp: {
          '0%': { opacity: '0', transform: 'translateY(4px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        scaleIn: {
          '0%': { transform: 'scale(0.98)', opacity: '0' },
          '100%': { transform: 'scale(1)', opacity: '1' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-800px 0' },
          '100%': { backgroundPosition: '800px 0' },
        },
      },
      transitionTimingFunction: {
        'out-expo': 'cubic-bezier(0.16, 1, 0.3, 1)',
      },
    },
  },
  plugins: [],
}
