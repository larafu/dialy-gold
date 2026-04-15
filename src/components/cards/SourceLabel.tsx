export default function SourceLabel({ label }: { label: string }) {
  return (
    <span className="label-sm text-ink-faint px-1.5 py-0.5 bg-bg-sunken rounded">
      {label}
    </span>
  );
}
