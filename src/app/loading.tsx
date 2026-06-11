export default function Loading() {
  return (
    <div className="min-h-screen bg-slate-950 flex flex-col justify-center items-center gap-3">
      <div className="w-8 h-8 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
      <span className="text-xs text-slate-500 font-bold uppercase tracking-widest">Loading...</span>
    </div>
  );
}
