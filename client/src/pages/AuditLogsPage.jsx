import { useEffect, useState, useCallback } from 'react';
import { History, Search, Eye, Lock, ChevronLeft, ChevronRight } from 'lucide-react';
import api, { getApiErrorMessage } from '../lib/api';
import { AUDIT_ACTION_LABELS } from '../lib/constants';
import { formatDateTime } from '../lib/format';
import { useToast } from '../context/ToastContext';
import Badge from '../components/ui/Badge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import { Card } from '../components/ui/Card';
import { PageSkeleton } from '../components/ui/Skeleton';

export default function AuditLogsPage() {
  const toast = useToast();
  const [logs, setLogs] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);
  const [selectedLog, setSelectedLog] = useState(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page, limit: 15 };
      if (search.trim()) params.search = search.trim();
      if (action) params.action = action;
      if (userEmail.trim()) params.userEmail = userEmail.trim();
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;

      const { data } = await api.get('/audit-logs', { params });
      setLogs(data.logs || []);
      setPagination(data.pagination || { page: 1, totalPages: 1, total: 0 });
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to load audit logs.'));
    } finally {
      setLoading(false);
    }
  }, [page, search, action, userEmail, startDate, endDate, toast]);

  useEffect(() => {
    const timer = setTimeout(loadLogs, 180);
    return () => clearTimeout(timer);
  }, [loadLogs]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Audit Logs</h1>
            <Badge tone="indigo">
              <Lock className="h-3 w-3" /> Append-Only
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Immutable activity trail with server-generated timestamps. Edit and delete endpoints are disabled.
          </p>
        </div>
        <span className="text-xs font-semibold text-slate-500">
          {pagination.total} total record(s)
        </span>
      </div>

      {/* Filters */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="relative lg:col-span-2">
          <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setPage(1);
              setSearch(e.target.value);
            }}
            placeholder="Search email, action, or entity ID..."
            className="edmo-input pl-10"
          />
        </div>
        <select
          value={action}
          onChange={(e) => {
            setPage(1);
            setAction(e.target.value);
          }}
          className="edmo-input"
        >
          <option value="">All Actions</option>
          {Object.entries(AUDIT_ACTION_LABELS).map(([key, label]) => (
            <option key={key} value={key}>{label}</option>
          ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setPage(1);
            setStartDate(e.target.value);
          }}
          className="edmo-input"
          aria-label="Start date"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setPage(1);
            setEndDate(e.target.value);
          }}
          className="edmo-input"
          aria-label="End date"
        />
        <input
          type="text"
          value={userEmail}
          onChange={(e) => {
            setPage(1);
            setUserEmail(e.target.value);
          }}
          placeholder="Filter by user email..."
          className="edmo-input sm:col-span-2 lg:col-span-2"
        />
        <div className="flex items-center lg:col-span-3 justify-end">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSearch('');
              setAction('');
              setUserEmail('');
              setStartDate('');
              setEndDate('');
              setPage(1);
            }}
          >
            Reset Filters
          </Button>
        </div>
      </Card>

      {loading ? (
        <PageSkeleton />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            {logs.length === 0 ? (
              <div className="py-12 text-center text-sm text-slate-500">
                <History className="h-8 w-8 mx-auto text-slate-300 mb-2" />
                No audit entries match your filters.
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3">Timestamp</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">User</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-6 py-3 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {logs.map((log) => (
                    <tr key={log._id} className="hover:bg-slate-50/80 transition">
                      <td className="px-6 py-3 text-xs text-slate-600 whitespace-nowrap">
                        {formatDateTime(log.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={log.action.includes('REJECTED') ? 'rose' : log.action.includes('APPROVED') || log.action.includes('LAUNCHED') ? 'emerald' : 'indigo'}>
                          {AUDIT_ACTION_LABELS[log.action] || log.action}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-800">{log.userEmail}</td>
                      <td className="px-4 py-3 text-xs text-slate-500">{log.userRole}</td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-500">
                        {log.entityType}:{String(log.entityId).slice(-6)}
                      </td>
                      <td className="px-6 py-3 text-right">
                        <Button variant="ghost" size="sm" icon={Eye} onClick={() => setSelectedLog(log)}>
                          Inspect
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-3.5 border-t border-slate-100 bg-slate-50/60">
              <span className="text-xs text-slate-500">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  icon={ChevronLeft}
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Prev
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= pagination.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next <ChevronRight className="h-4 w-4 ml-1" />
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={selectedLog ? AUDIT_ACTION_LABELS[selectedLog.action] || selectedLog.action : ''}
        subtitle={selectedLog ? `Server timestamp: ${formatDateTime(selectedLog.createdAt)}` : ''}
      >
        {selectedLog && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 border border-slate-200 p-3.5">
              <div>
                <span className="text-slate-400 block uppercase font-semibold text-[10px]">User Email</span>
                <span className="font-semibold text-slate-800">{selectedLog.userEmail}</span>
              </div>
              <div>
                <span className="text-slate-400 block uppercase font-semibold text-[10px]">Role</span>
                <span className="font-semibold text-slate-800">{selectedLog.userRole}</span>
              </div>
              <div>
                <span className="text-slate-400 block uppercase font-semibold text-[10px]">Entity Type</span>
                <span className="font-semibold text-slate-800">{selectedLog.entityType}</span>
              </div>
              <div>
                <span className="text-slate-400 block uppercase font-semibold text-[10px]">Entity ID</span>
                <span className="font-mono text-slate-700 break-all">{selectedLog.entityId}</span>
              </div>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                Audit Metadata
              </p>
              <pre className="rounded-xl bg-navy-950 text-indigo-100 p-4 overflow-x-auto text-[11px] leading-relaxed">
                {JSON.stringify(selectedLog.metadata || {}, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
