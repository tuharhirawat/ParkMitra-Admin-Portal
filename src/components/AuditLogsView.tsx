import React from 'react';
import { History, Shield, Clock } from 'lucide-react';
import { useAdmin } from '../context/AdminContext';

export const AuditLogsView: React.FC = () => {
  const { auditLogs } = useAdmin();

  return (
    <div className="space-y-4">
      <div className="p-4 sm:p-5 rounded-xl bg-[var(--surface)] border border-[var(--border)] shadow-xs flex items-center justify-between transition-colors">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-[var(--text)] flex items-center gap-2">
            <History className="w-5 h-5 text-[var(--text-subtle)]" />
            <span>Operational Audit Trail</span>
          </h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Immutable log of spot approvals, check-ins, tariff updates, and host disbursements.
          </p>
        </div>
        <span className="text-xs font-mono text-[var(--text-subtle)] font-medium">
          {auditLogs.length} events
        </span>
      </div>

      {/* 1. Mobile Card Stack (< 768px) */}
      <div className="md:hidden space-y-3">
        {auditLogs.map((log) => (
          <div
            key={log.id}
            className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-2 shadow-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)]">
                {log.action}
              </span>
              <span className="text-[10px] text-[var(--text-subtle)] font-mono">
                {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
            <p className="text-xs text-[var(--text)] font-medium">{log.details}</p>
            <div className="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-1 border-t border-[var(--border)]">
              <span>Target: <strong className="font-mono text-[var(--text)]">{log.targetId}</strong></span>
              <span>{log.adminName}</span>
            </div>
          </div>
        ))}
      </div>

      {/* 2. Desktop High-Density Table (>= 768px) */}
      <div className="hidden md:block bg-[var(--surface)] border border-[var(--border)] rounded-xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-[var(--surface-2)] border-b border-[var(--border)] text-[11px] font-semibold text-[var(--text-subtle)] uppercase tracking-wider sticky top-0">
                <th className="py-3.5 px-4">Timestamp (IST)</th>
                <th className="py-3.5 px-4">Action Type</th>
                <th className="py-3.5 px-4">Target Entity</th>
                <th className="py-3.5 px-4">Operator / Service</th>
                <th className="py-3.5 px-4">Action Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)] font-mono">
              {auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-[var(--surface-2)] transition-colors">
                  <td className="py-3.5 px-4 text-[var(--text-muted)] whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-medium bg-[var(--surface-2)] text-[var(--text)] border border-[var(--border-strong)]">
                      {log.action}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-semibold text-[var(--text)]">
                    {log.targetId}
                  </td>
                  <td className="py-3.5 px-4 font-sans text-[var(--text-muted)]">
                    {log.adminName}
                  </td>
                  <td className="py-3.5 px-4 font-sans text-[var(--text)]">
                    {log.details}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
