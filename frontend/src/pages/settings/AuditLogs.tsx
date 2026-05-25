import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Search, Shield, ChevronDown, ChevronUp, Filter } from 'lucide-react';

interface AuditLog {
  id: string; action: string; entity: string; entityId: string;
  changes: Record<string, unknown>; ipAddress: string; userAgent: string;
  createdAt: string;
  user: { firstName: string; lastName: string; role: string } | null;
}

const ACTION_COLORS: Record<string, string> = {
  CREATE: 'bg-green-100 text-green-700',
  UPDATE: 'bg-blue-100 text-blue-700',
  DELETE: 'bg-red-100 text-red-700',
  LOGIN: 'bg-purple-100 text-purple-700',
  LOGOUT: 'bg-gray-100 text-gray-600',
  EXPORT: 'bg-amber-100 text-amber-700',
  IMPORT: 'bg-cyan-100 text-cyan-700',
};

export default function AuditLogs() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [action, setAction] = useState('');
  const [entity, setEntity] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['audit-logs', page, search, action, entity],
    queryFn: () => api.get('/settings/audit-logs', { params: { page, limit: 25, search, action, entity } }),
  });

  const logs: AuditLog[] = data?.data?.data || [];
  const meta = data?.data?.meta;

  const toggleExpand = (id: string) => setExpanded(e => (e === id ? null : id));

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Audit Logs</h1>
        <p className="text-gray-500 text-sm mt-1">Complete trail of all system actions</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl border p-4 flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
          <input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search user, entity ID..."
            className="pl-9 pr-4 py-2 border rounded-lg text-sm w-full focus:outline-none focus:ring-2 focus:ring-indigo-500" />
        </div>
        <select value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }}
          className="border rounded-lg px-3 py-2 text-sm focus:outline-none">
          <option value="">All Actions</option>
          {['CREATE', 'UPDATE', 'DELETE', 'LOGIN', 'LOGOUT', 'EXPORT', 'IMPORT'].map(a => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <select value={entity} onChange={(e) => { setEntity(e.target.value); setPage(1); }}
          className="border rounded-lg px-3 py-2 text-sm focus:outline-none">
          <option value="">All Entities</option>
          {['User', 'Product', 'Sale', 'Customer', 'Supplier', 'Employee', 'Inventory', 'Setting'].map(e => (
            <option key={e} value={e}>{e}</option>
          ))}
        </select>
        {(action || entity || search) && (
          <button onClick={() => { setAction(''); setEntity(''); setSearch(''); setPage(1); }}
            className="flex items-center gap-1.5 px-3 py-2 border border-red-200 text-red-500 rounded-lg text-sm hover:bg-red-50">
            <Filter className="h-4 w-4" /> Clear
          </button>
        )}
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Action</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">User</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Entity</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">IP</th>
              <th className="text-left px-4 py-3 text-xs font-semibold text-gray-500 uppercase">Timestamp</th>
              <th className="px-4 py-3 w-10"></th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {isLoading
              ? Array.from({ length: 10 }).map((_, i) => (
                <tr key={i}><td colSpan={6} className="px-4 py-3"><div className="h-4 bg-gray-100 rounded animate-pulse" /></td></tr>
              ))
              : logs.map((log) => (
                <React.Fragment key={log.id}>
                  <tr className="hover:bg-gray-50 cursor-pointer" onClick={() => toggleExpand(log.id)}>
                    <td className="px-4 py-3">
                      <span className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${ACTION_COLORS[log.action] || 'bg-gray-100 text-gray-600'}`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {log.user ? (
                        <div>
                          <p className="text-sm font-medium">{log.user.firstName} {log.user.lastName}</p>
                          <p className="text-xs text-gray-400 capitalize">{log.user.role.toLowerCase().replace('_', ' ')}</p>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-400">System</span>
                      )}
                    </td>
                    <td className="px-4 py-3 hidden md:table-cell">
                      <p className="text-sm text-gray-700">{log.entity}</p>
                      {log.entityId && <p className="text-xs text-gray-400 font-mono">{log.entityId.slice(0, 8)}…</p>}
                    </td>
                    <td className="px-4 py-3 hidden lg:table-cell text-xs text-gray-400 font-mono">
                      {log.ipAddress || '—'}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{formatDate(log.createdAt)}</td>
                    <td className="px-4 py-3">
                      {log.changes && Object.keys(log.changes).length > 0 && (
                        expanded === log.id
                          ? <ChevronUp className="h-4 w-4 text-gray-400" />
                          : <ChevronDown className="h-4 w-4 text-gray-400" />
                      )}
                    </td>
                  </tr>
                  {expanded === log.id && log.changes && Object.keys(log.changes).length > 0 && (
                    <tr className="bg-gray-50">
                      <td colSpan={6} className="px-6 py-3">
                        <div className="text-xs font-medium text-gray-500 mb-2">Changes</div>
                        <pre className="text-xs text-gray-700 bg-white border rounded-lg p-3 overflow-x-auto max-h-48">
                          {JSON.stringify(log.changes, null, 2)}
                        </pre>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
          </tbody>
        </table>

        {logs.length === 0 && !isLoading && (
          <div className="py-16 text-center text-gray-400">
            <Shield className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No audit logs found</p>
          </div>
        )}

        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50">
            <p className="text-sm text-gray-500">
              Showing {((page - 1) * 25) + 1}–{Math.min(page * 25, meta.total)} of {meta.total}
            </p>
            <div className="flex gap-2">
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                className="px-3 py-1 border rounded text-sm disabled:opacity-40">Prev</button>
              <button onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))} disabled={page === meta.totalPages}
                className="px-3 py-1 border rounded text-sm disabled:opacity-40">Next</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
