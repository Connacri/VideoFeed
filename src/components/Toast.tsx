interface ToastProps {
  message: string | null;
  tone?: 'info' | 'error' | 'success';
  onDismiss: () => void;
}

export function Toast({message, tone = 'info', onDismiss}: ToastProps) {
  if (!message) return null;

  const toneClasses =
    tone === 'error'
      ? 'border-[#FE2C55]/60 bg-[#1a090d] text-white'
      : tone === 'success'
        ? 'border-[#25F4EE]/50 bg-[#081717] text-white'
        : 'border-white/15 bg-zinc-900/95 text-white';

  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className="pointer-events-none fixed inset-x-0 top-16 z-50 flex justify-center px-4"
    >
      <button
        type="button"
        onClick={onDismiss}
        className={`pointer-events-auto max-w-md rounded-xl border px-4 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md transition ${toneClasses}`}
      >
        {message}
      </button>
    </div>
  );
}
