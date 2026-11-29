import React, { useState, useMemo } from 'react';
import { ShieldAlert, Search } from 'lucide-react';
import { useMandi } from '../context/MandiContext';
import { formatDateTimeIN } from '../utils/formatters';

export const ActivityLogsView: React.FC = () => {
  const { activityLogs } = useMandi();
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [moduleFilter, setModuleFilter] = useState<string>('ALL');

  const filteredLogs = useMemo(() => {
    return activityLogs.filter((log) => {
      if (actionFilter !== 'ALL' && log.action !== actionFilter) return false;
      if (moduleFilter !== 'ALL' && log.module !== moduleFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          log.summary.toLowerCase().includes(q) ||
          log.userName.toLowerCase().includes(q) ||
          log.module.toLowerCase().includes(q) ||
          (log.beforeDetails || '').toLowerCase().includes(q) ||
          (log.afterDetails || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [activityLogs, actionFilter, moduleFilter, searchQuery]);

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-700/80 p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-slate-900 dark:bg-slate-800 text-amber-400">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              System Activity & Security Audit Logs
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chronological audit trail of all create, update, delete, handover, print, and payment events
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search user, bill #, action..."
              className="pl-9 pr-3 py-1.5 border border-slate-300 dark:border-slate-600 rounded-lg text-xs text-slate-900 dark:text-slate-100 w-64"
            />
          </div>

          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 min-w-[165px] cursor-pointer"
          >
            <option value="ALL">All Actions</option>
            <option value="CREATE">CREATE</option>
            <option value="UPDATE">UPDATE</option>
            <option value="PAYMENT">PAYMENT</option>
            <option value="HANDOVER">HANDOVER (✓ Given)</option>
            <option value="PRINT">PRINT</option>
            <option value="DELETE">DELETE</option>
            <option value="LOGIN">LOGIN</option>
          </select>

          <select
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            className="px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-lg text-xs font-semibold text-slate-800 dark:text-slate-100 min-w-[165px] cursor-pointer"
          >
            <option value="ALL">All Modules</option>
            <option value="Inward Lots">Inward Lots</option>
            <option value="Toll Section">Toll Section</option>
            <option value="Farmer Billing">Farmer Billing</option>
            <option value="Buyer Invoices">Buyer Invoices</option>
            <option value="Party Ledgers">Party Ledgers</option>
            <option value="Contacts & CRM">Contacts & CRM</option>
            <option value="Old Balances">Old Balances</option>
            <option value="Seasons & Rates">Seasons & Rates</option>
            <option value="Authentication">Authentication</option>
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900/90 rounded-xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-[11px] font-bold text-slate-500 dark:text-slate-300 uppercase">
                <th className="py-3 px-4">Timestamp</th>
                <th className="py-3 px-4">Action & Module</th>
                <th className="py-3 px-4">Operator & Role</th>
                <th className="py-3 px-4">Event Summary</th>
                <th className="py-3 px-4">Before / After Audit Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-700/70 text-xs">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-slate-500 dark:text-slate-400">
                    No activity logs match the selected filter.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-400 whitespace-nowrap">
                      {formatDateTimeIN(log.timestamp)}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`font-mono font-bold text-[11px] ${
                          log.action === 'CREATE'
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : log.action === 'PAYMENT'
                            ? 'text-amber-700 dark:text-amber-300'
                            : log.action === 'DELETE'
                            ? 'text-red-700 dark:text-red-400'
                            : 'text-slate-900 dark:text-slate-100'
                        }`}
                      >
                        {log.action}
                      </span>
                      <span className="text-slate-400"> · </span>
                      <span className="text-slate-600 dark:text-slate-300 font-medium">{log.module}</span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <div className="font-bold text-slate-900 dark:text-slate-100">{log.userName}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{log.userRole}</div>
                    </td>
                    <td className="py-3 px-4 font-medium text-slate-900 dark:text-slate-100">{log.summary}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                      {log.beforeDetails && (
                        <div className="text-slate-400">Before: {log.beforeDetails}</div>
                      )}
                      {log.afterDetails && (
                        <div className="text-slate-800 dark:text-slate-200">After: {log.afterDetails}</div>
                      )}
                      {!log.beforeDetails && !log.afterDetails && '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
