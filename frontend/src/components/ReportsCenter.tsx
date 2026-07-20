// Epic S3: ReportsCenter - 报表中心
import React, { useState, useCallback, useEffect } from 'react';
import { reportApi, ReportOverview } from '../api/client';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { BarChart3, TrendingUp, Activity, Heart, RefreshCw, Download } from 'lucide-react';
import { Card, Button, ButtonGroup, LoadingState, NoResults } from './ui';
import {
  LineChart, Line, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';

const COLORS = ['#3b82f6', '#059669', '#f59e0b', '#dc2626', '#8b5cf6', '#ec4899', '#14b8a6'];

const StatCard: React.FC<{ icon: React.ReactNode; label: string; value: React.ReactNode; hint?: string; accent: string }> = ({ icon, label, value, hint, accent }) => (
  <Card className="p-4">
    <div className="flex items-start justify-between">
      <div className="flex flex-col gap-1">
        <span className="text-xs font-medium text-slate-500">{label}</span>
        <span className="text-2xl font-bold text-slate-900 tabular-nums">{value}</span>
        {hint && <span className="text-xs text-slate-400">{hint}</span>}
      </div>
      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${accent}`}>{icon}</div>
    </div>
  </Card>
);

export const ReportsCenter: React.FC = () => {
  const { t } = useTranslation();
  const [data, setData] = useState<ReportOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [days, setDays] = useState<'7' | '30' | '90'>('30');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const result = await reportApi.getOverview(parseInt(days));
      setData(result);
    } catch {
      toast.error(t('common.loading'));
    } finally {
      setLoading(false);
    }
  }, [days, t]);

  useEffect(() => { fetchData(); }, [fetchData]);

  if (loading) return <LoadingState text={t('common.loading')} />;
  if (!data) return <NoResults />;

  const healthColor = data.health.score >= 80 ? '#059669' : data.health.score >= 60 ? '#f59e0b' : '#dc2626';

  return (
    <div className="space-y-6">
      {/* 头部 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <BarChart3 size={20} className="text-primary" />
          <h2 className="text-xl font-semibold text-slate-900">{t('app.nav.reports')}</h2>
        </div>
        <div className="flex items-center gap-3">
          <ButtonGroup
            items={[
              { value: '7', label: '7d' },
              { value: '30', label: '30d' },
              { value: '90', label: '90d' },
            ]}
            value={days}
            onChange={(v: string) => setDays(v as any)}
            size="xs"
          />
          <Button icon={<RefreshCw size={14} />} onClick={fetchData}>{t('common.retry')}</Button>
        </div>
      </div>

      {/* 核心指标卡片 */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <StatCard icon={<TrendingUp size={18} className="text-blue-600" />} label={t('reports.throughput')} value={data.totalStories} hint={`${days}天`} accent="bg-blue-100 text-blue-600" />
        <StatCard icon={<Heart size={18} className="text-emerald-600" />} label={t('reports.healthScore')} value={<span style={{ color: healthColor }}>{data.health.score}</span>} hint={t('reports.healthHint')} accent="bg-emerald-100 text-emerald-600" />
        <StatCard icon={<Activity size={18} className="text-purple-600" />} label={t('reports.execSuccessRate')} value={`${data.executionSuccessRate}%`} accent="bg-purple-100 text-purple-600" />
        <StatCard icon={<TrendingUp size={18} className="text-amber-600" />} label={t('reports.approvalRate')} value={`${data.approvalRate}%`} accent="bg-amber-100 text-amber-600" />
      </div>

      {/* 吞吐量趋势 */}
      <Card className="p-6">
        <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('reports.throughputTrend')}</h3>
        <ResponsiveContainer width="100%" height={280}>
          <LineChart data={data.throughput} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="date" stroke="#64748b" fontSize={10} tickFormatter={(v) => v.slice(5)} />
            <YAxis stroke="#64748b" fontSize={11} />
            <Tooltip />
            <Legend />
            <Line type="monotone" dataKey="created" stroke="#3b82f6" name={t('reports.created')} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="done" stroke="#059669" name={t('reports.done')} strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="rejected" stroke="#dc2626" name={t('reports.rejected')} strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </Card>

      {/* 状态分布 + 类型分布 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('reports.statusDist')}</h3>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={data.statusDist} layout="vertical" margin={{ left: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis type="number" stroke="#64748b" fontSize={11} />
              <YAxis type="category" dataKey="status" stroke="#64748b" fontSize={10} width={100} />
              <Tooltip />
              <Bar dataKey="count" fill="#3b82f6" radius={[0, 4, 4, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('reports.typeDist')}</h3>
          <ResponsiveContainer width="100%" height={250}>
            <PieChart>
              <Pie data={data.typeDist} dataKey="count" nameKey="type" cx="50%" cy="50%" outerRadius={80} label>
                {data.typeDist.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </Card>
      </div>

      {/* 优先级分布 + 健康详情 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card className="p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('reports.priorityDist')}</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={data.priorityDist}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
              <XAxis dataKey="priority" stroke="#64748b" fontSize={11} />
              <YAxis stroke="#64748b" fontSize={11} />
              <Tooltip />
              <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                {data.priorityDist.map((entry, i) => {
                  const color = entry.priority === 'P0' ? '#dc2626' : entry.priority === 'P1' ? '#f59e0b' : entry.priority === 'P2' ? '#3b82f6' : '#8b5cf6';
                  return <Cell key={i} fill={color} />;
                })}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </Card>

        <Card className="p-6">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('reports.healthDetails')}</h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
              <span className="text-sm text-slate-600">{t('reports.pendingRatio')}</span>
              <span className="text-sm font-bold text-slate-900">{data.health.pendingRatio}%</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-amber-50">
              <span className="text-sm text-amber-700">{t('reports.staleCount')}</span>
              <span className="text-sm font-bold text-amber-700">{data.health.staleCount}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-red-50">
              <span className="text-sm text-red-700">{t('reports.p0Count')}</span>
              <span className="text-sm font-bold text-red-700">{data.health.p0Count}</span>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg bg-orange-50">
              <span className="text-sm text-orange-700">{t('reports.blockedCount')}</span>
              <span className="text-sm font-bold text-orange-700">{data.health.blockedCount}</span>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ReportsCenter;
