import React from 'react';
import { Clock, History, RotateCcw, Trash2, X } from 'lucide-react';
import { useStudioStore } from '../store';

export const HistoryDrawer: React.FC = () => {
  const open = useStudioStore((s) => s.historyDrawerOpen);
  const records = useStudioStore((s) => s.historyRecords);
  const setOpen = useStudioStore((s) => s.setHistoryDrawerOpen);
  const loadHistoryRecord = useStudioStore((s) => s.loadHistoryRecord);
  const deleteHistoryRecord = useStudioStore((s) => s.deleteHistoryRecord);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-40 flex justify-end">
      <div className="fixed inset-0 bg-black/50" onClick={() => setOpen(false)} />
      <div className="relative z-10 w-full max-w-md h-full bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-zinc-100">本地历史快照 (IndexedDB)</h3>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 cursor-pointer"
            aria-label="关闭历史记录"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {records.length === 0 ? (
            <div className="py-12 text-center text-xs text-zinc-500 leading-relaxed">
              暂无保存的本地快照。
              <br />
              点击顶部工具栏的「存快照」可将当前完整视觉配方归档至此。
            </div>
          ) : (
            records.map((rec) => (
              <div
                key={rec.id}
                className="p-3 rounded-lg bg-zinc-900/60 border border-zinc-800 hover:border-zinc-700 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-zinc-100 truncate">{rec.name}</div>
                    <div className="text-[10px] text-zinc-500 flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3" />
                      {new Date(rec.savedAt).toLocaleString('zh-CN')} · {rec.config.parameters.length} 项参数
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadHistoryRecord(rec.id)}
                      className="px-2 py-1 rounded bg-indigo-500/20 hover:bg-indigo-500/30 text-[10px] text-indigo-200 flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      恢复
                    </button>
                    <button
                      type="button"
                      onClick={() => void deleteHistoryRecord(rec.id)}
                      className="p-1 rounded text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                      aria-label="删除快照"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                {rec.previewText && (
                  <p className="text-[10px] font-mono text-zinc-400 bg-zinc-950/70 rounded p-2 line-clamp-3 break-words">
                    {rec.previewText}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
