interface ToastProps {
  message: string | null;
  tone?: 'info' | 'error' | 'success';
  onDismiss: () => void;
}

export function Toast({message, tone = 'info', onDismiss}: ToastProps) {
  if (!message) return null;

  const toneClasses =
    tone === 'error'
      ? 'border-[#FE2C55]/60 bg-[#1a090d]/95 text-white'
      : tone === 'success'
        ? 'border-[#25F4EE]/50 bg-[#081717]/95 text-white'
        : 'border-white/15 bg-zinc-900/95 text-white';

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="pointer-events-none fixed inset-x-0 top-[max(3.75rem,calc(env(safe-area-inset-top)+3.25rem))] z-50 flex justify-center px-4"
    >
      <button
        type="button"
        onClick={onDismiss}
        className={`pointer-events-auto max-w-[calc(100vw-2rem)] break-words rounded-xl border px-4 py-2.5 text-center text-xs font-medium shadow-2xl backdrop-blur-md transition vf-sheet-up ${toneClasses}`}
      >
        {message}
      </button>
    </div>
  );
}
