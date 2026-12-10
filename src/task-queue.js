// Browser-only task queue. Writes run once, serially; each record is locked until completion.
export function createTaskQueue(onChange) {
  let jobs = [], running = false, nextId = 1, closed = false;
  const active = job => ['queued', 'running'].includes(job.status);
  const emit = () => onChange(jobs.map(({run, controller, ...job}) => ({...job})));
  async function pump() {
    if (running || closed) return;
    const job = jobs.find(job => job.status === 'queued');
    if (!job) return;
    running = true;
    job.status = 'running';
    job.controller = new AbortController();
    emit();
    try {
      await job.run(job.controller.signal);
      if (!job.controller.signal.aborted) job.status = 'succeeded';
    } catch (error) {
      if (!job.controller.signal.aborted) {job.status = 'failed';job.error = error.message || '任务失败，请刷新核对结果。';}
    } finally {
      job.run = null;
      job.controller = null;
      running = false;
      emit();
      void pump();
    }
  }
  return {
    enqueue(recordId, label, run) {
      if (closed || jobs.some(job => job.recordId === recordId && active(job))) return false;
      jobs = jobs.filter(active).concat(jobs.filter(job => !active(job)).slice(-29));
      jobs.push({id: nextId++, recordId, label, run, status: 'queued', error: ''});
      emit();
      void Promise.resolve().then(pump);
      return true;
    },
    hasActive: () => jobs.some(active),
    clearCompleted() {jobs = jobs.filter(active);emit();},
    cancelAll() {
      for (const job of jobs.filter(active)) {job.status = 'failed';job.error = '已停止；已发出的操作请刷新核对结果。';job.controller?.abort();job.run = null;}
      emit();
    },
    close() {closed = true;this.cancelAll();},
  };
}
