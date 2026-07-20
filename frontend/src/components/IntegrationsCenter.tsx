// Epic S4: IntegrationsCenter - 集成中心
import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Plug, Bell, Github, Terminal, Activity, Mail,
  CheckCircle2, XCircle, AlertCircle, Copy, ExternalLink, Settings as SettingsIcon,
} from 'lucide-react';
import { Card, Button } from './ui';
import { toast } from 'react-hot-toast';

interface Integration {
  id: string;
  name: string;
  category: 'notification' | 'dev' | 'ai' | 'monitor';
  icon: typeof Plug;
  status: 'connected' | 'disconnected' | 'error';
  lastSync?: string;
  desc: string;
}

const INTEGRATIONS: Integration[] = [
  { id: 'mcp', name: 'MCP Server', category: 'ai', icon: Terminal, status: 'connected', desc: 'Model Context Protocol 工具集,支持 SSE 与 stdio' },
  { id: 'webhook', name: 'Webhook', category: 'notification', icon: Bell, status: 'disconnected', desc: '事件出站转发到自定义 HTTP 端点' },
  { id: 'feishu', name: '飞书', category: 'notification', icon: Bell, status: 'disconnected', desc: '飞书机器人通知推送' },
  { id: 'dingtalk', name: '钉钉', category: 'notification', icon: Bell, status: 'disconnected', desc: '钉钉机器人通知推送' },
  { id: 'slack', name: 'Slack', category: 'notification', icon: Bell, status: 'disconnected', desc: 'Slack 频道通知推送' },
  { id: 'email', name: '邮件', category: 'notification', icon: Mail, status: 'disconnected', desc: 'SMTP 邮件通知与报表投递' },
  { id: 'github', name: 'GitHub', category: 'dev', icon: Github, status: 'disconnected', desc: 'Story → Branch/PR 双向同步' },
  { id: 'jira', name: 'Jira', category: 'dev', icon: Github, status: 'disconnected', desc: 'Story ↔ Jira Issue 双向同步' },
  { id: 'prometheus', name: 'Prometheus', category: 'monitor', icon: Activity, status: 'connected', desc: '指标采集与告警(/metrics 端点)' },
  { id: 'grafana', name: 'Grafana', category: 'monitor', icon: Activity, status: 'disconnected', desc: '可视化仪表盘集成' },
];

const CATEGORY_META: Record<string, { label: string; labelEn: string; color: string }> = {
  notification: { label: '通知', labelEn: 'Notification', color: 'bg-blue-50 text-blue-700' },
  dev: { label: '开发', labelEn: 'Development', color: 'bg-purple-50 text-purple-700' },
  ai: { label: 'AI', labelEn: 'AI', color: 'bg-emerald-50 text-emerald-700' },
  monitor: { label: '监控', labelEn: 'Monitoring', color: 'bg-amber-50 text-amber-700' },
};

const STATUS_META: Record<string, { label: string; labelEn: string; color: string; icon: typeof CheckCircle2 }> = {
  connected: { label: '已连接', labelEn: 'Connected', color: 'text-emerald-600', icon: CheckCircle2 },
  disconnected: { label: '未连接', labelEn: 'Disconnected', color: 'text-slate-400', icon: XCircle },
  error: { label: '异常', labelEn: 'Error', color: 'text-red-600', icon: AlertCircle },
};

export const IntegrationsCenter: React.FC = () => {
  const { t } = useTranslation();
  const [selected, setSelected] = useState<Integration | null>(null);

  const copyUrl = (url: string) => {
    navigator.clipboard.writeText(url);
    toast.success(t('common.copy'));
  };

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex items-center gap-2">
        <Plug size={20} className="text-primary" />
        <h2 className="text-xl font-semibold text-slate-900">{t('app.nav.integrations')}</h2>
      </div>

      {/* 集成卡片网格 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {INTEGRATIONS.map(integ => {
          const statusConfig = STATUS_META[integ.status];
          const StatusIcon = statusConfig.icon;
          const catConfig = CATEGORY_META[integ.category];
          const Icon = integ.icon;
          const isError = integ.status === 'error';
          return (
            <Card key={integ.id} className={`p-4 ${isError ? 'border-red-200 ring-1 ring-red-100' : ''}`}>
              <div className="flex items-start justify-between mb-3">
                <div className="w-10 h-10 rounded-lg bg-slate-100 flex items-center justify-center">
                  <Icon size={18} className="text-slate-600" />
                </div>
                <div className={`flex items-center gap-1 text-xs font-medium ${statusConfig.color}`}>
                  <StatusIcon size={12} />
                  <span>{statusConfig.label}</span>
                </div>
              </div>
              <div className="mb-2">
                <div className="text-sm font-semibold text-slate-900">{integ.name}</div>
                <span className={`inline-block mt-1 px-1.5 py-0.5 rounded text-xs font-medium ${catConfig.color}`}>
                  {catConfig.label}
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-3 line-clamp-2">{integ.desc}</p>
              <div className="flex items-center justify-between">
                {integ.lastSync ? (
                  <span className="text-xs text-slate-400">{t('settings.lastSync')}: {integ.lastSync}</span>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                )}
                <Button size="xs" variant="ghost" icon={<SettingsIcon size={12} />} onClick={() => setSelected(integ)}>
                  {t('settings.configure')}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      {/* MCP 详情面板(内联展开) */}
      {selected && selected.id === 'mcp' && (
        <Card className="p-6 border-2 border-primary/20">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Terminal size={18} className="text-primary" />
              <h3 className="text-sm font-semibold text-slate-900">MCP Server 管理面板</h3>
            </div>
            <button onClick={() => setSelected(null)} className="text-xs text-slate-400 hover:text-slate-600">✕</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">SSE 接入</div>
              <div className="flex items-center gap-2 p-3 rounded-lg bg-slate-900 text-slate-100 text-xs font-mono">
                <span className="flex-1 truncate">http://localhost:3001/api/mcp/sse</span>
                <button onClick={() => copyUrl('http://localhost:3001/api/mcp/sse')} className="text-slate-400 hover:text-white">
                  <Copy size={12} />
                </button>
              </div>
            </div>
            <div>
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">健康状态</div>
              <div className="flex items-center gap-2 p-3 rounded-lg bg-emerald-50">
                <CheckCircle2 size={14} className="text-emerald-600" />
                <span className="text-sm font-medium text-emerald-700">在线 · 运行中</span>
              </div>
            </div>
          </div>
          <div className="mt-4">
            <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">工具集</div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
              {['createStory', 'listStories', 'reviewStory', 'updateStatus', 'submitExecution', 'getHistory', 'bulkReview', 'toggleCriterion'].map(tool => (
                <div key={tool} className="px-2 py-1.5 rounded-md bg-slate-50 border border-slate-200 text-xs font-mono text-slate-600 text-center">
                  {tool}
                </div>
              ))}
            </div>
          </div>
        </Card>
      )}
    </div>
  );
};

export default IntegrationsCenter;
